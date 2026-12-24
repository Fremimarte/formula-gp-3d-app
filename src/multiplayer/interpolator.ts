import { LanCarStatePacket, LanInterpolatedState } from './protocol';

interface TimedSnapshot {
  recvMs: number;
  packet: LanCarStatePacket;
}

const INTERPOLATION_DELAY_MS = 95;
const MAX_EXTRAPOLATION_MS = 180;
const STALE_TIMEOUT_MS = 2200;
const BUFFER_MAX_SIZE = 8;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Lightweight snapshot buffer and interpolator for remote LAN cars.
 * Produces smooth position/yaw/speed motion between 10-20 Hz packets
 * with bounded dead-reckoning and zero heap churn during sampling.
 */
export class LanStateInterpolator {
  private buffers = new Map<number, TimedSnapshot[]>();
  private outScratch = new Map<number, LanInterpolatedState>();

  push(packet: LanCarStatePacket, recvMs: number = performance.now()): void {
    let buf = this.buffers.get(packet.slot);
    if (!buf) {
      buf = [];
      this.buffers.set(packet.slot, buf);
    }
    const last = buf[buf.length - 1];
    if (last && packet.t < last.packet.t - 500) {
      // Sender restarted clock / reconnected cleanly
      buf.length = 0;
    }
    buf.push({ recvMs, packet });
    if (buf.length > BUFFER_MAX_SIZE) {
      buf.shift();
    }
  }

  removeSlot(slot: number): void {
    this.buffers.delete(slot);
    this.outScratch.delete(slot);
  }

  clear(): void {
    this.buffers.clear();
    this.outScratch.clear();
  }

  sample(slot: number, nowMs: number = performance.now()): LanInterpolatedState | null {
    const buf = this.buffers.get(slot);
    if (!buf || buf.length === 0) return null;

    let out = this.outScratch.get(slot);
    if (!out) {
      out = {
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        speed: 0,
        gear: 1,
        compound: 'soft',
        stale: false,
      };
      this.outScratch.set(slot, out);
    }

    const latest = buf[buf.length - 1];
    const ageMs = nowMs - latest.recvMs;
    if (ageMs > STALE_TIMEOUT_MS) {
      out.x = latest.packet.x;
      out.y = latest.packet.y;
      out.z = latest.packet.z;
      out.yaw = latest.packet.yaw;
      out.speed = 0;
      out.gear = latest.packet.gear;
      out.compound = latest.packet.compound;
      out.stale = true;
      return out;
    }

    const renderMs = nowMs - INTERPOLATION_DELAY_MS;

    // Interpolate between two surrounding snapshots when available
    if (buf.length >= 2) {
      for (let i = buf.length - 2; i >= 0; i--) {
        const a = buf[i];
        const b = buf[i + 1];
        if (a.recvMs <= renderMs && renderMs <= b.recvMs) {
          const span = Math.max(1, b.recvMs - a.recvMs);
          const alpha = Math.max(0, Math.min(1, (renderMs - a.recvMs) / span));
          out.x = a.packet.x + (b.packet.x - a.packet.x) * alpha;
          out.y = a.packet.y + (b.packet.y - a.packet.y) * alpha;
          out.z = a.packet.z + (b.packet.z - a.packet.z) * alpha;
          out.yaw = lerpAngle(a.packet.yaw, b.packet.yaw, alpha);
          out.speed = a.packet.speed + (b.packet.speed - a.packet.speed) * alpha;
          out.gear = b.packet.gear;
          out.compound = b.packet.compound;
          out.stale = false;
          return out;
        }
      }
    }

    // Short bounded dead-reckoning past latest packet if jitter exceeds interpolation delay
    const extrapSec = Math.max(0, Math.min(MAX_EXTRAPOLATION_MS, renderMs - latest.recvMs)) / 1000;
    const vx = Math.sin(latest.packet.yaw) * latest.packet.speed;
    const vz = Math.cos(latest.packet.yaw) * latest.packet.speed;
    out.x = latest.packet.x + vx * extrapSec;
    out.y = latest.packet.y;
    out.z = latest.packet.z + vz * extrapSec;
    out.yaw = latest.packet.yaw;
    out.speed = latest.packet.speed;
    out.gear = latest.packet.gear;
    out.compound = latest.packet.compound;
    out.stale = false;
    return out;
  }
}
