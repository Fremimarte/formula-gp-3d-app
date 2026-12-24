import {
  LanClientMessage,
  LanConnectionStatus,
  LanServerMessage,
} from './protocol';

export type LanMessageListener = (msg: LanServerMessage) => void;
export type LanStatusListener = (status: LanConnectionStatus, detail?: string) => void;

/**
 * Decoupled network transport interface.
 * The default implementation uses native WebSockets over local Wi-Fi/LAN,
 * allowing alternate transports to be plugged in without changing UI or game logic.
 */
export interface LanTransport {
  connect(url: string): void;
  disconnect(intentional?: boolean): void;
  send(message: LanClientMessage): boolean;
  onMessage(listener: LanMessageListener): () => void;
  onStatus(listener: LanStatusListener): () => void;
  getStatus(): LanConnectionStatus;
  getUrl(): string;
}

const MAX_RECONNECT_ATTEMPTS = 5;
const BASE_RECONNECT_DELAY_MS = 1000;

export class WebSocketLanTransport implements LanTransport {
  private socket: WebSocket | null = null;
  private status: LanConnectionStatus = 'idle';
  private url = '';
  private intentionalClose = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private messageListeners = new Set<LanMessageListener>();
  private statusListeners = new Set<LanStatusListener>();
  private pendingQueue: string[] = [];

  connect(url: string): void {
    this.clearReconnectTimer();
    this.intentionalClose = false;
    this.reconnectAttempts = 0;
    this.url = url;
    this.openSocket(false);
  }

  disconnect(intentional = true): void {
    this.intentionalClose = intentional;
    this.clearReconnectTimer();
    this.pendingQueue = [];
    if (this.socket) {
      const sock = this.socket;
      this.socket = null;
      try {
        sock.onopen = null;
        sock.onmessage = null;
        sock.onerror = null;
        sock.onclose = null;
        sock.close(1000, 'client_disconnect');
      } catch {
        // Ignore close errors
      }
    }
    this.setStatus(intentional ? 'closed' : 'idle');
  }

  send(message: LanClientMessage): boolean {
    const serialized = JSON.stringify(message);
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(serialized);
        return true;
      } catch {
        return false;
      }
    }
    // Never buffer per-frame car:state packets while disconnected
    if (message.type !== 'car:state' && message.type !== 'ping') {
      if (this.pendingQueue.length < 16) {
        this.pendingQueue.push(serialized);
      }
    }
    return false;
  }

  onMessage(listener: LanMessageListener): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  onStatus(listener: LanStatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  getStatus(): LanConnectionStatus {
    return this.status;
  }

  getUrl(): string {
    return this.url;
  }

  private openSocket(isReconnect: boolean): void {
    if (this.socket) {
      try {
        this.socket.onopen = null;
        this.socket.onmessage = null;
        this.socket.onerror = null;
        this.socket.onclose = null;
        this.socket.close();
      } catch {
        // Ignore cleanup errors
      }
      this.socket = null;
    }

    this.setStatus(isReconnect ? 'reconnecting' : 'connecting');

    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.setStatus('error', 'invalid_url');
      return;
    }

    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws) return;
      this.reconnectAttempts = 0;
      this.setStatus('connected');
      // Flush non-telemetry queued actions
      while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
        const next = this.pendingQueue.shift();
        if (next) {
          try {
            ws.send(next);
          } catch {
            break;
          }
        }
      }
    };

    ws.onmessage = (event) => {
      if (this.socket !== ws || typeof event.data !== 'string') return;
      let parsed: LanServerMessage;
      try {
        parsed = JSON.parse(event.data) as LanServerMessage;
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
        return;
      }
      this.messageListeners.forEach((listener) => listener(parsed));
    };

    ws.onerror = () => {
      if (this.socket !== ws) return;
      // onclose immediately follows; avoid duplicate transitions
    };

    ws.onclose = () => {
      if (this.socket !== ws) return;
      this.socket = null;
      if (this.intentionalClose) {
        this.setStatus('closed');
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.setStatus('error', 'connection_lost');
      return;
    }
    this.reconnectAttempts += 1;
    const delay = Math.min(6000, BASE_RECONNECT_DELAY_MS * Math.pow(1.5, this.reconnectAttempts - 1));
    this.setStatus('reconnecting', `${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}`);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionalClose && this.url) {
        this.openSocket(true);
      }
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private setStatus(status: LanConnectionStatus, detail?: string): void {
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status, detail));
  }
}
