import * as THREE from 'three';
import { DEFAULT_TEAMS } from '../data/teams';
import { CircuitId } from '../types/game';
import {
  createAbuDhabiRunoffTexture,
  createAsphaltTexture,
  createCurbTexture,
  createDoubleCurbTexture,
  createPaulRicardRunoffTexture,
  CurbColorScheme,
} from './rendererUtils';
import {
  CIRCUIT_SPONSORS,
  createSponsorTexture,
  getCircuitWallSponsor,
  SponsorBrand,
} from './sponsors';

export interface TrackSample {
  index: number;
  t: number; // 0..1 normalized progress
  distance: number; // meters from start line
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number; // signed curvature (+ right turn, - left turn)
  drsZone: number; // 0 = none, 1..3 = DRS zone
  bankAngle: number; // radians (+ raises left/-right edge, - raises right/+right edge)
}

export interface MinimapPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface ProjectPointResult {
  sampleIndex: number;
  t: number;
  distance: number;
  lateralOffset: number;
  groundY: number;
  bankAngle: number;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  closestPoint: THREE.Vector3;
}

export interface LateralBoundsResult {
  minLat: number;
  maxLat: number;
}

export interface BuiltTrack {
  circuitId: CircuitId;
  pitSide: -1 | 1;
  sectorGates: {
    s1: [number, number];
    s2: [number, number];
    s3: [number, number];
  };
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  halfWidth: number;
  wallOffset: number;
  racingOffsets: number[];
  minimapPath: MinimapPoint[];
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  startLightsBulbs: THREE.MeshStandardMaterial[];
  racingLineGroup: THREE.Group;
  setRacingLineVisible: (visible: boolean) => void;
  setWetness: (wetness: number) => void;
  updateEnvironment: (dt: number) => void;
  worldToMinimap: (x: number, z: number) => { x: number; y: number };
  worldToMinimapInto: (x: number, z: number, out: MinimapPoint) => MinimapPoint;
  hasPitExitTunnel?: boolean;
  getPitTunnelFloorOffsetY?: (p: number) => number;
  isOnPitSurface: (t: number, lateralOffset: number, inPitTunnel?: boolean) => boolean;
  getLateralBounds: (
    t: number,
    lateralOffset: number,
    allowPitLane?: boolean,
    inPitTunnel?: boolean
  ) => LateralBoundsResult;
  getLateralBoundsInto: (
    t: number,
    lateralOffset: number,
    allowPitLane: boolean,
    out: LateralBoundsResult,
    inPitTunnel?: boolean
  ) => LateralBoundsResult;
  pitBoxes: Array<{ p: number; x: number; y: number; z: number; yaw: number }>;
  pitLimiterStartP: number;
  pitLimiterEndP: number;
  setActivePitTeam: (teamIndex: number, teamColorHex?: string) => void;
  projectPoint: (pos: THREE.Vector3, hintIndex?: number) => ProjectPointResult;
  projectPointInto: (
    pos: THREE.Vector3,
    hintIndex: number | undefined,
    out: ProjectPointResult
  ) => ProjectPointResult;
  resetDynamicState?: () => void;
  dispose: () => void;
}

export const TRACK_LIGHTING = {
  hemiSkyHex: 0xd8ebff,
  hemiGroundHex: 0x0b1f0e,
  hemiIntensity: 0.62,
  sunColorHex: 0xfff8eb,
  sunIntensity: 2.05,
  sunOffset: [128, 134, 92] as const,
  fogHex: 0x8bc4f4,
  fogDensity: 0.00072,
};

const WALL_COLOR_GREEN = 0x15803d;
const WALL_COLOR_YELLOW = 0xeab308;
const WALL_COLOR_BLUE = 0x1d4ed8;
const WALL_COLOR_RED = 0xdc2626;
const WALL_COLOR_WHITE = 0xe2e8f0;
const WALL_COLOR_DARK = 0x111827;

const cornerFlare = (
  t: number,
  tStart: number,
  tPeak0: number,
  tPeak1: number,
  tEnd: number,
  extraWidth: number
): number => {
  if (t < tStart || t > tEnd) return 0;
  if (t < tPeak0) return extraWidth * THREE.MathUtils.smoothstep(t, tStart, tPeak0);
  if (t <= tPeak1) return extraWidth;
  return extraWidth * (1 - THREE.MathUtils.smoothstep(t, tPeak1, tEnd));
};

const UNIFIED_GRANDSTAND_WHITE = 0xdde3ea;

interface GrandstandConfig {
  tFrac: number;
  lateralDist: number;
  length: number;
  doubleDeck: boolean;
  roofless?: boolean;
  accentHex: number;
  seatHex: number;
}

interface OuterCornerZone {
  tStart: number;
  tEnd: number;
  side: -1 | 1;
}

interface BrakingZoneConfig {
  markers: [number, number, number];
  side: -1 | 1;
}

interface CircuitDefinition {
  id: CircuitId;
  targetLengthM: number;
  pitSide: -1 | 1; // -1 = left of track (Interlagos), +1 = right of track (Austria)
  curbScheme: CurbColorScheme;
  pitWallAccentHex: number;
  halfWidth?: number;
  wallOffset?: number;
  urbanMode?: boolean;
  desertMode?: boolean;
  nightMode?: boolean;
  mediterraneanMode?: boolean;
  coastalDuneMode?: boolean;
  tunnelSpan?: [number, number];
  observationTower?: [number, number];
  bridgeDeckSpan?: [number, number];
  ferrisWheel?: [number, number];
  controlPoints: [number, number, number][];
  getDrsZone: (t: number) => number;
  getBankAngle?: (t: number) => number;
  sectorGates: {
    s1: [number, number];
    s2: [number, number];
    s3: [number, number];
  };
  getLeftWallBaseOffset: (t: number, p: number) => number;
  getRightWallBaseOffset: (p: number, t: number) => number;
  getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => number;
  leftCurbRuns: Array<[number, number]>;
  rightCurbRuns: Array<[number, number]>;
  outerCornerZones: OuterCornerZone[];
  runoffZones?: OuterCornerZone[];
  secondBridgeT: number;
  grandstands: GrandstandConfig[];
  fenceZones: Array<[number, number, -1 | 1]>;
  brakingMarkers: BrakingZoneConfig[];
}

// 1. Austria — Red Bull Ring (Clockwise 10-Turn Alpine Layout, 4,318 m, Right-Side Pit Lane)
const AUSTRIA_CONTROL_POINTS: [number, number, number][] = [
  [-210, 15.8, 35],   // 0: Start/Finish on uphill Pit Straight heading North (-Z)
  [-210, 19.5, -105], // 1: Braking zone for Turn 1
  [-210, 22.8, -195], // 2: Turn 1 turn-in
  [-188, 25.5, -252], // 3: Turn 1 Niki Lauda Kurve apex (RIGHT)
  [-110, 29.2, -285], // 4: Turn 1 exit onto uphill DRS straight
  [55, 36.2, -338],   // 5: Mid uphill straight (T2 slight kink)
  [225, 43.2, -396],  // 6: Heavy uphill braking for Turn 3 (Remus)
  [310, 45.0, -388],  // 7: Turn 3 Remus entry
  [322, 42.2, -312],  // 8: Turn 3 Remus apex (sharp RIGHT hairpin, highest elevation)
  [258, 34.0, -214],  // 9: Turn 3 exit downhill DRS straight
  [208, 25.0, -96],   // 10: Downhill DRS straight toward Turn 4
  [176, 17.2, 26],    // 11: Braking zone for Turn 4 (Rauch)
  [154, 13.6, 108],   // 12: Turn 4 Rauch apex (RIGHT)
  [74, 12.6, 124],    // 13: Turn 4 exit heading West
  [-28, 13.4, 134],   // 14: Approach to Turn 5 (LEFT)
  [-68, 15.0, 198],   // 15: Turn 5/6 (Würth) apex (LEFT)
  [-24, 16.6, 262],   // 16: Turn 6 exit heading East
  [66, 17.6, 276],    // 17: Approach to Turn 7/8 (Rindt)
  [136, 18.0, 296],   // 18: Turn 7/8 entry
  [124, 16.4, 362],   // 19: Turn 8 (Rindt) apex (RIGHT)
  [26, 14.5, 376],    // 20: Short chute toward Turn 9
  [-110, 12.6, 368],  // 21: Turn 9 (Red Bull Mobile) entry (RIGHT)
  [-195, 11.8, 326],  // 22: Turn 10 apex onto Pit Straight
  [-210, 12.4, 215],  // 23: Pit Straight entry (straightens cleanly along x=-210)
];

// 2. Brazil — Interlagos (Counter-Clockwise 15-Turn Paulista Layout, 4,309 m, Left-Side Pit Lane)
const INTERLAGOS_CONTROL_POINTS: [number, number, number][] = [
  [242, 24.8, 55],   // Start/Finish line on uphill Pit Straight (Reta dos Boxes)
  [228, 28.0, -95],  // Mid Pit Straight climbing toward crest
  [208, 29.0, -205], // Crest & heavy braking for Turn 1 (S do Senna)
  [178, 25.5, -278], // Turn 1 entry (steep downhill plunge starts)
  [112, 19.4, -315], // Turn 1 apex (sharp downhill LEFT)
  [54, 14.2, -284],  // Turn 2 flick (RIGHT of the S)
  [-18, 10.6, -300], // S do Senna exit diving into Curva do Sol
  [-128, 7.8, -342], // Turn 3 Curva do Sol entry (wide sweeping LEFT)
  [-260, 6.2, -305], // Curva do Sol mid-apex
  [-348, 5.6, -202], // Curva do Sol exit onto Reta Oposta
  [-396, 4.6, -12],  // Reta Oposta mid (DRS Zone 1)
  [-435, 3.4, 175],  // Reta Oposta braking for Descida do Lago
  [-410, 2.4, 288],  // Turn 4 Descida do Lago apex (LEFT)
  [-315, 2.2, 312],  // Turn 4/5 exit (lowest point near lake)
  [-222, 4.8, 205],  // Turn 5 fast uphill chute climbing NNE
  [-165, 7.6, 70],   // Approach to Ferradura
  [-125, 9.6, -25],  // Turn 6 Ferradura entry (RIGHT)
  [-25, 10.6, -58],  // Turn 6/7 Ferradura mid-apex (sweeping RIGHT)
  [45, 10.2, 8],     // Turn 7 exit heading South
  [42, 9.6, 100],    // Turn 8 Laranjinha (sweeping RIGHT)
  [-28, 9.2, 128],   // Laranjinha exit heading West
  [-116, 8.6, 148],  // Turn 9 Pinheirinho entry (LEFT)
  [-122, 8.2, 196],  // Pinheirinho apex
  [-52, 7.8, 224],   // Short chute toward Bico de Pato
  [18, 7.4, 240],    // Turn 10 Bico de Pato entry
  [54, 7.0, 272],    // Bico de Pato hairpin apex (RIGHT)
  [44, 6.7, 316],    // Bico de Pato exit
  [-10, 6.2, 344],   // Approach to Mergulho
  [-105, 5.0, 368],  // Turn 11 Mergulho fast dip (LEFT)
  [-108, 4.2, 430],  // Mergulho exit into Junção
  [-10, 4.6, 456],   // Turn 12 Junção entry
  [98, 7.2, 436],    // Turn 12 Junção apex (LEFT uphill launch)
  [205, 12.6, 355],  // Turn 13-15 Subida dos Boxes long uphill sweep
  [246, 19.2, 232],  // Arquibancadas / Pit Entry climb onto Reta dos Boxes
];

// 3. Hungary — Hungaroring (Clockwise 14-Turn Technical Layout, 4,381 m, Right-Side Pit Lane)
const HUNGARORING_CONTROL_POINTS: [number, number, number][] = [
  [-235, 16.0, -15],   // 0: Start/Finish heading North (-Z) on downhill Pit Straight
  [-235, 13.0, -135],  // 1: Mid Pit Straight descending
  [-235, 10.0, -240],  // 2: End of pit exit & heavy downhill braking for Turn 1
  [-222, 8.2, -306],   // 3: Turn 1 entry
  [-184, 7.2, -332],   // 4: Turn 1 sharp RIGHT hairpin apex
  [-136, 7.6, -286],   // 5: Turn 1 exit heading SE
  [-64, 7.2, -214],    // 6: T1->T2 downhill straight (DRS Zone 2)
  [-2, 6.2, -150],     // 7: Turn 2 braking downhill
  [68, 5.4, -138],     // 8: Turn 2 wide sweeping LEFT apex
  [124, 7.4, -192],    // 9: Turn 2 exit climbing
  [184, 11.4, -234],   // 10: Turn 3 fast RIGHT kink climbing
  [256, 16.8, -232],   // 11: Uphill approach to Turn 4
  [318, 22.8, -266],   // 12: Turn 4 blind crest fast LEFT
  [334, 27.6, -338],   // 13: Turn 4 exit heading North
  [386, 31.2, -376],   // 14: Turn 5 Mansell sweeping RIGHT entry
  [444, 32.8, -336],   // 15: Turn 5 apex
  [430, 33.2, -260],   // 16: Approach to Turn 6/7 chicane
  [382, 32.4, -208],   // 17: Turn 6 RIGHT entry
  [334, 30.8, -176],   // 18: Turn 7 LEFT flip
  [334, 28.4, -100],   // 19: Turn 7 exit heading South
  [298, 25.4, -36],    // 20: Turn 8 LEFT bend
  [244, 22.4, -8],     // 21: Turn 9 RIGHT bend
  [208, 19.2, 52],     // 22: Turn 10 fast LEFT kink
  [174, 16.4, 120],    // 23: Turn 11 sweeping RIGHT
  [112, 14.4, 168],    // 24: Descending valley chute toward Turn 12
  [52, 13.0, 210],     // 25: Approach to Turn 12
  [20, 12.6, 268],     // 26: Turn 12 bend heading SSW
  [-32, 13.4, 314],    // 27: Turn 13 first long sweeping RIGHT entry
  [-102, 14.8, 332],   // 28: Turn 13 mid-sweep apex -> short link
  [-158, 16.0, 336],   // 29: Turn 14 second long final sweeping RIGHT entry
  [-214, 17.2, 306],   // 30: Turn 14 final sweep apex -> aligning North
  [-235, 17.6, 240],   // 31: Pit entry straight along x=-235
  [-235, 17.4, 125],   // 32: Straight Pit Straight approach
];

// 4. Belgium — Spa-Francorchamps (Clockwise 19-Turn Ardennes Layout, 7,004 m, Right-Side Pit Lane)
const SPA_CONTROL_POINTS: [number, number, number][] = [
  [-380, 22.0, -105],  // 0: Start/Finish heading North (-Z) on Pit Straight
  [-380, 22.2, -260],  // 1: Mid Pit Straight
  [-380, 22.4, -415],  // 2: End of pit exit & heavy braking for La Source
  [-372, 22.4, -490],  // 3: La Source turn-in
  [-315, 21.6, -525],  // 4: La Source hairpin apex (sharp RIGHT)
  [-258, 17.5, -462],  // 5: La Source exit plunging steeply downhill
  [-195, 11.5, -358],  // 6: Steep downhill chute toward Eau Rouge
  [-135, 7.6, -266],   // 7: Eau Rouge valley dip (LEFT compression)
  [-65, 11.5, -240],   // 8: Eau Rouge -> Raidillon steep uphill climb (RIGHT)
  [10, 21.5, -240],    // 9: Raidillon uphill sweep
  [78, 32.5, -216],    // 10: Raidillon blind crest
  [145, 37.5, -236],   // 11: Raidillon exit LEFT onto Kemmel Straight
  [280, 41.2, -288],   // 12: Kemmel Straight mid (DRS Zone 2, uphill)
  [418, 44.2, -340],   // 13: Kemmel crest heavy braking for Les Combes
  [505, 44.0, -336],   // 14: Les Combes RIGHT entry
  [552, 42.4, -286],   // 15: Les Combes LEFT flick
  [615, 40.2, -272],   // 16: Malmedy RIGHT exit
  [655, 36.6, -204],   // 17: Approach to Rivage/Bruxelles
  [625, 32.6, -130],   // 18: Bruxelles 180° downhill sweeping RIGHT apex
  [538, 29.8, -112],   // 19: Bruxelles exit toward Speaker's Corner
  [468, 26.2, -57],    // 20: Speaker's Corner LEFT kink downhill
  [432, 21.2, 33],     // 21: Pouhon high-speed double-apex LEFT entry
  [485, 17.2, 126],    // 22: Pouhon mid-sweep
  [575, 15.0, 158],    // 23: Pouhon exit heading East-SE
  [648, 13.4, 193],    // 24: Fagnes RIGHT entry
  [640, 12.4, 258],    // 25: Campus LEFT flick
  [674, 11.8, 323],    // 26: Stavelot sweeping RIGHT entry
  [615, 12.2, 390],    // 27: Stavelot exit heading WSW
  [475, 13.8, 403],    // 28: Paul Frère full-throttle back run
  [295, 15.6, 392],    // 29: Approach toward Blanchimont
  [125, 17.4, 388],    // 30: Blanchimont fast LEFT curve entry
  [-30, 19.2, 452],    // 31: Blanchimont fast LEFT exit heading WNW
  [-185, 20.6, 496],   // 32: Heavy braking for Bus Stop Chicane
  [-325, 21.2, 492],   // 33: Bus Stop entry
  [-406, 21.6, 434],   // 34: Bus Stop RIGHT apex
  [-372, 21.8, 368],   // 35: Bus Stop LEFT flick aligning onto Pit Straight
  [-380, 22.0, 305],   // 36: Bus Stop exit straight along x=-380
  [-380, 22.0, 120],   // 37: Pit lane entry straight
];

// 5. Monaco — Circuit de Monaco (Clockwise 18-Turn Monte Carlo Street Circuit, 3,337 m, Right-Side Pit Lane)
const MONACO_CONTROL_POINTS: [number, number, number][] = [
  [-210, 6.8, 30],   // 0: Start/Finish heading North (-Z) on Pit Straight
  [-210, 6.8, -58],  // 1: Mid Pit Straight
  [-210, 7.0, -145], // 2: End of Pit Exit & heavy braking for Sainte Dévote
  [-204, 7.4, -195], // 3: Sainte Dévote turn-in
  [-176, 8.6, -214], // 4: Sainte Dévote apex (tight RIGHT)
  [-150, 12.0, -182],// 5: Beau Rivage uphill straight climbing toward Massenet
  [-116, 19.6, -124],// 6: Upper Beau Rivage climb
  [-74, 27.6, -78],  // 7: Massenet fast LEFT sweep entry
  [-14, 32.4, -68],  // 8: Massenet -> Casino Square crest
  [46, 33.4, -84],   // 9: Casino Square RIGHT entry
  [82, 31.6, -54],   // 10: Casino downhill exit toward Mirabeau
  [80, 28.0, 2],     // 11: Mirabeau Haute braking
  [96, 25.0, 44],    // 12: Mirabeau Haute apex (tight RIGHT)
  [146, 20.8, 42],   // 13: Steep downhill drop toward Fairmont Hairpin
  [184, 17.2, 58],   // 14: Fairmont / Loews Hairpin slow 180° LEFT entry
  [172, 16.0, 96],   // 15: Fairmont Hairpin apex (LEFT)
  [124, 13.6, 86],   // 16: Fairmont exit toward Mirabeau Bas
  [86, 11.4, 112],   // 17: Mirabeau Bas RIGHT kink
  [80, 8.6, 166],    // 18: Portier approach downhill
  [114, 6.8, 214],   // 19: Portier RIGHT sweeping entry into Tunnel
  [182, 6.6, 224],   // 20: Tunnel entry (covered illuminated tunnel)
  [272, 6.5, 254],   // 21: Tunnel mid-sweep (gentle RIGHT)
  [338, 6.4, 316],   // 22: Tunnel exit bursting into sunlight
  [350, 6.3, 398],   // 23: Fast braking straight toward Nouvelle Chicane
  [324, 6.2, 456],   // 24: Nouvelle Chicane LEFT entry
  [276, 6.1, 444],   // 25: Nouvelle Chicane RIGHT exit
  [200, 6.0, 434],   // 26: Harbor Quay fast chute toward Tabac
  [112, 6.0, 424],   // 27: Tabac fast LEFT apex
  [44, 6.1, 376],    // 28: Swimming Pool fast S-entry (LEFT/RIGHT)
  [-32, 6.2, 332],   // 29: Swimming Pool second fast chicane (RIGHT/LEFT)
  [-116, 6.2, 314],  // 30: Harbor quay approach toward La Rascasse
  [-184, 6.3, 306],  // 31: La Rascasse hairpin RIGHT apex
  [-210, 6.5, 252],  // 32: Anthony Noghès RIGHT onto Pit Straight
  [-210, 6.7, 145],  // 33: Pit Lane entry straight along x=-210
];

// 6. USA — Austin / Circuit of the Americas (Counter-Clockwise 20-Turn Texas Layout, 5,513 m, Left-Side Pit Lane)
const AUSTIN_CONTROL_POINTS: [number, number, number][] = [
  [310, 15.0, 20],   // 0: Start/Finish heading North (-Z) on uphill Pit Straight
  [310, 23.0, -90],  // 1: Mid Pit Straight uphill
  [310, 35.5, -205], // 2: Steep uphill ramp toward T1 summit
  [308, 45.2, -294], // 3: T1 braking zone crest
  [268, 47.4, -342], // 4: T1 Big Red slow LEFT hairpin apex at summit (47.4m)
  [216, 37.5, -288], // 5: T1 exit plunging downhill into Esses
  [168, 27.5, -236], // 6: T2 fast RIGHT sweeper
  [118, 21.0, -242], // 7: T3 Esses LEFT flick
  [60,  17.2, -288], // 8: T4 Esses RIGHT sweep
  [-8,  15.2, -268], // 9: T5 Esses LEFT bend
  [-64, 14.0, -316], // 10: T6 Esses RIGHT bend
  [-130, 13.4, -332],// 11: T7 LEFT bend
  [-188, 13.0, -290],// 12: T8 RIGHT bend
  [-254, 12.6, -298],// 13: T9 fast LEFT sweep
  [-338, 12.4, -338],// 14: T10 crest kink
  [-434, 12.2, -332],// 15: T11 braking zone
  [-472, 12.0, -292],// 16: T11 slow LEFT hairpin apex
  [-436, 12.2, -238],// 17: T11 exit aligning onto Long Back Straight
  [-356, 13.0, -84], // 18: Long Back Straight early (DRS Zone 2)
  [-276, 14.0, 72],  // 19: Long Back Straight mid
  [-196, 15.0, 228], // 20: Long Back Straight heavy braking
  [-158, 15.4, 304], // 21: T12 braking
  [-120, 15.6, 344], // 22: T12 heavy LEFT hairpin apex
  [-66,  15.6, 318], // 23: T12 exit -> T13 RIGHT stadium bend
  [-24,  15.5, 260], // 24: T13 LEFT stadium hairpin
  [-46,  15.2, 200], // 25: T14 RIGHT stadium bend
  [-8,   14.8, 158], // 26: T15 Stadium exit toward Carousel
  [70,   14.2, 148], // 27: T16 long multi-apex RIGHT Carousel entry
  [148,  13.4, 180], // 28: T17 Carousel mid-apex RIGHT
  [180,  12.6, 250], // 29: T18 Carousel exit sweeping South
  [172,  12.0, 342], // 30: Approach to T19
  [212,  11.6, 416], // 31: T19 crisp LEFT corner
  [288,  11.4, 418], // 32: T20 final LEFT corner aligning straight North
  [310,  11.5, 368], // 33: Straight entry onto Pit Straight along x=310
  [310,  12.2, 255], // 34: Straight Pit Entry approach along x=310
  [310,  13.2, 138], // 35: Pit Lane straight along x=310
];

// 7. Italy — Monza (Clockwise 11-Turn Temple of Speed Layout, 5,793 m, Right-Side Pit Lane)
const MONZA_CONTROL_POINTS: [number, number, number][] = [
  [-260, 14.0, 20],   // 0: Start/Finish heading North (-Z) on Rettifilo Centrale (Pit Straight)
  [-260, 14.2, -125], // 1: Mid Pit Straight
  [-260, 14.4, -270], // 2: End of Pit Exit / Rettifilo flat-out (DRS Zone 1)
  [-260, 14.6, -400], // 3: Braking zone for Prima Variante
  [-254, 14.8, -455], // 4: Prima Variante T1 turn-in
  [-226, 14.8, -466], // 5: Prima Variante T1 RIGHT apex
  [-216, 14.7, -500], // 6: Prima Variante T2 LEFT apex
  [-188, 14.4, -534], // 7: Curva Grande entry (wide sweeping RIGHT)
  [-116, 13.8, -572], // 8: Curva Grande mid-sweep RIGHT
  [-24,  13.2, -580], // 9: Curva Grande exit straight toward Roggia
  [82,   12.8, -554], // 10: Connecting chute toward Roggia
  [160,  12.4, -526], // 11: Braking for Variante della Roggia
  [202,  12.4, -504], // 12: Roggia T4 LEFT apex
  [234,  12.4, -528], // 13: Roggia T5 RIGHT apex
  [284,  12.6, -530], // 14: Exit Roggia -> Approach Lesmo 1
  [346,  13.0, -514], // 15: Lesmo 1 braking
  [382,  13.4, -470], // 16: Lesmo 1 RIGHT apex
  [382,  13.4, -406], // 17: Short chute between Lesmo 1 & Lesmo 2
  [384,  13.0, -342], // 18: Lesmo 2 entry
  [354,  12.4, -278], // 19: Lesmo 2 RIGHT apex onto Serraglio
  [284,  11.6, -148], // 20: Serraglio back straight early (DRS Zone 2)
  [214,  11.2, -16],  // 21: Serraglio mid
  [150,  11.0, 108],  // 22: Serraglio braking for Ascari
  [120,  11.0, 165],  // 23: Ascari T8 LEFT entry apex
  [148,  11.2, 212],  // 24: Ascari T9 RIGHT middle apex
  [126,  11.4, 260],  // 25: Ascari T10 LEFT exit apex
  [142,  11.7, 336],  // 26: Back Straight toward Parabolica (early)
  [146,  12.1, 418],  // 27: Back Straight toward Parabolica (mid)
  [112,  12.5, 476],  // 28: Parabolica braking / turn-in RIGHT
  [-20,  13.0, 504],  // 29: Parabolica mid-apex RIGHT
  [-184, 13.2, 474],  // 30: Parabolica wide sweeping exit RIGHT
  [-256, 13.4, 396],  // 31: Parabolica exit aligning North onto x=-260
  [-260, 13.6, 295],  // 32: Straight exit along x=-260
  [-260, 13.8, 165],  // 33: Straight Pit Entry approach along x=-260
];

// 8. Japan — Suzuka (Figure-8 Clockwise 18-Turn Technical Layout, 5,807 m, Right-Side Pit Lane)
const SUZUKA_CONTROL_POINTS: [number, number, number][] = [
  [270, 14.0, -615],   // 0: Start/Finish on Pit Straight heading North (-Z)
  [270, 14.0, -825],   // 1: Mid Pit Straight (past pit exit)
  [270, 14.4, -1065],  // 2: End of Pit Straight / T1 braking
  [305, 15.4, -1165],  // 3: T1 entry
  [410, 16.6, -1175],  // 4: T1/T2 First Curve apex (RIGHT)
  [485, 17.8, -1080],  // 5: T2 exit into Esses
  [505, 19.0, -965],   // 6: T3 Esses (LEFT)
  [575, 20.2, -920],   // 7: T4 Esses (RIGHT)
  [585, 21.4, -815],   // 8: T5 Esses (LEFT)
  [655, 22.6, -760],   // 9: T6 Esses (RIGHT)
  [690, 23.6, -650],   // 10: T7 Dunlop entry (LEFT)
  [770, 23.2, -565],   // 11: T7 Dunlop exit (ESE)
  [855, 21.2, -505],   // 12: T8 Degner 1 (RIGHT)
  [860, 18.4, -390],   // 13: Degner 1->2
  [820, 15.2, -265],   // 14: T9 Degner 2 apex (RIGHT)
  [725, 13.4, -145],   // 15: Degner 2 exit curving smoothly South
  [635, 12.6, 25],     // 16: East chute
  [500, 11.4, 240],    // 17: South-East bend
  [265, 10.4, 385],    // 18: Approach toward Underpass
  [90,  10.0, 395],    // 19: Curve into Underpass (NNW)
  [0,   10.0, 310],    // 20: Crossover Underpass (y = 10.0 m)
  [-75, 10.0, 210],    // 21: Underpass exit (NNW)
  [-155, 10.6, 125],   // 22: T10 LEFT kink
  [-275, 11.4, 95],    // 23: T11 Hairpin entry
  [-314, 12.2, 26],    // 24: T11 Hairpin apex (RIGHT)
  [-215, 13.4, -22],   // 25: Hairpin exit
  [-155, 14.6, -155],  // 26: T12 200R entry (LEFT)
  [-285, 15.8, -255],  // 27: 200R apex
  [-455, 16.6, -190],  // 28: 200R exit
  [-565, 17.0, -10],   // 29: West back chute
  [-585, 17.2, 210],   // 30: Spoon approach
  [-560, 17.6, 395],   // 31: T13 Spoon entry (LEFT)
  [-420, 18.2, 475],   // 32: T14 Spoon apex (LEFT)
  [-245, 19.6, 430],   // 33: Back Straight ramp up
  [-115, 21.4, 368],   // 34: Overpass approach
  [0,    22.0, 310],   // 35: Crossover Overpass Bridge (y = 22.0 m)
  [120,  21.0, 250],   // 36: Bridge exit descending smoothly
  [208,  18.2, 204],   // 37: T15 130R entry (LEFT)
  [244,  15.8, 152],   // 38: 130R apex/exit heading N
  [248,  14.8, 105],   // 39: 130R->Casio straight braking
  [284,  14.4, 72],    // 40: T16 Casio RIGHT apex
  [272,  14.0, 30],    // 41: T17 Casio LEFT exit onto Pit Straight
  [270,  14.0, -35],   // 42: Straightening onto Pit Straight
  [270,  14.0, -325],  // 43: Pit Entry straight lead-in
];

// 9. Great Britain — Silverstone (Clockwise 18-Turn Fast Airfield GP Layout, 5,891 m, Right-Side Pit Lane)
const SILVERSTONE_CONTROL_POINTS: [number, number, number][] = [
  [-260, 14.0, -25],   // 0: Start/Finish on Hamilton Pit Straight heading North (-Z)
  [-260, 14.0, -295],  // 1: Mid Hamilton Pit Straight (past pit exit)
  [-260, 14.0, -545],  // 2: End of Pit Straight
  [-260, 14.0, -640],  // 3: Abbey approach
  [-218, 14.0, -760],  // 4: T1 Abbey (fast RIGHT)
  [-202, 13.8, -875],  // 5: T2 Farm (fast LEFT)
  [-204, 13.5, -985],  // 6: Village braking
  [-168, 13.3, -1050], // 7: T3 Village entry (RIGHT)
  [-108, 13.1, -1040], // 8: T3 Village exit (RIGHT)
  [-72,  12.9, -960],  // 9: Village -> The Loop
  [-12,  12.6, -915],  // 10: T4 The Loop (LEFT hairpin)
  [42,   12.5, -955],  // 11: Loop exit -> T5 Aintree (LEFT)
  [78,   12.3, -1050], // 12: Aintree onto Wellington Straight
  [158,  12.2, -1215], // 13: Wellington Straight mid (DRS Zone 1)
  [242,  12.2, -1385], // 14: Wellington Straight braking for Brooklands
  [258,  12.2, -1485], // 15: T6 Brooklands turn-in (LEFT)
  [224,  12.4, -1580], // 16: Brooklands apex (LEFT)
  [264,  12.6, -1660], // 17: Luffield entry (RIGHT)
  [364,  12.8, -1665], // 18: T7 Luffield apex (RIGHT)
  [458,  13.0, -1605], // 19: T8 Woodcote (fast RIGHT)
  [575,  13.4, -1520], // 20: National Pit Straight
  [695,  13.8, -1435], // 21: Copse approach
  [780,  14.2, -1350], // 22: T9 Copse (ultra-fast RIGHT)
  [818,  14.4, -1215], // 23: Copse exit -> Maggotts
  [868,  14.6, -1105], // 24: T10 Maggotts (LEFT)
  [848,  14.6, -965],  // 25: T11 Maggotts/Becketts (RIGHT)
  [892,  14.4, -830],  // 26: T12 Becketts (LEFT)
  [844,  14.2, -695],  // 27: T13 Becketts (RIGHT)
  [805,  14.0, -560],  // 28: T14 Chapel (LEFT) onto Hangar Straight
  [665,  13.6, -340],  // 29: Hangar Straight early (DRS Zone 2)
  [505,  13.2, -90],   // 30: Hangar Straight mid (DRS Zone 2)
  [345,  13.0, 165],   // 31: Hangar Straight braking for Stowe
  [268,  13.0, 315],   // 32: T15 Stowe (RIGHT)
  [135,  13.2, 385],   // 33: Stowe exit -> Vale
  [15,   13.5, 425],   // 34: Vale approach
  [-45,  13.8, 495],   // 35: T16 Vale (LEFT dip)
  [-70,  14.0, 590],   // 36: T17 Club entry (RIGHT)
  [-155, 14.0, 655],   // 37: T18 Club apex (RIGHT)
  [-245, 14.0, 615],   // 38: T18 Club exit
  [-260, 14.0, 540],   // 39: Hamilton Straight south
  [-260, 14.0, 380],   // 40: Hamilton Straight pre-pit
  [-260, 14.0, 180],   // 41: Hamilton Pit Entry straight (aligned x=-260)
];

// 10. Mexico — Autódromo Hermanos Rodríguez (Clockwise 17-Turn High-Altitude Layout, 4,304 m, Right-Side Pit Lane)
const MEXICO_CONTROL_POINTS: [number, number, number][] = [
  [-280, 11.0, 0],     // 0: Start/Finish line on long Pit Straight heading North (-Z)
  [-280, 11.0, -190],  // 1: Mid Pit Straight (past pit exit)
  [-280, 11.0, -395],  // 2: Pit Straight DRS Zone 1
  [-280, 11.1, -580],  // 3: Heavy braking for Turn 1 (Moisés Solana)
  [-264, 11.2, -650],  // 4: T1 entry
  [-202, 11.3, -682],  // 5: T1 RIGHT apex
  [-132, 11.3, -666],  // 6: T2 LEFT flick
  [-62,  11.3, -700],  // 7: T3 RIGHT apex onto second straight
  [25,   11.2, -688],  // 8: T3 exit heading ESE
  [195,  11.1, -628],  // 9: T3->T4 Second Straight mid (DRS Zone 2)
  [365,  11.0, -568],  // 10: T3->T4 Straight heavy braking for T4
  [445,  11.1, -540],  // 11: T4 braking/entry
  [505,  11.2, -578],  // 12: T4 LEFT apex heading NNE
  [500,  11.3, -652],  // 13: T5 sweeping LEFT heading North
  [562,  11.3, -692],  // 14: T6 RIGHT outer technical hairpin apex
  [638,  11.3, -630],  // 15: T6 exit turning South-East
  [662,  11.3, -525],  // 16: Chute toward Sector 2 Esses
  [642,  11.3, -410],  // 17: T7 Esses entry
  [582,  11.4, -305],  // 18: T7 RIGHT fast sweeper
  [650,  11.4, -200],  // 19: T8 LEFT fast apex
  [580,  11.4, -95],   // 20: T9 RIGHT fast apex
  [645,  11.4, 10],    // 21: T10 LEFT fast apex
  [575,  11.3, 118],   // 22: T11 RIGHT exit heading South-West
  [505,  11.2, 225],   // 23: Heavy braking toward Zona del Estadio (T12)
  [464,  11.2, 298],   // 24: T12 RIGHT Stadium entrance
  [392,  11.1, 302],   // 25: Stadium Westward entry chute
  [320,  11.1, 306],   // 26: Zona del Estadio entry (twin grandstands)
  [252,  11.1, 338],   // 27: T13-T14 tight LEFT curve inside Foro Sol
  [238,  11.1, 412],   // 28: Mid-Stadium S-inflection (twin grandstands)
  [172,  11.1, 448],   // 29: T15 RIGHT Stadium exit
  [72,   11.0, 442],   // 30: Stadium exit toward Peraltada
  [-90,  11.0, 445],   // 31: T16 Peraltada entry fast sweep
  [-210, 11.0, 418],   // 32: T17 Peraltada sweeping RIGHT apex
  [-274, 11.0, 345],   // 33: Peraltada exit aligning North onto x=-280
  [-280, 11.0, 240],   // 34: Pit Entry straight aligned x=-280
  [-280, 11.0, 120],   // 35: Main Straight pre-grid aligned x=-280
];

// 11. China — Shanghai International Circuit (Clockwise 16-Turn GP Layout, 5,451 m, Right-Side Pit Lane)
const SHANGHAI_CONTROL_POINTS: [number, number, number][] = [
  [-340, 12.0, -90],   // 0: Start/Finish on wide Main Pit Straight heading North (-Z)
  [-340, 12.0, -300],  // 1: Mid Main Straight (past pit exit)
  [-340, 12.1, -515],  // 2: End of Main Straight (DRS Zone 1) -> T1 Snail entry
  [-322, 12.5, -635],  // 3: T1 initial sweeping right-hand spiral entry
  [-245, 13.3, -740],  // 4: T1 sweeping arc climbing gently North-East
  [-120, 14.2, -778],  // 5: T1 upper crest turning East-South-East
  [0,    14.6, -732],  // 6: T1->T2 continuous tightening spiral curve
  [54,   14.4, -632],  // 7: T2 tightening right arc turning South
  [24,   13.8, -544],  // 8: T2 tight inner apex turning West-South-West
  [-42,  13.2, -522],  // 9: T3 tight LEFT inflection turning South
  [-68,  12.6, -440],  // 10: T3 exit heading South-South-East
  [0,    12.2, -358],  // 11: T4 sweeping LEFT-to-East onto technical link
  [135,  12.0, -320],  // 12: T4->T5 acceleration chute heading East
  [272,  12.2, -278],  // 13: T5 fast RIGHT bend
  [358,  12.6, -192],  // 14: T6 tightening RIGHT apex heading South
  [366,  12.8, -64],   // 15: T6->T7 fast acceleration South
  [430,  13.0, 44],    // 16: T7 high-speed sweeping LEFT turn
  [560,  13.2, 72],    // 17: T7->T8 fast transition heading East
  [686,  13.2, 8],     // 18: T8 high-speed sweeping LEFT-North-East
  [790,  12.8, -88],   // 19: T9 fast RIGHT entry
  [894,  12.4, -72],   // 20: T10 sweeping RIGHT curve heading South-East
  [940,  12.0, 54],    // 21: Chute toward T11-T13 Hairpin
  [924,  11.8, 166],   // 22: Heavy braking for T11-T12 Hairpin
  [856,  11.6, 228],   // 23: T11-T12 tight RIGHT hairpin apex
  [762,  11.6, 210],   // 24: T13 hairpin exit accelerating onto Long Back Straight
  [515,  11.7, 314],   // 25: Ultra-long Back Straight early (DRS Zone 2)
  [245,  11.8, 428],   // 26: Ultra-long Back Straight mid (DRS Zone 2)
  [-25,  11.9, 542],   // 27: Back Straight heavy braking zone for T14
  [-112, 11.9, 580],   // 28: T14 braking entry
  [-172, 11.9, 594],   // 29: T14 slow RIGHT hairpin entry
  [-212, 11.9, 564],   // 30: T14 slow RIGHT apex turning North-West
  [-248, 11.9, 516],   // 31: T15 kink -> T16 closing right corner entry
  [-305, 12.0, 472],   // 32: T16 long sweeping closing right corner
  [-338, 12.0, 392],   // 33: T16 exit aligning cleanly onto x=-340 before pit entry
  [-340, 12.0, 265],   // 34: Pit Entry straight aligned x=-340
  [-340, 12.0, 90],    // 35: Main Straight pre-grid aligned x=-340
];

// 12. Australia — Melbourne / Albert Park (Clockwise 14-Turn Semi-Urban Parkland Layout, 5,278 m, Right-Side Pit Lane)
const MELBOURNE_CONTROL_POINTS: [number, number, number][] = [
  [-300, 10.0, -140],  // 0: Start/Finish on wide Main Pit Straight heading North (-Z)
  [-300, 10.0, -370],  // 1: Mid Main Straight (past pit exit)
  [-300, 10.1, -600],  // 2: End of Main Straight (DRS Zone 1) / T1 braking
  [-300, 10.2, -700],  // 3: T1 entry alignment (keeps straight pure)
  [-264, 10.3, -772],  // 4: T1 Jones fast RIGHT chicane apex
  [-268, 10.4, -848],  // 5: T2 Brabham crisp LEFT exit
  [-264, 10.5, -970],  // 6: Fast Lakeside Drive chute heading North
  [-195, 10.6, -1105], // 7: Approach to T3
  [-70,  10.6, -1165], // 8: T3 medium-fast RIGHT braking apex
  [45,   10.5, -1135], // 9: T4 flowing LEFT bend
  [145,  10.4, -1070], // 10: T5 flowing RIGHT sweep heading East
  [275,  10.3, -1058], // 11: T5->T6 acceleration chute
  [395,  10.3, -1066], // 12: T6 heavy braking entry
  [478,  10.4, -1036], // 13: T6 technical RIGHT apex turning South-East
  [508,  10.4, -955],  // 14: T7 crisp LEFT flick turning East-South-East
  [598,  10.3, -900],  // 15: T7 exit onto Lakeside Sweeper
  [755,  10.2, -795],  // 16: T8 wide Lakeside sweeper turning SE
  [880,  10.2, -640],  // 17: T9 fast chicane entry
  [898,  10.2, -520],  // 18: T9 fast chicane LEFT apex
  [966,  10.2, -438],  // 19: T10 fast chicane RIGHT apex onto Back Straight
  [978,  10.1, -275],  // 20: Fast Lakeside Back Straight early (DRS Zone 2)
  [964,  10.1, -35],   // 21: Fast Lakeside Back Straight mid (DRS Zone 2)
  [948,  10.1, 195],   // 22: Fast Lakeside Back Straight heavy braking
  [940,  10.1, 290],   // 23: T11 braking entry
  [900,  10.2, 344],   // 24: T11 slow RIGHT corner apex turning West
  [818,  10.2, 342],   // 25: T11 exit accelerating West
  [615,  10.2, 405],   // 26: T12 gentle fast sweep heading WSW
  [380,  10.2, 520],   // 27: Fast chute toward final two right corners
  [185,  10.2, 608],   // 28: T13 penultimate RIGHT corner entry
  [68,   10.2, 646],   // 29: T13 penultimate RIGHT corner apex turning WNW
  [-62,  10.1, 616],   // 30: Short straightening link between T13 and T14
  [-210, 10.0, 568],   // 31: T14 final RIGHT corner entry
  [-290, 10.0, 505],   // 32: T14 final RIGHT corner apex aligning North onto x=-300
  [-300, 10.0, 415],   // 33: Exit straight aligned x=-300
  [-300, 10.0, 240],   // 34: Pit Entry straight aligned x=-300
  [-300, 10.0, 50],    // 35: Pre-grid straight aligned x=-300
];

// 13. Bahrain — Sakhir Desert Night GP (Clockwise 15-Turn Floodlit Desert Layout, 5,412 m, Right-Side Pit Lane)
const BAHRAIN_CONTROL_POINTS: [number, number, number][] = [
  [-320, 12.0, -160],  // 0: Start/Finish on Long Main Pit Straight heading North (-Z)
  [-320, 12.0, -410],  // 1: Mid Main Straight (past pit exit)
  [-320, 12.1, -675],  // 2: End of Main Straight (DRS Zone 1) / T1 heavy braking
  [-318, 12.2, -775],  // 3: T1 braking alignment
  [-282, 12.3, -840],  // 4: T1 heavy-braking RIGHT apex turning East
  [-202, 12.3, -848],  // 5: T1->T2 exit link
  [-142, 12.4, -896],  // 6: T2 crisp LEFT flick turning North-East
  [-78,  12.6, -972],  // 7: T3 acceleration chute early (DRS Zone 2)
  [45,   13.0, -1068], // 8: T3->T4 fast chute mid (DRS Zone 2)
  [162,  13.4, -1152], // 9: T4 braking zone
  [252,  13.5, -1180], // 10: T4 wide RIGHT braking apex turning East-South-East
  [345,  13.2, -1126], // 11: T4 exit descending into Desert Esses
  [398,  12.6, -1028], // 12: T5 Esses flowing LEFT
  [468,  12.0, -962],  // 13: T6 Esses flowing RIGHT
  [485,  11.6, -858],  // 14: T7 Esses crisp LEFT
  [558,  11.4, -775],  // 15: Approach to T8 Hairpin
  [652,  11.3, -722],  // 16: T8 braking entry
  [698,  11.2, -628],  // 17: T8 technical RIGHT hairpin apex turning WSW
  [595,  11.3, -568],  // 18: T8 exit accelerating WSW
  [432,  11.6, -598],  // 19: Chute toward T9-T10 complex
  [280,  12.0, -578],  // 20: T9 sweeping LEFT entry
  [185,  12.2, -520],  // 21: T10 tightening LEFT hairpin apex turning South
  [182,  12.0, -420],  // 22: T10 exit aligning onto Back Straight
  [265,  11.6, -240],  // 23: Back Straight early (DRS Zone 3)
  [355,  11.3, -45],   // 24: Back Straight mid (DRS Zone 3)
  [435,  11.2, 120],   // 25: T11 braking approach
  [505,  11.4, 212],   // 26: T11 fast sweeping LEFT bend turning East-South-East
  [615,  12.0, 260],   // 27: T12 fast sweeping RIGHT bend turning South
  [655,  12.4, 365],   // 28: Approach to T13
  [618,  12.4, 465],   // 29: T13 medium-fast RIGHT apex turning West-South-West
  [490,  12.2, 530],   // 30: Chute toward T14-T15 final corner
  [220,  12.0, 575],   // 31: T14 braking chute heading West
  [-110, 12.0, 598],   // 32: T14 braking entry
  [-258, 12.0, 588],   // 33: T14-T15 RIGHT corner braking apex
  [-314, 12.0, 520],   // 34: T15 exit aligning straight North onto x=-320
  [-320, 12.0, 425],   // 35: Exit straight aligned x=-320
  [-320, 12.0, 240],   // 36: Pit Entry straight aligned x=-320
  [-320, 12.0, 40],    // 37: Main Straight pre-grid aligned x=-320
];

// 14. Barcelona — Circuit de Barcelona-Catalunya (Clockwise 14-Turn Technical Layout, 4,657 m, Right-Side Pit Lane)
const BARCELONA_CONTROL_POINTS: [number, number, number][] = [
  [-370, 12.6,   50],  // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [-370, 13.0, -120],  // 1: Mid straight past Pit Exit
  [-370, 13.5, -295],  // 2: Main Straight DRS Zone 1
  [-370, 14.1, -455],  // 3: Heavy braking zone for T1 Elf
  [-370, 14.5, -575],  // 4: End of Pit Straight / T1 turn-in

  // T1-T2 Elf Fast Right-Left Chicane
  [-315, 14.8, -645],  // 5: T1 RIGHT apex
  [-245, 14.9, -658],  // 6: T1->T2 flick
  [-198, 15.2, -716],  // 7: T2 LEFT apex -> heading NE

  // T3 Renault Long Sweeping Right-Hander (Curvón)
  [-118, 16.0, -764],  // 8: T3 entry climbing gently
  [   6, 16.9, -780],  // 9: T3 early-mid
  [ 136, 17.5, -742],  // 10: T3 long sweep apex
  [ 238, 17.6, -650],  // 11: T3 late
  [ 296, 17.1, -532],  // 12: T3 exit heading S-SE

  // T4 Repsol Medium Right
  [ 308, 16.4, -410],  // 13: T4 braking
  [ 268, 15.8, -315],  // 14: T4 RIGHT apex
  [ 172, 15.2, -275],  // 15: T4 exit heading WSW
  [  65, 14.6, -285],  // 16: Chute toward T5 Seat

  // T5 Seat Technical Left
  [ -45, 13.9, -295],  // 17: T5 braking downhill
  [-110, 13.2, -248],  // 18: T5 LEFT apex
  [ -90, 12.6, -155],  // 19: T5 exit heading SE

  // T6-T7-T8 Technical Mid-Sector (Wurth uphill)
  [  -8, 12.6,  -78],  // 20: T6 gentle kink
  [  94, 13.2,  -40],  // 21: T7 braking
  [ 195, 14.3,  -44],  // 22: T7 LEFT turning NE
  [ 296, 15.8,  -94],  // 23: T8 uphill climb toward Campsa

  // T9 Campsa Fast Sweeping Right onto Back Straight
  [ 415, 17.1, -124],  // 24: T9 Campsa entry
  [ 505, 17.3,  -72],  // 25: T9 Campsa apex
  [ 512, 16.5,   40],  // 26: T9 exit onto Back Straight

  // Back Straight (DRS Zone 2) heading SSW
  [ 468, 15.5,  188],  // 27: Back straight upper
  [ 414, 14.6,  332],  // 28: Back straight mid
  [ 358, 13.8,  474],  // 29: Back straight braking for T10 La Caixa

  // T10 La Caixa Tight Left Hairpin
  [ 316, 13.2,  582],  // 30: T10 braking entry
  [ 342, 12.8,  678],  // 31: T10 LEFT hairpin apex
  [ 432, 12.5,  696],  // 32: T10 exit heading ESE

  // T11-T12 Stadium / Banc Sabadell Right Sweep
  [ 496, 12.3,  758],  // 33: T11 entry
  [ 450, 12.1,  848],  // 34: T12 RIGHT stadium sweep
  [ 318, 12.0,  874],  // 35: T12 exit heading West

  // T13-T14 New Holland Final Two Fast Right Curves onto Pit Straight
  [ 152, 12.0,  858],  // 36: T13 approach
  [  -8, 12.1,  802],  // 37: T13 fast RIGHT curve
  [-168, 12.2,  748],  // 38: T13->T14 transition
  [-306, 12.3,  672],  // 39: T14 fast RIGHT sweep
  [-370, 12.4,  575],  // 40: T14 exit aligned onto Pit Straight
  [-370, 12.5,  440],  // 41: Straight entry before Pit Entry
  [-370, 12.5,  240],  // 42: Pit Entry straight aligned x=-370
];

// 15. Azerbaijan — Baku City Circuit (Counter-Clockwise 20-Turn Urban Street Layout, 6,003 m, Right-Side Pit Lane)
const BAKU_CONTROL_POINTS: [number, number, number][] = [
  [480, 10.0, -100],   // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [480, 10.0, -280],   // 1: Mid Main Straight past Pit Exit
  [480, 10.0, -450],   // 2: Main Straight DRS Zone 1
  [480, 10.0, -565],   // 3: Heavy braking for Turn 1
  [480, 10.0, -618],   // 4: Turn 1 turn-in alignment

  // T1-T2 Downtown 90-degree Lefts
  [468, 10.0, -658],   // 5: T1 crisp 90° LEFT apex turning West
  [418, 10.0, -672],   // 6: T1 exit heading West
  [215, 10.0, -672],   // 7: T1->T2 fast boulevard straight
  [ 48, 10.0, -670],   // 8: T2 heavy braking
  [-32, 10.0, -660],   // 9: T2 turn-in
  [-52, 10.0, -616],   // 10: T2 crisp 90° LEFT apex turning South
  [-52, 10.0, -515],   // 11: T2 exit heading South

  // T2-T4 Central City Grid
  [-52, 10.2, -350],   // 12: T2->T3 fast straight
  [-54, 10.5, -205],   // 13: T3 braking
  [-70, 10.8, -148],   // 14: T3 crisp 90° RIGHT apex turning West
  [-142, 11.1, -140],  // 15: T3 exit heading West
  [-265, 11.6, -142],  // 16: T3->T4 avenue
  [-338, 12.0, -152],  // 17: T4 braking entry
  [-358, 12.6, -210],  // 18: T4 crisp 90° RIGHT apex turning North
  [-356, 13.6, -325],  // 19: T4->T5 uphill climb

  // T5-T7 Technical Chicane into Old Town
  [-368, 14.6, -402],  // 20: T5 braking
  [-408, 15.6, -446],  // 21: T5 LEFT turn-in
  [-468, 16.6, -442],  // 22: T6 RIGHT flick
  [-528, 17.6, -402],  // 23: T7 braking approach
  [-562, 18.8, -342],  // 24: T7 tight LEFT into Old Town

  // T8-T12 Narrow Twisty Urban Old Town / Castle Sector (slow technical walled curves)
  [-572, 20.4, -270],  // 25: Narrow Castle climb entry
  [-624, 22.0, -220],  // 26: T8 slow technical RIGHT
  [-648, 23.2, -156],  // 27: T9 slow technical LEFT
  [-610, 23.8,  -92],  // 28: T10 tight RIGHT castle apex
  [-648, 23.4,  -24],  // 29: T11 slow technical LEFT
  [-616, 22.0,   48],  // 30: T12 winding exit downhill
  [-544, 19.6,  112],  // 31: Old Town descent

  // T13-T15 Technical Descent onto Waterfront Semi-Curve
  [-466, 16.4,  156],  // 32: T13 medium RIGHT sweep
  [-446, 13.6,  234],  // 33: T14 braking downhill
  [-490, 11.6,  302],  // 34: T14 RIGHT apex
  [-486, 10.6,  378],  // 35: T15 braking
  [-452, 10.2,  458],  // 36: T15 LEFT exit onto Open Fast Semi-Curve

  // Open Fast Semi-Curve -> Long Straight (DRS Zone 2) -> Heavy Braking -> Final Corner onto Pit Straight
  [-368, 10.0,  542],  // 37: Open fast LEFT semi-curve early (DRS Zone 2 begins)
  [-215, 10.0,  604],  // 38: Open fast LEFT semi-curve mid-sweep
  [ -20, 10.0,  624],  // 39: Open fast LEFT semi-curve straightening into long straight
  [ 210, 10.0,  622],  // 40: Long waterfront straight mid (DRS full speed)
  [ 395, 10.0,  614],  // 41: Heavy braking zone approaching Final Corner
  [ 466, 10.0,  604],  // 42: Final Corner turn-in (sharp 90° LEFT)
  [ 484, 10.0,  544],  // 43: Final Corner apex turning North
  [ 480, 10.0,  448],  // 44: Exit aligned cleanly straight onto x=+480
  [ 480, 10.0,  275],  // 45: Pit Entry straight aligned x=+480
  [ 480, 10.0,   90],  // 46: Main Straight pre-grid aligned x=+480
];

// 16. Canada — Île Notre-Dame / Montreal Island Circuit (Clockwise 14-Turn Parkland Layout, 4,361 m, Left-Side Pit Lane)
const CANADA_CONTROL_POINTS: [number, number, number][] = [
  [-210, 10.0, -325],  // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [-210, 10.0, -455],  // 1: Mid Main Straight past Pit Exit
  [-210, 10.0, -580],  // 2: Heavy braking for T1 Senna Left

  // T1-T2 Senna Curves (fluid quick Left -> sweeping Right)
  [-216, 10.0, -640],  // 3: T1 LEFT turn-in
  [-234, 10.0, -682],  // 4: T1 LEFT apex
  [-210, 10.0, -732],  // 5: T2 RIGHT sweeping loop entry
  [-142, 10.0, -746],  // 6: T2 RIGHT sweeping apex turning East
  [ -84, 10.0, -695],  // 7: T2 exit accelerating SE

  // T3-T5 Fluid Fast Initial Chicanes & Sweeps
  [ -50, 10.1, -612],  // 8: T3 entry
  [ -20, 10.2, -552],  // 9: T3 RIGHT / T4 LEFT transition
  [  38, 10.4, -522],  // 10: T4 LEFT bend
  [  94, 10.5, -460],  // 11: T5 fast RIGHT sweep heading South
  [ 116, 10.5, -350],  // 12: T5 exit onto fast island run

  // T6-T7 Technical Left-Right Chicane
  [ 118, 10.4, -210],  // 13: T6 braking
  [ 148, 10.3, -148],  // 14: T6 LEFT apex
  [ 192, 10.2,  -95],  // 15: T7 RIGHT apex
  [ 186, 10.2,    5],  // 16: T7 exit heading South

  // T8-T9 Fast Chicane leading onto Hairpin approach
  [ 188, 10.3,  140],  // 17: Fast straight into T8
  [ 224, 10.4,  205],  // 18: T8 LEFT flick
  [ 254, 10.4,  270],  // 19: T9 RIGHT flick
  [ 244, 10.3,  405],  // 20: Fast straight into heavy Hairpin braking
  [ 238, 10.2,  535],  // 21: Hairpin braking approach

  // T10 Marked 180-deg RIGHT Hairpin (L'Épingle)
  [ 226, 10.1,  625],  // 22: Hairpin turn-in
  [ 182, 10.0,  672],  // 23: Hairpin sharp RIGHT apex
  [ 134, 10.0,  638],  // 24: Hairpin exit accelerating NW onto Long Back Straight
  [  96, 10.0,  570],  // 25: Traction zone out of Hairpin

  // Long Final-Sector Back Straight (DRS Zone 2)
  [  42, 10.0,  482],  // 26: DRS Zone 2 early
  [ -12, 10.0,  394],  // 27: Long straight mid
  [ -66, 10.0,  310],  // 28: Flat-out subtle island kink T11-T12
  [-118, 10.0,  232],  // 29: Heavy braking before Final Chicane

  // T13-T14 Wall of Champions Final Chicane (RIGHT -> LEFT cleanly onto x=-210)
  [-160, 10.0,  176],  // 30: Chicane braking entry
  [-202, 10.0,  136],  // 31: T13 RIGHT apex
  [-196, 10.0,   92],  // 32: T14 LEFT apex (Wall of Champions)
  [-210, 10.0,   38],  // 33: Exit aligned cleanly straight onto x=-210
  [-210, 10.0,  -85],  // 34: Pit Entry straight aligned x=-210
  [-210, 10.0, -210],  // 35: Pre-grid straight aligned x=-210
];

// 17. Zandvoort — Dutch GP Coastal Dune Circuit (Clockwise 14-Turn Layout, 4,259 m, 2 Banked Corners, Right-Side Pit Lane)
const ZANDVOORT_CONTROL_POINTS: [number, number, number][] = [
  [-240, 12.0, -145],  // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [-240, 12.0, -295],  // 1: Mid Main Straight past Pit Exit
  [-240, 12.0, -420],  // 2: Braking zone for T1 Tarzan Hairpin

  // T1 Tarzanbocht (classic wide 180-deg RIGHT hairpin at North end)
  [-234, 12.2, -488],  // 3: T1 Tarzan turn-in
  [-202, 12.4, -536],  // 4: T1 Tarzan entry apex (RIGHT)
  [-154, 12.6, -532],  // 5: T1 Tarzan exit apex (RIGHT)
  [-128, 12.8, -478],  // 6: T1 exit heading South
  [-120, 13.1, -408],  // 7: T2 Gerlachbocht fast kink

  // T3 Hugenholtzbocht — BANKED CORNER #1 (Sweeping LEFT banked bowl climbing uphill!)
  [-108, 13.9, -326],  // 8: T3 Hugenholtz entry
  [ -66, 15.6, -274],  // 9: T3 Hugenholtz mid banked bowl (LEFT, outer +right banked UP)
  [   0, 17.8, -264],  // 10: T3 Hugenholtz exit climbing toward Hunserug
  [  66, 20.0, -280],  // 11: T4 Hunserug fast uphill crest

  // T5-T7 Coastal Dune S-Bends (Slotemakerbocht -> Scheivlak crest & drop)
  [ 144, 22.2, -322],  // 12: T5 Rob Slotemaker fast LEFT-RIGHT uphill sweep
  [ 226, 24.4, -342],  // 13: Approach to Scheivlak crest (highest dune ridge)
  [ 304, 23.8, -320],  // 14: T7 Scheivlak fast RIGHT crest entry
  [ 350, 20.6, -256],  // 15: T7 Scheivlak fast downhill sweep heading South

  // Fast Dune Valley Straight toward T8 Masters
  [ 368, 16.5, -155],  // 16: Downhill valley acceleration
  [ 376, 13.8,  -30],  // 17: High-speed approach to T8
  [ 380, 12.6,   90],  // 18: Heavy braking for T8 Mastersbocht

  // T8-T10 Technical Coastal Infield Loop (Masters -> T9 -> T10 Arena Hairpin)
  [ 364, 12.4,  168],  // 19: T8 RIGHT hairpin apex
  [ 300, 12.4,  186],  // 20: T8 exit heading West
  [ 244, 12.6,  140],  // 21: T9 RIGHT kink
  [ 174, 13.0,   82],  // 22: T10 approach heading NW
  [ 106, 13.2,   56],  // 23: T10 LEFT entry
  [  82, 13.2,  102],  // 24: T10 LEFT hairpin apex
  [ 124, 13.2,  156],  // 25: T10 exit aligning smoothly onto Back Straight

  // Clean Back Straight (T10 -> T11/T12 Hans Ernst Chicane, DRS Zone 2)
  [ 170, 13.0,  208],  // 26: Back Straight aligned entry
  [ 230, 12.8,  275],  // 27: Back Straight mid
  [ 292, 12.6,  345],  // 28: Back Straight braking for T11-T12 Chicane

  // T11-T12 Hans Ernst Chicane (RIGHT -> LEFT -> T13 Kumhobocht RIGHT)
  [ 318, 12.5,  404],  // 29: T11 RIGHT apex
  [ 278, 12.4,  450],  // 30: T12 LEFT apex
  [ 220, 12.4,  472],  // 31: T13 Kumhobocht fast RIGHT entry
  [ 156, 12.5,  516],  // 32: T13 Kumho exit into Arie Luyendyk

  // T14 Arie Luyendykbocht — BANKED CORNER #2 (Sweeping RIGHT banked bowl onto Pit Straight!)
  [  66, 12.8,  540],  // 33: T14 Arie Luyendyk entry
  [ -34, 13.2,  528],  // 34: T14 Arie Luyendyk mid banked bowl (RIGHT, outer -left banked UP)
  [-136, 12.9,  478],  // 35: T14 Arie Luyendyk late banked bowl curving North
  [-215, 12.3,  402],  // 36: T14 banked exit tapering smoothly toward Pit Straight
  [-240, 12.0,  318],  // 37: Tangential alignment onto x=-240
  [-240, 12.0,  235],  // 38: Pre-Pit Entry straight aligned x=-240
  [-240, 12.0,  135],  // 39: Pit Entry straight aligned x=-240
  [-240, 12.0,    5],  // 40: Pre-grid Pit Straight aligned x=-240
];

// 18. Singapore — Marina Bay Nocturnal Street Circuit (Counter-Clockwise 19-Turn Urban Layout, 4,940 m, Left-Side Pit Lane)
const SINGAPORE_CONTROL_POINTS: [number, number, number][] = [
  [ 460, 10.0,  -40],  // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [ 460, 10.0, -210],  // 1: Mid Main Straight past Left Pit Exit
  [ 460, 10.0, -370],  // 2: Main Straight DRS Zone 1
  [ 460, 10.0, -470],  // 3: Heavy braking for Turn 1 (Sheares)

  // Turns 1-3 Sheares Complex (Left -> Right -> tight Left onto Raffles Blvd)
  [ 446, 10.0, -528],  // 4: T1 crisp LEFT apex
  [ 396, 10.0, -544],  // 5: T1 exit heading West
  [ 348, 10.2, -516],  // 6: T2 RIGHT flick
  [ 310, 10.3, -548],  // 7: T3 tight LEFT apex turning WNW
  [ 244, 10.4, -574],  // 8: T3 exit onto Raffles approach

  // Turns 4-5 -> Long Fast Raffles Boulevard Acceleration Straight (DRS Zone 2)
  [ 144, 10.4, -562],  // 9: T4 gentle kink
  [  60, 10.5, -526],  // 10: Braking for T5
  [  22, 10.5, -534],  // 11: T5 90° RIGHT apex
  [ -44, 10.4, -584],  // 12: T5 exit onto Raffles Boulevard (DRS Zone 2)
  [-215, 10.2, -584],  // 13: Raffles Boulevard mid (DRS Zone 2 full throttle)
  [-388, 10.2, -578],  // 14: Heavy braking for Turn 7 (Memorial 90° Left)

  // Turns 7-9 Downtown 90-Degree Street Grid (Memorial -> St Andrew's -> Padang)
  [-454, 10.2, -564],  // 15: T7 turn-in
  [-474, 10.2, -508],  // 16: T7 sharp 90° LEFT apex turning South
  [-472, 10.3, -410],  // 17: Short street chute
  [-484, 10.4, -348],  // 18: T8 turn-in
  [-544, 10.6, -336],  // 19: T8 sharp 90° RIGHT apex turning West
  [-616, 10.8, -336],  // 20: St Andrew's link
  [-670, 10.8, -324],  // 21: T9 turn-in
  [-688, 10.8, -264],  // 22: T9 sharp 90° LEFT apex turning South along Padang
  [-684, 10.6, -125],  // 23: Padang boulevard straight South

  // Turns 10-12 Technical Chicane / Esses Complex
  [-674, 10.4,  -22],  // 24: T10 braking
  [-636, 10.2,   34],  // 25: T10 LEFT apex
  [-644, 10.2,   98],  // 26: T11 RIGHT flick
  [-602, 10.1,  150],  // 27: T12 LEFT flick toward Anderson Hairpin

  // Turn 13 Anderson Hairpin (Left) & Esplanade Waterfront Straight (DRS Zone 3)
  [-578, 10.1,  224],  // 28: T13 Hairpin braking
  [-588, 10.0,  294],  // 29: T13 tight LEFT hairpin entry
  [-526, 10.0,  326],  // 30: T13 hairpin apex turning East
  [-436, 10.0,  298],  // 31: T13 exit accelerating onto Esplanade Drive
  [-255, 10.0,  286],  // 32: Esplanade Waterfront Straight (DRS Zone 3)
  [ -65, 10.0,  284],  // 33: Esplanade Waterfront Straight end (DRS Zone 3)
  [  52, 10.0,  290],  // 34: Heavy braking for Turn 14 (90° Right)

  // Turns 14-19 Bayfront 90° Corners, Stadium Chicane & Final Sweeps
  [  98, 10.0,  312],  // 35: T14 sharp 90° RIGHT apex turning South
  [ 104, 10.0,  396],  // 36: Bayfront link
  [ 122, 10.0,  456],  // 37: T15 sharp 90° LEFT apex turning East
  [ 204, 10.0,  468],  // 38: Approach to Stadium Chicane
  [ 272, 10.0,  446],  // 39: T16 LEFT chicane apex
  [ 318, 10.0,  488],  // 40: T17 tight RIGHT flick
  [ 390, 10.0,  496],  // 41: T18 sweeping LEFT entry
  [ 448, 10.0,  468],  // 42: T19 fast LEFT apex onto Main Pit Straight
  [ 460, 10.0,  395],  // 43: Pit Straight entry aligned x=+460
  [ 460, 10.0,  225],  // 44: Pit Entry straight aligned x=+460
  [ 460, 10.0,   80],  // 45: Pre-grid straight aligned x=+460
];

// 19. Malaysia — Sepang International Circuit (Clockwise 15-Turn GP Layout, 5,543 m, Right-Side Pit Lane)
const SEPANG_CONTROL_POINTS: [number, number, number][] = [
  [-350, 10.0, -140],   // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [-350, 10.0, -350],   // 1: Mid Main Straight (past pit exit, DRS Zone 1)
  [-350, 10.1, -555],   // 2: End of Main Straight (DRS Zone 1) -> T1 heavy braking
  [-350, 10.2, -630],   // 3: T1 straight braking zone (keeps straight pure)
  [-328, 10.4, -718],   // 4: T1 sweeping right hairpin entry
  [-254, 10.2, -762],   // 5: T1 right apex turning East-South-East
  [-188,  9.7, -716],   // 6: T2 technical left-right S-drop
  [-142,  9.4, -664],   // 7: T2 exit accelerating toward T3
  [ -52,  9.8, -644],   // 8: T3 fast sweeping right bend
  [  64, 10.6, -666],   // 9: T3 climbing gently East-North-East
  [ 170, 11.5, -632],   // 10: T3->T4 fast acceleration chute
  [ 234, 12.2, -546],   // 11: T4 heavy braking & crisp RIGHT apex
  [ 246, 12.6, -448],   // 12: T4 exit heading South-South-East
  [ 292, 13.0, -342],   // 13: T5 high-speed sweeping LEFT turn
  [ 402, 13.4, -304],   // 14: T5->T6 fast linking transition heading East
  [ 515, 13.8, -334],   // 15: T6 high-speed sweeping RIGHT curve
  [ 612, 13.6, -278],   // 16: T6 fast exit turning South-East
  [ 652, 13.0, -162],   // 17: T7 flowing sweeping RIGHT bend
  [ 616, 12.2,  -42],   // 18: T8 continuous sweeping RIGHT turning South-West
  [ 518, 11.6,   34],   // 19: T8 exit braking for T9
  [ 432, 11.2,   68],   // 20: T9 braking entry South-West
  [ 386, 11.0,  106],   // 21: T9 tight LEFT switchback entry
  [ 386, 11.0,  160],   // 22: T9 tight LEFT switchback exit
  [ 436, 11.3,  204],   // 23: T9 exit accelerating South-East
  [ 496, 11.7,  274],   // 24: T10 fast right kink
  [ 486, 11.9,  368],   // 25: T11 sweeping RIGHT curve turning West
  [ 388, 11.6,  420],   // 26: T11->T12 fast curved link heading West
  [ 275, 11.2,  382],   // 27: T12 fast left-right transition
  [ 180, 10.8,  264],   // 28: T13 sweeping technical curve heading North-West
  [ 114, 10.5,  112],   // 29: T13 fast link North-West
  [  40, 10.3,  -55],   // 30: T13->T14 climbing curve North-West
  [ -50, 10.2, -195],   // 31: T14 entry curving smoothly toward Back Straight
  [-135, 10.1, -256],   // 32: T14 left sweep top
  [-198, 10.0, -250],   // 33: T14 exit turning South onto parallel Back Straight
  [-225, 10.0, -190],   // 34: Start of Long Back Straight heading South (+Z)
  [-225, 10.0,  -10],   // 35: Long Back Straight early (DRS Zone 2)
  [-225, 10.0,  195],   // 36: Long Back Straight mid (DRS Zone 2)
  [-225, 10.0,  380],   // 37: Long Back Straight end / heavy braking for T15 round hairpin
  [-225, 10.0,  435],   // 38: T15 round hairpin entry (0 deg)
  [-233.4, 10.0, 466.3], // 39: T15 round hairpin 30 deg
  [-256.3, 10.0, 489.1], // 40: T15 round hairpin 60 deg
  [-287.5, 10.0, 497.5], // 41: T15 round hairpin bottom apex (90 deg) turning West
  [-318.8, 10.0, 489.1], // 42: T15 round hairpin 120 deg
  [-341.6, 10.0, 466.3], // 43: T15 round hairpin 150 deg
  [-350, 10.0,  435],   // 44: T15 round hairpin exit (180 deg) onto Main Straight
  [-350, 10.0,  295],   // 45: Main Straight Pit Entry straight (x=-350)
  [-350, 10.0,   90],   // 46: Main Straight pre-grid (x=-350)
];

// 20. Germany — Hockenheimring (Clockwise 17-Turn Modern GP Layout, 4,574 m, Right-Side Pit Lane)
const HOCKENHEIM_CONTROL_POINTS: [number, number, number][] = [
  [-340, 10.0,  -90],  // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [-340, 10.0, -245],  // 1: Mid Main Straight (past pit exit, DRS Zone 1)
  [-340, 10.1, -390],  // 2: End of Main Straight (DRS Zone 1) -> T1 Nordkurve entry
  [-316, 10.3, -490],  // 3: Turn 1 (Nordkurve) fast sweeping RIGHT corner
  [-254, 10.5, -546],  // 4: T1->T2 short acceleration chute
  [-188, 10.6, -536],  // 5: Turn 2 tight RIGHT braking & apex
  [-162, 10.6, -486],  // 6: Turn 2 exit turning South-East
  [-120, 10.5, -448],  // 7: Turn 3-4 fast sweeping LEFT kink onto Parabolika
  [ -25, 10.5, -458],  // 8: Parabolika entry (DRS Zone 2)
  [ 125, 10.6, -438],  // 9: Parabolika early gentle curved straight (DRS Zone 2)
  [ 280, 10.7, -382],  // 10: Parabolika mid gentle curve (DRS Zone 2)
  [ 422, 10.7, -294],  // 11: Parabolika late heavy braking zone for Spitzkehre (DRS Zone 2)
  [ 496, 10.6, -218],  // 12: Spitzkehre Hairpin heavy braking entry
  [ 548, 10.5, -148],  // 13: Spitzkehre tight hairpin entry
  [ 560, 10.4, -112],  // 14: Spitzkehre VERY TIGHT RIGHT HAIRPIN APEX
  [ 514, 10.4,  -88],  // 15: Spitzkehre tight exit heading West
  [ 435, 10.5, -118],  // 16: Acceleration out of Spitzkehre heading West-North-West
  [ 345, 10.6, -152],  // 17: Fast slight kink toward Mercedes Arena
  [ 262, 10.6, -138],  // 18: Turn 7 fast sweeping corner
  [ 222, 10.5,  -72],  // 19: Turn 8 Mercedes Arena LEFT entry
  [ 244, 10.4,    2],  // 20: Turn 9 tight RIGHT hairpin
  [ 190, 10.3,   58],  // 21: Turn 9 exit sweeping South-West
  [ 105, 10.2,   58],  // 22: Turn 10->11 acceleration heading West
  [  42, 10.2,  112],  // 23: Turn 11 fast sweeping kink heading South into Motodrom
  [  32, 10.2,  204],  // 24: Approach to Turn 12 (Mobil 1 Kurve) heading South
  [ -24, 10.1,  266],  // 25: Turn 12 (Mobil 1 Kurve) fast RIGHT sweep turning West into Motodrom
  [-118, 10.0,  274],  // 26: Motodrom entry heading West toward Sachskurve
  [-168, 10.0,  316],  // 27: Turn 13 (Sachskurve) tight LEFT stadium hairpin entry
  [-158, 10.0,  376],  // 28: Turn 13 (Sachskurve) tight LEFT apex turning East
  [ -106, 10.0,  392],  // 29: Sachskurve exit accelerating across Stadium bowl
  [  -92, 10.0,  436],  // 30: Turn 14 Stadium RIGHT curve
  [ -136, 10.0,  474],  // 31: Turn 15 technical Stadium corner heading West
  [ -218, 10.0,  468],  // 32: Turn 16 (Sudkurve 1) fast sweeping RIGHT corner
  [-302, 10.0,  416],  // 33: Turn 17 (Sudkurve 2) second fast sweeping RIGHT onto Main Straight
  [-340, 10.0,  330],  // 34: Main Straight Sudkurve exit aligned x=-340
  [-340, 10.0,  210],  // 35: Pit Entry straight aligned x=-340
  [-340, 10.0,   75],  // 36: Pre-grid straight aligned x=-340
];

// 21. France — Paul Ricard (Clockwise 15-Turn Le Castellet GP Layout, 5,842 m, Right-Side Pit Lane)
const PAUL_RICARD_CONTROL_POINTS: [number, number, number][] = [
  [-420, 10.0,  -85],  // 0: Start/Finish on Main Pit Straight heading North (-Z)
  [-420, 10.0, -245],  // 1: Mid Main Straight (past pit exit, DRS Zone 1)
  [-420, 10.1, -395],  // 2: End of Main Straight braking for T1 Verrerie (DRS Zone 1)
  [-436, 10.2, -462],  // 3: T1 S de la Verrerie fluid LEFT entry
  [-472, 10.3, -526],  // 4: T1 Verrerie LEFT apex
  [-438, 10.4, -586],  // 5: T2 Verrerie technical RIGHT flick
  [-366, 10.5, -592],  // 6: T2 exit accelerating across fast chute
  [-320, 10.6, -544],  // 7: T3 Virage du Camp sweeping RIGHT-LEFT entry
  [-302, 10.7, -464],  // 8: T4 technical LEFT bend toward Sainte-Baume
  [-238, 10.8, -412],  // 9: T5 Sainte-Baume technical LEFT-to-RIGHT hairpin bowl
  [-192, 10.8, -464],  // 10: T5-T6 exit turning North-East
  [-156, 10.7, -540],  // 11: T6 Courbe de Sainte-Baume fast LEFT sweep onto Mistral
  [ -62, 10.6, -572],  // 12: Mistral Straight entry (DRS Zone 2)
  [ 115, 10.6, -572],  // 13: Early Mistral Straight flat-out (DRS Zone 2)
  [ 290, 10.6, -572],  // 14: Mid Mistral Straight flat-out (DRS Zone 2)
  [ 460, 10.6, -572],  // 15: Late Mistral Straight heavy braking for Chicane Nord (DRS Zone 2)
  [ 534, 10.5, -562],  // 16: T8 Chicane Nord braking entry
  [ 578, 10.4, -492],  // 17: T8 Chicane Nord crisp RIGHT apex
  [ 626, 10.4, -462],  // 18: T9 Chicane Nord crisp LEFT exit flick
  [ 716, 10.4, -462],  // 19: Second Mistral straight blast toward Signes
  [ 810, 10.4, -444],  // 20: Braking/turn-in for T10 Signes
  [ 856, 10.2, -372],  // 21: T10 Signes ultra-fast sweeping RIGHT corner
  [ 832, 10.0, -272],  // 22: T10 Signes exit heading South-West
  [ 754,  9.8, -206],  // 23: T11 Le Beausset double-apex RIGHT entry
  [ 656,  9.7, -228],  // 24: T11 Le Beausset apex curving West-North-West
  [ 594,  9.6, -196],  // 25: T11 exit flowing smoothly South into Sector 3
  [ 572,  9.6, -104],  // 26: Fast chute into linked technical Sector 3
  [ 510,  9.7,  -56],  // 27: T12 Virage de la Tour technical RIGHT bend
  [ 418,  9.8,  -92],  // 28: T12->T13 fast linking LEFT bend
  [ 342,  9.8,  -26],  // 29: T13 Bendor technical RIGHT->LEFT transition
  [ 298,  9.9,   72],  // 30: T13->T14 sweeping LEFT bend
  [ 212, 10.0,  118],  // 31: T14 Virage du Lac fast flowing RIGHT curve
  [ 106, 10.0,  110],  // 32: Chute toward final linked curves
  [  18, 10.0,  176],  // 33: T14B fast linking LEFT kink
  [ -92, 10.0,  228],  // 34: Approach to T15 Virage du Pont
  [-232, 10.0,  298],  // 35: T15 Virage du Pont entry heading West-South-West
  [-346, 10.0,  312],  // 36: T15 Virage du Pont technical RIGHT onto Main Straight
  [-416, 10.0,  262],  // 37: T15 exit aligning onto x=-420
  [-420, 10.0,  185],  // 38: Pit Entry straight aligned x=-420
  [-420, 10.0,   65],  // 39: Pre-grid straight aligned x=-420
];

// 22. Portugal — Portimão / Autódromo Internacional do Algarve (Clockwise 15-Turn Rollercoaster Layout, 4,653 m, Right-Side Pit Lane)
const PORTIMAO_CONTROL_POINTS: [number, number, number][] = [
  [-290, 21.4,  -60],  // 0: Start/Finish heading North (-Z) on undulating Main Pit Straight
  [-290, 19.6, -210],  // 1: Mid Main Straight past Right-Side Pit Exit (DRS Zone 1)
  [-290, 15.6, -372],  // 2: Steep downhill plunge & heavy braking for Turn 1 (Primeira)
  [-272, 12.2, -456],  // 3: T1 Primeira fast downhill RIGHT entry
  [-218,  9.8, -496],  // 4: T1-T2 fast sweeping RIGHT apex at valley bottom
  [-148, 10.0, -472],  // 5: T2->T3 chute
  [-114, 10.8, -412],  // 6: T3 tight downhill/valley RIGHT hairpin turning South-West
  [-154, 14.6, -346],  // 7: Steep climb out of T3 toward T4 blind crest
  [-164, 21.6, -278],  // 8: T4 blind crest LEFT sweep (summit ridge)
  [-120, 18.6, -226],  // 9: Steep downhill braking plunge into T5
  [ -66, 12.2, -246],  // 10: T5 Craig Jones tight LEFT hairpin at valley floor
  [ -24, 14.6, -316],  // 11: Uphill exit out of T5 toward wide sweeping T6/T7 curve
  [  52, 19.0, -364],  // 12: T6/T7 wide sweeping RIGHT-to-straight curve onto Back Straight
  [ 172, 23.4, -370],  // 13: Back Straight early uphill climb (DRS Zone 2)
  [ 304, 27.0, -350],  // 14: Back Straight mid/late climbing toward ridge crest (DRS Zone 2)
  [ 418, 29.6, -314],  // 15: Heavy crest braking for T8 (Samsung)
  [ 480, 30.6, -264],  // 16: T8 blind crest fast RIGHT at ridge summit
  [ 494, 25.4, -180],  // 17: Steep downhill drop toward T9
  [ 428, 20.8, -138],  // 18: T9 technical LEFT valley dip
  [ 356, 25.4, -158],  // 19: Steep climb onto Portimão roller-coaster crest (T10-T11)
  [ 328, 32.8,  -98],  // 20: T10-T11 blind crest double-RIGHT summit (32.8m)
  [ 388, 29.0,  -18],  // 21: Steep downhill plunge out of T11
  [ 396, 21.4,   58],  // 22: T12 fast downhill LEFT
  [ 326, 15.6,  104],  // 23: Downhill braking into T13 technical RIGHT hairpin
  [ 256, 14.2,   62],  // 24: T13 apex curving West
  [ 186, 16.0,   84],  // 25: Technical infield chute toward T14 (Galp)
  [ 128, 18.4,  158],  // 26: T14 sweeping LEFT opening onto final corner
  [  70, 20.2,  256],  // 27: T15 long sweeping uphill final RIGHT entry
  [ -56, 21.8,  330],  // 28: T15 mid-sweep wide RIGHT climbing steadily
  [-198, 22.8,  346],  // 29: T15 late sweep aligning toward Main Pit Straight
  [-276, 23.0,  312],  // 30: T15 exit onto x=-290 straight
  [-290, 22.9,  270],  // 31: Pit Entry approach aligned x=-290
  [-290, 22.6,  180],  // 32: Pit Entry straight aligned x=-290 (well ahead of P_ENTRY_START)
  [-290, 22.1,   65],  // 33: Pre-grid straight aligned x=-290
];

// 23. Turkey — Istanbul Park (Counter-Clockwise 14-Turn Rollercoaster Layout, 5,338 m, Left-Side Pit Lane)
const ISTANBUL_CONTROL_POINTS: [number, number, number][] = [
  [ -45, 24.5, -270],  // 0: Start/Finish heading West (-X) on Main Pit Straight (Left-Side Pit Lane)
  [-185, 25.8, -270],  // 1: Mid Main Straight past Left-Side Pit Exit (DRS Zone 1)
  [-300, 26.8, -270],  // 2: Main Straight crest & heavy braking for Turn 1
  [-364, 21.8, -244],  // 3: T1 steep downhill LEFT plunge entry
  [-380, 15.0, -176],  // 4: T1 downhill LEFT apex
  [-350, 11.8, -112],  // 5: Valley bottom & T2 fast RIGHT kink entry
  [-306, 15.6,  -68],  // 6: T2 uphill RIGHT climb out of valley
  [-278, 21.8,   -6],  // 7: Steep climb into T3 summit
  [-218, 24.4,   28],  // 8: T3 sweeping LEFT summit
  [-172, 22.0,   18],  // 9: T4 RIGHT flick descending
  [-142, 19.6,   76],  // 10: T5 LEFT bend
  [ -84, 18.2,   88],  // 11: T6 RIGHT bend opening toward T7
  [ -50, 16.4,  144],  // 12: T7 sweeping RIGHT entry setting up Turn 8
  [ -46, 15.6,  226],  // 13: T7->T8 transition chute
  [ -20, 16.4,  306],  // 14: Turn 8 Apex 1 (fast multi-apex LEFT turn-in)
  [  58, 17.6,  370],  // 15: Turn 8 Apex 2 (sweeping high-speed LEFT chord)
  [ 168, 19.2,  398],  // 16: Turn 8 Apex 3 (fast mid-bowl arc)
  [ 276, 21.2,  374],  // 17: Turn 8 Apex 4 (sweeping exit arc)
  [ 348, 22.8,  308],  // 18: Turn 8 exit accelerating toward T9-T10
  [ 386, 23.4,  234],  // 19: T9 fast LEFT
  [ 432, 22.4,  172],  // 20: T10 fast RIGHT kink onto Back Straight
  [ 452, 24.4,   62],  // 21: Back Straight entry climbing (DRS Zone 2)
  [ 458, 29.8,  -56],  // 22: Back Straight crest summit (cambio de rasante, DRS Zone 2)
  [ 456, 23.2, -172],  // 23: Back Straight downhill plunge (DRS Zone 2)
  [ 454, 19.2, -252],  // 24: Heavy downhill braking for T12 Hairpin
  [ 460, 18.8, -320],  // 25: T12 tight LEFT hairpin apex
  [ 404, 19.8, -322],  // 26: T12 exit heading toward final technical chicane
  [ 372, 20.8, -264],  // 27: T13 RIGHT apex (final technical chicane)
  [ 336, 21.8, -248],  // 28: T13->T14 transition
  [ 292, 22.8, -268],  // 29: T14 LEFT final apex onto Main Pit Straight
  [ 244, 23.3, -270],  // 30: Pit Entry straight aligned z=-270 (well ahead of P_ENTRY_START)
  [ 110, 24.0, -270],  // 31: Pre-grid straight aligned z=-270
];

// 24. Abu Dhabi — Yas Marina (Counter-Clockwise Desert Night Layout, 5,281 m, Right-Side Pit Lane + Left Subterranean Pit Exit Tunnel)
const ABU_DHABI_CONTROL_POINTS: [number, number, number][] = [
  [ 240, 10.0,  -80],  // 0: Start/Finish heading North (-Z) on Main Pit Straight (Right-Side Pit Lane)
  [ 240, 10.0, -370],  // 1: Main Straight mid-section (past subterranean tunnel underpass)
  [ 240, 10.0, -645],  // 2: Heavy braking zone for Turn 1
  [ 236, 10.0, -700],  // 3: Turn 1 turn-in (90° LEFT)
  [ 182, 10.0, -745],  // 4: Turn 1 exit heading West (-X)
  [  85, 11.4, -748],  // 5: Turn 2 fast uphill kink
  [ -20, 13.8, -782],  // 6: Turn 3 sweeping uphill esses
  [-145, 16.0, -778],  // 7: Turn 4 climb toward crest
  [-265, 17.0, -812],  // 8: Hairpin approach crest (17.0 m)
  [-365, 16.4, -808],  // 9: Turn 5 hairpin braking & entry
  [-428, 14.5, -740],  // 10: Turn 5 hairpin apex (LEFT)
  [-432, 13.0, -630],  // 11: Turn 5 exit onto Back Straight 1 (DRS Zone 2)
  [-430, 11.6, -245],  // 12: Back Straight 1 mid (DRS Zone 2)
  [-430, 10.4,  145],  // 13: Back Straight 1 braking for T6-T7 chicane
  [-426, 10.2,  245],  // 14: Turn 6 chicane entry (LEFT)
  [-382, 10.0,  302],  // 15: Turn 6/7 flick (RIGHT)
  [-400, 10.0,  372],  // 16: Turn 7 exit chicane (LEFT)
  [-345, 10.0,  455],  // 17: Acceleration out of chicane onto Marina straight
  [-210, 10.0,  585],  // 18: Back Straight 2 entry (DRS Zone 3)
  [ -15, 10.0,  685],  // 19: Back Straight 2 / T9 sweeping crescent entry
  [ 255, 10.0,  705],  // 20: Turn 9 long sweeping Marina crescent apex (LEFT)
  [ 510, 10.0,  695],  // 21: Turn 9 exit heading East
  [ 618, 10.0,  628],  // 22: Turn 10 braking & entry (LEFT)
  [ 658, 10.0,  490],  // 23: Turn 10-11 heading North along East Marina
  [ 648, 10.0,  365],  // 24: Approach to Turn 12 (90° LEFT)
  [ 588, 10.0,  312],  // 25: Turn 12 apex heading West
  [ 468, 10.0,  315],  // 26: Short chute to Turn 13
  [ 412, 10.0,  355],  // 27: Turn 13 apex (90° LEFT) heading South
  [ 405, 10.0,  438],  // 28: Approach under Yas Hotel illuminated canopy
  [ 405, 10.0,  498],  // 29: Turn 14 entry under Yas Hotel canopy (90° RIGHT)
  [ 368, 10.0,  535],  // 30: Turn 14-15 exit under canopy heading West
  [ 304, 10.0,  535],  // 31: Final approach to Turn 16
  [ 264, 10.0,  522],  // 32: Turn 16 final corner apex (90° RIGHT)
  [ 243, 10.0,  486],  // 33: Turn 16 exit onto Main Pit Straight
  [ 240, 10.0,  420],  // 34: Pit straight transition aligned x=240
  [ 240, 10.0,  220],  // 35: Pre-grid straight aligned x=240 (ahead of P_ENTRY_START)
];

export const CIRCUIT_DEFINITIONS: Record<CircuitId, CircuitDefinition> = {
  austria: {
    id: 'austria',
    targetLengthM: 4318,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    controlPoints: AUSTRIA_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Red Bull Ring 3 DRS Zones: Main Straight (T10->T1), T1->T3 Uphill, T3->T4 Downhill
      if (t >= 0.925 || t <= 0.085) return 1;
      if (t >= 0.145 && t <= 0.290) return 2;
      if (t >= 0.375 && t <= 0.495) return 3;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.46],
      s2: [0.60, 0.78],
      s3: [0.84, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.090, 0.106, 0.128, 0.148, 7.2);
      const t3 = cornerFlare(t, 0.296, 0.314, 0.348, 0.372, 8.6);
      const t4 = cornerFlare(t, 0.506, 0.522, 0.548, 0.568, 7.4);
      const t8 = cornerFlare(t, 0.712, 0.728, 0.760, 0.782, 6.8);
      const t9 = cornerFlare(t, 0.858, 0.876, 0.902, 0.922, 6.2);
      return base - (t1 + t3 + t4 + t8 + t9);
    },
    getRightWallBaseOffset: (_p: number, t: number) => {
      const base = 14.2;
      const t56 = cornerFlare(t, 0.588, 0.610, 0.658, 0.684, 6.6);
      return base + t56;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.42) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      if (t < 0.62) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
      if (t < 0.82) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
    },
    leftCurbRuns: [
      [0.092, 0.140],
      [0.300, 0.362],
      [0.508, 0.558],
      [0.594, 0.674], // T5/6 apex inside
      [0.715, 0.772],
      [0.864, 0.914],
    ],
    rightCurbRuns: [
      [0.098, 0.138], // T1 apex inside
      [0.306, 0.356], // T3 apex inside
      [0.514, 0.554], // T4 apex inside
      [0.590, 0.678], // T5/6 outer exit
      [0.720, 0.768], // T8 apex inside
      [0.868, 0.902], // T9/10 apex inside (ends cleanly before Pit Entry)
    ],
    outerCornerZones: [
      { tStart: 0.106, tEnd: 0.132, side: -1 },
      { tStart: 0.318, tEnd: 0.352, side: -1 },
      { tStart: 0.520, tEnd: 0.548, side: -1 },
      { tStart: 0.618, tEnd: 0.652, side: 1 },
      { tStart: 0.730, tEnd: 0.760, side: -1 },
      { tStart: 0.878, tEnd: 0.898, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.095, tEnd: 0.142, side: -1 },
      { tStart: 0.302, tEnd: 0.364, side: -1 },
      { tStart: 0.510, tEnd: 0.560, side: -1 },
      { tStart: 0.594, tEnd: 0.676, side: 1 },
      { tStart: 0.718, tEnd: 0.774, side: -1 },
      { tStart: 0.864, tEnd: 0.914, side: -1 },
    ],
    secondBridgeT: 0.215,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -23.8, length: 122, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1 Niki Lauda Kurve Grandstand
      { tFrac: 0.122, lateralDist: -29.0, length: 68, doubleDeck: false, accentHex: 0x16a34a, seatHex: 0x1e293b },
      // Turn 3 Remus Crest Grandstand
      { tFrac: 0.332, lateralDist: -31.0, length: 74, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Turn 4 Rauch Grandstand
      { tFrac: 0.534, lateralDist: -28.0, length: 64, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Final Rindt / T9 Complex Grandstand
      { tFrac: 0.888, lateralDist: -27.5, length: 70, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.085, -1],
      [0.092, 0.150, -1],
      [0.296, 0.372, -1],
      [0.506, 0.568, -1],
      [0.715, 0.922, -1],
    ],
    brakingMarkers: [
      { markers: [0.064, 0.077, 0.089], side: -1 }, // T1 Lauda
      { markers: [0.268, 0.282, 0.295], side: -1 }, // T3 Remus
      { markers: [0.478, 0.492, 0.505], side: -1 }, // T4 Rauch
    ],
  },
  interlagos: {
    id: 'interlagos',
    targetLengthM: 4309,
    pitSide: -1,
    curbScheme: 'brazil',
    pitWallAccentHex: 0x00923f,
    controlPoints: INTERLAGOS_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Interlagos 2 DRS Zones (CCW): Zone 1 Reta Oposta (t 0.260..0.388), Zone 2 Reta dos Boxes
      if (t >= 0.925 || t <= 0.082) return 2;
      if (t >= 0.260 && t <= 0.388) return 1;
      return 0;
    },
    sectorGates: {
      s1: [0.28, 0.46],
      s2: [0.68, 0.84],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const ferradura = cornerFlare(t, 0.475, 0.498, 0.538, 0.562, 6.2);
      const laranjinha = cornerFlare(t, 0.575, 0.592, 0.625, 0.642, 5.4);
      const bico = cornerFlare(t, 0.722, 0.742, 0.772, 0.794, 6.8);
      return base - (ferradura + laranjinha + bico);
    },
    getRightWallBaseOffset: (_p: number, t: number) => {
      const base = 14.2;
      const senna = cornerFlare(t, 0.082, 0.102, 0.138, 0.162, 7.6);
      const curvadSol = cornerFlare(t, 0.175, 0.198, 0.238, 0.265, 6.4);
      const lago = cornerFlare(t, 0.385, 0.405, 0.440, 0.465, 7.8);
      const pinh = cornerFlare(t, 0.652, 0.672, 0.702, 0.724, 6.2);
      const mergJuncao = cornerFlare(t, 0.805, 0.830, 0.885, 0.915, 7.2);
      return base + senna + curvadSol + lago + pinh + mergJuncao;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      }
      if (t < 0.20) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.40) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.62) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.82) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
    },
    leftCurbRuns: [
      [0.084, 0.145],
      [0.185, 0.258],
      [0.392, 0.455],
      [0.485, 0.554],
      [0.582, 0.635],
      [0.656, 0.715],
      [0.732, 0.785],
      [0.808, 0.902], // Junção / Subida apex inside (ends cleanly before Pit Entry)
    ],
    rightCurbRuns: [
      [0.095, 0.158],
      [0.188, 0.260],
      [0.398, 0.460],
      [0.480, 0.548],
      [0.578, 0.630],
      [0.662, 0.720],
      [0.728, 0.782],
      [0.815, 0.912],
    ],
    outerCornerZones: [
      { tStart: 0.102, tEnd: 0.138, side: 1 },
      { tStart: 0.408, tEnd: 0.444, side: 1 },
      { tStart: 0.504, tEnd: 0.538, side: -1 },
      { tStart: 0.742, tEnd: 0.772, side: -1 },
      { tStart: 0.844, tEnd: 0.882, side: 1 },
    ],
    runoffZones: [
      { tStart: 0.088, tEnd: 0.156, side: 1 },
      { tStart: 0.182, tEnd: 0.258, side: 1 },
      { tStart: 0.392, tEnd: 0.458, side: 1 },
      { tStart: 0.482, tEnd: 0.556, side: -1 },
      { tStart: 0.580, tEnd: 0.636, side: -1 },
      { tStart: 0.658, tEnd: 0.718, side: 1 },
      { tStart: 0.728, tEnd: 0.788, side: -1 },
      { tStart: 0.812, tEnd: 0.908, side: 1 },
    ],
    secondBridgeT: 0.315,
    grandstands: [
      // Flagship Double-Deck Reta dos Boxes Grandstand (Right Side)
      { tFrac: 0.996, lateralDist: 23.8, length: 122, doubleDeck: true, accentHex: 0x00923f, seatHex: 0x0f172a },
      // Setor A / Subida dos Boxes Grandstand
      { tFrac: 0.935, lateralDist: 22.8, length: 72, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
      // S do Senna & Curva do Sol Grandstand
      { tFrac: 0.118, lateralDist: 29.0, length: 68, doubleDeck: false, accentHex: 0x00923f, seatHex: 0x1e293b },
      // Descida do Lago / Lake View Grandstand
      { tFrac: 0.422, lateralDist: 29.5, length: 74, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Bico de Pato / Junção Infield Stadium Grandstand
      { tFrac: 0.860, lateralDist: 28.5, length: 68, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, 1],
      [0.001, 0.085, 1],
      [0.090, 0.258, 1],
      [0.390, 0.460, 1],
      [0.482, 0.635, -1],
      [0.728, 0.790, -1],
      [0.810, 0.915, 1],
    ],
    brakingMarkers: [
      { markers: [0.056, 0.068, 0.080], side: 1 }, // S do Senna
      { markers: [0.354, 0.367, 0.380], side: 1 }, // Descida do Lago
      { markers: [0.782, 0.796, 0.808], side: 1 }, // Mergulho / Junção
    ],
  },
  hungaroring: {
    id: 'hungaroring',
    targetLengthM: 4381,
    pitSide: 1,
    curbScheme: 'hungary',
    pitWallAccentHex: WALL_COLOR_GREEN,
    controlPoints: HUNGARORING_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Hungaroring 2 DRS Zones: Main Pit Straight (T14->T1) & T1->T2 Downhill Chute
      if (t >= 0.908 || t <= 0.085) return 1;
      if (t >= 0.158 && t <= 0.222) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.64, 0.80],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.095, 0.114, 0.138, 0.156, 8.2);
      const t3 = cornerFlare(t, 0.292, 0.308, 0.328, 0.344, 5.6);
      const t5 = cornerFlare(t, 0.402, 0.424, 0.464, 0.486, 7.6);
      const t6 = cornerFlare(t, 0.506, 0.518, 0.530, 0.542, 5.4);
      const t89 = cornerFlare(t, 0.566, 0.582, 0.608, 0.622, 6.2);
      const t11 = cornerFlare(t, 0.670, 0.680, 0.694, 0.706, 5.2);
      const t1314 = cornerFlare(t, 0.785, 0.810, 0.878, 0.902, 6.8);
      return base - (t1 + t3 + t5 + t6 + t89 + t11 + t1314);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const t2 = cornerFlare(t, 0.226, 0.244, 0.270, 0.288, 7.4);
      const t4 = cornerFlare(t, 0.350, 0.365, 0.385, 0.398, 6.8);
      const t7 = cornerFlare(t, 0.534, 0.542, 0.554, 0.566, 6.4);
      const t10 = cornerFlare(t, 0.616, 0.624, 0.636, 0.648, 5.8);
      const t12 = cornerFlare(t, 0.732, 0.742, 0.758, 0.772, 6.0);
      return base + t2 + t4 + t7 + t10 + t12;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
        return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
      }
      if (t < 0.24) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      if (t < 0.44) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.66) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.84) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.098, 0.152],
      [0.232, 0.282],
      [0.296, 0.338],
      [0.354, 0.392],
      [0.406, 0.480],
      [0.512, 0.560],
      [0.568, 0.616],
      [0.620, 0.644],
      [0.674, 0.702],
      [0.736, 0.768],
      [0.790, 0.896],
    ],
    rightCurbRuns: [
      [0.104, 0.148],
      [0.228, 0.286],
      [0.300, 0.334],
      [0.352, 0.394],
      [0.412, 0.476],
      [0.510, 0.562],
      [0.572, 0.614],
      [0.618, 0.646],
      [0.678, 0.698],
      [0.734, 0.770],
      [0.796, 0.898],
    ],
    outerCornerZones: [
      { tStart: 0.112, tEnd: 0.140, side: -1 },
      { tStart: 0.244, tEnd: 0.272, side: 1 },
      { tStart: 0.364, tEnd: 0.386, side: 1 },
      { tStart: 0.432, tEnd: 0.466, side: -1 },
      { tStart: 0.742, tEnd: 0.764, side: 1 },
      { tStart: 0.842, tEnd: 0.878, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.100, tEnd: 0.150, side: -1 },
      { tStart: 0.230, tEnd: 0.282, side: 1 },
      { tStart: 0.296, tEnd: 0.338, side: -1 },
      { tStart: 0.354, tEnd: 0.392, side: 1 },
      { tStart: 0.408, tEnd: 0.480, side: -1 },
      { tStart: 0.536, tEnd: 0.562, side: 1 },
      { tStart: 0.570, tEnd: 0.616, side: -1 },
      { tStart: 0.620, tEnd: 0.646, side: 1 },
      { tStart: 0.736, tEnd: 0.768, side: 1 },
      { tStart: 0.792, tEnd: 0.896, side: -1 },
    ],
    secondBridgeT: 0.192,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -23.8, length: 122, doubleDeck: true, accentHex: 0x15803d, seatHex: 0x0f172a },
      // Turn 1 Downhill Hairpin Outer Grandstand
      { tFrac: 0.128, lateralDist: -30.0, length: 72, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 5 Uphill Sweeper Grandstand
      { tFrac: 0.440, lateralDist: -29.5, length: 68, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Turn 12 Valley Bowl Grandstand
      { tFrac: 0.752, lateralDist: 28.5, length: 64, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Turn 13-14 Final Sweeping Right Complex Grandstand
      { tFrac: 0.872, lateralDist: -28.5, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.085, -1],
      [0.095, 0.156, -1],
      [0.228, 0.288, 1],
      [0.402, 0.486, -1],
      [0.785, 0.902, -1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.080, 0.092], side: -1 }, // Turn 1 Downhill Hairpin
      { markers: [0.200, 0.212, 0.224], side: 1 },  // Turn 2 Sweeping Left
      { markers: [0.710, 0.722, 0.734], side: -1 }, // Turn 12 Valley Corner
    ],
  },
  spa: {
    id: 'spa',
    targetLengthM: 7004,
    pitSide: 1,
    curbScheme: 'spa',
    pitWallAccentHex: WALL_COLOR_RED,
    controlPoints: SPA_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Spa-Francorchamps 2 DRS Zones: Main Pit Straight (Bus Stop -> La Source) & Kemmel Straight
      if (t >= 0.906 || t <= 0.082) return 1;
      if (t >= 0.246 && t <= 0.326) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.64, 0.80],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const laSource = cornerFlare(t, 0.086, 0.098, 0.114, 0.124, 8.2);
      const raidillon = cornerFlare(t, 0.212, 0.222, 0.232, 0.242, 5.4);
      const lesCombes = cornerFlare(t, 0.338, 0.348, 0.382, 0.392, 6.8);
      const bruxelles = cornerFlare(t, 0.394, 0.404, 0.424, 0.436, 7.2);
      const fagnes = cornerFlare(t, 0.546, 0.554, 0.562, 0.570, 6.2);
      const stavelot = cornerFlare(t, 0.580, 0.588, 0.610, 0.622, 6.8);
      const busStopR = cornerFlare(t, 0.854, 0.864, 0.874, 0.884, 7.6);
      return base - (laSource + raidillon + lesCombes + bruxelles + fagnes + stavelot + busStopR);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const eauRouge = cornerFlare(t, 0.176, 0.186, 0.206, 0.218, 6.0);
      const raidillonTop = cornerFlare(t, 0.234, 0.240, 0.248, 0.256, 5.8);
      const lesCombesL = cornerFlare(t, 0.358, 0.364, 0.372, 0.380, 5.6);
      const pouhon = cornerFlare(t, 0.436, 0.456, 0.514, 0.530, 7.2);
      const campus = cornerFlare(t, 0.566, 0.570, 0.578, 0.584, 5.4);
      const blanchimont = cornerFlare(t, 0.720, 0.730, 0.746, 0.758, 6.4);
      const busStopL = cornerFlare(t, 0.878, 0.884, 0.892, 0.900, 6.8);
      return base + eauRouge + raidillonTop + lesCombesL + pouhon + campus + blanchimont + busStopL;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      if (t < 0.42) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      if (t < 0.62) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.80) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
    },
    leftCurbRuns: [
      [0.088, 0.122],
      [0.182, 0.248],
      [0.342, 0.390],
      [0.396, 0.432],
      [0.458, 0.524],
      [0.548, 0.618],
      [0.724, 0.752],
      [0.858, 0.896],
    ],
    rightCurbRuns: [
      [0.092, 0.118],
      [0.178, 0.250],
      [0.340, 0.388],
      [0.394, 0.430],
      [0.442, 0.522],
      [0.550, 0.616],
      [0.722, 0.750],
      [0.860, 0.898],
    ],
    outerCornerZones: [
      { tStart: 0.098, tEnd: 0.116, side: -1 },
      { tStart: 0.188, tEnd: 0.210, side: 1 },
      { tStart: 0.218, tEnd: 0.236, side: -1 },
      { tStart: 0.346, tEnd: 0.372, side: -1 },
      { tStart: 0.404, tEnd: 0.424, side: -1 },
      { tStart: 0.468, tEnd: 0.512, side: 1 },
      { tStart: 0.588, tEnd: 0.612, side: -1 },
      { tStart: 0.728, tEnd: 0.748, side: 1 },
      { tStart: 0.860, tEnd: 0.876, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.088, tEnd: 0.122, side: -1 },
      { tStart: 0.180, tEnd: 0.214, side: 1 },
      { tStart: 0.216, tEnd: 0.236, side: -1 },
      { tStart: 0.236, tEnd: 0.252, side: 1 },
      { tStart: 0.342, tEnd: 0.388, side: -1 },
      { tStart: 0.396, tEnd: 0.432, side: -1 },
      { tStart: 0.442, tEnd: 0.524, side: 1 },
      { tStart: 0.548, tEnd: 0.618, side: -1 },
      { tStart: 0.724, tEnd: 0.752, side: 1 },
      { tStart: 0.858, tEnd: 0.880, side: -1 },
      { tStart: 0.880, tEnd: 0.898, side: 1 },
    ],
    secondBridgeT: 0.285,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -23.8, length: 122, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // La Source Hairpin Outer Grandstand
      { tFrac: 0.108, lateralDist: -30.5, length: 74, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Eau Rouge / Raidillon Gold Grandstand
      { tFrac: 0.205, lateralDist: 30.5, length: 82, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Pouhon Fast Sweeper Amphitheater Grandstand
      { tFrac: 0.495, lateralDist: 29.5, length: 76, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Bus Stop Chicane Stadium Grandstand
      { tFrac: 0.874, lateralDist: -30.0, length: 72, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.082, -1],
      [0.088, 0.124, -1],
      [0.180, 0.252, 1],
      [0.340, 0.434, -1],
      [0.440, 0.526, 1],
      [0.856, 0.900, -1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.078, 0.088], side: -1 }, // La Source Hairpin
      { markers: [0.316, 0.328, 0.340], side: -1 }, // Les Combes (Kemmel End)
      { markers: [0.836, 0.848, 0.858], side: -1 }, // Bus Stop Chicane
    ],
  },
  monaco: {
    id: 'monaco',
    targetLengthM: 3337,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 7.4,
    wallOffset: 9.2,
    urbanMode: true,
    tunnelSpan: [0.528, 0.628],
    controlPoints: MONACO_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Monaco 1 DRS Zone: Pit Straight (Anthony Noghès -> Sainte Dévote)
      if (t >= 0.908 || t <= 0.082) return 1;
      return 0;
    },
    sectorGates: {
      s1: [0.28, 0.45],
      s2: [0.64, 0.80],
      s3: [0.84, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -9.2;
      if (Math.abs(p) <= 0.08) return base;
      const steDevote = cornerFlare(t, 0.104, 0.114, 0.128, 0.138, 1.6);
      const casino = cornerFlare(t, 0.238, 0.248, 0.270, 0.282, 1.4);
      const mirabeauH = cornerFlare(t, 0.328, 0.338, 0.352, 0.362, 1.6);
      const portier = cornerFlare(t, 0.498, 0.506, 0.520, 0.526, 1.4);
      const nouvelle = cornerFlare(t, 0.646, 0.656, 0.680, 0.692, 2.0);
      const rascasse = cornerFlare(t, 0.826, 0.836, 0.864, 0.876, 1.6);
      return base - (steDevote + casino + mirabeauH + portier + nouvelle + rascasse);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 9.2;
      const massenet = cornerFlare(t, 0.172, 0.184, 0.212, 0.224, 1.4);
      const fairmont = cornerFlare(t, 0.394, 0.404, 0.422, 0.434, 2.2);
      const tabac = cornerFlare(t, 0.728, 0.734, 0.746, 0.754, 1.6);
      const pool = cornerFlare(t, 0.764, 0.772, 0.802, 0.812, 1.6);
      return base + massenet + fairmont + tabac + pool;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
        if (p < 0.028) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.44) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t >= 0.52 && t <= 0.635) return WALL_COLOR_WHITE;
      if (t < 0.76) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
    },
    leftCurbRuns: [
      [0.106, 0.136],
      [0.176, 0.220],
      [0.240, 0.280],
      [0.332, 0.360],
      [0.396, 0.430],
      [0.498, 0.524],
      [0.648, 0.688],
      [0.730, 0.752],
      [0.768, 0.810],
      [0.828, 0.872],
    ],
    rightCurbRuns: [
      [0.106, 0.136],
      [0.176, 0.220],
      [0.240, 0.280],
      [0.332, 0.360],
      [0.396, 0.430],
      [0.498, 0.524],
      [0.648, 0.688],
      [0.730, 0.752],
      [0.768, 0.810],
      [0.828, 0.872],
    ],
    outerCornerZones: [
      { tStart: 0.110, tEnd: 0.128, side: -1 },
      { tStart: 0.338, tEnd: 0.354, side: -1 },
      { tStart: 0.654, tEnd: 0.678, side: -1 },
      { tStart: 0.734, tEnd: 0.748, side: 1 },
      { tStart: 0.840, tEnd: 0.860, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.106, tEnd: 0.136, side: -1 },
      { tStart: 0.332, tEnd: 0.360, side: -1 },
      { tStart: 0.398, tEnd: 0.432, side: 1 },
      { tStart: 0.650, tEnd: 0.688, side: -1 },
      { tStart: 0.730, tEnd: 0.752, side: 1 },
      { tStart: 0.768, tEnd: 0.808, side: 1 },
      { tStart: 0.830, tEnd: 0.870, side: -1 },
    ],
    secondBridgeT: 0.715,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -18.8, length: 118, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Sainte Dévote Street Corner Grandstand
      { tFrac: 0.122, lateralDist: -21.0, length: 60, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Tabac / Harbor Promenade Grandstand
      { tFrac: 0.742, lateralDist: 21.5, length: 62, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Swimming Pool Complex Grandstands
      { tFrac: 0.788, lateralDist: 20.8, length: 60, doubleDeck: false, accentHex: 0x1d4ed8, seatHex: 0x1e293b },
      // La Rascasse Harbor Quay Grandstand
      { tFrac: 0.844, lateralDist: -20.5, length: 56, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.082, -1],
      [0.104, 0.142, -1],
      [0.238, 0.284, -1],
      [0.330, 0.362, -1],
      [0.646, 0.692, -1],
      [0.764, 0.812, 1],
      [0.826, 0.876, -1],
    ],
    brakingMarkers: [
      { markers: [0.072, 0.084, 0.096], side: -1 }, // Sainte Dévote
      { markers: [0.305, 0.317, 0.329], side: -1 }, // Mirabeau Haute
      { markers: [0.630, 0.638, 0.646], side: -1 }, // Nouvelle Chicane (Tunnel Exit)
    ],
  },
  austin: {
    id: 'austin',
    targetLengthM: 5513,
    pitSide: -1,
    curbScheme: 'usa',
    pitWallAccentHex: WALL_COLOR_RED,
    observationTower: [62, 252],
    controlPoints: AUSTIN_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Austin (COTA) 2 DRS Zones: Steep Uphill Pit Straight (T20->T1) & Long Back Straight (T11->T12)
      if (t >= 0.910 || t <= 0.080) return 1;
      if (t >= 0.445 && t <= 0.600) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.62, 0.78],
      s3: [0.84, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t23 = cornerFlare(t, 0.154, 0.166, 0.190, 0.202, 5.0);
      const t4 = cornerFlare(t, 0.218, 0.226, 0.240, 0.250, 4.8);
      const t6 = cornerFlare(t, 0.286, 0.294, 0.306, 0.316, 4.4);
      const t1415 = cornerFlare(t, 0.684, 0.692, 0.714, 0.724, 5.4);
      const t1618 = cornerFlare(t, 0.748, 0.762, 0.798, 0.812, 6.8);
      return base - (t23 + t4 + t6 + t1415 + t1618);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const t1 = cornerFlare(t, 0.098, 0.112, 0.132, 0.146, 8.2);
      const t3 = cornerFlare(t, 0.198, 0.206, 0.220, 0.228, 4.2);
      const t7 = cornerFlare(t, 0.264, 0.272, 0.284, 0.294, 4.6);
      const t11 = cornerFlare(t, 0.376, 0.390, 0.412, 0.426, 7.8);
      const t12 = cornerFlare(t, 0.610, 0.622, 0.642, 0.656, 8.2);
      const t13 = cornerFlare(t, 0.664, 0.672, 0.684, 0.694, 4.6);
      const t1920 = cornerFlare(t, 0.836, 0.846, 0.880, 0.892, 6.6);
      return base + t1 + t3 + t7 + t11 + t12 + t13 + t1920;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
        return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      }
      if (t < 0.20) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.42) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      if (t < 0.64) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.82) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.104, 0.142],
      [0.158, 0.198],
      [0.202, 0.248],
      [0.268, 0.314],
      [0.382, 0.422],
      [0.614, 0.652],
      [0.666, 0.720],
      [0.752, 0.808],
      [0.838, 0.888],
    ],
    rightCurbRuns: [
      [0.100, 0.144],
      [0.160, 0.196],
      [0.200, 0.246],
      [0.266, 0.312],
      [0.378, 0.424],
      [0.612, 0.654],
      [0.664, 0.718],
      [0.754, 0.806],
      [0.836, 0.890],
    ],
    outerCornerZones: [
      { tStart: 0.110, tEnd: 0.134, side: 1 },
      { tStart: 0.390, tEnd: 0.416, side: 1 },
      { tStart: 0.620, tEnd: 0.646, side: 1 },
      { tStart: 0.696, tEnd: 0.714, side: -1 },
      { tStart: 0.770, tEnd: 0.796, side: -1 },
      { tStart: 0.854, tEnd: 0.880, side: 1 },
    ],
    runoffZones: [
      { tStart: 0.100, tEnd: 0.144, side: 1 },
      { tStart: 0.158, tEnd: 0.198, side: -1 },
      { tStart: 0.200, tEnd: 0.224, side: 1 },
      { tStart: 0.222, tEnd: 0.246, side: -1 },
      { tStart: 0.266, tEnd: 0.290, side: 1 },
      { tStart: 0.290, tEnd: 0.314, side: -1 },
      { tStart: 0.378, tEnd: 0.424, side: 1 },
      { tStart: 0.612, tEnd: 0.654, side: 1 },
      { tStart: 0.664, tEnd: 0.690, side: 1 },
      { tStart: 0.688, tEnd: 0.720, side: -1 },
      { tStart: 0.752, tEnd: 0.808, side: -1 },
      { tStart: 0.836, tEnd: 0.890, side: 1 },
    ],
    secondBridgeT: 0.505,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite left-side pit lane)
      { tFrac: 0.996, lateralDist: 23.8, length: 124, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1 "Big Red" Hilltop Hairpin Grandstand
      { tFrac: 0.121, lateralDist: 29.8, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Esses Sweep Overlook Grandstand
      { tFrac: 0.228, lateralDist: -27.5, length: 68, doubleDeck: false, accentHex: 0x1d4ed8, seatHex: 0x1e293b },
      // Turn 12 Heavy Braking Stadium Grandstand
      { tFrac: 0.631, lateralDist: 29.5, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 16-18 Multi-Apex Carousel Outer Grandstand
      { tFrac: 0.778, lateralDist: -28.0, length: 82, doubleDeck: false, accentHex: 0x1d4ed8, seatHex: 0x1e293b },
      // Turn 19-20 Final Amphitheater Grandstand
      { tFrac: 0.870, lateralDist: 28.5, length: 68, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, 1],
      [0.001, 0.080, 1],
      [0.100, 0.146, 1],
      [0.376, 0.426, 1],
      [0.610, 0.656, 1],
      [0.748, 0.812, -1],
      [0.836, 0.892, 1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.080, 0.092], side: 1 }, // Turn 1 Summit Hairpin
      { markers: [0.352, 0.364, 0.376], side: 1 }, // Turn 11 Back Hairpin
      { markers: [0.586, 0.598, 0.610], side: 1 }, // Turn 12 End of Back Straight
    ],
  },
  monza: {
    id: 'monza',
    targetLengthM: 5793,
    pitSide: 1,
    curbScheme: 'italy',
    pitWallAccentHex: WALL_COLOR_GREEN,
    controlPoints: MONZA_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Monza 2 DRS Zones: Main Rettifilo Straight (Parabolica->Prima Variante) & Serraglio Back Straight (Lesmo 2->Ascari)
      if (t >= 0.892 || t <= 0.132) return 1;
      if (t >= 0.468 && t <= 0.612) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.46],
      s2: [0.62, 0.78],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const primaT1 = cornerFlare(t, 0.146, 0.155, 0.163, 0.172, 7.6);
      const curvaGrande = cornerFlare(t, 0.174, 0.190, 0.228, 0.246, 5.2);
      const roggiaT5 = cornerFlare(t, 0.336, 0.342, 0.350, 0.360, 6.2);
      const lesmo1 = cornerFlare(t, 0.378, 0.392, 0.412, 0.424, 6.8);
      const lesmo2 = cornerFlare(t, 0.432, 0.440, 0.452, 0.462, 6.4);
      const ascariR = cornerFlare(t, 0.640, 0.646, 0.654, 0.662, 5.6);
      const parabolica = cornerFlare(t, 0.728, 0.748, 0.860, 0.884, 8.6);
      return base - (primaT1 + curvaGrande + roggiaT5 + lesmo1 + lesmo2 + ascariR + parabolica);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const primaT2 = cornerFlare(t, 0.162, 0.168, 0.176, 0.184, 6.4);
      const roggiaT4 = cornerFlare(t, 0.322, 0.328, 0.336, 0.344, 6.8);
      const ascariL1 = cornerFlare(t, 0.622, 0.628, 0.636, 0.644, 6.4);
      const ascariL2 = cornerFlare(t, 0.658, 0.664, 0.672, 0.680, 6.0);
      return base + primaT2 + roggiaT4 + ascariL1 + ascariL2;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      if (t < 0.44) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.64) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.82) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.150, 0.174],
      [0.176, 0.240],
      [0.326, 0.354],
      [0.382, 0.420],
      [0.436, 0.458],
      [0.624, 0.676],
      [0.730, 0.880],
    ],
    rightCurbRuns: [
      [0.150, 0.174],
      [0.176, 0.236],
      [0.326, 0.354],
      [0.384, 0.418],
      [0.438, 0.456],
      [0.624, 0.676],
      [0.734, 0.878],
    ],
    outerCornerZones: [
      { tStart: 0.151, tEnd: 0.163, side: -1 },
      { tStart: 0.196, tEnd: 0.224, side: -1 },
      { tStart: 0.326, tEnd: 0.339, side: 1 },
      { tStart: 0.390, tEnd: 0.412, side: -1 },
      { tStart: 0.440, tEnd: 0.456, side: -1 },
      { tStart: 0.626, tEnd: 0.638, side: 1 },
      { tStart: 0.770, tEnd: 0.844, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.148, tEnd: 0.164, side: -1 },
      { tStart: 0.164, tEnd: 0.180, side: 1 },
      { tStart: 0.180, tEnd: 0.236, side: -1 },
      { tStart: 0.324, tEnd: 0.340, side: 1 },
      { tStart: 0.340, tEnd: 0.356, side: -1 },
      { tStart: 0.380, tEnd: 0.420, side: -1 },
      { tStart: 0.436, tEnd: 0.460, side: -1 },
      { tStart: 0.624, tEnd: 0.642, side: 1 },
      { tStart: 0.642, tEnd: 0.658, side: -1 },
      { tStart: 0.660, tEnd: 0.676, side: 1 },
      { tStart: 0.732, tEnd: 0.880, side: -1 },
    ],
    secondBridgeT: 0.540,
    grandstands: [
      // Flagship Double-Deck Rettifilo Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -23.8, length: 126, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Prima Variante Chicane Outer Grandstand
      { tFrac: 0.158, lateralDist: -30.5, length: 76, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Variante della Roggia Grandstand
      { tFrac: 0.332, lateralDist: 29.0, length: 68, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Curva di Lesmo Park Grandstand
      { tFrac: 0.400, lateralDist: -29.0, length: 72, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Variante Ascari Complex Grandstand
      { tFrac: 0.635, lateralDist: 28.5, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Curva Alboreto / Parabolica Outer Sweep Grandstand
      { tFrac: 0.805, lateralDist: -30.5, length: 84, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.132, -1],
      [0.148, 0.240, -1],
      [0.324, 0.358, 1],
      [0.380, 0.460, -1],
      [0.624, 0.678, 1],
      [0.732, 0.880, -1],
    ],
    brakingMarkers: [
      { markers: [0.128, 0.138, 0.148], side: -1 }, // Prima Variante
      { markers: [0.302, 0.312, 0.322], side: -1 }, // Variante della Roggia
      { markers: [0.600, 0.610, 0.620], side: -1 }, // Variante Ascari
      { markers: [0.706, 0.716, 0.726], side: -1 }, // Parabolica
    ],
  },
  suzuka: {
    id: 'suzuka',
    targetLengthM: 5807,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    bridgeDeckSpan: [0.806, 0.848],
    ferrisWheel: [410, -25],
    controlPoints: SUZUKA_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Suzuka 2 DRS Zones: Main Pit Straight (Casio->T1) & Back Straight Overpass (Spoon->130R)
      if (t >= 0.910 || t <= 0.072) return 1;
      if (t >= 0.785 && t <= 0.862) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.28, 0.44],
      s2: [0.60, 0.78],
      s3: [0.87, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const bridgeNarrow = cornerFlare(t, 0.798, 0.808, 0.846, 0.856, -3.6);
      const t12 = cornerFlare(t, 0.078, 0.090, 0.114, 0.128, 7.2);
      const essesR1 = cornerFlare(t, 0.146, 0.153, 0.161, 0.168, 5.0);
      const essesR2 = cornerFlare(t, 0.178, 0.184, 0.192, 0.198, 4.6);
      const degner1 = cornerFlare(t, 0.230, 0.238, 0.248, 0.256, 6.2);
      const degner2 = cornerFlare(t, 0.262, 0.270, 0.282, 0.292, 6.6);
      const hairpin = cornerFlare(t, 0.514, 0.526, 0.544, 0.556, 7.6);
      const casioR = cornerFlare(t, 0.876, 0.882, 0.888, 0.894, 5.2);
      return base - (bridgeNarrow + t12 + essesR1 + essesR2 + degner1 + degner2 + hairpin + casioR);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const bridgeNarrow = cornerFlare(t, 0.798, 0.808, 0.846, 0.856, -3.6);
      const essesL1 = cornerFlare(t, 0.132, 0.140, 0.146, 0.154, 4.8);
      const essesL2 = cornerFlare(t, 0.164, 0.170, 0.178, 0.184, 4.8);
      const dunlop = cornerFlare(t, 0.198, 0.206, 0.220, 0.230, 5.4);
      const curve200R = cornerFlare(t, 0.568, 0.578, 0.606, 0.616, 6.4);
      const spoon = cornerFlare(t, 0.720, 0.732, 0.764, 0.776, 7.8);
      const fast130R = cornerFlare(t, 0.860, 0.868, 0.876, 0.882, 5.4);
      const casioL = cornerFlare(t, 0.888, 0.892, 0.898, 0.904, 5.0);
      return base + bridgeNarrow + essesL1 + essesL2 + dunlop + curve200R + spoon + fast130R + casioL;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
        return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      }
      if (t >= 0.804 && t <= 0.850) {
        return WALL_COLOR_WHITE;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
      if (t < 0.44) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      if (t < 0.64) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.804) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.080, 0.124],
      [0.134, 0.194],
      [0.200, 0.226],
      [0.232, 0.288],
      [0.516, 0.552],
      [0.570, 0.612],
      [0.722, 0.772],
      [0.862, 0.902],
    ],
    rightCurbRuns: [
      [0.082, 0.120],
      [0.134, 0.194],
      [0.200, 0.226],
      [0.234, 0.284],
      [0.520, 0.548],
      [0.570, 0.612],
      [0.722, 0.772],
      [0.862, 0.902],
    ],
    outerCornerZones: [
      { tStart: 0.088, tEnd: 0.114, side: -1 },
      { tStart: 0.206, tEnd: 0.224, side: 1 },
      { tStart: 0.236, tEnd: 0.250, side: -1 },
      { tStart: 0.270, tEnd: 0.286, side: -1 },
      { tStart: 0.524, tEnd: 0.546, side: -1 },
      { tStart: 0.736, tEnd: 0.764, side: 1 },
      { tStart: 0.864, tEnd: 0.876, side: 1 },
      { tStart: 0.880, tEnd: 0.889, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.080, tEnd: 0.124, side: -1 },
      { tStart: 0.134, tEnd: 0.150, side: 1 },
      { tStart: 0.150, tEnd: 0.165, side: -1 },
      { tStart: 0.165, tEnd: 0.180, side: 1 },
      { tStart: 0.180, tEnd: 0.195, side: -1 },
      { tStart: 0.200, tEnd: 0.228, side: 1 },
      { tStart: 0.232, tEnd: 0.252, side: -1 },
      { tStart: 0.264, tEnd: 0.288, side: -1 },
      { tStart: 0.516, tEnd: 0.554, side: -1 },
      { tStart: 0.570, tEnd: 0.614, side: 1 },
      { tStart: 0.722, tEnd: 0.774, side: 1 },
      { tStart: 0.862, tEnd: 0.878, side: 1 },
      { tStart: 0.878, tEnd: 0.890, side: -1 },
      { tStart: 0.890, tEnd: 0.902, side: 1 },
    ],
    secondBridgeT: 0.790,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -23.8, length: 126, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1-2 First Curve Outer Grandstand
      { tFrac: 0.098, lateralDist: -30.5, length: 78, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Esses Hillside Grandstand
      { tFrac: 0.162, lateralDist: -29.0, length: 70, doubleDeck: false, accentHex: 0x1e293b, seatHex: 0x1e293b },
      // Hairpin Bowl Grandstand
      { tFrac: 0.534, lateralDist: -30.5, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Spoon Double-Apex Sweep Grandstand
      { tFrac: 0.746, lateralDist: 29.5, length: 78, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Casio Triangle Stadium Grandstand
      { tFrac: 0.892, lateralDist: 28.0, length: 62, doubleDeck: false, accentHex: 0x1e293b, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.074, -1],
      [0.082, 0.126, -1],
      [0.200, 0.228, 1],
      [0.232, 0.288, -1],
      [0.516, 0.554, -1],
      [0.722, 0.774, 1],
      [0.862, 0.902, 1],
    ],
    brakingMarkers: [
      { markers: [0.056, 0.066, 0.076], side: -1 }, // Turn 1 First Curve
      { markers: [0.222, 0.228, 0.234], side: -1 }, // Degner 1
      { markers: [0.502, 0.510, 0.518], side: -1 }, // Hairpin
      { markers: [0.868, 0.874, 0.880], side: -1 }, // Casio Triangle Chicane
    ],
  },
  silverstone: {
    id: 'silverstone',
    targetLengthM: 5891,
    pitSide: 1,
    curbScheme: 'silverstone',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.8,
    wallOffset: 15.0,
    controlPoints: SILVERSTONE_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Silverstone 2 DRS Zones: Wellington Straight (Aintree->Brooklands) & Hangar Straight (Chapel->Stowe)
      if (t >= 0.242 && t <= 0.314) return 1;
      if (t >= 0.595 && t <= 0.762) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.62, 0.78],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -15.0;
      if (Math.abs(p) <= 0.08) return base;
      const abbey = cornerFlare(t, 0.095, 0.101, 0.109, 0.116, 6.6);
      const village = cornerFlare(t, 0.156, 0.168, 0.186, 0.195, 7.6);
      const luffieldWoodcote = cornerFlare(t, 0.333, 0.346, 0.370, 0.384, 8.2);
      const copse = cornerFlare(t, 0.448, 0.456, 0.466, 0.474, 7.4);
      const beckettsR1 = cornerFlare(t, 0.495, 0.501, 0.509, 0.516, 6.4);
      const beckettsR2 = cornerFlare(t, 0.541, 0.547, 0.557, 0.565, 6.6);
      const stowe = cornerFlare(t, 0.762, 0.770, 0.782, 0.792, 8.6);
      const club = cornerFlare(t, 0.848, 0.860, 0.888, 0.900, 8.4);
      return base - (abbey + village + luffieldWoodcote + copse + beckettsR1 + beckettsR2 + stowe + club);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 15.0;
      const farm = cornerFlare(t, 0.116, 0.123, 0.133, 0.141, 6.2);
      const loopAintree = cornerFlare(t, 0.196, 0.206, 0.228, 0.238, 7.8);
      const brooklands = cornerFlare(t, 0.312, 0.319, 0.327, 0.334, 7.4);
      const maggotts = cornerFlare(t, 0.475, 0.481, 0.489, 0.495, 6.2);
      const beckettsL2 = cornerFlare(t, 0.517, 0.524, 0.534, 0.541, 6.6);
      const chapel = cornerFlare(t, 0.568, 0.575, 0.584, 0.592, 6.0);
      const vale = cornerFlare(t, 0.812, 0.822, 0.838, 0.848, 7.4);
      return base + farm + loopAintree + brooklands + maggotts + beckettsL2 + chapel + vale;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.42) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      if (t < 0.62) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
      if (t < 0.80) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.096, 0.138],
      [0.158, 0.234],
      [0.314, 0.380],
      [0.450, 0.588],
      [0.764, 0.788],
      [0.814, 0.896],
    ],
    rightCurbRuns: [
      [0.096, 0.138],
      [0.160, 0.234],
      [0.314, 0.380],
      [0.450, 0.588],
      [0.764, 0.788],
      [0.814, 0.896],
    ],
    outerCornerZones: [
      { tStart: 0.100, tEnd: 0.112, side: -1 },
      { tStart: 0.168, tEnd: 0.188, side: -1 },
      { tStart: 0.317, tEnd: 0.330, side: 1 },
      { tStart: 0.346, tEnd: 0.372, side: -1 },
      { tStart: 0.454, tEnd: 0.468, side: -1 },
      { tStart: 0.546, tEnd: 0.562, side: -1 },
      { tStart: 0.768, tEnd: 0.786, side: -1 },
      { tStart: 0.860, tEnd: 0.886, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.096, tEnd: 0.115, side: -1 },
      { tStart: 0.116, tEnd: 0.138, side: 1 },
      { tStart: 0.158, tEnd: 0.194, side: -1 },
      { tStart: 0.196, tEnd: 0.236, side: 1 },
      { tStart: 0.314, tEnd: 0.332, side: 1 },
      { tStart: 0.334, tEnd: 0.382, side: -1 },
      { tStart: 0.450, tEnd: 0.472, side: -1 },
      { tStart: 0.476, tEnd: 0.494, side: 1 },
      { tStart: 0.496, tEnd: 0.514, side: -1 },
      { tStart: 0.518, tEnd: 0.540, side: 1 },
      { tStart: 0.542, tEnd: 0.564, side: -1 },
      { tStart: 0.570, tEnd: 0.590, side: 1 },
      { tStart: 0.764, tEnd: 0.790, side: -1 },
      { tStart: 0.814, tEnd: 0.846, side: 1 },
      { tStart: 0.850, tEnd: 0.898, side: -1 },
    ],
    secondBridgeT: 0.675,
    grandstands: [
      // Flagship Double-Deck Hamilton Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.6, length: 128, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Abbey / Farm Opening Corner Grandstand
      { tFrac: 0.106, lateralDist: -30.5, length: 72, doubleDeck: false, accentHex: 0x1d4ed8, seatHex: 0x1e293b },
      // Village & The Loop Arena Grandstand
      { tFrac: 0.178, lateralDist: -31.5, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Brooklands / Luffield / Woodcote Stadium Complex Grandstand
      { tFrac: 0.356, lateralDist: -31.5, length: 84, doubleDeck: false, accentHex: 0x111827, seatHex: 0x1e293b },
      // Copse Fast Sweeper Grandstand
      { tFrac: 0.460, lateralDist: -30.5, length: 72, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Maggotts–Becketts–Chapel High-Speed Sweep Grandstand
      { tFrac: 0.532, lateralDist: -31.0, length: 82, doubleDeck: false, accentHex: 0x1d4ed8, seatHex: 0x1e293b },
      // Stowe Corner Outer Grandstand
      { tFrac: 0.776, lateralDist: -31.0, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Club Final Corner Stadium Grandstand
      { tFrac: 0.876, lateralDist: -31.5, length: 80, doubleDeck: false, accentHex: 0x111827, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.93, 0.999, -1],
      [0.001, 0.088, -1],
      [0.096, 0.138, -1],
      [0.158, 0.194, -1],
      [0.334, 0.382, -1],
      [0.450, 0.472, -1],
      [0.496, 0.564, -1],
      [0.764, 0.790, -1],
      [0.850, 0.898, -1],
    ],
    brakingMarkers: [
      { markers: [0.142, 0.150, 0.158], side: -1 }, // Village
      { markers: [0.296, 0.305, 0.314], side: 1 },  // Brooklands
      { markers: [0.744, 0.754, 0.764], side: -1 }, // Stowe
      { markers: [0.800, 0.808, 0.816], side: 1 },  // Vale
    ],
  },
  mexico: {
    id: 'mexico',
    targetLengthM: 4304,
    pitSide: 1,
    curbScheme: 'mexico',
    pitWallAccentHex: WALL_COLOR_GREEN,
    halfWidth: 8.8,
    wallOffset: 14.2,
    controlPoints: MEXICO_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Hermanos Rodríguez 2 DRS Zones: Main Pit Straight (Peraltada->T1) & Second Straight (T3->T4)
      if (t >= 0.936 || t <= 0.148) return 1;
      if (t >= 0.248 && t <= 0.348) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.64, 0.78],
      s3: [0.84, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.150, 0.162, 0.184, 0.194, 8.0);
      const t3 = cornerFlare(t, 0.212, 0.220, 0.234, 0.244, 5.8);
      const t6 = cornerFlare(t, 0.396, 0.412, 0.450, 0.468, 7.0);
      const essesR1 = cornerFlare(t, 0.500, 0.512, 0.528, 0.538, 5.8);
      const essesR2 = cornerFlare(t, 0.570, 0.580, 0.592, 0.602, 5.4);
      const essesR3 = cornerFlare(t, 0.630, 0.638, 0.650, 0.660, 5.8);
      const t12 = cornerFlare(t, 0.686, 0.696, 0.710, 0.720, 7.2);
      const t15 = cornerFlare(t, 0.770, 0.780, 0.798, 0.810, 6.6);
      const peraltada = cornerFlare(t, 0.874, 0.888, 0.916, 0.930, 7.6);
      return base - (t1 + t3 + t6 + essesR1 + essesR2 + essesR3 + t12 + t15 + peraltada);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const t2 = cornerFlare(t, 0.192, 0.200, 0.208, 0.216, 5.6);
      const t45 = cornerFlare(t, 0.354, 0.366, 0.386, 0.398, 6.8);
      const essesL1 = cornerFlare(t, 0.540, 0.548, 0.562, 0.570, 5.6);
      const essesL2 = cornerFlare(t, 0.600, 0.610, 0.622, 0.632, 5.6);
      const t1314 = cornerFlare(t, 0.736, 0.746, 0.764, 0.774, 7.2);
      return base + t2 + t45 + essesL1 + essesL2 + t1314;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      }
      if (t < 0.24) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.44) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      if (t < 0.64) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
      if (t < 0.80) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
    },
    leftCurbRuns: [
      [0.152, 0.242],
      [0.356, 0.394],
      [0.398, 0.464],
      [0.502, 0.658],
      [0.688, 0.718],
      [0.738, 0.810],
      [0.876, 0.928],
    ],
    rightCurbRuns: [
      [0.152, 0.242],
      [0.356, 0.394],
      [0.398, 0.464],
      [0.502, 0.658],
      [0.688, 0.718],
      [0.738, 0.810],
      [0.876, 0.902],
    ],
    outerCornerZones: [
      { tStart: 0.158, tEnd: 0.184, side: -1 },
      { tStart: 0.364, tEnd: 0.388, side: 1 },
      { tStart: 0.414, tEnd: 0.448, side: -1 },
      { tStart: 0.694, tEnd: 0.714, side: -1 },
      { tStart: 0.888, tEnd: 0.916, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.152, tEnd: 0.190, side: -1 },
      { tStart: 0.192, tEnd: 0.214, side: 1 },
      { tStart: 0.216, tEnd: 0.242, side: -1 },
      { tStart: 0.356, tEnd: 0.394, side: 1 },
      { tStart: 0.398, tEnd: 0.464, side: -1 },
      { tStart: 0.502, tEnd: 0.536, side: -1 },
      { tStart: 0.540, tEnd: 0.568, side: 1 },
      { tStart: 0.572, tEnd: 0.598, side: -1 },
      { tStart: 0.602, tEnd: 0.628, side: 1 },
      { tStart: 0.632, tEnd: 0.658, side: -1 },
      { tStart: 0.688, tEnd: 0.718, side: -1 },
      { tStart: 0.738, tEnd: 0.770, side: 1 },
      { tStart: 0.772, tEnd: 0.810, side: -1 },
      { tStart: 0.876, tEnd: 0.928, side: -1 },
    ],
    secondBridgeT: 0.295,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -23.8, length: 126, doubleDeck: true, accentHex: 0x15803d, seatHex: 0x0f172a },
      // Turn 1-3 Moisés Solana Outer Grandstand
      { tFrac: 0.172, lateralDist: -30.5, length: 72, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 4-6 Technical Complex Outer Grandstand
      { tFrac: 0.422, lateralDist: -30.0, length: 70, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Iconic Foro Sol "Zona del Estadio" — South/Left Entry Stand
      { tFrac: 0.724, lateralDist: -26.0, length: 50, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Iconic Foro Sol "Zona del Estadio" — North/Right Entry Stand
      { tFrac: 0.724, lateralDist: 26.0, length: 50, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Iconic Foro Sol "Zona del Estadio" — Left Infield Exit Stand (compact for clean clearance)
      { tFrac: 0.785, lateralDist: -28.0, length: 40, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Iconic Foro Sol "Zona del Estadio" — Right Outer Bowl Stand
      { tFrac: 0.758, lateralDist: 30.0, length: 58, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Iconic Foro Sol "Zona del Estadio" — Right Stadium Exit Stand
      { tFrac: 0.808, lateralDist: 26.0, length: 44, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Peraltada Final Sweeper Grandstand
      { tFrac: 0.902, lateralDist: -30.0, length: 74, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.935, 0.999, -1],
      [0.001, 0.148, -1],
      [0.152, 0.242, -1],
      [0.356, 0.394, 1],
      [0.398, 0.464, -1],
      [0.690, 0.722, -1],
      [0.876, 0.928, -1],
    ],
    brakingMarkers: [
      { markers: [0.124, 0.136, 0.148], side: -1 }, // Turn 1 Moisés Solana
      { markers: [0.326, 0.338, 0.350], side: -1 }, // Turn 4 Back Straight End
      { markers: [0.662, 0.674, 0.686], side: -1 }, // Turn 12 Stadium Entry
    ],
  },
  shanghai: {
    id: 'shanghai',
    targetLengthM: 5451,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.2,
    wallOffset: 14.5,
    controlPoints: SHANGHAI_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Shanghai 2 DRS Zones: Main Pit Straight (T16->T1) & Ultra-Long Back Straight (T13->T14)
      if (t >= 0.922 || t <= 0.095) return 1;
      if (t >= 0.645 && t <= 0.818) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.64, 0.78],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.5;
      if (Math.abs(p) <= 0.08) return base;
      const t12 = cornerFlare(t, 0.112, 0.138, 0.228, 0.246, 8.6);
      const t56 = cornerFlare(t, 0.336, 0.354, 0.382, 0.396, 6.8);
      const t910 = cornerFlare(t, 0.498, 0.518, 0.550, 0.568, 7.0);
      const t1112 = cornerFlare(t, 0.588, 0.602, 0.624, 0.638, 8.2);
      const t14 = cornerFlare(t, 0.824, 0.838, 0.858, 0.870, 8.4);
      const t16 = cornerFlare(t, 0.874, 0.884, 0.900, 0.912, 5.6);
      return base - (t12 + t56 + t910 + t1112 + t14 + t16);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.5;
      const t34 = cornerFlare(t, 0.246, 0.258, 0.292, 0.308, 7.6);
      const t78 = cornerFlare(t, 0.402, 0.422, 0.472, 0.492, 6.8);
      return base + t34 + t78;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      }
      if (t < 0.25) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.48) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      if (t < 0.65) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.83) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.105, 0.244],
      [0.248, 0.306],
      [0.336, 0.392],
      [0.402, 0.488],
      [0.502, 0.562],
      [0.590, 0.634],
      [0.826, 0.908],
    ],
    rightCurbRuns: [
      [0.105, 0.244],
      [0.248, 0.306],
      [0.336, 0.392],
      [0.402, 0.488],
      [0.502, 0.562],
      [0.590, 0.634],
      [0.826, 0.896],
    ],
    outerCornerZones: [
      { tStart: 0.128, tEnd: 0.172, side: -1 },
      { tStart: 0.354, tEnd: 0.380, side: -1 },
      { tStart: 0.432, tEnd: 0.468, side: 1 },
      { tStart: 0.600, tEnd: 0.624, side: -1 },
      { tStart: 0.834, tEnd: 0.860, side: -1 },
      { tStart: 0.882, tEnd: 0.898, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.114, tEnd: 0.244, side: -1 },
      { tStart: 0.248, tEnd: 0.302, side: 1 },
      { tStart: 0.340, tEnd: 0.390, side: -1 },
      { tStart: 0.406, tEnd: 0.484, side: 1 },
      { tStart: 0.504, tEnd: 0.560, side: -1 },
      { tStart: 0.592, tEnd: 0.632, side: -1 },
      { tStart: 0.828, tEnd: 0.866, side: -1 },
      { tStart: 0.874, tEnd: 0.904, side: -1 },
    ],
    secondBridgeT: 0.735,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.994, lateralDist: -24.4, length: 132, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Iconic Turn 1-2 Spiral Double-Deck Grandstand
      { tFrac: 0.165, lateralDist: -31.5, length: 92, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 3-4 Technical Complex Inner/Outer Grandstand
      { tFrac: 0.365, lateralDist: -30.5, length: 74, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
      // Turn 7-8 High-Speed Esses Grandstand
      { tFrac: 0.440, lateralDist: 30.5, length: 72, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Turn 11-12 Hairpin Grandstand
      { tFrac: 0.610, lateralDist: -31.0, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 14 Back Straight Hairpin Grandstand
      { tFrac: 0.846, lateralDist: -31.5, length: 82, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 16 Final Corner Closing Stand
      { tFrac: 0.888, lateralDist: -28.5, length: 68, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.925, 0.999, -1],
      [0.001, 0.105, -1],
      [0.115, 0.244, -1],
      [0.592, 0.634, -1],
      [0.826, 0.908, -1],
    ],
    brakingMarkers: [
      { markers: [0.082, 0.094, 0.106], side: -1 }, // Turn 1 Snail Entry
      { markers: [0.568, 0.580, 0.590], side: -1 }, // Turn 11 Hairpin
      { markers: [0.806, 0.818, 0.828], side: -1 }, // Turn 14 Back Straight End
    ],
  },
  melbourne: {
    id: 'melbourne',
    targetLengthM: 5278,
    pitSide: 1,
    curbScheme: 'australia',
    pitWallAccentHex: WALL_COLOR_GREEN,
    halfWidth: 9.0,
    wallOffset: 13.8,
    controlPoints: MELBOURNE_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Melbourne Albert Park 2 DRS Zones: Main Pit Straight (T14->T1) & Fast Lakeside Back Straight (T10->T11)
      if (t >= 0.916 || t <= 0.095) return 1;
      if (t >= 0.492 && t <= 0.605) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.28, 0.44],
      s2: [0.60, 0.78],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -13.8;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.098, 0.106, 0.114, 0.120, 6.2);
      const t34 = cornerFlare(t, 0.184, 0.205, 0.238, 0.252, 6.4);
      const t6 = cornerFlare(t, 0.314, 0.324, 0.332, 0.340, 7.6);
      const t8 = cornerFlare(t, 0.428, 0.436, 0.446, 0.454, 5.4);
      const t10 = cornerFlare(t, 0.470, 0.476, 0.484, 0.492, 5.8);
      const t11 = cornerFlare(t, 0.614, 0.628, 0.640, 0.652, 8.2);
      const t13 = cornerFlare(t, 0.790, 0.800, 0.808, 0.818, 5.6);
      const t14 = cornerFlare(t, 0.864, 0.874, 0.884, 0.892, 6.2);
      return base - (t1 + t34 + t6 + t8 + t10 + t11 + t13 + t14);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 13.8;
      const t2 = cornerFlare(t, 0.116, 0.121, 0.127, 0.135, 5.8);
      const t5 = cornerFlare(t, 0.252, 0.258, 0.265, 0.274, 5.4);
      const t7 = cornerFlare(t, 0.336, 0.341, 0.348, 0.356, 6.4);
      const t9 = cornerFlare(t, 0.452, 0.458, 0.466, 0.474, 6.4);
      return base + t2 + t5 + t7 + t9;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
      if (t < 0.42) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      if (t < 0.62) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.82) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.098, 0.134], // T1-T2 Jones/Brabham chicane
      [0.184, 0.268], // T3-T5 flowing sequence
      [0.314, 0.354], // T6-T7 technical braking chicane
      [0.428, 0.490], // T8-T10 Lakeside fast chicane
      [0.614, 0.652], // T11 heavy braking slow right
      [0.790, 0.818], // T13 penultimate right
      [0.864, 0.892], // T14 final right onto Main Straight
    ],
    rightCurbRuns: [
      [0.098, 0.134], // T1-T2 chicane
      [0.184, 0.268], // T3-T5 sequence
      [0.314, 0.354], // T6-T7 chicane
      [0.428, 0.490], // T8-T10 chicane
      [0.614, 0.652], // T11 inside/exit
      [0.790, 0.818], // T13 inside apex
      [0.864, 0.892], // T14 inside apex (ends cleanly before Pit Entry)
    ],
    outerCornerZones: [
      { tStart: 0.102, tEnd: 0.115, side: -1 },
      { tStart: 0.204, tEnd: 0.236, side: -1 },
      { tStart: 0.320, tEnd: 0.334, side: -1 },
      { tStart: 0.456, tEnd: 0.468, side: 1 },
      { tStart: 0.622, tEnd: 0.644, side: -1 },
      { tStart: 0.796, tEnd: 0.812, side: -1 },
      { tStart: 0.870, tEnd: 0.886, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.100, tEnd: 0.116, side: -1 },
      { tStart: 0.118, tEnd: 0.132, side: 1 },
      { tStart: 0.186, tEnd: 0.246, side: -1 },
      { tStart: 0.252, tEnd: 0.268, side: 1 },
      { tStart: 0.316, tEnd: 0.335, side: -1 },
      { tStart: 0.337, tEnd: 0.352, side: 1 },
      { tStart: 0.430, tEnd: 0.448, side: -1 },
      { tStart: 0.453, tEnd: 0.468, side: 1 },
      { tStart: 0.471, tEnd: 0.488, side: -1 },
      { tStart: 0.616, tEnd: 0.650, side: -1 },
      { tStart: 0.792, tEnd: 0.816, side: -1 },
      { tStart: 0.866, tEnd: 0.890, side: -1 },
    ],
    secondBridgeT: 0.550,
    grandstands: [
      // Flagship Double-Deck Brabham / Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.2, length: 128, doubleDeck: true, accentHex: 0x15803d, seatHex: 0x0f172a },
      // Turn 1-2 Jones / Brabham Outer Chicane Grandstand
      { tFrac: 0.114, lateralDist: -29.5, length: 76, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
      // Turn 3-4 Parkland Sweeper Outer Grandstand
      { tFrac: 0.214, lateralDist: -29.5, length: 72, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Turn 6-7 Lakeside Technical Chicane Outer Grandstand
      { tFrac: 0.328, lateralDist: -30.5, length: 72, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Turn 11 Heavy Braking Outer Grandstand
      { tFrac: 0.632, lateralDist: -31.0, length: 78, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 13-14 Final Prost/Mansell Outer Grandstand
      { tFrac: 0.876, lateralDist: -29.5, length: 74, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.920, 0.999, -1],
      [0.001, 0.098, -1],
      [0.100, 0.135, -1],
      [0.314, 0.354, -1],
      [0.614, 0.652, -1],
      [0.864, 0.896, -1],
    ],
    brakingMarkers: [
      { markers: [0.076, 0.088, 0.098], side: -1 }, // Turn 1 Jones
      { markers: [0.292, 0.304, 0.315], side: -1 }, // Turn 6 Technical Chicane
      { markers: [0.592, 0.604, 0.614], side: -1 }, // Turn 11 Back Straight End
    ],
  },
  bahrain: {
    id: 'bahrain',
    targetLengthM: 5412,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.2,
    wallOffset: 14.2,
    desertMode: true,
    controlPoints: BAHRAIN_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Bahrain Sakhir 3 DRS Zones: Main Pit Straight (T15->T1), T3->T4 Straight & Back Straight (T10->T11)
      if (t >= 0.916 || t <= 0.104) return 1;
      if (t >= 0.162 && t <= 0.232) return 2;
      if (t >= 0.506 && t <= 0.622) return 3;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.60, 0.78],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.110, 0.122, 0.132, 0.140, 8.4);
      const t4 = cornerFlare(t, 0.236, 0.246, 0.268, 0.278, 7.2);
      const t6 = cornerFlare(t, 0.296, 0.304, 0.312, 0.320, 6.2);
      const t8 = cornerFlare(t, 0.360, 0.376, 0.390, 0.402, 8.4);
      const t12 = cornerFlare(t, 0.644, 0.654, 0.696, 0.706, 6.8);
      const t14 = cornerFlare(t, 0.850, 0.862, 0.882, 0.892, 7.6);
      return base - (t1 + t4 + t6 + t8 + t12 + t14);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const t2 = cornerFlare(t, 0.134, 0.140, 0.150, 0.158, 6.6);
      const t5 = cornerFlare(t, 0.280, 0.287, 0.295, 0.302, 5.8);
      const t7 = cornerFlare(t, 0.318, 0.324, 0.346, 0.354, 6.0);
      const t910 = cornerFlare(t, 0.428, 0.440, 0.492, 0.504, 7.4);
      const t11 = cornerFlare(t, 0.624, 0.632, 0.640, 0.648, 6.2);
      return base + t2 + t5 + t7 + t910 + t11;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.42) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      if (t < 0.62) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.82) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.110, 0.156], // T1-T2 heavy braking right + left flick
      [0.236, 0.274], // T4 wide right
      [0.280, 0.352], // T5-T7 Desert Esses
      [0.360, 0.412], // T8 hairpin
      [0.428, 0.502], // T9-T10 double-apex left
      [0.624, 0.704], // T11-T13 flowing sweeps
      [0.850, 0.890], // T14-T15 final right onto Pit Straight
    ],
    rightCurbRuns: [
      [0.110, 0.156],
      [0.236, 0.274],
      [0.280, 0.352],
      [0.360, 0.412],
      [0.428, 0.502],
      [0.624, 0.704],
      [0.850, 0.888], // Ends cleanly before Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.118, tEnd: 0.133, side: -1 },
      { tStart: 0.244, tEnd: 0.268, side: -1 },
      { tStart: 0.372, tEnd: 0.398, side: -1 },
      { tStart: 0.448, tEnd: 0.486, side: 1 },
      { tStart: 0.658, tEnd: 0.692, side: -1 },
      { tStart: 0.860, tEnd: 0.884, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.112, tEnd: 0.134, side: -1 },
      { tStart: 0.136, tEnd: 0.156, side: 1 },
      { tStart: 0.238, tEnd: 0.274, side: -1 },
      { tStart: 0.282, tEnd: 0.296, side: 1 },
      { tStart: 0.298, tEnd: 0.316, side: -1 },
      { tStart: 0.320, tEnd: 0.350, side: 1 },
      { tStart: 0.362, tEnd: 0.408, side: -1 },
      { tStart: 0.430, tEnd: 0.500, side: 1 },
      { tStart: 0.626, tEnd: 0.646, side: 1 },
      { tStart: 0.648, tEnd: 0.702, side: -1 },
      { tStart: 0.852, tEnd: 0.888, side: -1 },
    ],
    secondBridgeT: 0.562,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.995, lateralDist: -24.4, length: 132, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1 Heavy Braking Outer Grandstand
      { tFrac: 0.126, lateralDist: -31.5, length: 82, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 4 Desert Hill Outer Grandstand
      { tFrac: 0.248, lateralDist: -30.5, length: 74, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
      // Turn 8 Oasis Hairpin Outer Grandstand
      { tFrac: 0.382, lateralDist: -31.5, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 9-10 Outer Hairpin Grandstand
      { tFrac: 0.484, lateralDist: 30.5, length: 72, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Turn 14-15 Final Corner Grandstand
      { tFrac: 0.862, lateralDist: -30.5, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.920, 0.999, -1],
      [0.001, 0.106, -1],
      [0.112, 0.136, -1],
      [0.360, 0.402, -1],
      [0.850, 0.892, -1],
    ],
    brakingMarkers: [
      { markers: [0.090, 0.102, 0.112], side: -1 }, // Turn 1 Heavy Braking
      { markers: [0.214, 0.226, 0.236], side: -1 }, // Turn 4 Heavy Braking
      { markers: [0.828, 0.840, 0.850], side: -1 }, // Turn 14 Final Corner
    ],
  },
  barcelona: {
    id: 'barcelona',
    targetLengthM: 4657,
    pitSide: 1,
    curbScheme: 'spain',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.0,
    wallOffset: 14.2,
    mediterraneanMode: true,
    controlPoints: BARCELONA_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Barcelona 2 DRS Zones: Long Main Pit Straight (T14->T1) & Back Straight into La Caixa (T9->T10)
      if (t >= 0.916 || t <= 0.106) return 1;
      if (t >= 0.562 && t <= 0.650) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.60, 0.77],
      s3: [0.86, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.114, 0.126, 0.138, 0.145, 8.2);
      const t3 = cornerFlare(t, 0.162, 0.180, 0.275, 0.292, 6.8);
      const t4 = cornerFlare(t, 0.298, 0.312, 0.332, 0.344, 6.8);
      const t9 = cornerFlare(t, 0.500, 0.514, 0.542, 0.556, 7.0);
      const t12 = cornerFlare(t, 0.692, 0.706, 0.728, 0.742, 7.6);
      const t1314 = cornerFlare(t, 0.865, 0.880, 0.908, 0.920, 6.4);
      return base - (t1 + t3 + t4 + t9 + t12 + t1314);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const t2 = cornerFlare(t, 0.140, 0.145, 0.156, 0.164, 6.4);
      const t5 = cornerFlare(t, 0.372, 0.386, 0.402, 0.415, 7.6);
      const t7 = cornerFlare(t, 0.430, 0.445, 0.474, 0.486, 5.8);
      const t10 = cornerFlare(t, 0.656, 0.674, 0.686, 0.694, 8.2);
      return base + t2 + t5 + t7 + t10;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      }
      if (t < 0.25) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.45) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.65) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.82) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.114, 0.160], // T1-T2 Elf Chicane
      [0.166, 0.288], // T3 Renault long right
      [0.298, 0.342], // T4 Repsol right
      [0.372, 0.414], // T5 Seat left
      [0.428, 0.494], // T6-T8 mid-sector
      [0.502, 0.556], // T9 Campsa fast right
      [0.654, 0.742], // T10 La Caixa + T11-T12 Stadium
      [0.780, 0.916], // T13-T14 New Holland fast final sweeps
    ],
    rightCurbRuns: [
      [0.114, 0.160],
      [0.166, 0.288],
      [0.298, 0.342],
      [0.372, 0.414],
      [0.428, 0.494],
      [0.502, 0.556],
      [0.654, 0.742],
      [0.780, 0.888], // Ends cleanly well before Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.120, tEnd: 0.138, side: -1 },
      { tStart: 0.198, tEnd: 0.262, side: -1 },
      { tStart: 0.310, tEnd: 0.332, side: -1 },
      { tStart: 0.382, tEnd: 0.406, side: 1 },
      { tStart: 0.514, tEnd: 0.544, side: -1 },
      { tStart: 0.664, tEnd: 0.688, side: 1 },
      { tStart: 0.706, tEnd: 0.730, side: -1 },
      { tStart: 0.878, tEnd: 0.904, side: -1 },
    ],
    runoffZones: [
      { tStart: 0.116, tEnd: 0.140, side: -1 },
      { tStart: 0.142, tEnd: 0.160, side: 1 },
      { tStart: 0.166, tEnd: 0.286, side: -1 },
      { tStart: 0.298, tEnd: 0.340, side: -1 },
      { tStart: 0.372, tEnd: 0.414, side: 1 },
      { tStart: 0.432, tEnd: 0.480, side: 1 },
      { tStart: 0.502, tEnd: 0.554, side: -1 },
      { tStart: 0.656, tEnd: 0.690, side: 1 },
      { tStart: 0.692, tEnd: 0.740, side: -1 },
      { tStart: 0.865, tEnd: 0.914, side: -1 },
    ],
    secondBridgeT: 0.606,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.4, length: 132, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1-2 Elf Chicane Outer Grandstand
      { tFrac: 0.132, lateralDist: -31.0, length: 82, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 3 Renault Long Sweeping Curve Outer Grandstand
      { tFrac: 0.218, lateralDist: -30.5, length: 84, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
      // Turn 5 Seat Technical Left Outer Grandstand
      { tFrac: 0.392, lateralDist: 30.5, length: 72, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Turn 10-12 Stadium Bowl Grandstand
      { tFrac: 0.714, lateralDist: -31.5, length: 86, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 14 Final Corner Grandstand
      { tFrac: 0.896, lateralDist: -30.5, length: 76, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.920, 0.999, -1],
      [0.001, 0.110, -1],
      [0.114, 0.142, -1],
      [0.372, 0.415, 1],
      [0.656, 0.692, 1],
      [0.694, 0.742, -1],
      [0.865, 0.916, -1],
    ],
    brakingMarkers: [
      { markers: [0.092, 0.104, 0.114], side: -1 }, // Turn 1 Elf
      { markers: [0.352, 0.362, 0.372], side: 1 },  // Turn 5 Seat
      { markers: [0.634, 0.645, 0.656], side: 1 },  // Turn 10 La Caixa
    ],
  },
  baku: {
    id: 'baku',
    targetLengthM: 6003,
    pitSide: -1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 7.8,
    wallOffset: 11.2,
    urbanMode: true,
    controlPoints: BAKU_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Baku 2 DRS Zones: Main Pit Straight (into T1) & Open Fast Semi-Curve -> Long Waterfront Straight (into Final Corner braking)
      if (t >= 0.908 || t <= 0.086) return 1;
      if (t >= 0.662 && t <= 0.826) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.26, 0.40],
      s2: [0.58, 0.73],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -11.2;
      if (Math.abs(p) <= 0.08) return base;
      // Narrow Old Town Castle pinch (T8-T12, t 0.470..0.580) down to -9.35m for tight walled canyon feel
      const narrowOldTown = cornerFlare(t, 0.470, 0.488, 0.562, 0.580, -1.85);
      // Slight outer pockets at sharp 90° right turns where barriers step back cleanly
      const t3 = cornerFlare(t, 0.300, 0.308, 0.324, 0.332, 1.8);
      const t4 = cornerFlare(t, 0.354, 0.362, 0.378, 0.386, 1.8);
      const t14 = cornerFlare(t, 0.592, 0.602, 0.620, 0.628, 1.8);
      return base + Math.abs(narrowOldTown) - (t3 + t4 + t14);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 11.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      // Narrow Old Town Castle pinch (T8-T12, t 0.470..0.580) down to +9.35m
      const narrowOldTown = cornerFlare(t, 0.470, 0.488, 0.562, 0.580, -1.85);
      const t1 = cornerFlare(t, 0.096, 0.104, 0.118, 0.126, 2.2);
      const t2 = cornerFlare(t, 0.198, 0.206, 0.220, 0.228, 2.2);
      const t6 = cornerFlare(t, 0.420, 0.428, 0.444, 0.454, 1.4);
      const t15 = cornerFlare(t, 0.626, 0.632, 0.646, 0.654, 1.8);
      const tFinal = cornerFlare(t, 0.842, 0.850, 0.868, 0.878, 2.6);
      return base - Math.abs(narrowOldTown) + t1 + t2 + t6 + t15 + tFinal;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.38) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      if (t < 0.54) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.72) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.86) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
    },
    leftCurbRuns: [
      [0.096, 0.124], // T1 90° left
      [0.198, 0.228], // T2 90° left
      [0.300, 0.330], // T3 90° right
      [0.356, 0.386], // T4 90° right
      [0.410, 0.480], // T5-T7 technical chicane
      [0.484, 0.566], // T8-T12 Old Town Castle bends
      [0.588, 0.652], // T13-T15 descent
      [0.842, 0.876], // Final corner before Main Straight
    ],
    rightCurbRuns: [
      [0.096, 0.124],
      [0.198, 0.228],
      [0.300, 0.330],
      [0.356, 0.386],
      [0.410, 0.480],
      [0.484, 0.566],
      [0.588, 0.652],
      [0.842, 0.876], // Ends cleanly before Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.100, tEnd: 0.120, side: 1 },  // T1 outside right
      { tStart: 0.204, tEnd: 0.222, side: 1 },  // T2 outside right
      { tStart: 0.306, tEnd: 0.324, side: -1 }, // T3 outside left
      { tStart: 0.360, tEnd: 0.378, side: -1 }, // T4 outside left
      { tStart: 0.630, tEnd: 0.644, side: 1 },  // T15 outside right
      { tStart: 0.848, tEnd: 0.870, side: 1 },  // Final Corner outside right
    ],
    runoffZones: [
      { tStart: 0.096, tEnd: 0.124, side: 1 },
      { tStart: 0.200, tEnd: 0.228, side: 1 },
      { tStart: 0.302, tEnd: 0.330, side: -1 },
      { tStart: 0.356, tEnd: 0.384, side: -1 },
      { tStart: 0.422, tEnd: 0.452, side: 1 },
      { tStart: 0.484, tEnd: 0.500, side: -1 },
      { tStart: 0.512, tEnd: 0.524, side: 1 },
      { tStart: 0.526, tEnd: 0.538, side: -1 },
      { tStart: 0.540, tEnd: 0.556, side: 1 },
      { tStart: 0.592, tEnd: 0.624, side: -1 },
      { tStart: 0.626, tEnd: 0.648, side: 1 },
      { tStart: 0.844, tEnd: 0.876, side: 1 },
    ],
    secondBridgeT: 0.755,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (Right side, opposite left-side pit lane)
      { tFrac: 0.996, lateralDist: 21.6, length: 128, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1 Absheron Boulevard Grandstand
      { tFrac: 0.111, lateralDist: 23.8, length: 76, doubleDeck: false, accentHex: 0x0284c7, seatHex: 0x1e293b },
      // Turn 2 City Plaza Grandstand
      { tFrac: 0.214, lateralDist: 23.8, length: 68, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 15 Waterfront Exit Grandstand
      { tFrac: 0.632, lateralDist: 24.0, length: 72, doubleDeck: false, accentHex: 0x16a34a, seatHex: 0x1e293b },
      // Final Corner / Caspian Promenade Grandstand
      { tFrac: 0.859, lateralDist: 24.4, length: 80, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.908, 0.999, 1],
      [0.001, 0.092, 1],
      [0.096, 0.126, 1],
      [0.198, 0.230, 1],
      [0.300, 0.332, -1],
      [0.354, 0.386, -1],
      [0.474, 0.576, -1],
      [0.474, 0.576, 1],
      [0.662, 0.832, -1],
      [0.842, 0.878, 1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.080, 0.092], side: 1 },  // Turn 1 heavy braking
      { markers: [0.172, 0.184, 0.196], side: 1 },  // Turn 2 braking
      { markers: [0.816, 0.828, 0.840], side: 1 },  // Final Corner after Long Waterfront DRS Straight
    ],
  },
  canada: {
    id: 'canada',
    targetLengthM: 4361,
    pitSide: -1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 8.8,
    wallOffset: 13.6,
    controlPoints: CANADA_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Canada 2 DRS Zones: Main Pit Straight (T14->T1) & Long Final-Sector Back Straight (Hairpin->Final Chicane)
      if (t >= 0.910 || t <= 0.072) return 1;
      if (t >= 0.678 && t <= 0.818) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.27, 0.42],
      s2: [0.60, 0.72],
      s3: [0.84, 0.96],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -13.6;
      if (Math.abs(p) <= 0.08) return base;
      const t2 = cornerFlare(t, 0.106, 0.118, 0.156, 0.172, 4.6);
      const t4 = cornerFlare(t, 0.236, 0.244, 0.264, 0.274, 3.2);
      const t7 = cornerFlare(t, 0.386, 0.394, 0.408, 0.416, 3.2);
      const t10 = cornerFlare(t, 0.616, 0.630, 0.660, 0.674, 5.4);
      const t13 = cornerFlare(t, 0.842, 0.850, 0.862, 0.870, 2.2);
      return base - (t2 + t4 + t7 + t10 + t13);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 13.6;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.090, 0.096, 0.108, 0.114, 2.8);
      const t3 = cornerFlare(t, 0.214, 0.222, 0.234, 0.242, 3.2);
      const t6 = cornerFlare(t, 0.364, 0.372, 0.384, 0.392, 3.0);
      const t8 = cornerFlare(t, 0.456, 0.466, 0.484, 0.494, 2.8);
      const t14 = cornerFlare(t, 0.858, 0.866, 0.878, 0.886, 2.4);
      return base + t1 + t3 + t6 + t8 + t14;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      }
      if (t < 0.20) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      if (t < 0.40) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.62) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.82) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
    },
    leftCurbRuns: [
      [0.090, 0.168], // T1-T2 Senna Curves
      [0.214, 0.278], // T3-T5 fluid chicanes
      [0.362, 0.412], // T6-T7 technical chicane
      [0.456, 0.518], // T8-T9 fast chicane
      [0.614, 0.674], // T10 marked Hairpin
      [0.832, 0.884], // T13-T14 Wall of Champions Final Chicane (ends well before Pit Entry 0.905)
    ],
    rightCurbRuns: [
      [0.090, 0.168],
      [0.214, 0.278],
      [0.362, 0.412],
      [0.456, 0.518],
      [0.614, 0.674],
      [0.832, 0.884],
    ],
    outerCornerZones: [
      { tStart: 0.122, tEnd: 0.156, side: -1 }, // T2 Senna outer loop
      { tStart: 0.368, tEnd: 0.384, side: 1 },  // T6 braking outside right
      { tStart: 0.626, tEnd: 0.662, side: -1 }, // T10 Hairpin outside left
      { tStart: 0.866, tEnd: 0.882, side: 1 },  // T14 Wall of Champions exit
    ],
    runoffZones: [
      { tStart: 0.092, tEnd: 0.106, side: 1 },
      { tStart: 0.108, tEnd: 0.166, side: -1 },
      { tStart: 0.216, tEnd: 0.238, side: 1 },
      { tStart: 0.240, tEnd: 0.274, side: -1 },
      { tStart: 0.364, tEnd: 0.386, side: 1 },
      { tStart: 0.388, tEnd: 0.412, side: -1 },
      { tStart: 0.458, tEnd: 0.486, side: 1 },
      { tStart: 0.618, tEnd: 0.672, side: -1 },
      { tStart: 0.842, tEnd: 0.862, side: -1 },
      { tStart: 0.864, tEnd: 0.884, side: 1 },
    ],
    secondBridgeT: 0.752,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (Right side, opposite left-side pit lane)
      { tFrac: 0.996, lateralDist: 23.6, length: 124, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Senna Curves (T1-T2) Grandstand
      { tFrac: 0.122, lateralDist: -27.5, length: 78, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // T10 Hairpin Arena Grandstand
      { tFrac: 0.647, lateralDist: -28.0, length: 84, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Wall of Champions Approach Grandstand (strictly behind right barrier & sponsor walls before T13-T14)
      { tFrac: 0.818, lateralDist: 25.0, length: 70, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.910, 0.999, 1],
      [0.001, 0.086, 1],
      [0.106, 0.168, -1],
      [0.616, 0.674, -1],
      [0.840, 0.886, 1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.079, 0.089], side: 1 },  // T1 Senna Left (Right wall, clear of Left Pit Exit)
      { markers: [0.602, 0.615, 0.628], side: -1 }, // T10 Hairpin heavy braking
      { markers: [0.808, 0.820, 0.832], side: -1 }, // T13-T14 Wall of Champions Final Chicane
    ],
  },
  zandvoort: {
    id: 'zandvoort',
    targetLengthM: 4259,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 8.6,
    wallOffset: 13.8,
    coastalDuneMode: true,
    controlPoints: ZANDVOORT_CONTROL_POINTS,
    getBankAngle: (t: number) => {
      // Banked Corner #1: T3 Hugenholtzbocht (sweeping LEFT bowl, outside +right banked UP => negative bankAngle)
      if (t >= 0.172 && t <= 0.252) {
        const upT = THREE.MathUtils.smoothstep(t, 0.172, 0.196);
        const dnT = 1 - THREE.MathUtils.smoothstep(t, 0.226, 0.252);
        return -0.30 * Math.min(upT, dnT);
      }
      // Banked Corner #2: T14 Arie Luyendykbocht (sweeping RIGHT bowl onto Pit Straight, outside -left banked UP => positive bankAngle)
      if (t >= 0.735 && t <= 0.892) {
        const upT = THREE.MathUtils.smoothstep(t, 0.735, 0.772);
        const dnT = 1 - THREE.MathUtils.smoothstep(t, 0.858, 0.892);
        return 0.31 * Math.min(upT, dnT);
      }
      return 0;
    },
    getDrsZone: (t: number) => {
      // Zandvoort 2 DRS Zones: Main Pit Straight (T14->T1) & Back Straight (T10->T11)
      if (t >= 0.900 || t <= 0.075) return 1;
      if (t >= 0.594 && t <= 0.638) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.27, 0.42],
      s2: [0.58, 0.71],
      s3: [0.85, 0.96],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -13.8;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.095, 0.106, 0.136, 0.148, 4.4);
      const t7 = cornerFlare(t, 0.295, 0.308, 0.336, 0.348, 3.8);
      const t8 = cornerFlare(t, 0.450, 0.460, 0.484, 0.494, 4.2);
      const t11 = cornerFlare(t, 0.658, 0.666, 0.684, 0.692, 3.0);
      const t14 = cornerFlare(t, 0.755, 0.775, 0.855, 0.878, 2.2);
      return base - (t1 + t7 + t8 + t11 + t14);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 13.8;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      const t3 = cornerFlare(t, 0.180, 0.194, 0.232, 0.246, 2.2);
      const t5 = cornerFlare(t, 0.256, 0.266, 0.284, 0.294, 2.8);
      const t10 = cornerFlare(t, 0.534, 0.544, 0.568, 0.578, 4.2);
      const t12 = cornerFlare(t, 0.692, 0.698, 0.712, 0.720, 2.8);
      return base + t3 + t5 + t10 + t12;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
        if (p < 0.028) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
        return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
      }
      if (t < 0.18) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      if (t < 0.36) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
      if (t < 0.56) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      if (t < 0.74) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
    },
    leftCurbRuns: [
      [0.092, 0.146], // T1 Tarzan
      [0.174, 0.250], // T3 Hugenholtz banked inside apex
      [0.264, 0.348], // T5-T7 Slotemaker & Scheivlak
      [0.450, 0.502], // T8-T9 Masters
      [0.534, 0.580], // T10 Arena Hairpin
      [0.658, 0.722], // T11-T13 Hans Ernst & Kumho
      [0.742, 0.888], // T14 Arie Luyendyk banked outside
    ],
    rightCurbRuns: [
      [0.092, 0.146],
      [0.174, 0.250],
      [0.264, 0.348],
      [0.450, 0.502],
      [0.534, 0.580],
      [0.658, 0.722],
      [0.742, 0.888],
    ],
    outerCornerZones: [
      { tStart: 0.106, tEnd: 0.136, side: -1 }, // T1 Tarzan outside left
      { tStart: 0.194, tEnd: 0.232, side: 1 },  // T3 Hugenholtz banked outside right
      { tStart: 0.308, tEnd: 0.336, side: -1 }, // T7 Scheivlak outside left
      { tStart: 0.460, tEnd: 0.484, side: -1 }, // T8 Masters outside left
      { tStart: 0.544, tEnd: 0.568, side: 1 },  // T10 Arena outside right
      { tStart: 0.664, tEnd: 0.684, side: -1 }, // T11 Hans Ernst braking entry
      { tStart: 0.785, tEnd: 0.848, side: -1 }, // T14 Arie Luyendyk banked outer drift
    ],
    runoffZones: [
      { tStart: 0.095, tEnd: 0.146, side: -1 },
      { tStart: 0.182, tEnd: 0.244, side: 1 },
      { tStart: 0.296, tEnd: 0.348, side: -1 },
      { tStart: 0.452, tEnd: 0.492, side: -1 },
      { tStart: 0.535, tEnd: 0.576, side: 1 },
      { tStart: 0.658, tEnd: 0.690, side: -1 },
      { tStart: 0.694, tEnd: 0.718, side: 1 },
      { tStart: 0.755, tEnd: 0.878, side: -1 },
    ],
    secondBridgeT: 0.402,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (Left side, opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.2, length: 122, doubleDeck: true, accentHex: 0xf97316, seatHex: 0x0f172a },
      // Tarzan Hairpin (T1) Grandstand
      { tFrac: 0.120, lateralDist: -27.5, length: 82, doubleDeck: false, accentHex: 0xf97316, seatHex: 0x1e293b },
      // Hugenholtz Banked Bowl (T3) Dune Grandstand
      { tFrac: 0.212, lateralDist: 26.8, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Masters Hairpin (T8) Arena Grandstand
      { tFrac: 0.472, lateralDist: -27.2, length: 74, doubleDeck: false, accentHex: 0xf97316, seatHex: 0x1e293b },
      // T10 Arena Hairpin Grandstand
      { tFrac: 0.556, lateralDist: 27.2, length: 70, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.905, 0.999, -1],
      [0.001, 0.088, -1],
      [0.096, 0.146, -1],
      [0.184, 0.244, 1],
      [0.452, 0.492, -1],
      [0.758, 0.876, -1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.078, 0.088], side: -1 }, // T1 Tarzan Hairpin (left wall, clear of Right Pit Exit)
      { markers: [0.422, 0.434, 0.446], side: -1 }, // T8 Masters heavy braking
      { markers: [0.630, 0.642, 0.654], side: -1 }, // T11-T12 Hans Ernst Chicane braking
    ],
  },
  singapore: {
    id: 'singapore',
    targetLengthM: 4940,
    pitSide: -1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 8.0,
    wallOffset: 11.4,
    urbanMode: true,
    nightMode: true,
    ferrisWheel: [565, -240],
    controlPoints: SINGAPORE_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Singapore 3 DRS Zones: Main Pit Straight, Raffles Blvd & Esplanade Waterfront Straight
      if (t >= 0.902 || t <= 0.095) return 1;
      if (t >= 0.252 && t <= 0.326) return 2;
      if (t >= 0.638 && t <= 0.742) return 3;
      return 0;
    },
    sectorGates: {
      s1: [0.28, 0.42],
      s2: [0.60, 0.73],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -11.4;
      if (Math.abs(p) <= 0.08) return base;
      const t2 = cornerFlare(t, 0.132, 0.138, 0.146, 0.150, 2.0);
      const t5 = cornerFlare(t, 0.210, 0.216, 0.228, 0.236, 2.2);
      const t8 = cornerFlare(t, 0.382, 0.390, 0.402, 0.410, 2.2);
      const t11 = cornerFlare(t, 0.520, 0.525, 0.532, 0.536, 1.8);
      const t14 = cornerFlare(t, 0.746, 0.754, 0.768, 0.776, 2.2);
      const t17 = cornerFlare(t, 0.822, 0.828, 0.838, 0.844, 2.2);
      return base - (t2 + t5 + t8 + t11 + t14 + t17);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 11.4;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.102, 0.110, 0.126, 0.132, 2.4);
      const t3 = cornerFlare(t, 0.148, 0.154, 0.170, 0.178, 2.2);
      const t7 = cornerFlare(t, 0.330, 0.338, 0.354, 0.362, 2.4);
      const t9 = cornerFlare(t, 0.426, 0.434, 0.448, 0.456, 2.4);
      const t12 = cornerFlare(t, 0.534, 0.540, 0.550, 0.556, 2.0);
      const t13 = cornerFlare(t, 0.584, 0.592, 0.616, 0.626, 2.8);
      const t15 = cornerFlare(t, 0.782, 0.790, 0.804, 0.812, 2.4);
      const t19 = cornerFlare(t, 0.866, 0.874, 0.888, 0.896, 2.4);
      return base + t1 + t3 + t7 + t9 + t12 + t13 + t15 + t19;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
      if (t < 0.38) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      if (t < 0.56) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.74) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.88) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
    },
    leftCurbRuns: [
      [0.102, 0.178], // T1-T3 Sheares
      [0.208, 0.246], // T5 right + exit
      [0.330, 0.362], // T7 Memorial
      [0.382, 0.410], // T8 right
      [0.426, 0.456], // T9 Padang
      [0.502, 0.556], // T10-T12 chicane
      [0.570, 0.626], // T13 Anderson Hairpin
      [0.746, 0.896], // T14-T19 Bayfront & Final sweeps
    ],
    rightCurbRuns: [
      [0.102, 0.178],
      [0.208, 0.246],
      [0.330, 0.362],
      [0.382, 0.410],
      [0.426, 0.456],
      [0.502, 0.556],
      [0.570, 0.626],
      [0.746, 0.896], // Ends cleanly before Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.108, tEnd: 0.128, side: 1 },  // T1 Sheares outside right
      { tStart: 0.336, tEnd: 0.354, side: 1 },  // T7 Memorial outside right
      { tStart: 0.432, tEnd: 0.448, side: 1 },  // T9 Padang outside right
      { tStart: 0.592, tEnd: 0.616, side: 1 },  // T13 Anderson Hairpin outside right
      { tStart: 0.752, tEnd: 0.768, side: -1 }, // T14 outside left
      { tStart: 0.868, tEnd: 0.890, side: 1 },  // T19 Final sweep outside right
    ],
    runoffZones: [
      { tStart: 0.102, tEnd: 0.132, side: 1 },
      { tStart: 0.134, tEnd: 0.148, side: -1 },
      { tStart: 0.150, tEnd: 0.176, side: 1 },
      { tStart: 0.210, tEnd: 0.236, side: -1 },
      { tStart: 0.330, tEnd: 0.360, side: 1 },
      { tStart: 0.382, tEnd: 0.408, side: -1 },
      { tStart: 0.426, tEnd: 0.454, side: 1 },
      { tStart: 0.504, tEnd: 0.520, side: 1 },
      { tStart: 0.522, tEnd: 0.534, side: -1 },
      { tStart: 0.536, tEnd: 0.554, side: 1 },
      { tStart: 0.584, tEnd: 0.624, side: 1 },
      { tStart: 0.746, tEnd: 0.774, side: -1 },
      { tStart: 0.782, tEnd: 0.810, side: 1 },
      { tStart: 0.822, tEnd: 0.842, side: -1 },
      { tStart: 0.844, tEnd: 0.894, side: 1 },
    ],
    secondBridgeT: 0.690,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (Right side, opposite left-side pit lane)
      { tFrac: 0.996, lateralDist: 22.0, length: 126, doubleDeck: true, accentHex: 0xe11d48, seatHex: 0x0f172a },
      // Turn 1-2 Sheares Grandstand
      { tFrac: 0.118, lateralDist: 24.6, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 7 Memorial Grandstand
      { tFrac: 0.343, lateralDist: 24.6, length: 72, doubleDeck: false, accentHex: 0x0284c7, seatHex: 0x1e293b },
      // Turn 13 Anderson Hairpin Grandstand
      { tFrac: 0.598, lateralDist: 25.0, length: 78, doubleDeck: false, accentHex: 0xe11d48, seatHex: 0x1e293b },
      // Turn 18-19 Bayfront Stadium Grandstand
      { tFrac: 0.880, lateralDist: 24.6, length: 76, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.902, 0.999, 1],
      [0.001, 0.096, 1],
      [0.102, 0.176, 1],
      [0.330, 0.362, 1],
      [0.426, 0.456, 1],
      [0.584, 0.626, 1],
      [0.640, 0.740, -1],
      [0.866, 0.898, 1],
    ],
    brakingMarkers: [
      { markers: [0.074, 0.085, 0.096], side: 1 },  // T1 Sheares heavy braking
      { markers: [0.304, 0.315, 0.326], side: 1 },  // T7 Memorial braking after Raffles DRS
      { markers: [0.720, 0.731, 0.742], side: -1 }, // T14 braking after Esplanade DRS
    ],
  },
  sepang: {
    id: 'sepang',
    targetLengthM: 5543,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.2,
    wallOffset: 14.5,
    controlPoints: SEPANG_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Sepang 2 DRS Zones: Main Pit Straight (T15->T1) & Parallel Back Straight (T14->T15)
      if (t >= 0.905 || t <= 0.082) return 1;
      if (t >= 0.742 && t <= 0.840) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.44],
      s2: [0.64, 0.78],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.5;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.096, 0.112, 0.140, 0.152, 8.4);
      const t34 = cornerFlare(t, 0.210, 0.224, 0.246, 0.256, 6.8);
      const t6 = cornerFlare(t, 0.314, 0.328, 0.346, 0.356, 6.8);
      const t78 = cornerFlare(t, 0.364, 0.378, 0.412, 0.424, 6.4);
      const t1011 = cornerFlare(t, 0.480, 0.496, 0.542, 0.556, 7.2);
      const t15 = cornerFlare(t, 0.848, 0.860, 0.884, 0.896, 8.6);
      return base - (t1 + t34 + t6 + t78 + t1011 + t15);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.5;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      const t2 = cornerFlare(t, 0.150, 0.160, 0.176, 0.184, 6.4);
      const t5 = cornerFlare(t, 0.268, 0.280, 0.302, 0.312, 7.2);
      const t9 = cornerFlare(t, 0.432, 0.444, 0.460, 0.468, 8.2);
      const t14 = cornerFlare(t, 0.692, 0.708, 0.728, 0.738, 7.4);
      return base + t2 + t5 + t9 + t14;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
        return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.40) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      if (t < 0.58) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.76) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.90) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
    },
    leftCurbRuns: [
      [0.094, 0.184], // T1-T2 Pangkor Laut
      [0.190, 0.254], // T3-T4 sweeping right
      [0.268, 0.356], // T5-T6 high-speed S-bends
      [0.364, 0.424], // T7-T8 double right
      [0.432, 0.468], // T9 switchback hairpin
      [0.480, 0.556], // T10-T12 sweeping technical section
      [0.690, 0.736], // T13-T14 onto Back Straight
      [0.848, 0.896], // T15 pronounced round hairpin (ends cleanly before right-side pit entry)
    ],
    rightCurbRuns: [
      [0.094, 0.184],
      [0.190, 0.254],
      [0.268, 0.356],
      [0.364, 0.424],
      [0.432, 0.468],
      [0.480, 0.556],
      [0.690, 0.736],
      [0.848, 0.896], // Ends cleanly before Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.108, tEnd: 0.138, side: -1 }, // T1 outside left
      { tStart: 0.224, tEnd: 0.246, side: -1 }, // T4 outside left
      { tStart: 0.324, tEnd: 0.348, side: -1 }, // T6 outside left
      { tStart: 0.378, tEnd: 0.408, side: -1 }, // T7-T8 outside left
      { tStart: 0.442, tEnd: 0.460, side: 1 },  // T9 switchback outside right
      { tStart: 0.502, tEnd: 0.538, side: -1 }, // T10-T11 outside left
      { tStart: 0.706, tEnd: 0.728, side: 1 },  // T14 outside right
      { tStart: 0.858, tEnd: 0.886, side: -1 }, // T15 round hairpin outside left
    ],
    runoffZones: [
      { tStart: 0.098, tEnd: 0.148, side: -1 },
      { tStart: 0.150, tEnd: 0.182, side: 1 },
      { tStart: 0.214, tEnd: 0.252, side: -1 },
      { tStart: 0.270, tEnd: 0.310, side: 1 },
      { tStart: 0.316, tEnd: 0.354, side: -1 },
      { tStart: 0.366, tEnd: 0.420, side: -1 },
      { tStart: 0.434, tEnd: 0.466, side: 1 },
      { tStart: 0.482, tEnd: 0.554, side: -1 },
      { tStart: 0.694, tEnd: 0.734, side: 1 },
      { tStart: 0.850, tEnd: 0.894, side: -1 },
    ],
    secondBridgeT: 0.790,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.4, length: 136, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Main Straight South Wing / T15 Exit Grandstand
      { tFrac: 0.928, lateralDist: -24.2, length: 82, doubleDeck: false, accentHex: 0x1e293b, seatHex: 0x0f172a },
      // Turn 1 Pangkor Laut Double-Deck Grandstand
      { tFrac: 0.118, lateralDist: -31.5, length: 88, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 6 Fast S-Bend Hill Grandstand
      { tFrac: 0.332, lateralDist: -31.0, length: 78, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
      // Turn 9 Switchback Hairpin Grandstand
      { tFrac: 0.450, lateralDist: 31.0, length: 76, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Turn 15 Round Hairpin Bowl Grandstand
      { tFrac: 0.870, lateralDist: -31.8, length: 92, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.910, 0.999, -1],
      [0.001, 0.088, -1],
      [0.098, 0.148, -1],
      [0.434, 0.466, 1],
      [0.850, 0.894, -1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.080, 0.092], side: -1 }, // T1 braking after Main Straight DRS
      { markers: [0.208, 0.220, 0.232], side: -1 }, // T4 braking
      { markers: [0.416, 0.426, 0.436], side: 1 },  // T9 switchback braking
      { markers: [0.822, 0.834, 0.844], side: -1 }, // T15 round hairpin braking after Back Straight DRS
    ],
  },
  hockenheim: {
    id: 'hockenheim',
    targetLengthM: 4574,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.0,
    wallOffset: 14.2,
    controlPoints: HOCKENHEIM_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Hockenheimring 2 DRS Zones: Main Pit Straight (into T1 Nordkurve) & Long Curved Parabolika (into Spitzkehre Hairpin)
      if (t >= 0.916 || t <= 0.088) return 1;
      if (t >= 0.236 && t <= 0.402) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.29, 0.44],
      s2: [0.62, 0.76],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      const t1 = cornerFlare(t, 0.098, 0.114, 0.138, 0.150, 6.8);
      const t2 = cornerFlare(t, 0.148, 0.156, 0.170, 0.180, 7.6);
      const spitzkehre = cornerFlare(t, 0.412, 0.422, 0.444, 0.456, 9.0);
      const t9 = cornerFlare(t, 0.554, 0.562, 0.588, 0.600, 7.4);
      const mobil1 = cornerFlare(t, 0.654, 0.672, 0.692, 0.702, 6.6);
      const t14 = cornerFlare(t, 0.760, 0.772, 0.790, 0.802, 7.6);
      const sudkurve = cornerFlare(t, 0.820, 0.840, 0.878, 0.896, 6.8);
      return base - (t1 + t2 + spitzkehre + t9 + mobil1 + t14 + sudkurve);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      const t34 = cornerFlare(t, 0.178, 0.188, 0.208, 0.218, 6.4);
      const t8 = cornerFlare(t, 0.512, 0.526, 0.548, 0.556, 7.2);
      const t10 = cornerFlare(t, 0.606, 0.622, 0.642, 0.652, 6.4);
      const sachs = cornerFlare(t, 0.708, 0.722, 0.748, 0.758, 8.2);
      return base + t34 + t8 + t10 + sachs;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
        if (p < 0.028) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
        return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.42) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.58) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.76) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      if (t < 0.90) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
    },
    leftCurbRuns: [
      [0.098, 0.216], // T1 Nordkurve - T2 - T3/T4
      [0.412, 0.456], // T6 Spitzkehre tight hairpin
      [0.512, 0.648], // T7-T11 Mercedes Arena technical section
      [0.654, 0.896], // T12 Mobil 1 - T13 Sachskurve - T14/T15 - T16/T17 Sudkurve
    ],
    rightCurbRuns: [
      [0.098, 0.216],
      [0.412, 0.456],
      [0.512, 0.648],
      [0.654, 0.894], // Ends cleanly before Right-Side Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.114, tEnd: 0.138, side: -1 }, // T1 Nordkurve outside left
      { tStart: 0.156, tEnd: 0.172, side: -1 }, // T2 outside left
      { tStart: 0.420, tEnd: 0.446, side: -1 }, // T6 Spitzkehre outside left
      { tStart: 0.564, tEnd: 0.588, side: -1 }, // T9 outside left
      { tStart: 0.668, tEnd: 0.692, side: -1 }, // T12 Mobil 1 outside left
      { tStart: 0.718, tEnd: 0.746, side: 1 },  // T13 Sachskurve outside right
      { tStart: 0.842, tEnd: 0.878, side: -1 }, // T16-T17 Sudkurve outside left
    ],
    runoffZones: [
      { tStart: 0.102, tEnd: 0.146, side: -1 },
      { tStart: 0.150, tEnd: 0.176, side: -1 },
      { tStart: 0.180, tEnd: 0.214, side: 1 },
      { tStart: 0.414, tEnd: 0.454, side: -1 },
      { tStart: 0.516, tEnd: 0.552, side: 1 },
      { tStart: 0.556, tEnd: 0.598, side: -1 },
      { tStart: 0.608, tEnd: 0.646, side: 1 },
      { tStart: 0.656, tEnd: 0.700, side: -1 },
      { tStart: 0.708, tEnd: 0.756, side: 1 },
      { tStart: 0.762, tEnd: 0.800, side: -1 },
      { tStart: 0.822, tEnd: 0.892, side: -1 },
    ],
    secondBridgeT: 0.320,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.4, length: 132, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Nordkurve Turn 1 Outer Grandstand
      { tFrac: 0.120, lateralDist: -31.0, length: 78, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Spitzkehre Hairpin Grandstand (end of Parabolika)
      { tFrac: 0.428, lateralDist: -32.2, length: 84, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Mercedes Arena Infield/Outer Grandstand
      { tFrac: 0.578, lateralDist: -31.0, length: 72, doubleDeck: false, accentHex: 0xfacc15, seatHex: 0x1e293b },
      // Motodrom Stadium Entrance Grandstand (Mobil 1)
      { tFrac: 0.678, lateralDist: -31.0, length: 74, doubleDeck: false, accentHex: 0x1e293b, seatHex: 0x0f172a },
      // Motodrom Stadium Sachskurve Double-Deck Bowl Grandstand
      { tFrac: 0.735, lateralDist: 31.8, length: 96, doubleDeck: true, accentHex: 0xfacc15, seatHex: 0x0f172a },
      // Motodrom South T14-T15 Stadium Grandstand
      { tFrac: 0.778, lateralDist: -31.0, length: 72, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Motodrom Sudkurve Iconic Double-Deck Grandstand (launching onto Main Straight)
      { tFrac: 0.858, lateralDist: -31.2, length: 96, doubleDeck: true, accentHex: 0x1e293b, seatHex: 0x0f172a },
    ],
    fenceZones: [
      [0.912, 0.999, -1],
      [0.001, 0.095, -1],
      [0.102, 0.176, -1],
      [0.414, 0.454, -1],
      [0.708, 0.756, 1],
      [0.822, 0.892, -1],
    ],
    brakingMarkers: [
      { markers: [0.132, 0.144, 0.154], side: -1 }, // T2 braking after fast Nordkurve
      { markers: [0.392, 0.404, 0.414], side: -1 }, // Spitzkehre heavy braking after Parabolika DRS
      { markers: [0.692, 0.702, 0.712], side: 1 },  // Sachskurve Stadium braking
    ],
  },
  paulRicard: {
    id: 'paulRicard',
    targetLengthM: 5842,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.0,
    wallOffset: 14.2,
    mediterraneanMode: true,
    controlPoints: PAUL_RICARD_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Paul Ricard 2 DRS Zones: Main Pit Straight (after T15 exit) & Iconic Mistral Straight (before Chicane Nord)
      if (t >= 0.934 || t <= 0.074) return 1;
      if (t >= 0.262 && t <= 0.368) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.24, 0.39],
      s2: [0.58, 0.74],
      s3: [0.85, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.08) return base;
      // Push outer walls & corner barriers outward to showcase wide, clean paved Paul Ricard Blue Zone runoffs without inner-apex folding
      const offPitWide = cornerFlare(t, 0.080, 0.095, 0.918, 0.932, 2.8);
      const t2 = cornerFlare(t, 0.114, 0.132, 0.156, 0.170, 15.5);
      const t5 = cornerFlare(t, 0.208, 0.222, 0.240, 0.254, 15.0);
      const t8 = cornerFlare(t, 0.390, 0.408, 0.432, 0.444, 17.0);
      const signes = cornerFlare(t, 0.482, 0.502, 0.546, 0.562, 19.5);
      const beausset = cornerFlare(t, 0.562, 0.580, 0.618, 0.634, 17.5);
      const t12 = cornerFlare(t, 0.648, 0.666, 0.692, 0.706, 13.0);
      const t14 = cornerFlare(t, 0.748, 0.768, 0.798, 0.814, 15.5);
      const t15 = cornerFlare(t, 0.864, 0.884, 0.918, 0.932, 17.0);
      return base - (offPitWide + t2 + t5 + t8 + signes + beausset + t12 + t14 + t15);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.08) return base;
      const offPitWide = cornerFlare(t, 0.080, 0.095, 0.918, 0.932, 2.8);
      const t1 = cornerFlare(t, 0.090, 0.104, 0.124, 0.136, 13.5);
      const t34 = cornerFlare(t, 0.162, 0.178, 0.198, 0.210, 14.8);
      const t5Outer = cornerFlare(t, 0.192, 0.205, 0.222, 0.236, 15.2);
      const t9 = cornerFlare(t, 0.428, 0.444, 0.468, 0.480, 16.0);
      const t13 = cornerFlare(t, 0.698, 0.716, 0.750, 0.764, 15.5);
      const t14b = cornerFlare(t, 0.808, 0.826, 0.858, 0.872, 14.8);
      return base + offPitWide + t1 + t34 + t5Outer + t9 + t13 + t14b;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      }
      if (t < 0.24) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.40) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      if (t < 0.58) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.76) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.90) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.092, 0.246], // T1-T2 Verrerie -> T3-T4 Camp -> T5-T6 Sainte-Baume
      [0.394, 0.474], // T8-T9 Chicane Nord
      [0.488, 0.628], // T10 Signes -> T11 Le Beausset
      [0.648, 0.924], // T12 Tour -> T13 Bendor -> T14 Lac -> T15 Pont
    ],
    rightCurbRuns: [
      [0.092, 0.246],
      [0.394, 0.474],
      [0.488, 0.628],
      [0.648, 0.892], // Ends cleanly well before Right-Side Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.128, tEnd: 0.152, side: -1 }, // T2 Verrerie outside left
      { tStart: 0.404, tEnd: 0.428, side: -1 }, // T8 Chicane Nord outside left
      { tStart: 0.504, tEnd: 0.546, side: -1 }, // T10 Signes outer drift
      { tStart: 0.578, tEnd: 0.612, side: -1 }, // T11 Le Beausset outer drift
      { tStart: 0.768, tEnd: 0.796, side: -1 }, // T14 Lac outside left
      { tStart: 0.884, tEnd: 0.914, side: -1 }, // T15 Pont outside left
    ],
    runoffZones: [
      { tStart: 0.095, tEnd: 0.168, side: -1 },
      { tStart: 0.164, tEnd: 0.252, side: 1 },
      { tStart: 0.210, tEnd: 0.252, side: -1 },
      { tStart: 0.394, tEnd: 0.442, side: -1 },
      { tStart: 0.430, tEnd: 0.478, side: 1 },
      { tStart: 0.486, tEnd: 0.632, side: -1 },
      { tStart: 0.650, tEnd: 0.704, side: -1 },
      { tStart: 0.700, tEnd: 0.762, side: 1 },
      { tStart: 0.750, tEnd: 0.812, side: -1 },
      { tStart: 0.810, tEnd: 0.870, side: 1 },
      { tStart: 0.866, tEnd: 0.930, side: -1 },
    ],
    secondBridgeT: 0.312,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -24.4, length: 124, doubleDeck: true, accentHex: 0x2563eb, seatHex: 0x0f172a },
      // Turn 1-2 S de la Verrerie Grandstand (positioned cleanly behind pushed-back runoff barrier)
      { tFrac: 0.138, lateralDist: -42.0, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Chicane Nord Mistral Grandstand
      { tFrac: 0.415, lateralDist: -43.0, length: 78, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x1e293b },
      // Signes High-Speed Curve Outer Grandstand
      { tFrac: 0.524, lateralDist: -45.5, length: 84, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Sector 3 Virage du Lac Grandstand
      { tFrac: 0.778, lateralDist: -49.5, length: 70, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Virage du Pont Final Corner Grandstand
      { tFrac: 0.898, lateralDist: -43.0, length: 80, doubleDeck: false, accentHex: 0x2563eb, seatHex: 0x0f172a },
    ],
    fenceZones: [
      [0.916, 0.999, -1],
      [0.001, 0.088, -1],
      [0.094, 0.158, -1],
      [0.396, 0.432, -1],
      [0.492, 0.624, -1],
      [0.872, 0.922, -1],
    ],
    brakingMarkers: [
      { markers: [0.072, 0.082, 0.091], side: 1 },  // T1 Verrerie braking after Main Straight DRS
      { markers: [0.366, 0.378, 0.390], side: -1 }, // Chicane Nord heavy braking after Mistral DRS
      { markers: [0.848, 0.860, 0.870], side: -1 }, // T15 Virage du Pont final braking
    ],
  },
  portimao: {
    id: 'portimao',
    targetLengthM: 4653,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.0,
    wallOffset: 14.2,
    mediterraneanMode: true,
    controlPoints: PORTIMAO_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Portimão 2 DRS Zones: Undulating Main Pit Straight & Climbing Back Straight
      if (t >= 0.936 || t <= 0.084) return 1;
      if (t >= 0.364 && t <= 0.464) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.29, 0.45],
      s2: [0.62, 0.77],
      s3: [0.86, 0.97],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (Math.abs(p) <= 0.082) return base;
      const t1 = cornerFlare(t, 0.096, 0.114, 0.146, 0.164, 6.2); // Outside T1-T2 Primeira downhill sweep
      const t3 = cornerFlare(t, 0.172, 0.186, 0.204, 0.218, 5.2); // Outside T3 valley hairpin
      const t8 = cornerFlare(t, 0.484, 0.502, 0.530, 0.548, 5.8); // Outside T8 ridge crest
      const t10 = cornerFlare(t, 0.592, 0.610, 0.642, 0.660, 5.4); // Outside T10-T11 roller-coaster crest
      const t13 = cornerFlare(t, 0.692, 0.708, 0.732, 0.748, 5.2); // Outside T13 hairpin
      const t15 = cornerFlare(t, 0.808, 0.832, 0.878, 0.904, 5.8); // Outside T15 sweeping final corner
      return base - (t1 + t3 + t8 + t10 + t13 + t15);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.082) return base;
      const t4 = cornerFlare(t, 0.242, 0.258, 0.282, 0.296, 5.2); // Outside T4 blind crest
      const t5 = cornerFlare(t, 0.296, 0.310, 0.332, 0.348, 5.6); // Outside T5 Craig Jones hairpin
      const t9 = cornerFlare(t, 0.548, 0.562, 0.584, 0.598, 5.0); // Outside T9 valley dip
      const t12 = cornerFlare(t, 0.662, 0.674, 0.692, 0.704, 4.8); // Outside T12 downhill bend
      const t14 = cornerFlare(t, 0.764, 0.778, 0.798, 0.812, 4.8); // Outside T14 Galp bend
      return base + t4 + t5 + t9 + t12 + t14;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
        return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
      }
      if (t < 0.23) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.38) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      if (t < 0.54) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.71) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      if (t < 0.86) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
    },
    leftCurbRuns: [
      [0.098, 0.214], // T1-T2 Primeira -> T3 hairpin
      [0.244, 0.342], // T4 crest -> T5 Craig Jones
      [0.482, 0.654], // T8 Samsung -> T9 -> T10-T11 roller-coaster crest
      [0.668, 0.898], // T12 -> T13 -> T14 -> T15 long final right
    ],
    rightCurbRuns: [
      [0.098, 0.214],
      [0.244, 0.342],
      [0.482, 0.654],
      [0.668, 0.892], // Ends cleanly before Right-Side Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.114, tEnd: 0.148, side: -1 }, // T1-T2 Primeira outside left
      { tStart: 0.184, tEnd: 0.206, side: -1 }, // T3 outside left
      { tStart: 0.308, tEnd: 0.334, side: 1 },  // T5 hairpin outside right
      { tStart: 0.498, tEnd: 0.532, side: -1 }, // T8 summit outside left
      { tStart: 0.610, tEnd: 0.642, side: -1 }, // T10-T11 crest outside left
      { tStart: 0.708, tEnd: 0.734, side: -1 }, // T13 hairpin outside left
      { tStart: 0.834, tEnd: 0.878, side: -1 }, // T15 sweeping final corner outside left
    ],
    runoffZones: [
      { tStart: 0.102, tEnd: 0.160, side: -1 },
      { tStart: 0.176, tEnd: 0.212, side: -1 },
      { tStart: 0.246, tEnd: 0.292, side: 1 },
      { tStart: 0.298, tEnd: 0.344, side: 1 },
      { tStart: 0.488, tEnd: 0.542, side: -1 },
      { tStart: 0.550, tEnd: 0.592, side: 1 },
      { tStart: 0.596, tEnd: 0.652, side: -1 },
      { tStart: 0.696, tEnd: 0.742, side: -1 },
      { tStart: 0.768, tEnd: 0.806, side: 1 },
      { tStart: 0.814, tEnd: 0.894, side: -1 },
    ],
    secondBridgeT: 0.415,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -25.4, length: 124, doubleDeck: true, accentHex: 0xdc2626, seatHex: 0x0f172a },
      // Turn 1 Primeira Downhill Bowl Grandstand
      { tFrac: 0.128, lateralDist: -32.2, length: 76, doubleDeck: false, accentHex: 0x15803d, seatHex: 0x1e293b },
      // Back Straight / T8 Ridge Grandstand
      { tFrac: 0.516, lateralDist: -32.2, length: 78, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // T10-T11 Roller-Coaster Crest Grandstand
      { tFrac: 0.624, lateralDist: -31.8, length: 74, doubleDeck: false, accentHex: 0xeab308, seatHex: 0x0f172a },
      // Final Sweeping Corner T15 Grandstand
      { tFrac: 0.858, lateralDist: -32.2, length: 84, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.918, 0.999, -1],
      [0.001, 0.088, -1],
      [0.102, 0.160, -1],
      [0.488, 0.542, -1],
      [0.596, 0.652, -1],
      [0.814, 0.894, -1],
    ],
    brakingMarkers: [
      { markers: [0.074, 0.085, 0.095], side: -1 }, // T1 Primeira downhill braking (outside left, clear of right pit exit)
      { markers: [0.456, 0.468, 0.480], side: -1 }, // T8 crest braking after Back Straight DRS
      { markers: [0.670, 0.681, 0.692], side: -1 }, // T13 hairpin downhill braking
    ],
  },
  istanbul: {
    id: 'istanbul',
    targetLengthM: 5338,
    pitSide: -1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.0,
    wallOffset: 14.2,
    mediterraneanMode: true,
    controlPoints: ISTANBUL_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Istanbul Park 2 DRS Zones (CCW): Main Pit Straight & Crest Back Straight
      if (t >= 0.928 || t <= 0.088) return 1;
      if (t >= 0.610 && t <= 0.775) return 2;
      return 0;
    },
    sectorGates: {
      s1: [0.30, 0.45],
      s2: [0.62, 0.78],
      s3: [0.85, 0.96],
    },
    getLeftWallBaseOffset: (t: number, _wall: number) => {
      const base = -14.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.082) return base;
      const t2 = cornerFlare(t, 0.186, 0.196, 0.208, 0.216, 4.4); // Outside T2 valley RIGHT uphill
      const t4 = cornerFlare(t, 0.256, 0.264, 0.274, 0.282, 4.8); // Outside T4 RIGHT
      const t67 = cornerFlare(t, 0.296, 0.308, 0.342, 0.358, 5.2); // Outside T6-T7 RIGHT entry into T8
      const t10 = cornerFlare(t, 0.574, 0.584, 0.602, 0.614, 4.6); // Outside T10 RIGHT kink
      const t13 = cornerFlare(t, 0.832, 0.844, 0.864, 0.874, 5.2); // Outside T13 RIGHT chicane
      return base - (t2 + t4 + t67 + t10 + t13);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.082) return base;
      const t1 = cornerFlare(t, 0.096, 0.114, 0.146, 0.168, 6.2); // Outside T1 downhill LEFT plunge
      const t3 = cornerFlare(t, 0.214, 0.224, 0.246, 0.258, 5.0); // Outside T3 uphill LEFT
      const t5 = cornerFlare(t, 0.278, 0.286, 0.296, 0.304, 4.4); // Outside T5 LEFT
      const t8 = cornerFlare(t, 0.382, 0.408, 0.528, 0.562, 6.6); // Outside iconic multi-apex Turn 8 LEFT
      const t12 = cornerFlare(t, 0.780, 0.796, 0.822, 0.834, 6.4); // Outside T12 tight hairpin LEFT
      const t14 = cornerFlare(t, 0.870, 0.880, 0.900, 0.912, 5.0); // Outside T14 LEFT onto main straight
      return base + t1 + t3 + t5 + t8 + t12 + t14;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
        if (p < 0.028) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_YELLOW;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      }
      if (t < 0.22) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_BLUE;
      if (t < 0.38) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_RED;
      if (t < 0.58) return isLeft ? WALL_COLOR_RED : WALL_COLOR_YELLOW;
      if (t < 0.78) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_GREEN;
      return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
    },
    leftCurbRuns: [
      [0.096, 0.278], // T1->T2->T3->T4
      [0.298, 0.360], // T6-T7
      [0.392, 0.564], // Iconic Turn 8 multi-apex inside + exit
      [0.782, 0.904], // T12->T13->T14 (ends cleanly ahead of Left-Side Pit Entry)
    ],
    rightCurbRuns: [
      [0.096, 0.278],
      [0.298, 0.360],
      [0.392, 0.564],
      [0.782, 0.908],
    ],
    outerCornerZones: [
      { tStart: 0.112, tEnd: 0.148, side: 1 },  // T1 outside right
      { tStart: 0.324, tEnd: 0.348, side: -1 }, // T7 entry outside left
      { tStart: 0.422, tEnd: 0.518, side: 1 },  // Turn 8 multi-apex outer drift
      { tStart: 0.794, tEnd: 0.822, side: 1 },  // T12 hairpin outside right
      { tStart: 0.880, tEnd: 0.900, side: 1 },  // T14 outside right
    ],
    runoffZones: [
      { tStart: 0.100, tEnd: 0.162, side: 1 },
      { tStart: 0.188, tEnd: 0.214, side: -1 },
      { tStart: 0.218, tEnd: 0.252, side: 1 },
      { tStart: 0.258, tEnd: 0.278, side: -1 },
      { tStart: 0.300, tEnd: 0.354, side: -1 },
      { tStart: 0.392, tEnd: 0.556, side: 1 },
      { tStart: 0.578, tEnd: 0.610, side: -1 },
      { tStart: 0.786, tEnd: 0.828, side: 1 },
      { tStart: 0.834, tEnd: 0.868, side: -1 },
      { tStart: 0.872, tEnd: 0.906, side: 1 },
    ],
    secondBridgeT: 0.690,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (Right Side, opposite Left-Side Pit Lane)
      { tFrac: 0.996, lateralDist: 25.4, length: 124, doubleDeck: true, accentHex: 0xe2231a, seatHex: 0x0f172a },
      // Turn 1 Downhill Plunge Grandstand
      { tFrac: 0.120, lateralDist: 32.0, length: 76, doubleDeck: false, accentHex: 0xe2231a, seatHex: 0x1e293b },
      // Iconic Turn 8 Multi-Apex Bowl Grandstand
      { tFrac: 0.468, lateralDist: 32.5, length: 86, doubleDeck: false, accentHex: 0xf8fafc, seatHex: 0x0f172a },
      // Turn 12 Back Straight Braking Hairpin Grandstand
      { tFrac: 0.804, lateralDist: 32.2, length: 76, doubleDeck: false, accentHex: 0xe2231a, seatHex: 0x1e293b },
      // Final Chicane T14 Stadium Grandstand
      { tFrac: 0.890, lateralDist: 31.8, length: 72, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
    ],
    fenceZones: [
      [0.922, 0.999, 1],
      [0.001, 0.088, 1],
      [0.098, 0.146, 1],
      [0.396, 0.550, 1],
      [0.784, 0.826, 1],
      [0.872, 0.908, 1],
    ],
    brakingMarkers: [
      { markers: [0.068, 0.080, 0.092], side: 1 }, // T1 downhill braking (outside right, clear of left pit exit)
      { markers: [0.752, 0.764, 0.776], side: 1 }, // T12 hairpin braking after Back Straight crest DRS
      { markers: [0.854, 0.864, 0.874], side: 1 }, // T14 final chicane braking
    ],
  },
  abuDhabi: {
    id: 'abuDhabi',
    targetLengthM: 5281,
    pitSide: 1,
    curbScheme: 'redWhite',
    pitWallAccentHex: WALL_COLOR_RED,
    halfWidth: 9.0,
    wallOffset: 14.2,
    desertMode: true,
    controlPoints: ABU_DHABI_CONTROL_POINTS,
    getDrsZone: (t: number) => {
      // Yas Marina 3 DRS Zones (CCW): Main Pit Straight (T16->T1), Back Straight 1 (T5->T6) & Back Straight 2 / Marina (T7->T9)
      if (t >= 0.916 || t <= 0.096) return 1;
      if (t >= 0.305 && t <= 0.435) return 2;
      if (t >= 0.515 && t <= 0.625) return 3;
      return 0;
    },
    sectorGates: {
      s1: [0.28, 0.44],
      s2: [0.60, 0.76],
      s3: [0.84, 0.96],
    },
    getLeftWallBaseOffset: (t: number, p: number) => {
      const base = -14.2;
      if (p >= -0.095 && p <= 0.084) return base;
      const t1 = cornerFlare(t, 0.104, 0.116, 0.132, 0.144, 6.2); // Outside T1 (90° LEFT -> right flare covers outer? T1 is LEFT so outside is +right, inner -left; keep mild clearance)
      const t24 = cornerFlare(t, 0.168, 0.184, 0.214, 0.228, 5.4);
      const t7 = cornerFlare(t, 0.468, 0.478, 0.494, 0.506, 5.6); // Outside T7 RIGHT flick
      const t14 = cornerFlare(t, 0.836, 0.848, 0.866, 0.876, 6.0); // Outside T14-15 (RIGHT under Yas Hotel canopy)
      const t16 = cornerFlare(t, 0.878, 0.888, 0.902, 0.912, 6.4); // Outside T16 Final Corner (RIGHT onto Main Straight)
      return base - (t1 + t24 + t7 + t14 + t16);
    },
    getRightWallBaseOffset: (t: number, _wall: number) => {
      const base = 14.2;
      const p = t > 0.5 ? t - 1 : t;
      if (Math.abs(p) <= 0.090) return base;
      const t1 = cornerFlare(t, 0.104, 0.116, 0.136, 0.148, 7.2); // Outside T1 (LEFT)
      const t5 = cornerFlare(t, 0.244, 0.258, 0.284, 0.298, 7.6); // Outside T5 Hairpin (LEFT)
      const t6 = cornerFlare(t, 0.442, 0.454, 0.470, 0.482, 6.0); // Outside T6 chicane (LEFT)
      const t9 = cornerFlare(t, 0.625, 0.648, 0.715, 0.735, 6.8); // Outside T9 Marina crescent (LEFT)
      const t10 = cornerFlare(t, 0.736, 0.748, 0.770, 0.782, 6.4); // Outside T10-T11 (LEFT)
      const t12 = cornerFlare(t, 0.786, 0.798, 0.816, 0.828, 6.2); // Outside T12 (LEFT)
      const t13 = cornerFlare(t, 0.818, 0.828, 0.842, 0.852, 5.8); // Outside T13 (LEFT)
      return base + t1 + t5 + t6 + t9 + t10 + t12 + t13;
    },
    getWallSectionColorHex: (t: number, isLeft: boolean, p: number) => {
      if (Math.abs(p) <= 0.08) {
        if (p < -0.025) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
        if (p < 0.028) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_GREEN;
        return isLeft ? WALL_COLOR_RED : WALL_COLOR_BLUE;
      }
      if (t < 0.24) return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_YELLOW;
      if (t < 0.44) return isLeft ? WALL_COLOR_RED : WALL_COLOR_GREEN;
      if (t < 0.64) return isLeft ? WALL_COLOR_GREEN : WALL_COLOR_BLUE;
      if (t < 0.82) return isLeft ? WALL_COLOR_YELLOW : WALL_COLOR_RED;
      return isLeft ? WALL_COLOR_BLUE : WALL_COLOR_RED;
    },
    leftCurbRuns: [
      [0.106, 0.296], // T1 -> Uphill Esses -> T5 Hairpin
      [0.442, 0.506], // T6-T7 Chicane
      [0.628, 0.908], // T9 Marina -> T10-T16 Final Corner
    ],
    rightCurbRuns: [
      [0.106, 0.296],
      [0.442, 0.506],
      [0.628, 0.900], // Stops cleanly before Right-Side Pit Entry
    ],
    outerCornerZones: [
      { tStart: 0.114, tEnd: 0.138, side: 1 },  // T1 outside right
      { tStart: 0.256, tEnd: 0.286, side: 1 },  // T5 Hairpin outside right
      { tStart: 0.452, tEnd: 0.472, side: 1 },  // T6 outside right
      { tStart: 0.654, tEnd: 0.708, side: 1 },  // T9 Marina crescent outer drift
      { tStart: 0.746, tEnd: 0.770, side: 1 },  // T10-11 outside right
      { tStart: 0.798, tEnd: 0.820, side: 1 },  // T12 outside right
      { tStart: 0.886, tEnd: 0.904, side: -1 }, // T16 Final Corner outside left
    ],
    runoffZones: [
      { tStart: 0.106, tEnd: 0.146, side: 1 },
      { tStart: 0.170, tEnd: 0.226, side: -1 },
      { tStart: 0.246, tEnd: 0.296, side: 1 },
      { tStart: 0.444, tEnd: 0.480, side: 1 },
      { tStart: 0.470, tEnd: 0.504, side: -1 },
      { tStart: 0.628, tEnd: 0.734, side: 1 },
      { tStart: 0.738, tEnd: 0.850, side: 1 },
      { tStart: 0.838, tEnd: 0.910, side: -1 },
    ],
    secondBridgeT: 0.370,
    grandstands: [
      // Flagship Double-Deck Main Pit Straight Grandstand (opposite right-side pit lane)
      { tFrac: 0.996, lateralDist: -25.4, length: 128, doubleDeck: true, accentHex: 0x0ea5e9, seatHex: 0x0f172a },
      // Turn 1 West Grandstand
      { tFrac: 0.126, lateralDist: 31.5, length: 76, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 5 North Hairpin Grandstand
      { tFrac: 0.270, lateralDist: 32.0, length: 82, doubleDeck: false, accentHex: 0x0ea5e9, seatHex: 0x1e293b },
      // Marina North Straight Grandstand (well outside track along Back Straight 2, clear of T6-T7 chicane)
      { tFrac: 0.560, lateralDist: 31.5, length: 78, doubleDeck: false, accentHex: 0x0ea5e9, seatHex: 0x1e293b },
      // Turn 9 Marina South Grandstand
      { tFrac: 0.680, lateralDist: 31.5, length: 80, doubleDeck: false, accentHex: 0xdc2626, seatHex: 0x1e293b },
      // Turn 10-12 East Marina Grandstand
      { tFrac: 0.768, lateralDist: 31.5, length: 78, doubleDeck: false, accentHex: 0x0ea5e9, seatHex: 0x1e293b },
      // Turn 16 Final Corner Grandstand
      { tFrac: 0.892, lateralDist: -31.2, length: 76, doubleDeck: false, accentHex: 0x0ea5e9, seatHex: 0x0f172a },
    ],
    fenceZones: [
      [0.916, 0.999, -1],
      [0.001, 0.080, -1],
      [0.108, 0.144, 1],
      [0.248, 0.294, 1],
      [0.630, 0.728, 1],
      [0.880, 0.908, -1],
    ],
    brakingMarkers: [
      { markers: [0.088, 0.097, 0.105], side: 1 },  // T1 braking (right side, well clear of left-side pit exit merge)
      { markers: [0.226, 0.236, 0.246], side: 1 },  // T5 hairpin braking
      { markers: [0.422, 0.432, 0.442], side: 1 },  // T6 chicane braking after Back Straight 1 DRS
    ],
  },
};

const previewPathCache = new Map<CircuitId, MinimapPoint[]>();

export function getCircuitPreviewPath(circuitId: CircuitId): MinimapPoint[] {
  const cached = previewPathCache.get(circuitId);
  if (cached) return cached;
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  const pts = def.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.42);
  const raw = curve.getSpacedPoints(120);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of raw) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const pad = 25;
  minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const maxSpan = Math.max(spanX, spanZ);
  const offsetX = (maxSpan - spanX) * 0.5;
  const offsetZ = (maxSpan - spanZ) * 0.5;
  const out = raw.map((p) => ({
    x: (p.x - minX + offsetX) / maxSpan,
    y: (p.z - minZ + offsetZ) / maxSpan,
  }));
  previewPathCache.set(def.id, out);
  return out;
}

const TRACK_SAMPLE_COUNT = 800;
const MAX_CACHED_TRACK_PREP = 6;

export interface TrackPrepData {
  circuitId: CircuitId;
  scaleXZ: number;
  curve: THREE.CatmullRomCurve3;
  totalLength: number;
  sampleCount: number;
  samples: TrackSample[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  maxRadial: number;
  extraRadius: number;
  spanX: number;
  spanZ: number;
  maxSpan: number;
  offsetX: number;
  offsetZ: number;
  minimapPath: MinimapPoint[];
  lastUsed: number;
}

const trackPrepCache = new Map<CircuitId, TrackPrepData>();
let trackPrepLruClock = 0;

function storeTrackPrepInCache(data: TrackPrepData): TrackPrepData {
  data.lastUsed = ++trackPrepLruClock;
  trackPrepCache.set(data.circuitId, data);
  if (trackPrepCache.size > MAX_CACHED_TRACK_PREP) {
    let oldestKey: CircuitId | null = null;
    let oldestUse = Infinity;
    trackPrepCache.forEach((entry, key) => {
      if (entry.lastUsed < oldestUse) {
        oldestUse = entry.lastUsed;
        oldestKey = key;
      }
    });
    if (oldestKey) {
      trackPrepCache.delete(oldestKey);
    }
  }
  return data;
}

export function getCachedTrackPrep(circuitId: CircuitId): TrackPrepData | null {
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  const entry = trackPrepCache.get(def.id);
  if (!entry) return null;
  entry.lastUsed = ++trackPrepLruClock;
  return entry;
}

export function getTrackMaterialConfig(circuitId: CircuitId) {
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  return {
    circuitId: def.id,
    pitSide: def.pitSide,
    halfWidth: def.halfWidth ?? 9.0,
    wallOffset: def.wallOffset ?? 14.2,
    urbanMode: Boolean(def.urbanMode),
    desertMode: Boolean(def.desertMode),
    nightMode: Boolean(def.desertMode) || Boolean(def.nightMode),
    mediterraneanMode: Boolean(def.mediterraneanMode),
    coastalDuneMode: Boolean(def.coastalDuneMode),
    targetLengthM: def.targetLengthM,
  };
}

function buildTrackSampleRange(
  def: CircuitDefinition,
  rawPoints: THREE.Vector3[],
  totalLength: number,
  samplesOut: TrackSample[],
  startIdx: number,
  endIdx: number
): void {
  const up = new THREE.Vector3(0, 1, 0);
  const clampedEnd = Math.min(TRACK_SAMPLE_COUNT, endIdx);
  for (let i = startIdx; i < clampedEnd; i++) {
    const pPrev = rawPoints[(i - 1 + TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT];
    const pCurr = rawPoints[i];
    const pNext = rawPoints[(i + 1) % TRACK_SAMPLE_COUNT];

    const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const flatRight = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const t = i / TRACK_SAMPLE_COUNT;
    const bankAngle = def.getBankAngle ? def.getBankAngle(t) : 0;
    let right = flatRight;
    if (bankAngle !== 0) {
      const flatUp = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();
      right = flatRight
        .clone()
        .multiplyScalar(Math.cos(bankAngle))
        .addScaledVector(flatUp, -Math.sin(bankAngle))
        .normalize();
    }

    const dx1 = pCurr.x - pPrev.x;
    const dz1 = pCurr.z - pPrev.z;
    const len1 = Math.hypot(dx1, dz1) || 1;
    const dx2 = pNext.x - pCurr.x;
    const dz2 = pNext.z - pCurr.z;
    const len2 = Math.hypot(dx2, dz2) || 1;
    const crossY = (dx1 / len1) * (dz2 / len2) - (dz1 / len1) * (dx2 / len2);
    const stepDist = (len1 + len2) * 0.5;
    const curvature = (crossY / Math.max(1, stepDist)) * 32;
    const drsZone = def.getDrsZone(t);

    samplesOut.push({
      index: i,
      t,
      distance: t * totalLength,
      point: pCurr.clone(),
      tangent,
      right,
      curvature,
      drsZone,
      bankAngle,
    });
  }
}

function finalizeTrackPrep(
  def: CircuitDefinition,
  scaleXZ: number,
  curve: THREE.CatmullRomCurve3,
  totalLength: number,
  samples: TrackSample[]
): TrackPrepData {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.point.x < minX) minX = s.point.x;
    if (s.point.x > maxX) maxX = s.point.x;
    if (s.point.z < minZ) minZ = s.point.z;
    if (s.point.z > maxZ) maxZ = s.point.z;
  }
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;
  let maxRadial = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const r = Math.hypot(s.point.x - centerX, s.point.z - centerZ);
    if (r > maxRadial) maxRadial = r;
  }
  const extraRadius = Math.max(0, maxRadial - 760);
  const pad = 35;
  minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const maxSpan = Math.max(spanX, spanZ);
  const offsetX = (maxSpan - spanX) * 0.5;
  const offsetZ = (maxSpan - spanZ) * 0.5;

  const minimapPath: MinimapPoint[] = [];
  for (let i = 0; i < TRACK_SAMPLE_COUNT; i += 4) {
    minimapPath.push({
      x: (samples[i].point.x - minX + offsetX) / maxSpan,
      y: (samples[i].point.z - minZ + offsetZ) / maxSpan,
    });
  }

  return storeTrackPrepInCache({
    circuitId: def.id,
    scaleXZ,
    curve,
    totalLength,
    sampleCount: TRACK_SAMPLE_COUNT,
    samples,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX,
    centerZ,
    maxRadial,
    extraRadius,
    spanX,
    spanZ,
    maxSpan,
    offsetX,
    offsetZ,
    minimapPath,
    lastUsed: 0,
  });
}

export function computeTrackPrep(circuitId: CircuitId): TrackPrepData {
  const existing = getCachedTrackPrep(circuitId);
  if (existing) return existing;
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  const initialPts = def.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const initialCurve = new THREE.CatmullRomCurve3(initialPts, true, 'catmullrom', 0.42);
  const rawLen = initialCurve.getLength();
  const scaleXZ = def.targetLengthM / rawLen;
  const curvePts = def.controlPoints.map(
    ([x, y, z]) => new THREE.Vector3(x * scaleXZ, y, z * scaleXZ)
  );
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'catmullrom', 0.42);
  const totalLength = curve.getLength();
  const rawPoints = curve.getSpacedPoints(TRACK_SAMPLE_COUNT);
  const samples: TrackSample[] = [];
  buildTrackSampleRange(def, rawPoints, totalLength, samples, 0, TRACK_SAMPLE_COUNT);
  getCircuitPreviewPath(def.id);
  return finalizeTrackPrep(def, scaleXZ, curve, totalLength, samples);
}

/**
 * Pure CPU incremental builder used by background prefetch so selecting a track in the menu
 * never blocks the UI thread and can be cancelled cleanly at any step.
 */
export function createTrackPrepStepper(circuitId: CircuitId): () => TrackPrepData | null {
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  let stage = 0;
  let scaleXZ = 1;
  let curve: THREE.CatmullRomCurve3 | null = null;
  let totalLength = 0;
  let rawPoints: THREE.Vector3[] | null = null;
  const samples: TrackSample[] = [];

  return () => {
    const existing = getCachedTrackPrep(def.id);
    if (existing) return existing;
    if (stage === 0) {
      const initialPts = def.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const initialCurve = new THREE.CatmullRomCurve3(initialPts, true, 'catmullrom', 0.42);
      const rawLen = initialCurve.getLength();
      scaleXZ = def.targetLengthM / rawLen;
      const curvePts = def.controlPoints.map(
        ([x, y, z]) => new THREE.Vector3(x * scaleXZ, y, z * scaleXZ)
      );
      curve = new THREE.CatmullRomCurve3(curvePts, true, 'catmullrom', 0.42);
      totalLength = curve.getLength();
      rawPoints = curve.getSpacedPoints(TRACK_SAMPLE_COUNT);
      stage = 1;
      return null;
    }
    if (stage === 1 && rawPoints) {
      buildTrackSampleRange(def, rawPoints, totalLength, samples, 0, 400);
      stage = 2;
      return null;
    }
    if (stage === 2 && rawPoints) {
      buildTrackSampleRange(def, rawPoints, totalLength, samples, 400, TRACK_SAMPLE_COUNT);
      stage = 3;
      return null;
    }
    if (curve) {
      getCircuitPreviewPath(def.id);
      return finalizeTrackPrep(def, scaleXZ, curve, totalLength, samples);
    }
    return null;
  };
}

export function buildRedBullRingTrack(
  maxAnisotropy: number,
  enableShadows: boolean
): BuiltTrack {
  return buildCircuitTrack('austria', maxAnisotropy, enableShadows);
}

interface BuiltTrackCacheEntry {
  key: string;
  track: BuiltTrack;
  inUseCount: number;
  lastUsed: number;
  invalidated: boolean;
}

const builtTrackCache = new Map<string, BuiltTrackCacheEntry>();
const builtTrackToEntry = new WeakMap<BuiltTrack, BuiltTrackCacheEntry>();
let builtTrackLruClock = 0;

function getMaxCachedBuiltTracks(): number {
  if (typeof window === 'undefined') return 2;
  const isMobile =
    window.matchMedia?.('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return isMobile ? 2 : 3;
}

function makeBuiltTrackCacheKey(
  circuitId: CircuitId,
  maxAnisotropy: number,
  enableShadows: boolean
): string {
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  const anisoBucket = Math.min(16, Math.max(1, Math.round(maxAnisotropy)));
  return `${def.id}|${enableShadows ? 1 : 0}|${anisoBucket}`;
}

function evictUnusedBuiltTracksIfNeeded(): void {
  const maxEntries = getMaxCachedBuiltTracks();
  while (builtTrackCache.size > maxEntries) {
    let oldestKey: string | null = null;
    let oldestEntry: BuiltTrackCacheEntry | null = null;
    builtTrackCache.forEach((entry, key) => {
      if (entry.inUseCount === 0 && (!oldestEntry || entry.lastUsed < oldestEntry.lastUsed)) {
        oldestKey = key;
        oldestEntry = entry;
      }
    });
    if (!oldestKey || !oldestEntry) break;
    builtTrackCache.delete(oldestKey);
    const toDispose = oldestEntry as BuiltTrackCacheEntry;
    toDispose.track.group.parent?.remove(toDispose.track.group);
    if (!toDispose.invalidated) {
      toDispose.track.dispose();
    }
  }
}

/**
 * Acquires a built circuit track from the reference-counted LRU cache so geometries,
 * base materials, and procedural textures are reused across Qualifying, Formation, Race,
 * and revisited circuits without rebuilding them.
 */
export function acquireCachedCircuitTrack(
  circuitId: CircuitId,
  maxAnisotropy: number,
  enableShadows: boolean
): { track: BuiltTrack; cacheHit: boolean } {
  const key = makeBuiltTrackCacheKey(circuitId, maxAnisotropy, enableShadows);
  const existing = builtTrackCache.get(key);
  if (existing && !existing.invalidated) {
    existing.inUseCount++;
    existing.lastUsed = ++builtTrackLruClock;
    existing.track.resetDynamicState?.();
    return { track: existing.track, cacheHit: true };
  }
  const track = buildCircuitTrack(circuitId, maxAnisotropy, enableShadows);
  const entry: BuiltTrackCacheEntry = {
    key,
    track,
    inUseCount: 1,
    lastUsed: ++builtTrackLruClock,
    invalidated: false,
  };
  builtTrackCache.set(key, entry);
  builtTrackToEntry.set(track, entry);
  evictUnusedBuiltTracksIfNeeded();
  return { track, cacheHit: false };
}

/**
 * Detaches and returns a built track to the LRU cache instead of disposing its heavy GPU
 * resources immediately. Only disposes if invalidated or evicted while unused.
 */
export function releaseCachedCircuitTrack(track: BuiltTrack | null | undefined): void {
  if (!track) return;
  track.group.parent?.remove(track.group);
  const entry = builtTrackToEntry.get(track);
  if (!entry) {
    track.dispose();
    return;
  }
  entry.inUseCount = Math.max(0, entry.inUseCount - 1);
  entry.lastUsed = ++builtTrackLruClock;
  if (entry.invalidated) {
    if (builtTrackCache.get(entry.key) === entry) {
      builtTrackCache.delete(entry.key);
    }
    return;
  }
  evictUnusedBuiltTracksIfNeeded();
}

/**
 * Invalidates cached tracks (for example on WebGL context loss) so future mounts rebuild
 * fresh GPU buffers and textures. Never calls dispose on dead GL handles when disposeUnused=false.
 */
export function invalidateBuiltTrackCache(disposeUnused = true): void {
  builtTrackCache.forEach((entry, key) => {
    entry.invalidated = true;
    builtTrackCache.delete(key);
    if (entry.inUseCount === 0) {
      entry.track.group.parent?.remove(entry.track.group);
      if (disposeUnused) {
        entry.track.dispose();
      }
    }
  });
}

let sharedRacingLineDashTex: THREE.CanvasTexture | null = null;

function getSharedRacingLineDashTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  const safeAniso = Math.min(4, Math.max(1, Math.round(maxAnisotropy || 1)));
  if (sharedRacingLineDashTex) {
    if (sharedRacingLineDashTex.anisotropy !== safeAniso) {
      sharedRacingLineDashTex.anisotropy = safeAniso;
      sharedRacingLineDashTex.needsUpdate = true;
    }
    return sharedRacingLineDashTex;
  }
  if (typeof document === 'undefined') return null;
  const w = 8;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Centered dash cycle (21% gap | 58% dash | 21% gap) so adjacent instance joints always land inside a gap
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.19, 'rgba(255,255,255,0)');
  grad.addColorStop(0.23, 'rgba(255,255,255,1)');
  grad.addColorStop(0.77, 'rgba(255,255,255,1)');
  grad.addColorStop(0.81, 'rgba(255,255,255,0)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = safeAniso;
  tex.needsUpdate = true;
  sharedRacingLineDashTex = tex;
  return tex;
}

export function buildCircuitTrack(
  circuitId: CircuitId,
  maxAnisotropy: number,
  enableShadows: boolean
): BuiltTrack {
  const def = CIRCUIT_DEFINITIONS[circuitId] || CIRCUIT_DEFINITIONS.interlagos;
  const pitSide = def.pitSide;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Reuse pre-prepared spline, samples, bounds & minimap path when available (zero redundant CPU math)
  const prep = getCachedTrackPrep(def.id) ?? computeTrackPrep(def.id);
  const {
    scaleXZ,
    curve,
    totalLength,
    sampleCount: SAMPLE_COUNT,
    samples,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX,
    centerZ,
    maxRadial,
    extraRadius,
    spanX,
    spanZ,
    maxSpan,
    offsetX,
    offsetZ,
    minimapPath,
  } = prep;
  const up = new THREE.Vector3(0, 1, 0);

  const isMobileTrackPerf =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const halfWidth = def.halfWidth ?? 9.0;
  const wallOffset = def.wallOffset ?? 14.2;
  const isUrban = Boolean(def.urbanMode);
  const isBaku = def.id === 'baku';
  const isBahrain = def.id === 'bahrain';
  const isSingapore = def.id === 'singapore';
  const isSepang = def.id === 'sepang';
  const isHockenheim = def.id === 'hockenheim';
  const isPaulRicard = def.id === 'paulRicard';
  const isPortimao = def.id === 'portimao';
  const isIstanbul = def.id === 'istanbul';
  const isAbuDhabi = def.id === 'abuDhabi';
  const isDesert = Boolean(def.desertMode);
  const isNightLit = isDesert || Boolean(def.nightMode);
  const isMediterranean = Boolean(def.mediterraneanMode);
  const isMelbourne = def.id === 'melbourne';
  const isCanada = def.id === 'canada';
  const isCoastalDune = Boolean(def.coastalDuneMode);
  const bridgeDeckSpan = def.bridgeDeckSpan;
  const hasBridge = Boolean(bridgeDeckSpan);
  const isOnBridgeDeck = (tVal: number): boolean =>
    bridgeDeckSpan !== undefined &&
    tVal >= bridgeDeckSpan[0] &&
    tVal <= bridgeDeckSpan[1];
  let ferrisRotorMesh: THREE.Mesh | null = null;

  const worldToMinimapInto = (wx: number, wz: number, out: MinimapPoint): MinimapPoint => {
    out.x = (wx - minX + offsetX) / maxSpan;
    out.y = (wz - minZ + offsetZ) / maxSpan;
    return out;
  };

  const worldToMinimap = (wx: number, wz: number) => ({
    x: (wx - minX + offsetX) / maxSpan,
    y: (wz - minZ + offsetZ) / maxSpan,
  });

  const toPitParam = (t: number) => (t > 0.5 ? t - 1 : t);

  // Seamless Pit Lane longitudinal anchors parameterized by pitSide (-1 = left, +1 = right)
  const P_ENTRY_START = -0.095;
  const P_GORE_ENTRY = -0.075;
  const P_PIT_START = -0.056;
  const P_PIT_END = 0.040;
  const P_GORE_EXIT = 0.058;
  const P_EXIT_END = isAbuDhabi ? 0.106 : 0.078;
  const P_AD_TUN_DIVE_END = 0.053;
  const P_AD_TUN_UNDER_END = 0.074;
  const P_AD_TUN_CLIMB_END = 0.087;
  const P_AD_EXIT_END = 0.106;
  const PIT_INNER_LANE = pitSide * 14.6;
  const PIT_OUTER_LANE = pitSide * 24.8;
  const PIT_WALL_IN = pitSide * 13.75;
  const PIT_WALL_OUT = pitSide * 14.45;
  const PIT_WALL_MID = pitSide * 14.10;

  const ordPair = (a: number, b: number): [number, number] => (a <= b ? [a, b] : [b, a]);

  // Abu Dhabi wide & tall white subterranean pit exit tunnel profile (10.6 m wide, -6.4 m floor = 5.75 m ceiling height)
  const getAbuDhabiTunnelProfile = (p: number): { inLat: number; outLat: number; yOff: number } => {
    if (p <= P_PIT_END) {
      return { inLat: 14.6, outLat: 24.8, yOff: 0 };
    }
    if (p <= P_AD_TUN_DIVE_END) {
      const u = THREE.MathUtils.smoothstep(p, P_PIT_END, P_AD_TUN_DIVE_END);
      return {
        inLat: THREE.MathUtils.lerp(14.6, 14.8, u),
        outLat: THREE.MathUtils.lerp(24.8, 25.4, u),
        yOff: -6.4 * u,
      };
    }
    if (p <= P_AD_TUN_UNDER_END) {
      const u = THREE.MathUtils.smoothstep(p, P_AD_TUN_DIVE_END, P_AD_TUN_UNDER_END);
      const inLat = THREE.MathUtils.lerp(14.8, -25.4, u);
      return {
        inLat,
        outLat: inLat + 10.6,
        yOff: -6.4,
      };
    }
    if (p <= P_AD_TUN_CLIMB_END) {
      const u = THREE.MathUtils.smoothstep(p, P_AD_TUN_UNDER_END, P_AD_TUN_CLIMB_END);
      return {
        inLat: -25.4,
        outLat: -14.8,
        yOff: -6.4 * (1 - u),
      };
    }
    const uIn = THREE.MathUtils.smoothstep(p, P_AD_TUN_CLIMB_END, P_AD_EXIT_END);
    const uOut = THREE.MathUtils.smoothstep(p, P_AD_TUN_CLIMB_END, 0.095);
    return {
      inLat: THREE.MathUtils.lerp(-25.4, -halfWidth, uIn),
      outLat: THREE.MathUtils.lerp(-14.8, -halfWidth, uOut),
      yOff: 0,
    };
  };

  const getPitTunnelFloorOffsetY = (p: number): number => {
    if (!isAbuDhabi || p <= P_PIT_END || p >= P_AD_TUN_CLIMB_END) return 0;
    return getAbuDhabiTunnelProfile(p).yOff;
  };

  // Returns ordered [minLat, maxLat] across the active pitSide Pit Lane (and Abu Dhabi pit-exit tunnel/merge)
  const pitBoundsForParam = (p: number): [number, number] | null => {
    if (p < P_ENTRY_START || p > P_EXIT_END) return null;
    if (p < P_PIT_START) {
      const uOuter = THREE.MathUtils.smoothstep(p, P_ENTRY_START, P_PIT_START);
      const outer = THREE.MathUtils.lerp(pitSide * halfWidth, PIT_OUTER_LANE, uOuter);
      let inner = pitSide * (halfWidth - 0.35);
      if (p >= P_GORE_ENTRY) {
        const uInner = THREE.MathUtils.smoothstep(p, P_GORE_ENTRY, P_PIT_START);
        inner = THREE.MathUtils.lerp(pitSide * (halfWidth - 0.35), PIT_INNER_LANE, uInner);
      }
      return ordPair(outer, inner);
    }
    if (p <= P_PIT_END) {
      return ordPair(PIT_INNER_LANE, PIT_OUTER_LANE);
    }
    if (isAbuDhabi) {
      const tp = getAbuDhabiTunnelProfile(p);
      return ordPair(tp.inLat, tp.outLat);
    }
    const uOuter = THREE.MathUtils.smoothstep(p, P_PIT_END, P_EXIT_END);
    const outer = THREE.MathUtils.lerp(PIT_OUTER_LANE, pitSide * halfWidth, uOuter);
    let inner = pitSide * (halfWidth - 0.35);
    if (p <= P_GORE_EXIT) {
      const uInner = THREE.MathUtils.smoothstep(p, P_PIT_END, P_GORE_EXIT);
      inner = THREE.MathUtils.lerp(PIT_INNER_LANE, pitSide * (halfWidth - 0.35), uInner);
    }
    return ordPair(outer, inner);
  };

  // Clamped endpoint helper so masked ribbon segments never snap to fallback offsets at boundaries
  const pitBoundsClamped = (p: number): [number, number] => {
    const clampedP = THREE.MathUtils.clamp(p, P_ENTRY_START, P_EXIT_END);
    return pitBoundsForParam(clampedP) ?? ordPair(pitSide * halfWidth, pitSide * (halfWidth - 0.35));
  };

  // Continuous right outer wall offset (includes Right Pit flare when pitSide === +1)
  const getRightWallOffset = (pOpt?: number, t = 0): number => {
    const p = pOpt !== undefined ? pOpt : toPitParam(t);
    const baseRight = def.getRightWallBaseOffset(t, wallOffset);
    if (pitSide < 0) return baseRight;

    if (isAbuDhabi) {
      let pitWallTarget = baseRight;
      if (p >= -0.090 && p < P_PIT_START) {
        pitWallTarget = THREE.MathUtils.lerp(
          baseRight,
          PIT_OUTER_LANE + 0.15,
          THREE.MathUtils.smoothstep(p, -0.090, P_PIT_START)
        );
      } else if (p >= P_PIT_START && p <= P_PIT_END) {
        pitWallTarget = PIT_OUTER_LANE + 0.15;
      }
      const b = p <= P_PIT_END ? pitBoundsForParam(p) : null;
      return Math.max(baseRight, pitWallTarget, b ? b[1] + 0.25 : baseRight);
    }

    let pitWallTarget = baseRight;
    if (p >= -0.090 && p < P_PIT_START) {
      pitWallTarget = THREE.MathUtils.lerp(
        baseRight,
        PIT_OUTER_LANE + 0.15,
        THREE.MathUtils.smoothstep(p, -0.090, P_PIT_START)
      );
    } else if (p >= P_PIT_START && p <= P_PIT_END) {
      pitWallTarget = PIT_OUTER_LANE + 0.15;
    } else if (p > P_PIT_END && p <= 0.072) {
      pitWallTarget = THREE.MathUtils.lerp(
        PIT_OUTER_LANE + 0.15,
        baseRight,
        THREE.MathUtils.smoothstep(p, P_PIT_END, 0.072)
      );
    }
    const b = pitBoundsForParam(p);
    return Math.max(baseRight, pitWallTarget, b ? b[1] + 0.25 : baseRight);
  };

  // Continuous left outer wall offset (includes Left Pit flare when pitSide === -1, or Left Tunnel Exit flare on Abu Dhabi)
  const getLeftWallOffset = (t: number, pOpt?: number): number => {
    const p = pOpt !== undefined ? pOpt : toPitParam(t);
    const baseLeft = def.getLeftWallBaseOffset(t, wallOffset);
    if (isAbuDhabi) {
      if (p >= P_AD_TUN_UNDER_END && p < P_AD_TUN_CLIMB_END) {
        return -25.6;
      }
      if (p >= P_AD_TUN_CLIMB_END && p <= P_AD_EXIT_END) {
        const uExit = THREE.MathUtils.smoothstep(p, P_AD_TUN_CLIMB_END, P_AD_EXIT_END);
        return Math.min(baseLeft, THREE.MathUtils.lerp(-25.6, baseLeft, uExit));
      }
      return baseLeft;
    }
    if (pitSide > 0) return baseLeft;

    let pitWallTarget = baseLeft;
    if (p >= -0.090 && p < P_PIT_START) {
      pitWallTarget = THREE.MathUtils.lerp(
        baseLeft,
        PIT_OUTER_LANE - 0.15,
        THREE.MathUtils.smoothstep(p, -0.090, P_PIT_START)
      );
    } else if (p >= P_PIT_START && p <= P_PIT_END) {
      pitWallTarget = PIT_OUTER_LANE - 0.15;
    } else if (p > P_PIT_END && p <= 0.072) {
      pitWallTarget = THREE.MathUtils.lerp(
        PIT_OUTER_LANE - 0.15,
        baseLeft,
        THREE.MathUtils.smoothstep(p, P_PIT_END, 0.072)
      );
    }
    const b = pitBoundsForParam(p);
    return Math.min(baseLeft, pitWallTarget, b ? b[0] - 0.25 : baseLeft);
  };

  // Exact left-side garage wing span snapped cleanly with zero wall blocking garage frontage
  const P_GARAGE_OPEN = -0.0175;
  const P_GARAGE_CLOSE = 0.0075;
  // 80 km/h speed-limiter corridor (on Abu Dhabi stays active through entire pit lane + subterranean tunnel, ending AFTER exiting on the left)
  const PIT_LIMITER_START_P = -0.028;
  const PIT_LIMITER_END_P = isAbuDhabi ? 0.090 : 0.017;

  // Calibrate matte terrain base color (#274E13 grass, #424954 urban slate, #3c6423 coastal dune grass, or #221b13 nocturnal desert sand)
  const targetGrass = new THREE.Color(isUrban ? '#424954' : isDesert ? '#221b13' : isCoastalDune ? '#3c6423' : isMediterranean ? '#335c1d' : '#274E13');
  const skyLin = new THREE.Color(TRACK_LIGHTING.hemiSkyHex).multiplyScalar(TRACK_LIGHTING.hemiIntensity);
  const sunLin = new THREE.Color(TRACK_LIGHTING.sunColorHex).multiplyScalar(TRACK_LIGHTING.sunIntensity);
  const [sunOx, sunOy, sunOz] = TRACK_LIGHTING.sunOffset;
  const sunDotNL = sunOy / Math.hypot(sunOx, sunOy, sunOz);
  const grassIrrR = (sunDotNL * sunLin.r + skyLin.r) / Math.PI;
  const grassIrrG = (sunDotNL * sunLin.g + skyLin.g) / Math.PI;
  const grassIrrB = (sunDotNL * sunLin.b + skyLin.b) / Math.PI;
  const baseGrassColor = new THREE.Color(
    targetGrass.r / grassIrrR,
    targetGrass.g / grassIrrG,
    targetGrass.b / grassIrrB
  );

  const isRawUrbanWater = (wx: number, wz: number): boolean => {
    if (!isUrban) return false;
    const ux = wx / scaleXZ;
    const uz = wz / scaleXZ;
    if (isSingapore) {
      return (ux >= -330 && ux <= 340 && uz >= -350 && uz <= 205) || (uz >= 375 && ux <= 30);
    }
    if (isBaku) {
      return ux >= 548;
    }
    return (ux >= -120 && ux <= 275 && uz >= 245 && uz <= 355) || uz >= 468 || (ux >= 365 && uz >= 215);
  };

  const getMelbourneLakeNorm = (wx: number, wz: number): number => {
    const lx = wx - (centerX - 18);
    const lz = wz - (centerZ - 18);
    const cosA = Math.cos(-0.34);
    const sinA = Math.sin(-0.34);
    const rx = lx * cosA - lz * sinA;
    const rz = lx * sinA + lz * cosA;
    const curveShift = Math.sin(rz * 0.0036) * 42;
    const nx = (rx - curveShift) / 365;
    const nz = rz / 585;
    return nx * nx + nz * nz;
  };

  // Pre-compute grandstand keepout anchors & place additional open-air roofless grandstands safely
  const standKeepoutPts: Array<{ x: number; z: number }> = [];
  const registerStandKeepout = (gsCfg: GrandstandConfig) => {
    const normT = ((gsCfg.tFrac % 1) + 1) % 1;
    const gsS = samples[Math.floor(normT * SAMPLE_COUNT) % SAMPLE_COUNT];
    const sideSign = gsCfg.lateralDist >= 0 ? 1 : -1;
    const wx = gsS.point.x + gsS.right.x * gsCfg.lateralDist;
    const wz = gsS.point.z + gsS.right.z * gsCfg.lateralDist;
    const zAxisX = gsS.tangent.x * -sideSign;
    const zAxisZ = gsS.tangent.z * -sideSign;
    const zLen = Math.hypot(zAxisX, zAxisZ) || 1;
    for (const frac of [-0.38, 0, 0.38]) {
      standKeepoutPts.push({
        x: wx + (zAxisX / zLen) * (gsCfg.length * frac),
        z: wz + (zAxisZ / zLen) * (gsCfg.length * frac),
      });
    }
  };

  const allGrandstands: GrandstandConfig[] = [...def.grandstands];
  for (const gsCfg of def.grandstands) {
    registerStandKeepout(gsCfg);
  }

  // Deterministically place 4 additional roofless white grandstands on clear trackside pockets
  const extraStandAccents = [
    def.pitWallAccentHex,
    def.grandstands[1]?.accentHex ?? 0xdc2626,
    def.grandstands[2]?.accentHex ?? 0x2563eb,
    def.grandstands[0]?.accentHex ?? 0xeab308,
  ];
  const addedRooflessT: number[] = [];
  const obsTwX = def.observationTower ? def.observationTower[0] * scaleXZ : 0;
  const obsTwZ = def.observationTower ? def.observationTower[1] * scaleXZ : 0;
  const fwLocX = def.ferrisWheel ? def.ferrisWheel[0] * scaleXZ : 0;
  const fwLocZ = def.ferrisWheel ? def.ferrisWheel[1] * scaleXZ : 0;

  const tryPlaceRooflessStand = (
    tFrac: number,
    sideSign: -1 | 1,
    standLen: number,
    minTSep: number
  ): boolean => {
    const pCenter = toPitParam(tFrac);
    if (Math.abs(pCenter) <= 0.095) return false;
    if (def.tunnelSpan && tFrac >= def.tunnelSpan[0] - 0.03 && tFrac <= def.tunnelSpan[1] + 0.03) {
      return false;
    }
    if (bridgeDeckSpan && tFrac >= bridgeDeckSpan[0] - 0.035 && tFrac <= bridgeDeckSpan[1] + 0.035) {
      return false;
    }
    for (const prevT of addedRooflessT) {
      const dt = Math.min(Math.abs(tFrac - prevT), 1 - Math.abs(tFrac - prevT));
      if (dt < minTSep) return false;
    }
    for (const gsCfg of allGrandstands) {
      const dt = Math.min(Math.abs(tFrac - gsCfg.tFrac), 1 - Math.abs(tFrac - gsCfg.tFrac));
      const sameSide = (gsCfg.lateralDist >= 0 ? 1 : -1) === sideSign;
      if (dt < (sameSide ? 0.055 : 0.025)) return false;
    }

    const sIdx = Math.floor(tFrac * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[sIdx];
    const halfSpanSteps = Math.max(4, Math.ceil((standLen * 0.52) / (totalLength / SAMPLE_COUNT)));
    let maxCurvAbs = 0;
    let maxWallAbs = 0;
    let minSampleY = Infinity;
    let maxSampleY = -Infinity;
    for (let k = -halfSpanSteps; k <= halfSpanSteps; k++) {
      const sk = samples[(sIdx + k + SAMPLE_COUNT) % SAMPLE_COUNT];
      const cAbs = Math.abs(sk.curvature);
      if (cAbs > maxCurvAbs) maxCurvAbs = cAbs;
      const pk = toPitParam(sk.t);
      const wAbs =
        sideSign < 0
          ? Math.abs(getLeftWallOffset(sk.t, pk))
          : getRightWallOffset(pk, sk.t);
      if (wAbs > maxWallAbs) maxWallAbs = wAbs;
      if (sk.point.y < minSampleY) minSampleY = sk.point.y;
      if (sk.point.y > maxSampleY) maxSampleY = sk.point.y;
    }
    if (maxCurvAbs > 0.25 || maxSampleY - minSampleY > 3.8) return false;

    const lateralDist = sideSign * (maxWallAbs + (isUrban ? 8.6 : 11.2));
    const wx = s.point.x + s.right.x * lateralDist;
    const wz = s.point.z + s.right.z * lateralDist;
    const xAx = s.right.x * sideSign;
    const zAx = s.tangent.x * -sideSign;
    const xAz = s.right.z * sideSign;
    const zAz = s.tangent.z * -sideSign;
    const xLen = Math.hypot(xAx, xAz) || 1;
    const zLen = Math.hypot(zAx, zAz) || 1;
    const uxX = xAx / xLen;
    const uxZ = xAz / xLen;
    const uzX = zAx / zLen;
    const uzZ = zAz / zLen;

    for (const lf of [-0.52, -0.26, 0, 0.26, 0.52]) {
      for (const wf of [-6.8, 0, 6.4]) {
        const px = wx + uzX * (standLen * lf) + uxX * wf;
        const pz = wz + uzZ * (standLen * lf) + uxZ * wf;

        if (isUrban && isRawUrbanWater(px, pz)) return false;
        if (isMelbourne && getMelbourneLakeNorm(px, pz) < 1.16) return false;
        if (isCoastalDune && px / scaleXZ < -305) return false;
        if (def.observationTower) {
          const dx = px - obsTwX;
          const dz = pz - obsTwZ;
          if (dx * dx + dz * dz < 46 * 46) return false;
        }
        if (def.ferrisWheel) {
          const dx = px - fwLocX;
          const dz = pz - fwLocZ;
          if (dx * dx + dz * dz < 56 * 56) return false;
        }
        for (const kp of standKeepoutPts) {
          const dx = px - kp.x;
          const dz = pz - kp.z;
          if (dx * dx + dz * dz < 34 * 34) return false;
        }
        for (let i = 0; i < SAMPLE_COUNT; i += 2) {
          const sp = samples[i];
          const dx = px - sp.point.x;
          const dz = pz - sp.point.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > 64 * 64) continue;
          const p = toPitParam(sp.t);
          if (Math.abs(p) <= 0.095 && dSq < 40 * 40) return false;
          const wMax = Math.max(Math.abs(getLeftWallOffset(sp.t, p)), getRightWallOffset(p, sp.t));
          const minClr = wMax + (isUrban ? 2.4 : 4.2);
          if (dSq < minClr * minClr) return false;
        }
      }
    }

    const addedCfg: GrandstandConfig = {
      tFrac,
      lateralDist,
      length: standLen,
      doubleDeck: false,
      roofless: true,
      accentHex: extraStandAccents[addedRooflessT.length % extraStandAccents.length],
      seatHex: UNIFIED_GRANDSTAND_WHITE,
    };
    allGrandstands.push(addedCfg);
    addedRooflessT.push(tFrac);
    registerStandKeepout(addedCfg);
    return true;
  };

  const candSteps = 44;
  for (const pass of [
    { len: isUrban ? 54 : 64, minSep: 0.13 },
    { len: isUrban ? 44 : 52, minSep: 0.075 },
  ]) {
    if (addedRooflessT.length >= 4) break;
    for (let step = 0; step < candSteps && addedRooflessT.length < 4; step++) {
      const tFrac = 0.095 + ((step * 17) % candSteps) / candSteps * 0.81;
      const sideOrder: readonly (-1 | 1)[] =
        step % 2 === 0
          ? [pitSide < 0 ? 1 : -1, pitSide]
          : [pitSide, pitSide < 0 ? 1 : -1];
      for (const sideSign of sideOrder) {
        if (tryPlaceRooflessStand(tFrac, sideSign, pass.len, pass.minSep)) {
          break;
        }
      }
    }
  }

  const isInUrbanHarborZone = (wx: number, wz: number): boolean => {
    if (!isRawUrbanWater(wx, wz)) return false;
    for (const kp of standKeepoutPts) {
      const dx = wx - kp.x;
      const dz = wz - kp.z;
      if (dx * dx + dz * dz < 42 * 42) return false;
    }
    return true;
  };

  let lastTerrainTrackDist = 0;

  // Helper: smooth terrain height kept strictly below track, curbs & pit lane everywhere
  const getTerrainHeight = (wx: number, wz: number): number => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      if (isOnBridgeDeck(samples[i].t)) continue;
      const sp = samples[i].point;
      const dx = wx - sp.x;
      const dz = wz - sp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const closest = samples[bestIdx];
    const relX = wx - closest.point.x;
    const relZ = wz - closest.point.z;
    const rawAlong = relX * closest.tangent.x + relZ * closest.tangent.z;
    const along = THREE.MathUtils.clamp(rawAlong, -3.5, 3.5);
    const trackY = closest.point.y + along * closest.tangent.y;
    const dist = Math.sqrt(bestDistSq);
    lastTerrainTrackDist = dist;
    const pitP = toPitParam(closest.t);
    const latOffset = relX * closest.right.x + relZ * closest.right.z;
    const inPitZone =
      (pitP >= -0.105 && pitP <= 0.095 && (pitSide < 0 ? latOffset <= 6 : latOffset >= -6)) ||
      (isAbuDhabi && pitP >= 0.064 && pitP <= 0.118 && latOffset <= 6);
    const maxWallHere = Math.max(
      Math.abs(getLeftWallOffset(closest.t, pitP)),
      getRightWallOffset(pitP, closest.t)
    );
    let flatCorridor = isPaulRicard
      ? inPitZone
        ? 60
        : maxWallHere + 26
      : isAbuDhabi
        ? inPitZone
          ? 54
          : maxWallHere + 16
        : isPortimao || isIstanbul
          ? inPitZone
            ? 52
            : maxWallHere + 14
          : inPitZone
            ? 48
            : maxWallHere + 6.5;
    let safeUnderTrackY = trackY - (isPaulRicard || isPortimao || isIstanbul || isAbuDhabi ? 0.44 : 0.34);
    let isBankedLowSide = false;
    let bankSlopeFactor = 0;

    // Interpolate banking smoothly along sample span so ramp entry/exit never stair-steps
    const prevS = samples[(bestIdx - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const nextS = samples[(bestIdx + 1) % SAMPLE_COUNT];
    const interpNeighbor = rawAlong >= 0 ? nextS : prevS;
    const spanLen = Math.max(1.5, closest.point.distanceTo(interpNeighbor.point));
    const spanAlpha = THREE.MathUtils.clamp(Math.abs(rawAlong) / spanLen, 0, 0.5);
    const localBankRightY = THREE.MathUtils.lerp(closest.right.y, interpNeighbor.right.y, spanAlpha);
    const localBankAngle = THREE.MathUtils.lerp(closest.bankAngle, interpNeighbor.bankAngle, spanAlpha);

    if (Math.abs(localBankAngle) > 0.002 || Math.abs(localBankRightY) > 0.004) {
      const horizRightLen = Math.hypot(closest.right.x, closest.right.z) || 1;
      const horizLat = (relX * closest.right.x + relZ * closest.right.z) / horizRightLen;
      const alongBankLat = horizLat / horizRightLen;
      const effLat = THREE.MathUtils.clamp(alongBankLat, -(maxWallHere + 1.4), maxWallHere + 1.4);
      safeUnderTrackY = trackY + effLat * localBankRightY - 0.32;
      bankSlopeFactor = Math.abs(localBankRightY);
      if (alongBankLat * localBankRightY < -0.15) {
        // Low inner side of banked bowl: hold gently depressed basin well past the inner wall before dunes rise
        isBankedLowSide = true;
        flatCorridor = Math.max(flatCorridor, maxWallHere + 15.5);
      } else {
        flatCorridor = Math.max(flatCorridor, maxWallHere + 5.5);
      }
    }
    if (dist <= flatCorridor) return safeUnderTrackY;

    if (isUrban) {
      if (dist <= flatCorridor + 18) return safeUnderTrackY;
      if (isInUrbanHarborZone(wx, wz)) {
        const dropT = THREE.MathUtils.smoothstep(dist, flatCorridor + 18, flatCorridor + 44);
        return THREE.MathUtils.lerp(safeUnderTrackY, 1.6, dropT);
      }
      const ux = wx / scaleXZ;
      const uz = wz / scaleXZ;
      if (isSingapore) {
        // Low-lying coastal Marina Bay waterfront boulevard & promenade
        return safeUnderTrackY;
      }
      if (isBaku) {
        // Gentle Absheron urban hillside rising only on the distant inland West/North perimeter
        const westHill = Math.max(0, -685 - ux) * 0.12;
        const northHill = Math.max(0, -710 - uz) * 0.10;
        const hillTarget = safeUnderTrackY + westHill + northHill;
        const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - (flatCorridor + 18)) * 0.22;
        const blendT = THREE.MathUtils.smoothstep(dist, flatCorridor + 18, flatCorridor + 76);
        return THREE.MathUtils.lerp(safeUnderTrackY, Math.min(hillTarget, maxRiseNearTrack), blendT);
      }
      // Monte Carlo stepped rocky urban hillside strictly on the northern/western landward side
      const northSlope = Math.max(0, -110 - uz) * 0.14;
      const westSlope = Math.max(0, -255 - ux) * 0.11;
      const hillTarget = safeUnderTrackY + northSlope + westSlope;
      const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - (flatCorridor + 18)) * 0.24;
      const blendT = THREE.MathUtils.smoothstep(dist, flatCorridor + 18, flatCorridor + 78);
      return THREE.MathUtils.lerp(safeUnderTrackY, Math.min(hillTarget, maxRiseNearTrack), blendT);
    }

    if (isMelbourne) {
      // Flat scenic Albert Park parkland surrounding the track + carved Albert Park Lake basin in central infield
      const cRelX = wx - centerX;
      const cRelZ = wz - centerZ;
      const radial = Math.hypot(cRelX, cRelZ);
      const outerRise = Math.max(0, radial - (860 + extraRadius)) * 0.08;
      const parkWaves =
        safeUnderTrackY +
        0.18 +
        Math.sin(wx * 0.005) * 0.45 +
        Math.cos(wz * 0.0055) * 0.42 +
        outerRise;
      const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - flatCorridor) * 0.18;
      const parkY = THREE.MathUtils.lerp(
        safeUnderTrackY,
        Math.min(Math.max(safeUnderTrackY - 0.12, parkWaves), maxRiseNearTrack),
        THREE.MathUtils.smoothstep(dist, flatCorridor, flatCorridor + 90)
      );
      const lakeNorm = getMelbourneLakeNorm(wx, wz);
      if (lakeNorm < 1.28 && dist > flatCorridor + 12) {
        const bankT = 1 - THREE.MathUtils.smoothstep(lakeNorm, 0.86, 1.28);
        return THREE.MathUtils.lerp(parkY, 7.1, bankT);
      }
      return parkY;
    }

    if (isCanada) {
      // Île Notre-Dame Island Parkland surrounded by the Saint Lawrence River & distant wooded mainland banks
      const cRelX = wx - centerX;
      const cRelZ = wz - centerZ;
      const radial = Math.hypot(cRelX, cRelZ);
      const islandEllip = Math.hypot(cRelX / 335, cRelZ / 940);
      const parkWaves =
        safeUnderTrackY +
        0.22 +
        Math.sin(wx * 0.0055) * 0.45 +
        Math.cos(wz * 0.0052) * 0.42;
      const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - flatCorridor) * 0.18;
      const islandY = THREE.MathUtils.lerp(
        safeUnderTrackY,
        Math.min(Math.max(safeUnderTrackY - 0.10, parkWaves), maxRiseNearTrack),
        THREE.MathUtils.smoothstep(dist, flatCorridor, flatCorridor + 84)
      );
      if (dist <= flatCorridor + 34 || islandEllip <= 0.94) {
        return islandY;
      }
      // Shore drops smoothly into river channel (y=6.8, below water plane y=8.45), rising back on distant mainland
      const outerShoreT = THREE.MathUtils.smoothstep(radial, 1140 + extraRadius, 1280 + extraRadius);
      if (outerShoreT > 0.001) {
        const mainlandY = safeUnderTrackY + 2.2 + (radial - (1140 + extraRadius)) * 0.075;
        return THREE.MathUtils.lerp(6.8, mainlandY, outerShoreT);
      }
      const shoreDropT = THREE.MathUtils.smoothstep(dist, flatCorridor + 34, flatCorridor + 84);
      return THREE.MathUtils.lerp(islandY, 6.8, shoreDropT);
    }

    if (isCoastalDune) {
      // Rolling Dutch coastal sand dunes + North Sea beach drop strictly West of Main Straight (ux < -335)
      const ux = wx / scaleXZ;
      const cRelX = wx - centerX;
      const cRelZ = wz - centerZ;
      const radial = Math.hypot(cRelX, cRelZ);
      const outerRise = Math.max(0, radial - (840 + extraRadius)) * 0.055;
      const duneWaves =
        safeUnderTrackY +
        2.2 +
        Math.sin(wx * 0.0085) * 6.4 +
        Math.cos(wz * 0.0076) * 5.4 +
        Math.sin((wx - wz) * 0.012) * 2.8 +
        outerRise;
      const maxSlope = isBankedLowSide ? 0.105 : bankSlopeFactor > 0.05 ? 0.14 : 0.16;
      const blendSpan = isBankedLowSide ? 96 : 80;
      const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - flatCorridor) * maxSlope;
      const clampedDunes = Math.min(Math.max(safeUnderTrackY - 0.6, duneWaves), maxRiseNearTrack);
      const blendT = THREE.MathUtils.smoothstep(dist, flatCorridor, flatCorridor + blendSpan);
      const duneY = THREE.MathUtils.lerp(safeUnderTrackY, clampedDunes, blendT);
      if (ux < -335 && dist > flatCorridor + 20) {
        const beachDropT = THREE.MathUtils.smoothstep(-ux, 335, 425);
        return THREE.MathUtils.lerp(duneY, 1.8, beachDropT);
      }
      return duneY;
    }

    if (isDesert) {
      // Gentle rolling low-poly desert dunes & undulating Sakhir terrain
      const cRelX = wx - centerX;
      const cRelZ = wz - centerZ;
      const radial = Math.hypot(cRelX, cRelZ);
      const outerRise = Math.max(0, radial - (840 + extraRadius)) * 0.075;
      const duneWaves =
        safeUnderTrackY +
        1.5 +
        Math.sin(wx * 0.0052) * 6.5 +
        Math.cos(wz * 0.0046) * 5.5 +
        Math.sin((wx - wz) * 0.008) * 3.0 +
        outerRise;
      const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - flatCorridor) * 0.19;
      const clampedDunes = Math.min(Math.max(safeUnderTrackY - 0.9, duneWaves), maxRiseNearTrack);
      const blendT = THREE.MathUtils.smoothstep(dist, flatCorridor, flatCorridor + 96);
      return THREE.MathUtils.lerp(safeUnderTrackY, clampedDunes, blendT);
    }

    // Gentle rolling alpine/parkland hills outside the track/pit corridor, rising toward perimeter
    const cRelX = wx - centerX;
    const cRelZ = wz - centerZ;
    const radial = Math.hypot(cRelX, cRelZ);
    const outerRise = Math.max(0, radial - (820 + extraRadius)) * 0.1;
    const hillWaves =
      6 +
      Math.sin(wx * 0.0042) * 12 +
      Math.cos(wz * 0.0048) * 10 +
      Math.sin((wx + wz) * 0.0085) * 5 +
      outerRise;

    // Cap vertical slope near the track corridor so coarse terrain triangles can never bridge above asphalt
    const nearSlopeCap = isPaulRicard ? 0.11 : isPortimao || isIstanbul ? 0.14 : 0.22;
    const nearBlendSpan = isPaulRicard ? 112 : isPortimao || isIstanbul ? 104 : 96;
    const maxRiseNearTrack = safeUnderTrackY + Math.max(0, dist - flatCorridor) * nearSlopeCap;
    const clampedHills = Math.min(Math.max(safeUnderTrackY - 1.2, hillWaves), maxRiseNearTrack);
    const blendT = THREE.MathUtils.smoothstep(dist, flatCorridor, flatCorridor + nearBlendSpan);
    return THREE.MathUtils.lerp(safeUnderTrackY, clampedHills, blendT);
  };

  // 1. Sculpted Low-Poly Ground Mesh (dark matte grass #274E13, urban slate #424954, or nocturnal desert #221b13)
  const terrainSize = isSingapore ? 2450 + extraRadius * 1.4 : 2850 + extraRadius * 2.2;
  const terrainSegs = isSingapore || isPortimao || isIstanbul || isAbuDhabi ? 104 : isPaulRicard ? 96 : isSepang || isHockenheim ? 128 : extraRadius > 0 ? 176 : isUrban ? 168 : 156;
  const cTmp = new THREE.Color();
  const urbanRockBase = new THREE.Color(0.75 / grassIrrR, 0.70 / grassIrrG, 0.64 / grassIrrB);
  const urbanSeaBedBase = new THREE.Color(0.05 / grassIrrR, 0.24 / grassIrrG, 0.36 / grassIrrB);
  const melbourneLakeBedBase = new THREE.Color(0.06 / grassIrrR, 0.27 / grassIrrG, 0.35 / grassIrrB);
  const melbourneShoreBase = new THREE.Color(0.46 / grassIrrR, 0.44 / grassIrrG, 0.30 / grassIrrB);
  const desertFloodlitBase = new THREE.Color(0.54 / grassIrrR, 0.44 / grassIrrG, 0.29 / grassIrrB);
  const singaporeLitBase = new THREE.Color(0.32 / grassIrrR, 0.36 / grassIrrG, 0.42 / grassIrrB);
  const singaporeNightBase = new THREE.Color(0.14 / grassIrrR, 0.17 / grassIrrG, 0.21 / grassIrrB);
  const coastalSandBase = new THREE.Color(0.78 / grassIrrR, 0.69 / grassIrrG, 0.50 / grassIrrB);

  const evalTerrainColor = (vx: number, vy: number, vz: number) => {
    const shade = 0.94 + Math.sin(vx * 0.021) * Math.cos(vz * 0.019) * 0.035;
    if (isUrban) {
      if (vy < 3.6) {
        cTmp.setRGB(urbanSeaBedBase.r * shade, urbanSeaBedBase.g * shade, urbanSeaBedBase.b * shade);
      } else if (isSingapore) {
        const streetPool = 1 - THREE.MathUtils.smoothstep(lastTerrainTrackDist, 28, 86);
        cTmp.setRGB(
          THREE.MathUtils.lerp(singaporeNightBase.r, singaporeLitBase.r, streetPool) * shade,
          THREE.MathUtils.lerp(singaporeNightBase.g, singaporeLitBase.g, streetPool) * shade,
          THREE.MathUtils.lerp(singaporeNightBase.b, singaporeLitBase.b, streetPool) * shade
        );
      } else if (vy > 22) {
        const rockMix = THREE.MathUtils.clamp((vy - 22) / 36, 0, 1);
        cTmp.setRGB(
          THREE.MathUtils.lerp(baseGrassColor.r, urbanRockBase.r, rockMix) * shade,
          THREE.MathUtils.lerp(baseGrassColor.g, urbanRockBase.g, rockMix) * shade,
          THREE.MathUtils.lerp(baseGrassColor.b, urbanRockBase.b, rockMix) * shade
        );
      } else {
        cTmp.setRGB(baseGrassColor.r * shade, baseGrassColor.g * shade, baseGrassColor.b * shade);
      }
    } else if ((isMelbourne || isCanada) && vy < 9.05) {
      if (vy < 8.15) {
        cTmp.setRGB(
          melbourneLakeBedBase.r * shade,
          melbourneLakeBedBase.g * shade,
          melbourneLakeBedBase.b * shade
        );
      } else {
        const bankMix = THREE.MathUtils.clamp((vy - 8.15) / 0.9, 0, 1);
        cTmp.setRGB(
          THREE.MathUtils.lerp(melbourneShoreBase.r, baseGrassColor.r, bankMix) * shade,
          THREE.MathUtils.lerp(melbourneShoreBase.g, baseGrassColor.g, bankMix) * shade,
          THREE.MathUtils.lerp(melbourneShoreBase.b, baseGrassColor.b, bankMix) * shade
        );
      }
    } else if (isCoastalDune) {
      const ux = vx / scaleXZ;
      if (vy < 3.9 && ux < -280) {
        cTmp.setRGB(urbanSeaBedBase.r * shade, urbanSeaBedBase.g * shade, urbanSeaBedBase.b * shade);
      } else if (vy < 10.8 && (ux < -290 || lastTerrainTrackDist > 30)) {
        const trackGrassMask = THREE.MathUtils.smoothstep(lastTerrainTrackDist, 22, 34);
        const beachGrassMix = THREE.MathUtils.lerp(
          1.0,
          THREE.MathUtils.clamp((vy - 8.2) / 2.6, 0, 0.35),
          ux < -335 ? 1.0 : trackGrassMask
        );
        cTmp.setRGB(
          THREE.MathUtils.lerp(coastalSandBase.r, baseGrassColor.r, beachGrassMix) * shade,
          THREE.MathUtils.lerp(coastalSandBase.g, baseGrassColor.g, beachGrassMix) * shade,
          THREE.MathUtils.lerp(coastalSandBase.b, baseGrassColor.b, beachGrassMix) * shade
        );
      } else {
        const dunePatch = 0.5 + 0.5 * Math.sin(vx * 0.013 + vz * 0.011);
        const crestFactor = THREE.MathUtils.clamp((vy - 15.5) / 14, 0, 0.65);
        const sandMix = THREE.MathUtils.clamp(
          (dunePatch * 0.55 + crestFactor * 0.65) * THREE.MathUtils.smoothstep(lastTerrainTrackDist, 26, 62),
          0,
          0.88
        );
        cTmp.setRGB(
          THREE.MathUtils.lerp(baseGrassColor.r, coastalSandBase.r, sandMix) * shade,
          THREE.MathUtils.lerp(baseGrassColor.g, coastalSandBase.g, sandMix) * shade,
          THREE.MathUtils.lerp(baseGrassColor.b, coastalSandBase.b, sandMix) * shade
        );
      }
    } else if (isDesert) {
      // Wide warm stadium floodlight pool illuminating sand corridor around the circuit, fading into night desert
      const lightPool = 1 - THREE.MathUtils.smoothstep(lastTerrainTrackDist, 32, 102);
      cTmp.setRGB(
        THREE.MathUtils.lerp(baseGrassColor.r, desertFloodlitBase.r, lightPool) * shade,
        THREE.MathUtils.lerp(baseGrassColor.g, desertFloodlitBase.g, lightPool) * shade,
        THREE.MathUtils.lerp(baseGrassColor.b, desertFloodlitBase.b, lightPool) * shade
      );
    } else {
      cTmp.setRGB(
        baseGrassColor.r * shade,
        baseGrassColor.g * shade,
        baseGrassColor.b * shade
      );
    }
  };

  let terrainGeo: THREE.BufferGeometry;
  const hasBankedSections = Boolean(def.getBankAngle);

  if (!hasBankedSections && !isAbuDhabi) {
    terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    const tColors = new Float32Array(tPos.count * 3);
    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i) + centerX;
      const vz = tPos.getZ(i) + centerZ;
      const vy = getTerrainHeight(vx, vz);
      tPos.setXYZ(i, vx, vy, vz);
      evalTerrainColor(vx, vy, vz);
      tColors[i * 3] = cTmp.r;
      tColors[i * 3 + 1] = cTmp.g;
      tColors[i * 3 + 2] = cTmp.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));

    // Zero-Intrusion Terrain Guard for Paul Ricard wide runoffs & Portimão/Istanbul elevation crests/valleys
    if ((isPaulRicard || isPortimao || isIstanbul) && terrainGeo.index) {
      const tIdx = terrainGeo.index;
      const triPts: Array<[number, number, number]> = isPortimao || isIstanbul
        ? [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
            [0.5, 0.5, 0],
            [0.5, 0, 0.5],
            [0, 0.5, 0.5],
            [1 / 3, 1 / 3, 1 / 3],
            [0.7, 0.15, 0.15],
            [0.15, 0.7, 0.15],
            [0.15, 0.15, 0.7],
          ]
        : [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
            [0.5, 0.5, 0],
            [0.5, 0, 0.5],
            [0, 0.5, 0.5],
            [1 / 3, 1 / 3, 1 / 3],
          ];
      const clearanceRadiusPad = isPortimao || isIstanbul ? 9.0 : 6.5;
      const clearanceYMargin = isPortimao || isIstanbul ? 0.34 : 0.24;
      for (let pass = 0; pass < 2; pass++) {
        for (let k = 0; k < tIdx.count; k += 3) {
          const i0 = tIdx.getX(k);
          const i1 = tIdx.getX(k + 1);
          const i2 = tIdx.getX(k + 2);
          const x0 = tPos.getX(i0), y0 = tPos.getY(i0), z0 = tPos.getZ(i0);
          const x1 = tPos.getX(i1), y1 = tPos.getY(i1), z1 = tPos.getZ(i1);
          const x2 = tPos.getX(i2), y2 = tPos.getY(i2), z2 = tPos.getZ(i2);
          const cx = (x0 + x1 + x2) / 3;
          const cz = (z0 + z1 + z2) / 3;
          let coarseIdx = 0;
          let coarseD2 = Infinity;
          for (let s = 0; s < SAMPLE_COUNT; s += 4) {
            const sp = samples[s].point;
            const dx = cx - sp.x;
            const dz = cz - sp.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < coarseD2) {
              coarseD2 = d2;
              coarseIdx = s;
            }
          }
          if (coarseD2 > 78 * 78) continue;

          let worstExcess = 0;
          for (let pIdx = 0; pIdx < triPts.length; pIdx++) {
            const [wa, wb, wc] = triPts[pIdx];
            const px = x0 * wa + x1 * wb + x2 * wc;
            const py = y0 * wa + y1 * wb + y2 * wc;
            const pz = z0 * wa + z1 * wb + z2 * wc;
            let bestSIdx = coarseIdx;
            let bestSD2 = Infinity;
            for (let off = -14; off <= 14; off++) {
              const cand = (coarseIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
              const sp = samples[cand].point;
              const dx = px - sp.x;
              const dz = pz - sp.z;
              const d2 = dx * dx + dz * dz;
              if (d2 < bestSD2) {
                bestSD2 = d2;
                bestSIdx = cand;
              }
            }
            const bs = samples[bestSIdx];
            const pitP = toPitParam(bs.t);
            const maxWallHere = Math.max(
              Math.abs(getLeftWallOffset(bs.t, pitP)),
              getRightWallOffset(pitP, bs.t)
            );
            if (bestSD2 <= (maxWallHere + clearanceRadiusPad) * (maxWallHere + clearanceRadiusPad)) {
              const rx = px - bs.point.x;
              const rz = pz - bs.point.z;
              const along = THREE.MathUtils.clamp(rx * bs.tangent.x + rz * bs.tangent.z, -3.5, 3.5);
              const surfY = bs.point.y + along * bs.tangent.y;
              const excess = py - (surfY - clearanceYMargin);
              if (excess > worstExcess) worstExcess = excess;
            }
          }
          if (worstExcess > 0) {
            const drop = worstExcess + 0.04;
            tPos.setY(i0, y0 - drop);
            tPos.setY(i1, y1 - drop);
            tPos.setY(i2, y2 - drop);
          }
        }
      }
      tPos.needsUpdate = true;
    }
  } else {
    // Adaptive 4x4 terrain subdivision around banked corners OR Abu Dhabi sunken pit exit chutes + watertight fan stitching + zero-intrusion clearance guard
    const SUB = 4;
    const fineCount = terrainSegs * SUB + 1;
    const cellSize = terrainSize / terrainSegs;
    const halfTerrain = terrainSize * 0.5;
    const bankedSamples = samples.filter((s) => Math.abs(s.bankAngle) > 0.002);
    const chuteSamples = isAbuDhabi
      ? samples.filter((s) => {
          const p = toPitParam(s.t);
          return p >= 0.032 && p <= 0.115;
        })
      : [];
    const refineSources = isAbuDhabi ? chuteSamples : bankedSamples;
    const refineQuad = new Uint8Array(terrainSegs * terrainSegs);
    const refineRadSq = isAbuDhabi ? 74 * 74 : 66 * 66;
    for (let qz = 0; qz < terrainSegs; qz++) {
      const qCenterZ = centerZ - halfTerrain + (qz + 0.5) * cellSize;
      for (let qx = 0; qx < terrainSegs; qx++) {
        const qCenterX = centerX - halfTerrain + (qx + 0.5) * cellSize;
        for (let b = 0; b < refineSources.length; b += isAbuDhabi ? 1 : 2) {
          const sp = refineSources[b].point;
          const dx = qCenterX - sp.x;
          const dz = qCenterZ - sp.z;
          if (dx * dx + dz * dz <= refineRadSq) {
            refineQuad[qz * terrainSegs + qx] = 1;
            break;
          }
        }
      }
    }
    // Expand refinement by 1 coarse quad ring around banked turns / chutes so transition fans sit well outside the track
    const refineQuadExpanded = new Uint8Array(refineQuad);
    for (let qz = 1; qz < terrainSegs - 1; qz++) {
      for (let qx = 1; qx < terrainSegs - 1; qx++) {
        if (refineQuad[qz * terrainSegs + qx]) continue;
        if (
          refineQuad[(qz - 1) * terrainSegs + qx] ||
          refineQuad[(qz + 1) * terrainSegs + qx] ||
          refineQuad[qz * terrainSegs + (qx - 1)] ||
          refineQuad[qz * terrainSegs + (qx + 1)]
        ) {
          refineQuadExpanded[qz * terrainSegs + qx] = 1;
        }
      }
    }

    const vertMap = new Map<number, number>();
    const posList: number[] = [];
    const colList: number[] = [];
    const idxList: number[] = [];
    const subStep = cellSize / SUB;

    const getVert = (gx: number, gz: number): number => {
      const key = gz * fineCount + gx;
      const existing = vertMap.get(key);
      if (existing !== undefined) return existing;
      const vx = centerX - halfTerrain + gx * subStep;
      const vz = centerZ - halfTerrain + gz * subStep;
      const vy = getTerrainHeight(vx, vz);
      evalTerrainColor(vx, vy, vz);
      const idx = posList.length / 3;
      posList.push(vx, vy, vz);
      colList.push(cTmp.r, cTmp.g, cTmp.b);
      vertMap.set(key, idx);
      return idx;
    };

    const isRef = (qx: number, qz: number) =>
      qx >= 0 && qx < terrainSegs && qz >= 0 && qz < terrainSegs && refineQuadExpanded[qz * terrainSegs + qx] === 1;

    const refinedTriStart = idxList.length;
    for (let qz = 0; qz < terrainSegs; qz++) {
      for (let qx = 0; qx < terrainSegs; qx++) {
        const gx0 = qx * SUB;
        const gz0 = qz * SUB;
        if (isRef(qx, qz)) {
          for (let sz = 0; sz < SUB; sz++) {
            for (let sx = 0; sx < SUB; sx++) {
              const a = getVert(gx0 + sx, gz0 + sz);
              const b = getVert(gx0 + sx + 1, gz0 + sz);
              const c = getVert(gx0 + sx, gz0 + sz + 1);
              const d = getVert(gx0 + sx + 1, gz0 + sz + 1);
              idxList.push(a, c, b, b, c, d);
            }
          }
        }
      }
    }
    const refinedTriEnd = idxList.length;

    for (let qz = 0; qz < terrainSegs; qz++) {
      for (let qx = 0; qx < terrainSegs; qx++) {
        if (isRef(qx, qz)) continue;
        const gx0 = qx * SUB;
        const gz0 = qz * SUB;
        const refN = isRef(qx, qz - 1);
        const refE = isRef(qx + 1, qz);
        const refS = isRef(qx, qz + 1);
        const refW = isRef(qx - 1, qz);
        if (!refN && !refE && !refS && !refW) {
          const a = getVert(gx0, gz0);
          const b = getVert(gx0 + SUB, gz0);
          const c = getVert(gx0, gz0 + SUB);
          const d = getVert(gx0 + SUB, gz0 + SUB);
          idxList.push(a, c, b, b, c, d);
        } else {
          // Watertight transition fan from center (2,2) around quad perimeter matching shared refined edges
          const centerV = getVert(gx0 + 2, gz0 + 2);
          const ring: number[] = [];
          ring.push(getVert(gx0, gz0));
          if (refN) {
            ring.push(getVert(gx0 + 1, gz0), getVert(gx0 + 2, gz0), getVert(gx0 + 3, gz0));
          }
          ring.push(getVert(gx0 + SUB, gz0));
          if (refE) {
            ring.push(getVert(gx0 + SUB, gz0 + 1), getVert(gx0 + SUB, gz0 + 2), getVert(gx0 + SUB, gz0 + 3));
          }
          ring.push(getVert(gx0 + SUB, gz0 + SUB));
          if (refS) {
            ring.push(getVert(gx0 + 3, gz0 + SUB), getVert(gx0 + 2, gz0 + SUB), getVert(gx0 + 1, gz0 + SUB));
          }
          ring.push(getVert(gx0, gz0 + SUB));
          if (refW) {
            ring.push(getVert(gx0, gz0 + 3), getVert(gx0, gz0 + 2), getVert(gx0, gz0 + 1));
          }
          for (let k = 0; k < ring.length; k++) {
            const pA = ring[k];
            const pB = ring[(k + 1) % ring.length];
            idxList.push(centerV, pB, pA);
          }
        }
      }
    }

    if (isAbuDhabi) {
      // Trench ALL 3 phases of the Abu Dhabi subterranean tunnel + chutes so zero sand walls/blocks ever enter the tunnel or portals
      const isPointInAbuDhabiChute = (px: number, pz: number): boolean => {
        let bIdx = 0;
        let bD2 = Infinity;
        for (let s = 0; s < chuteSamples.length; s++) {
          const sp = chuteSamples[s].point;
          const dx = px - sp.x;
          const dz = pz - sp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bD2) {
            bD2 = d2;
            bIdx = chuteSamples[s].index;
          }
        }
        if (bD2 > 44 * 44) return false;
        const bs = samples[bIdx];
        const rx = px - bs.point.x;
        const rz = pz - bs.point.z;
        const along = rx * bs.tangent.x + rz * bs.tangent.z;
        if (Math.abs(along) > 13.5) return false;
        const lat = rx * bs.right.x + rz * bs.right.z;
        const p = toPitParam(bs.t);
        if (p >= P_PIT_END - 0.002 && p <= P_AD_TUN_DIVE_END) {
          const tp = getAbuDhabiTunnelProfile(THREE.MathUtils.clamp(p, P_PIT_END, P_AD_TUN_DIVE_END));
          return lat >= 13.5 && lat <= tp.outLat + 2.2;
        }
        if (p > P_AD_TUN_DIVE_END && p < P_AD_TUN_UNDER_END) {
          const tp = getAbuDhabiTunnelProfile(p);
          return lat >= tp.inLat - 2.6 && lat <= tp.outLat + 2.6;
        }
        if (p >= P_AD_TUN_UNDER_END && p <= P_AD_TUN_CLIMB_END + 0.002) {
          const tp = getAbuDhabiTunnelProfile(THREE.MathUtils.clamp(p, P_AD_TUN_UNDER_END, P_AD_TUN_CLIMB_END));
          return lat >= tp.inLat - 2.2 && lat <= -13.5;
        }
        return false;
      };

      const chuteCheckBary: Array<[number, number, number]> = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [0.5, 0.5, 0],
        [0.5, 0, 0.5],
        [0, 0.5, 0.5],
        [1 / 3, 1 / 3, 1 / 3],
      ];
      for (let tIdx = refinedTriStart; tIdx < refinedTriEnd; tIdx += 3) {
        const i0 = idxList[tIdx];
        const i1 = idxList[tIdx + 1];
        const i2 = idxList[tIdx + 2];
        const x0 = posList[i0 * 3], z0 = posList[i0 * 3 + 2];
        const x1 = posList[i1 * 3], z1 = posList[i1 * 3 + 2];
        const x2 = posList[i2 * 3], z2 = posList[i2 * 3 + 2];
        let hitsChute = false;
        for (let c = 0; c < chuteCheckBary.length; c++) {
          const [wa, wb, wc] = chuteCheckBary[c];
          if (isPointInAbuDhabiChute(x0 * wa + x1 * wb + x2 * wc, z0 * wa + z1 * wb + z2 * wc)) {
            hitsChute = true;
            break;
          }
        }
        if (hitsChute) {
          // Drop triangle strictly below the 6.4m deep tunnel floor (y=3.6 -> drop to 1.4m)
          const minChuteDrop = 1.4;
          posList[i0 * 3 + 1] = Math.min(posList[i0 * 3 + 1], minChuteDrop);
          posList[i1 * 3 + 1] = Math.min(posList[i1 * 3 + 1], minChuteDrop);
          posList[i2 * 3 + 1] = Math.min(posList[i2 * 3 + 1], minChuteDrop);
        }
      }

      // Zero-Intrusion Terrain Guard across the entire Abu Dhabi circuit (runoffs, pit exit & corners stay 100% sand-free)
      for (let pass = 0; pass < 2; pass++) {
        for (let tIdx = 0; tIdx < idxList.length; tIdx += 3) {
          const i0 = idxList[tIdx];
          const i1 = idxList[tIdx + 1];
          const i2 = idxList[tIdx + 2];
          const y0 = posList[i0 * 3 + 1], y1 = posList[i1 * 3 + 1], y2 = posList[i2 * 3 + 1];
          if (Math.max(y0, y1, y2) < 9.5) continue;
          const x0 = posList[i0 * 3], z0 = posList[i0 * 3 + 2];
          const x1 = posList[i1 * 3], z1 = posList[i1 * 3 + 2];
          const x2 = posList[i2 * 3], z2 = posList[i2 * 3 + 2];
          const cx = (x0 + x1 + x2) / 3;
          const cz = (z0 + z1 + z2) / 3;
          let coarseIdx = 0;
          let coarseD2 = Infinity;
          for (let s = 0; s < SAMPLE_COUNT; s += 4) {
            const sp = samples[s].point;
            const dx = cx - sp.x;
            const dz = cz - sp.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < coarseD2) {
              coarseD2 = d2;
              coarseIdx = s;
            }
          }
          if (coarseD2 > 76 * 76) continue;
          let worstExcess = 0;
          for (let c = 0; c < chuteCheckBary.length; c++) {
            const [wa, wb, wc] = chuteCheckBary[c];
            const px = x0 * wa + x1 * wb + x2 * wc;
            const py = y0 * wa + y1 * wb + y2 * wc;
            const pz = z0 * wa + z1 * wb + z2 * wc;
            let bIdx = coarseIdx;
            let bD2 = Infinity;
            for (let off = -14; off <= 14; off++) {
              const cand = (coarseIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
              const sp = samples[cand].point;
              const dx = px - sp.x;
              const dz = pz - sp.z;
              const d2 = dx * dx + dz * dz;
              if (d2 < bD2) {
                bD2 = d2;
                bIdx = cand;
              }
            }
            const bs = samples[bIdx];
            const pitP = toPitParam(bs.t);
            const maxWallHere = Math.max(
              Math.abs(getLeftWallOffset(bs.t, pitP)),
              getRightWallOffset(pitP, bs.t)
            );
            if (bD2 <= (maxWallHere + 8.5) * (maxWallHere + 8.5)) {
              const rx = px - bs.point.x;
              const rz = pz - bs.point.z;
              const along = THREE.MathUtils.clamp(rx * bs.tangent.x + rz * bs.tangent.z, -3.5, 3.5);
              const surfY = bs.point.y + along * bs.tangent.y;
              const excess = py - (surfY - 0.34);
              if (excess > worstExcess) worstExcess = excess;
            }
          }
          if (worstExcess > 0) {
            const drop = worstExcess + 0.04;
            posList[i0 * 3 + 1] = y0 - drop;
            posList[i1 * 3 + 1] = y1 - drop;
            posList[i2 * 3 + 1] = y2 - drop;
          }
        }
      }
    } else {
      // Fast O(refinedTris) Zero-Intrusion Guard using local sample window around each triangle centroid
      const triSamples: Array<[number, number, number]> = [
        [0.5, 0.5, 0.0],
        [0.5, 0.0, 0.5],
        [0.0, 0.5, 0.5],
        [1 / 3, 1 / 3, 1 / 3],
        [0.25, 0.25, 0.5],
        [0.25, 0.5, 0.25],
        [0.5, 0.25, 0.25],
      ];
      for (let pass = 0; pass < 2; pass++) {
        for (let tIdx = refinedTriStart; tIdx < refinedTriEnd; tIdx += 3) {
          const i0 = idxList[tIdx];
          const i1 = idxList[tIdx + 1];
          const i2 = idxList[tIdx + 2];
          const x0 = posList[i0 * 3], y0 = posList[i0 * 3 + 1], z0 = posList[i0 * 3 + 2];
          const x1 = posList[i1 * 3], y1 = posList[i1 * 3 + 1], z1 = posList[i1 * 3 + 2];
          const x2 = posList[i2 * 3], y2 = posList[i2 * 3 + 1], z2 = posList[i2 * 3 + 2];
          const cx = (x0 + x1 + x2) / 3;
          const cz = (z0 + z1 + z2) / 3;

          let nearestBankIdx = -1;
          let nearestBankDistSq = 40 * 40;
          for (let b = 0; b < bankedSamples.length; b += 2) {
            const bs = bankedSamples[b];
            const dx = cx - bs.point.x;
            const dz = cz - bs.point.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < nearestBankDistSq) {
              nearestBankDistSq = d2;
              nearestBankIdx = bs.index;
            }
          }
          if (nearestBankIdx < 0) continue;

          let worstExcess = 0;
          for (let sIdx = 0; sIdx < triSamples.length; sIdx++) {
            const [wa, wb, wc] = triSamples[sIdx];
            const px = x0 * wa + x1 * wb + x2 * wc;
            const py = y0 * wa + y1 * wb + y2 * wc;
            const pz = z0 * wa + z1 * wb + z2 * wc;
            let bIdx = nearestBankIdx;
            let bDistSq = Infinity;
            for (let off = -10; off <= 10; off++) {
              const candIdx = (nearestBankIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
              const sp = samples[candIdx].point;
              const dx = px - sp.x;
              const dz = pz - sp.z;
              const d2 = dx * dx + dz * dz;
              if (d2 < bDistSq) {
                bDistSq = d2;
                bIdx = candIdx;
              }
            }
            const bs = samples[bIdx];
            const rx = px - bs.point.x;
            const rz = pz - bs.point.z;
            const along = THREE.MathUtils.clamp(rx * bs.tangent.x + rz * bs.tangent.z, -3.5, 3.5);
            const hLen = Math.hypot(bs.right.x, bs.right.z) || 1;
            const alongBankLat = ((rx * bs.right.x + rz * bs.right.z) / hLen) / hLen;
            const pitP = toPitParam(bs.t);
            const maxWallHere = Math.max(
              Math.abs(getLeftWallOffset(bs.t, pitP)),
              getRightWallOffset(pitP, bs.t)
            );
            if (Math.abs(alongBankLat) <= maxWallHere + 0.25) {
              const surfY = bs.point.y + along * bs.tangent.y + alongBankLat * bs.right.y;
              const excess = py - (surfY - 0.11);
              if (excess > worstExcess) worstExcess = excess;
            }
          }
          if (worstExcess > 0) {
            const drop = worstExcess + 0.025;
            posList[i0 * 3 + 1] -= drop;
            posList[i1 * 3 + 1] -= drop;
            posList[i2 * 3 + 1] -= drop;
          }
        }
      }
    }

    terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colList, 3));
    terrainGeo.setIndex(idxList);
  }
  terrainGeo.computeVertexNormals();

  const groundMat = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi
    ? new THREE.MeshLambertMaterial({
        vertexColors: true,
        toneMapped: false,
        flatShading: true,
      })
    : new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 1.0,
        metalness: 0.0,
        specularIntensity: 0.0,
        envMapIntensity: 0.0,
        toneMapped: false,
        flatShading: true,
      });
  const groundMesh = new THREE.Mesh(terrainGeo, groundMat);
  groundMesh.receiveShadow = enableShadows;
  group.add(groundMesh);
  disposables.push(terrainGeo, groundMat);

  if (isUrban) {
    // Harbor / Caspian / Marina Bay Waterfront & Sea Plane (strictly below track y>=6.0 so zero road clipping)
    const seaGeo = new THREE.PlaneGeometry(isBaku ? 4600 : isSingapore ? 2600 : 3400, isBaku ? 4600 : isSingapore ? 2600 : 3400);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = isSingapore
      ? new THREE.MeshLambertMaterial({
          color: 0x0b3c64,
          emissive: 0x082640,
          emissiveIntensity: 0.54,
          flatShading: true,
        })
      : new THREE.MeshStandardMaterial({
          color: 0x0b6aa3,
          roughness: 0.24,
          metalness: 0.14,
          envMapIntensity: 0.45,
          flatShading: true,
        });
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.set(
      isBaku ? centerX + 1250 : isSingapore ? centerX : centerX + 180,
      3.15,
      isBaku || isSingapore ? centerZ : centerZ + 220
    );
    seaMesh.receiveShadow = !isSingapore && enableShadows;
    group.add(seaMesh);
    disposables.push(seaGeo, seaMat);
  } else if (isMelbourne || isCanada) {
    // Static low-poly Lake / Saint Lawrence River water plane (1 draw call, strictly below track y>=10.0)
    const lakeGeo = new THREE.PlaneGeometry(isCanada ? 4600 : 1180, isCanada ? 4600 : 1460);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.MeshStandardMaterial({
      color: isCanada ? 0x0f6b9e : 0x14729c,
      roughness: 0.22,
      metalness: 0.12,
      envMapIntensity: 0.4,
      flatShading: true,
    });
    const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
    lakeMesh.position.set(isCanada ? centerX : centerX - 18, 8.45, isCanada ? centerZ : centerZ - 18);
    lakeMesh.receiveShadow = enableShadows;
    group.add(lakeMesh);
    disposables.push(lakeGeo, lakeMat);
  } else if (isCoastalDune) {
    // North Sea coastal ocean strictly West of Main Straight & Western Dunes (y=3.5, well below track y>=12.0)
    const seaGeo = new THREE.PlaneGeometry(3600, 4600);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x0e6b9c,
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 0.42,
      flatShading: true,
    });
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.set(-340 * scaleXZ - 1800, 3.5, centerZ);
    seaMesh.receiveShadow = enableShadows;
    group.add(seaMesh);
    disposables.push(seaGeo, seaMat);
  }

  // 2. 3D Elevated Asphalt Track Ribbon
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  disposables.push(asphaltTex);

  const buildRibbonGeometry = (
    innerOffsetFn: (s: TrackSample) => number,
    outerOffsetFn: (s: TrackSample) => number,
    yOffset: number,
    uvLengthScale: number,
    maskFn?: (s: TrackSample) => boolean
  ) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    let vOffset = 0;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const s0 = samples[i];
      const s1 = samples[(i + 1) % SAMPLE_COUNT];
      if (maskFn && !maskFn(s0)) continue;

      const segLen = s0.point.distanceTo(s1.point);
      const in0 = innerOffsetFn(s0);
      const out0 = outerOffsetFn(s0);
      const in1 = innerOffsetFn(s1);
      const out1 = outerOffsetFn(s1);

      const p0L = s0.point.clone().addScaledVector(s0.right, in0);
      const p0R = s0.point.clone().addScaledVector(s0.right, out0);
      const p1L = s1.point.clone().addScaledVector(s1.right, in1);
      const p1R = s1.point.clone().addScaledVector(s1.right, out1);

      const baseIdx = positions.length / 3;
      positions.push(
        p0L.x, p0L.y + yOffset, p0L.z,
        p0R.x, p0R.y + yOffset, p0R.z,
        p1L.x, p1L.y + yOffset, p1L.z,
        p1R.x, p1R.y + yOffset, p1R.z
      );

      const v0 = vOffset;
      const v1 = vOffset + segLen / uvLengthScale;
      vOffset = v1;

      uvs.push(0, v0, 1, v0, 0, v1, 1, v1);
      indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx + 1, baseIdx + 3, baseIdx + 2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const trackGeo = buildRibbonGeometry(
    () => -halfWidth,
    () => halfWidth,
    0.0,
    14
  );
  const trackMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: asphaltTex,
    ...(isNightLit
      ? {
          emissive: new THREE.Color(0x464d59),
          emissiveMap: asphaltTex,
          emissiveIntensity: 0.4,
        }
      : {}),
    roughness: 0.95,
    metalness: 0.0,
    specularIntensity: 0.04,
    envMapIntensity: isNightLit ? 0.28 : 0.2,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.receiveShadow = enableShadows;
  group.add(trackMesh);
  disposables.push(trackGeo, trackMat);

  // 2b. Track-hugging Grass / Desert-Floodlit / Urban-Night / Paul Ricard / Abu Dhabi Sky-Blue Paved Runoff Shoulders (strictly below asphalt & curbs)
  const paulRicardRunoffTex = isPaulRicard ? createPaulRicardRunoffTexture(maxAnisotropy) : null;
  if (paulRicardRunoffTex) disposables.push(paulRicardRunoffTex);
  const abuDhabiRunoffTex = isAbuDhabi ? createAbuDhabiRunoffTexture(maxAnisotropy) : null;
  if (abuDhabiRunoffTex) disposables.push(abuDhabiRunoffTex);
  const shoulderMat = isSingapore
    ? new THREE.MeshLambertMaterial({
        color: singaporeLitBase,
        toneMapped: false,
        side: THREE.DoubleSide,
        flatShading: true,
      })
    : isPaulRicard && paulRicardRunoffTex
      ? new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: paulRicardRunoffTex,
          side: THREE.DoubleSide,
        })
      : isAbuDhabi && abuDhabiRunoffTex
        ? new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: abuDhabiRunoffTex,
            emissive: 0x3b6c8f,
            emissiveMap: abuDhabiRunoffTex,
            emissiveIntensity: 0.42,
            side: THREE.DoubleSide,
          })
      : new THREE.MeshPhysicalMaterial({
          color: isDesert ? desertFloodlitBase : baseGrassColor,
          roughness: 1.0,
          metalness: 0.0,
          specularIntensity: 0.0,
          envMapIntensity: 0.0,
          toneMapped: false,
          side: THREE.DoubleSide,
          flatShading: true,
        });
  const nonPitShoulderGeo =
    pitSide < 0
      ? buildRibbonGeometry(
          () => halfWidth,
          (s) => getRightWallOffset(toPitParam(s.t), s.t) + 0.35,
          -0.035,
          18,
          hasBridge ? (s) => !isOnBridgeDeck(s.t) : undefined
        )
      : buildRibbonGeometry(
          (s) => {
            const p = toPitParam(s.t);
            const wallLim = getLeftWallOffset(s.t, p) - 0.35;
            if (!isAbuDhabi) return wallLim;
            if (p >= P_AD_TUN_UNDER_END - 0.002 && p <= P_AD_TUN_CLIMB_END + 0.001) {
              return -14.35;
            }
            return wallLim;
          },
          () => -halfWidth,
          -0.035,
          18,
          (s) => {
            if (hasBridge && isOnBridgeDeck(s.t)) return false;
            if (isAbuDhabi) {
              const p = toPitParam(s.t);
              if (p >= P_AD_TUN_CLIMB_END && p <= P_AD_EXIT_END) return false;
            }
            return true;
          }
        );

  // Track-side pit shoulder: runs outside pit zone and forms clean gore wedge between track and pit lane
  const pitShoulderTrackGeo = buildRibbonGeometry(
    (s) => {
      const p = toPitParam(s.t);
      if (pitSide < 0) {
        const maxOut = getLeftWallOffset(s.t, p) - 0.35;
        if (p < P_ENTRY_START || p > P_EXIT_END) return maxOut;
        const [, inner] = pitBoundsClamped(p);
        return THREE.MathUtils.clamp(inner, maxOut, -halfWidth);
      }
      return halfWidth;
    },
    (s) => {
      const p = toPitParam(s.t);
      if (pitSide < 0) return -halfWidth;
      const maxOut = getRightWallOffset(p, s.t) + 0.35;
      const effExitEnd = isAbuDhabi ? P_PIT_END : P_EXIT_END;
      if (p < P_ENTRY_START - 0.002 || p > effExitEnd) return maxOut;
      if (isAbuDhabi && p < P_GORE_ENTRY - 0.002) return maxOut;
      const [inner] = pitBoundsClamped(p);
      return THREE.MathUtils.clamp(inner, halfWidth, maxOut);
    },
    -0.035,
    18,
    (s) => {
      if (isOnBridgeDeck(s.t)) return false;
      const p = toPitParam(s.t);
      if (isAbuDhabi) {
        return p < P_GORE_ENTRY - 0.001 || p > P_PIT_END || (p >= P_GORE_ENTRY - 0.003 && p <= P_PIT_END);
      }
      return p < P_ENTRY_START || p > P_EXIT_END || (p >= P_GORE_ENTRY - 0.003 && p <= P_GORE_EXIT + 0.003);
    }
  );
  // Outer grass/runoff wedge tapering smoothly against widening Pit Entry / Pit Exit outer asphalt
  const pitShoulderOuterGeo = buildRibbonGeometry(
    (s) => {
      const p = toPitParam(s.t);
      if (pitSide < 0) return getLeftWallOffset(s.t, p) - 0.35;
      const [, outer] = pitBoundsClamped(p);
      return Math.min(outer, getRightWallOffset(p, s.t) + 0.35);
    },
    (s) => {
      const p = toPitParam(s.t);
      if (pitSide < 0) {
        const [outer] = pitBoundsClamped(p);
        return Math.max(outer, getLeftWallOffset(s.t, p) - 0.35);
      }
      return getRightWallOffset(p, s.t) + 0.35;
    },
    -0.035,
    18,
    (s) => {
      if (isOnBridgeDeck(s.t)) return false;
      const p = toPitParam(s.t);
      if (isAbuDhabi && p > P_PIT_END) return false;
      if (p < P_ENTRY_START || p > P_EXIT_END) return false;
      if (pitSide < 0) {
        const [outer] = pitBoundsClamped(p);
        return outer > getLeftWallOffset(s.t, p) - 0.35;
      }
      const [, outer] = pitBoundsClamped(p);
      return outer < getRightWallOffset(p, s.t) + 0.35;
    }
  );
  const nonPitShoulderMesh = new THREE.Mesh(nonPitShoulderGeo, shoulderMat);
  const pitShoulderTrackMesh = new THREE.Mesh(pitShoulderTrackGeo, shoulderMat);
  const pitShoulderOuterMesh = new THREE.Mesh(pitShoulderOuterGeo, shoulderMat);
  nonPitShoulderMesh.receiveShadow = enableShadows;
  pitShoulderTrackMesh.receiveShadow = enableShadows;
  pitShoulderOuterMesh.receiveShadow = enableShadows;
  group.add(nonPitShoulderMesh, pitShoulderTrackMesh, pitShoulderOuterMesh);
  disposables.push(nonPitShoulderGeo, pitShoulderTrackGeo, pitShoulderOuterGeo, shoulderMat);

  // 3. Crisp 3D Lateral White Track Boundary Lines (pit-side line opens seamlessly across Pit Entry & Pit Exit mouths)
  const edgeLineMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    ...(isNightLit ? { emissive: 0xffffff, emissiveIntensity: 0.46 } : {}),
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(edgeLineMat);

  const rightEdgeLineGeo = buildRibbonGeometry(
    () => halfWidth - 0.34,
    () => halfWidth - 0.06,
    0.015,
    14,
    pitSide > 0
      ? (s) => {
          const p = toPitParam(s.t);
          if (isAbuDhabi) {
            return !(p >= P_ENTRY_START && p < P_GORE_ENTRY);
          }
          return !((p >= P_ENTRY_START && p < P_GORE_ENTRY) || (p > P_GORE_EXIT && p <= P_EXIT_END));
        }
      : undefined
  );
  const rightEdgeLineMesh = new THREE.Mesh(rightEdgeLineGeo, edgeLineMat);
  rightEdgeLineMesh.receiveShadow = enableShadows;
  group.add(rightEdgeLineMesh);
  disposables.push(rightEdgeLineGeo);

  const leftEdgeLineGeo = buildRibbonGeometry(
    () => -halfWidth + 0.06,
    () => -halfWidth + 0.34,
    0.015,
    14,
    isAbuDhabi
      ? (s) => {
          const p = toPitParam(s.t);
          return !(p >= P_AD_TUN_CLIMB_END + 0.008 && p <= P_AD_EXIT_END);
        }
      : pitSide < 0
        ? (s) => {
            const p = toPitParam(s.t);
            return !((p >= P_ENTRY_START && p < P_GORE_ENTRY) || (p > P_GORE_EXIT && p <= P_EXIT_END));
          }
        : undefined
  );
  const leftEdgeLineMesh = new THREE.Mesh(leftEdgeLineGeo, edgeLineMat);
  leftEdgeLineMesh.receiveShadow = enableShadows;
  group.add(leftEdgeLineMesh);
  disposables.push(leftEdgeLineGeo);

  // 4. Continuous Grounded 3D Beveled Curbs on corners (seated cleanly from asphalt into grass shoulder with zero floating or cuts)
  const curbTex = createCurbTexture(maxAnisotropy, def.curbScheme);
  disposables.push(curbTex);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    ...(isNightLit
      ? {
          emissive: 0xffffff,
          emissiveMap: curbTex,
          emissiveIntensity: 0.48,
        }
      : {}),
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(curbMat);

  const buildCurb3DGeometry = (runs: Array<[number, number]>, edgeSign: -1 | 1) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const appendCurbSlices = (
      slices: Array<{
        p0: THREE.Vector3;
        p1: THREE.Vector3;
        p2: THREE.Vector3;
        p3: THREE.Vector3;
        y0: number;
        y1: number;
        y2: number;
        y3: number;
        arcPt: THREE.Vector3;
      }>,
      windingSign: -1 | 1
    ) => {
      if (slices.length < 3) return;
      let vAccum = 0;
      const sliceVertBase: number[] = [];
      for (let k = 0; k < slices.length; k++) {
        const sl = slices[k];
        if (k > 0) {
          vAccum += sl.arcPt.distanceTo(slices[k - 1].arcPt) / 6.0;
        }
        const base = positions.length / 3;
        sliceVertBase.push(base);
        positions.push(
          sl.p0.x, sl.y0, sl.p0.z,
          sl.p1.x, sl.y1, sl.p1.z,
          sl.p2.x, sl.y2, sl.p2.z,
          sl.p3.x, sl.y3, sl.p3.z
        );
        uvs.push(
          0.02, vAccum,
          0.24, vAccum,
          0.84, vAccum,
          1.0, vAccum
        );
      }

      for (let k = 0; k < slices.length - 1; k++) {
        const b0 = sliceVertBase[k];
        const b1 = sliceVertBase[k + 1];
        for (let seg = 0; seg < 3; seg++) {
          const a0 = b0 + seg;
          const a1 = b0 + seg + 1;
          const c0 = b1 + seg;
          const c1 = b1 + seg + 1;
          if (windingSign < 0) {
            indices.push(a0, c0, a1, a1, c0, c1);
          } else {
            indices.push(a0, a1, c0, a1, c1, c0);
          }
        }
      }
    };

    // Guard pitSide corner curbs (and left pit exit merge on Abu Dhabi) so none cross Pit Entry/Exit apertures
    const safeRuns: Array<[number, number]> = [];
    for (const [rawStart, rawEnd] of runs) {
      if (isAbuDhabi && edgeSign === -1) {
        const minPostMergeT = P_AD_EXIT_END + 0.002;
        let a = rawStart;
        const b = rawEnd;
        if (a < minPostMergeT && b <= minPostMergeT) continue;
        if (a < minPostMergeT) a = minPostMergeT;
        if (b > a + 0.004) safeRuns.push([a, b]);
        continue;
      }
      if (edgeSign !== pitSide) {
        safeRuns.push([rawStart, rawEnd]);
        continue;
      }
      const maxPrePitT = 1 + P_ENTRY_START - 0.002; // ~0.903
      const minPostPitT = (isAbuDhabi ? 0.080 : P_EXIT_END) + 0.002;
      let a = rawStart;
      let b = rawEnd;
      if (a < minPostPitT && b <= minPostPitT) continue;
      if (a < minPostPitT) a = minPostPitT;
      if (b > maxPrePitT && a >= maxPrePitT) continue;
      if (b > maxPrePitT) b = maxPrePitT;
      if (b > a + 0.004) safeRuns.push([a, b]);
    }

    for (const [tStart, tEnd] of safeRuns) {
      const iStart = Math.max(0, Math.floor(tStart * SAMPLE_COUNT));
      const iEnd = Math.min(SAMPLE_COUNT - 1, Math.ceil(tEnd * SAMPLE_COUNT));
      const count = iEnd - iStart;
      if (count < 2) continue;

      const cornerSlices = [];
      for (let k = 0; k <= count; k++) {
        const s = samples[(iStart + k) % SAMPLE_COUNT];
        // Taper height gently at both ends of each curb run so noses never snap or float
        const endFade = Math.min(k, count - k);
        const ramp = endFade === 0 ? 0.12 : endFade === 1 ? 0.65 : 1.0;
        const p0 = s.point.clone().addScaledVector(s.right, edgeSign * (halfWidth - 0.18));
        const p1 = s.point.clone().addScaledVector(s.right, edgeSign * (halfWidth + 0.16));
        const p2 = s.point.clone().addScaledVector(s.right, edgeSign * (halfWidth + 1.18));
        const p3 = s.point.clone().addScaledVector(s.right, edgeSign * (halfWidth + 1.46));

        cornerSlices.push({
          p0,
          p1,
          p2,
          p3,
          y0: p0.y + 0.004,
          y1: p1.y + 0.048 * ramp,
          y2: p2.y + 0.042 * ramp,
          y3: p3.y - 0.068,
          arcPt: p0,
        });
      }
      appendCurbSlices(cornerSlices, edgeSign);
    }

    // Dedicated curve-aligned Pit Entry curbs following the outer entry flare and bifurcation V-wedge strictly outside white markings
    if (edgeSign === pitSide) {
      const sampleFrameAtU = (uNorm: number) => {
        const u = ((uNorm % 1) + 1) % 1;
        const fIdx = u * SAMPLE_COUNT;
        const i0 = Math.floor(fIdx) % SAMPLE_COUNT;
        const i1 = (i0 + 1) % SAMPLE_COUNT;
        const frac = fIdx - Math.floor(fIdx);
        const s0 = samples[i0];
        const s1 = samples[i1];
        const center = new THREE.Vector3().lerpVectors(s0.point, s1.point, frac);
        const tang = new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, frac).normalize();
        const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
        return { center, rt };
      };

      const buildPitEdgePts = (steps: number, pStart: number, pEnd: number, latFn: (p: number) => number) => {
        const pts: Array<{
          p: number;
          u: number;
          center: THREE.Vector3;
          rt: THREE.Vector3;
          lat: number;
          edgePt: THREE.Vector3;
          nOut: THREE.Vector3;
        }> = [];
        for (let k = 0; k <= steps; k++) {
          const p = THREE.MathUtils.lerp(pStart, pEnd, k / steps);
          const u = ((p % 1) + 1) % 1;
          const { center, rt } = sampleFrameAtU(u);
          const lat = latFn(p);
          const edgePt = center.clone().addScaledVector(rt, lat);
          pts.push({ p, u, center, rt, lat, edgePt, nOut: new THREE.Vector3() });
        }
        for (let k = 0; k <= steps; k++) {
          const prev = pts[Math.max(0, k - 1)].edgePt;
          const next = pts[Math.min(steps, k + 1)].edgePt;
          const eTang = new THREE.Vector3().subVectors(next, prev);
          eTang.y = 0;
          if (eTang.lengthSq() < 1e-6) {
            pts[k].nOut.copy(pts[k].rt).multiplyScalar(edgeSign);
          } else {
            eTang.normalize();
            pts[k].nOut
              .crossVectors(eTang, up)
              .multiplyScalar(edgeSign)
              .normalize();
          }
        }
        return pts;
      };

      const clampLatSafe = (
        center: THREE.Vector3,
        rt: THREE.Vector3,
        pt: THREE.Vector3,
        minLat: number,
        maxLat: number
      ) => {
        const relX = pt.x - center.x;
        const relZ = pt.z - center.z;
        const curLat = relX * rt.x + relZ * rt.z;
        const clamped = THREE.MathUtils.clamp(curLat, minLat, maxLat);
        if (Math.abs(clamped - curLat) > 1e-4) {
          pt.addScaledVector(rt, clamped - curLat);
        }
      };

      // 1) Pit-Entry Outer Edge Curb (follows outer pit-entry flare smoothly from P_ENTRY_START to wall convergence)
      const outerSteps = 40;
      const pOuterEnd = P_PIT_START - 0.005; // -0.061 (cleanly before outer wall converges to Pit Outer Lane)
      const outerNodes = buildPitEdgePts(outerSteps, P_ENTRY_START, pOuterEnd, (p) => {
        const b = pitBoundsClamped(p);
        return pitSide > 0 ? b[1] : b[0];
      });
      const outerSlices = outerNodes.map((nd, k) => {
        const endFade = Math.min(k, outerSteps - k);
        const ramp = THREE.MathUtils.clamp(endFade / 3, 0.14, 1.0);
        const wallLat = pitSide > 0 ? getRightWallOffset(nd.p, nd.u) : getLeftWallOffset(nd.u, nd.p);
        const availWall = Math.max(0.36, Math.abs(wallLat - nd.lat) - 0.16);
        const w = Math.min(1.24, availWall);

        // Anchor strictly outside the white outer pit-entry line (pitOuterLineGeo ends 0.06m inside outerLat)
        const p0 = nd.edgePt.clone().addScaledVector(nd.nOut, 0.015);
        const p1 = nd.edgePt.clone().addScaledVector(nd.nOut, Math.min(0.24, w * 0.22));
        const p2 = nd.edgePt.clone().addScaledVector(nd.nOut, w * 0.84);
        const p3 = nd.edgePt.clone().addScaledVector(nd.nOut, w);

        const [limA, limB] = ordPair(nd.lat + pitSide * 0.015, wallLat - pitSide * 0.14);
        clampLatSafe(nd.center, nd.rt, p0, limA, limB);
        clampLatSafe(nd.center, nd.rt, p1, limA, limB);
        clampLatSafe(nd.center, nd.rt, p2, limA, limB);
        clampLatSafe(nd.center, nd.rt, p3, limA, limB);

        return {
          p0,
          p1,
          p2,
          p3,
          y0: nd.center.y + 0.004,
          y1: nd.center.y + 0.042 * ramp,
          y2: nd.center.y + 0.036 * ramp,
          y3: nd.center.y - 0.065,
          arcPt: p0,
        };
      });
      appendCurbSlices(outerSlices, edgeSign);

      // 2) Pit-Entry Bifurcation Gore Wedge Curbs (frames both V-edges inside grass island from gap >= 0.90m to pit wall nose)
      const goreStartP = P_GORE_ENTRY + 0.0055; // -0.0695 where grass island widens past white edge lines
      const goreEndP = P_PIT_START - 0.002; // -0.058 cleanly terminating ahead of pit wall nose
      const goreSteps = 28;

      const trackGoreNodes = buildPitEdgePts(goreSteps, goreStartP, goreEndP, () => pitSide * halfWidth);
      const pitGoreNodes = buildPitEdgePts(goreSteps, goreStartP, goreEndP, (p) => {
        const b = pitBoundsClamped(p);
        return pitSide > 0 ? b[0] : b[1];
      });

      const trackGoreSlices = [];
      const pitGoreSlices = [];
      for (let k = 0; k <= goreSteps; k++) {
        const tNd = trackGoreNodes[k];
        const pNd = pitGoreNodes[k];
        const gap = (pNd.lat - tNd.lat) * pitSide;
        const endFade = Math.min(k, goreSteps - k);
        const ramp = THREE.MathUtils.clamp(endFade / 3, 0.14, 1.0);
        const w = THREE.MathUtils.clamp((gap - 0.28) * 0.42, 0.24, 1.02);
        const [safeA, safeB] = ordPair(tNd.lat + pitSide * 0.015, pNd.lat - pitSide * 0.015);

        // Main-track side of gore island (steps outward from track edge into grass wedge)
        const tp0 = tNd.edgePt.clone().addScaledVector(tNd.nOut, 0.015);
        const tp1 = tNd.edgePt.clone().addScaledVector(tNd.nOut, Math.min(0.20, w * 0.22));
        const tp2 = tNd.edgePt.clone().addScaledVector(tNd.nOut, w * 0.84);
        const tp3 = tNd.edgePt.clone().addScaledVector(tNd.nOut, w);
        clampLatSafe(tNd.center, tNd.rt, tp0, safeA, safeB);
        clampLatSafe(tNd.center, tNd.rt, tp1, safeA, safeB);
        clampLatSafe(tNd.center, tNd.rt, tp2, safeA, safeB);
        clampLatSafe(tNd.center, tNd.rt, tp3, safeA, safeB);
        trackGoreSlices.push({
          p0: tp0,
          p1: tp1,
          p2: tp2,
          p3: tp3,
          y0: tNd.center.y + 0.004,
          y1: tNd.center.y + 0.038 * ramp,
          y2: tNd.center.y + 0.032 * ramp,
          y3: tNd.center.y - 0.062,
          arcPt: tp0,
        });

        // Pit-entry inner side of gore island (steps inward from pit edge into grass wedge via -nOut)
        const nIn = pNd.nOut.clone().negate();
        const pp0 = pNd.edgePt.clone().addScaledVector(nIn, 0.015);
        const pp1 = pNd.edgePt.clone().addScaledVector(nIn, Math.min(0.20, w * 0.22));
        const pp2 = pNd.edgePt.clone().addScaledVector(nIn, w * 0.84);
        const pp3 = pNd.edgePt.clone().addScaledVector(nIn, w);
        clampLatSafe(pNd.center, pNd.rt, pp0, safeA, safeB);
        clampLatSafe(pNd.center, pNd.rt, pp1, safeA, safeB);
        clampLatSafe(pNd.center, pNd.rt, pp2, safeA, safeB);
        clampLatSafe(pNd.center, pNd.rt, pp3, safeA, safeB);
        pitGoreSlices.push({
          p0: pp0,
          p1: pp1,
          p2: pp2,
          p3: pp3,
          y0: pNd.center.y + 0.004,
          y1: pNd.center.y + 0.038 * ramp,
          y2: pNd.center.y + 0.032 * ramp,
          y3: pNd.center.y - 0.062,
          arcPt: pp0,
        });
      }
      appendCurbSlices(trackGoreSlices, edgeSign);
      appendCurbSlices(pitGoreSlices, (edgeSign < 0 ? 1 : -1) as -1 | 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const leftCurbGeo = buildCurb3DGeometry(def.leftCurbRuns, -1);
  const leftCurbMesh = new THREE.Mesh(leftCurbGeo, curbMat);
  leftCurbMesh.receiveShadow = enableShadows;
  group.add(leftCurbMesh);
  disposables.push(leftCurbGeo);

  const rightCurbGeo = buildCurb3DGeometry(def.rightCurbRuns, 1);
  const rightCurbMesh = new THREE.Mesh(rightCurbGeo, curbMat);
  rightCurbMesh.receiveShadow = enableShadows;
  group.add(rightCurbMesh);
  disposables.push(rightCurbGeo);

  // 5. Start/Finish Line: Narrow 2-row staggered white blocks over exposed track asphalt (no black squares)
  const startSample = samples[0];
  const finishTotalW = halfWidth * 1.92;
  const finishCols = Math.max(10, Math.round(finishTotalW / 0.96) & ~1);
  const cellW = finishTotalW / finishCols;
  const rowDepth = 0.72; // 2 rows => 1.44m total depth along track
  const finishHalfW = finishTotalW * 0.5;
  const finishPositions: number[] = [];
  const finishNormals: number[] = [];
  const finishIndices: number[] = [];
  for (let row = 0; row < 2; row++) {
    const z0 = (row - 1) * rowDepth;
    const z1 = row * rowDepth;
    for (let col = 0; col < finishCols; col++) {
      if ((row + col) % 2 !== 0) continue;
      const x0 = -finishHalfW + col * cellW;
      const x1 = x0 + cellW;
      const baseV = finishPositions.length / 3;
      finishPositions.push(
        x0, 0, z0,
        x0, 0, z1,
        x1, 0, z1,
        x1, 0, z0
      );
      finishNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      finishIndices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
    }
  }
  const finishGeo = new THREE.BufferGeometry();
  finishGeo.setAttribute('position', new THREE.Float32BufferAttribute(finishPositions, 3));
  finishGeo.setAttribute('normal', new THREE.Float32BufferAttribute(finishNormals, 3));
  finishGeo.setIndex(finishIndices);
  const finishMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    ...(isNightLit ? { emissive: 0xffffff, emissiveIntensity: 0.46 } : {}),
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const finishMesh = new THREE.Mesh(finishGeo, finishMat);
  finishMesh.receiveShadow = enableShadows;
  finishMesh.rotation.order = 'YXZ';
  finishMesh.position.set(startSample.point.x, startSample.point.y + 0.03, startSample.point.z);
  finishMesh.rotation.set(
    Math.asin(THREE.MathUtils.clamp(startSample.tangent.y, -0.45, 0.45)),
    Math.atan2(-startSample.tangent.x, -startSample.tangent.z),
    0
  );
  group.add(finishMesh);
  disposables.push(finishGeo, finishMat);

  // Starting Grid Boxes (20 slots behind start line on the uphill Pit Straight, single InstancedMesh)
  const gridBoxGeo = new THREE.PlaneGeometry(2.6, 0.22);
  gridBoxGeo.rotateX(-Math.PI / 2);
  const gridBoxMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const gridBoxInst = new THREE.InstancedMesh(gridBoxGeo, gridBoxMat, 20);
  const gbDummy = new THREE.Object3D();
  const gbPt = new THREE.Vector3();
  const gbTang = new THREE.Vector3();
  const gbRight = new THREE.Vector3();
  gbDummy.rotation.order = 'YXZ';
  for (let i = 0; i < 20; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const distBack = 9 + row * 7.2 + (col === 1 ? 2.8 : 0);
    const uBack = (((1 - distBack / totalLength) % 1) + 1) % 1;
    curve.getPointAt(uBack, gbPt);
    curve.getTangentAt(uBack, gbTang).normalize();
    gbRight.crossVectors(gbTang, up).normalize();
    const pos = gbPt.addScaledVector(gbRight, col * 3.1);
    gbDummy.position.set(pos.x, pos.y + 0.025, pos.z);
    gbDummy.rotation.set(
      Math.asin(THREE.MathUtils.clamp(gbTang.y, -0.45, 0.45)),
      Math.atan2(-gbTang.x, -gbTang.z),
      0
    );
    gbDummy.updateMatrix();
    gridBoxInst.setMatrixAt(i, gbDummy.matrix);
  }
  gridBoxInst.instanceMatrix.needsUpdate = true;
  gridBoxInst.computeBoundingSphere();
  group.add(gridBoxInst);
  disposables.push(gridBoxGeo, gridBoxMat);

  // 6. Long-Range Optimal Out-In-Out Speed-Colored Racing Line Ribbon (3D slope-aligned)
  const racingLineGroup = new THREE.Group();
  const maxRacingLat = Math.max(1.2, halfWidth - 1.85);
  const rlPx = new Float64Array(SAMPLE_COUNT);
  const rlPz = new Float64Array(SAMPLE_COUNT);
  const rlRx = new Float64Array(SAMPLE_COUNT);
  const rlRz = new Float64Array(SAMPLE_COUNT);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = samples[i];
    rlPx[i] = s.point.x;
    rlPz[i] = s.point.z;
    const rLen = Math.hypot(s.right.x, s.right.z) || 1;
    rlRx[i] = s.right.x / rLen;
    rlRz[i] = s.right.z / rLen;
  }

  // Multi-scale minimum-curvature (biharmonic) path optimization produces authentic
  // outside entry -> inside apex -> outside exit trajectories across corners, chicanes & straights.
  const rlOffsets = new Float64Array(SAMPLE_COUNT);
  const rlNext = new Float64Array(SAMPLE_COUNT);
  const optScales = [
    { h: Math.max(8, Math.round(SAMPLE_COUNT * 0.016)), iters: 45, damp: 0.44, minLenBlend: 0.025 },
    { h: Math.max(4, Math.round(SAMPLE_COUNT * 0.007)), iters: 50, damp: 0.44, minLenBlend: 0.025 },
    { h: Math.max(2, Math.round(SAMPLE_COUNT * 0.003)), iters: 40, damp: 0.42, minLenBlend: 0.025 },
    { h: 2, iters: 25, damp: 0.38, minLenBlend: 0.02 },
  ];
  for (let sIdx = 0; sIdx < optScales.length; sIdx++) {
    const { h, iters, damp, minLenBlend } = optScales[sIdx];
    const bW = (1 - minLenBlend) / 6;
    const lW = minLenBlend * 0.5;
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        let iM2 = i - 2 * h;
        if (iM2 < 0) iM2 += SAMPLE_COUNT;
        let iM1 = i - h;
        if (iM1 < 0) iM1 += SAMPLE_COUNT;
        let iP1 = i + h;
        if (iP1 >= SAMPLE_COUNT) iP1 -= SAMPLE_COUNT;
        let iP2 = i + 2 * h;
        if (iP2 >= SAMPLE_COUNT) iP2 -= SAMPLE_COUNT;

        const pM2x = rlPx[iM2] + rlRx[iM2] * rlOffsets[iM2];
        const pM2z = rlPz[iM2] + rlRz[iM2] * rlOffsets[iM2];
        const pM1x = rlPx[iM1] + rlRx[iM1] * rlOffsets[iM1];
        const pM1z = rlPz[iM1] + rlRz[iM1] * rlOffsets[iM1];
        const pP1x = rlPx[iP1] + rlRx[iP1] * rlOffsets[iP1];
        const pP1z = rlPz[iP1] + rlRz[iP1] * rlOffsets[iP1];
        const pP2x = rlPx[iP2] + rlRx[iP2] * rlOffsets[iP2];
        const pP2z = rlPz[iP2] + rlRz[iP2] * rlOffsets[iP2];

        const tgtX = (4 * (pM1x + pP1x) - (pM2x + pP2x)) * bW + (pM1x + pP1x) * lW;
        const tgtZ = (4 * (pM1z + pP1z) - (pM2z + pP2z)) * bW + (pM1z + pP1z) * lW;
        const desired = (tgtX - rlPx[i]) * rlRx[i] + (tgtZ - rlPz[i]) * rlRz[i];
        const updated = rlOffsets[i] + damp * (desired - rlOffsets[i]);
        rlNext[i] =
          updated < -maxRacingLat ? -maxRacingLat : updated > maxRacingLat ? maxRacingLat : updated;
      }
      rlOffsets.set(rlNext);
    }
  }

  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const prev = rlOffsets[i === 0 ? SAMPLE_COUNT - 1 : i - 1];
      const next = rlOffsets[i === SAMPLE_COUNT - 1 ? 0 : i + 1];
      const smoothed = prev * 0.25 + rlOffsets[i] * 0.5 + next * 0.25;
      rlNext[i] =
        smoothed < -maxRacingLat ? -maxRacingLat : smoothed > maxRacingLat ? maxRacingLat : smoothed;
    }
    rlOffsets.set(rlNext);
  }
  const racingOffsets: number[] = Array.from(rlOffsets);

  // Tightly spaced short racing-line dashes via repeating UV pattern on the SAME single InstancedMesh
  // (keeps identical instance count, draw calls, and zero per-frame geometry updates on Android/WebView)
  const markerStep = 2;
  const markerIndices: number[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += markerStep) {
    markerIndices.push(i);
  }

  const avgSegLen = totalLength / Math.max(1, markerIndices.length);
  const targetDashPitchM = 2.0; // ~1.16m dash + ~0.84m gap
  const dashesPerSeg = Math.max(2, Math.round(avgSegLen / targetDashPitchM));

  const dashGeo = new THREE.PlaneGeometry(0.92, 1.0);
  dashGeo.rotateX(-Math.PI / 2);
  const dashUvAttr = dashGeo.attributes.uv as THREE.BufferAttribute;
  for (let vi = 0; vi < dashUvAttr.count; vi++) {
    dashUvAttr.setY(vi, dashUvAttr.getY(vi) * dashesPerSeg);
  }
  dashUvAttr.needsUpdate = true;

  const rlDashTex = getSharedRacingLineDashTexture(maxAnisotropy);
  const racingLineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: rlDashTex ?? undefined,
    toneMapped: false,
    fog: false,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });

  const rlInst = new THREE.InstancedMesh(dashGeo, racingLineMat, markerIndices.length);
  rlInst.frustumCulled = false;
  const rlDummy = new THREE.Object3D();
  const rlColor = new THREE.Color();
  const _rlCurr = new THREE.Vector3();
  const _rlNext = new THREE.Vector3();
  const _rlTang = new THREE.Vector3();

  const writeRacingPoint = (idx: number, out: THREE.Vector3) => {
    const wrapped = (idx + SAMPLE_COUNT) % SAMPLE_COUNT;
    const sPt = samples[wrapped];
    out.copy(sPt.point).addScaledVector(sPt.right, racingOffsets[wrapped]);
  };

  for (let instIdx = 0; instIdx < markerIndices.length; instIdx++) {
    const sampleIdx = markerIndices[instIdx];
    const nextSampleIdx = (sampleIdx + markerStep) % SAMPLE_COUNT;
    const midSampleIdx = (sampleIdx + (markerStep >> 1)) % SAMPLE_COUNT;
    const s = samples[sampleIdx];
    const sNext = samples[nextSampleIdx];
    const sMid = samples[midSampleIdx];

    writeRacingPoint(sampleIdx, _rlCurr);
    writeRacingPoint(nextSampleIdx, _rlNext);
    _rlTang.subVectors(_rlNext, _rlCurr);
    const segLen = _rlTang.length() || 1;
    _rlTang.divideScalar(segLen);

    rlDummy.position.set(
      (_rlCurr.x + _rlNext.x) * 0.5,
      (_rlCurr.y + _rlNext.y) * 0.5 + 0.045,
      (_rlCurr.z + _rlNext.z) * 0.5
    );
    rlDummy.rotation.order = 'YXZ';
    rlDummy.rotation.set(
      Math.asin(THREE.MathUtils.clamp(_rlTang.y, -0.45, 0.45)),
      Math.atan2(-_rlTang.x, -_rlTang.z),
      -(s.bankAngle + sNext.bankAngle) * 0.5
    );
    rlDummy.scale.set(1, 1, segLen);
    rlDummy.updateMatrix();
    rlInst.setMatrixAt(instIdx, rlDummy.matrix);

    let aheadMaxCurv = Math.abs(sMid.curvature);
    for (let k = 0; k <= 26; k++) {
      const future = samples[(midSampleIdx + k) % SAMPLE_COUNT];
      const weight = 1 - k * 0.016;
      aheadMaxCurv = Math.max(aheadMaxCurv, Math.abs(future.curvature) * weight);
    }
    if (aheadMaxCurv > 0.52) {
      rlColor.setHex(0xff2424); // Vivid Red: heavy braking & apex approach
    } else if (aheadMaxCurv > 0.23) {
      rlColor.setHex(0xffd60a); // Vivid Yellow-Amber: medium-speed corner
    } else {
      rlColor.setHex(0x00e862); // Vivid Emerald: fast exit & straightaway
    }
    rlInst.setColorAt(instIdx, rlColor);
  }

  rlInst.instanceMatrix.needsUpdate = true;
  if (rlInst.instanceColor) rlInst.instanceColor.needsUpdate = true;
  rlInst.computeBoundingSphere();
  rlInst.matrixAutoUpdate = false;
  rlInst.updateMatrix();
  racingLineGroup.add(rlInst);
  group.add(racingLineGroup);
  disposables.push(dashGeo, racingLineMat);

  const WALL_SUBDIV = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi ? 1050 : 1600;
  const wallBasePoints = curve.getSpacedPoints(WALL_SUBDIV);

  // Short critical-only outer corner protection barriers (<=46m at critical impact/departure spots) + full corner runoff pockets
  const maxCornerBarrierT = 46 / def.targetLengthM;
  const outerCornerZones = def.outerCornerZones.map((z) => {
    const span = z.tEnd - z.tStart;
    const clampedSpan = Math.min(span, maxCornerBarrierT);
    const mid = z.tStart + span * 0.52;
    const tStart = Math.max(0, mid - clampedSpan * 0.5);
    const tEnd = Math.min(1, mid + clampedSpan * 0.5);
    return {
      ...z,
      tStart,
      tEnd,
      iStart: Math.max(0, Math.floor(tStart * WALL_SUBDIV)),
      iEnd: Math.min(WALL_SUBDIV - 1, Math.ceil(tEnd * WALL_SUBDIV)),
    };
  });
  const cornerRunoffZones = (def.runoffZones ?? def.outerCornerZones).map((z) => ({
    ...z,
    iStart: Math.max(0, Math.floor(z.tStart * WALL_SUBDIV)),
    iEnd: Math.min(WALL_SUBDIV - 1, Math.ceil(z.tEnd * WALL_SUBDIV)),
  }));

  const isOuterCornerSeg = (sideSign: -1 | 1, segIdx: number) =>
    outerCornerZones.some((z) => z.side === sideSign && segIdx >= z.iStart && segIdx < z.iEnd);

  interface WallNode {
    t: number;
    p: number;
    pos: THREE.Vector3;
    normal: THREE.Vector3;
    tangent: THREE.Vector3;
    colorHex: number;
    sponsor: SponsorBrand;
    included: boolean;
  }

  const buildBarrierWall = (
    sideSign: -1 | 1,
    offsetFn: (t: number, p: number) => number,
    colorFn: (t: number) => number,
    maskFn?: (t0: number, p0: number, t1: number, p1: number, segIdx: number) => boolean
  ) => {
    const trackRefs: Array<{
      t: number;
      p: number;
      center: THREE.Vector3;
      right: THREE.Vector3;
      minSafeLat: number;
    }> = [];
    const pts: THREE.Vector3[] = [];

    for (let i = 0; i < WALL_SUBDIV; i++) {
      const pPrev = wallBasePoints[(i - 1 + WALL_SUBDIV) % WALL_SUBDIV];
      const pCurr = wallBasePoints[i];
      const pNext = wallBasePoints[(i + 1) % WALL_SUBDIV];
      const tang = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
      const flatRt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const t = i / WALL_SUBDIV;
      const bankA = def.getBankAngle ? def.getBankAngle(t) : 0;
      let rt = flatRt;
      if (bankA !== 0) {
        const flatUp = new THREE.Vector3().crossVectors(flatRt, tang).normalize();
        rt = flatRt
          .clone()
          .multiplyScalar(Math.cos(bankA))
          .addScaledVector(flatUp, -Math.sin(bankA))
          .normalize();
      }
      const p = toPitParam(t);
      const lat = offsetFn(t, p);
      trackRefs.push({
        t,
        p,
        center: pCurr,
        right: rt,
        minSafeLat: sideSign < 0 ? -halfWidth - (isUrban ? 1.4 : 2.6) : halfWidth + (isUrban ? 1.4 : 2.6),
      });
      pts.push(pCurr.clone().addScaledVector(rt, lat));
    }

    // Curvature-safe local smoothing on tight bends (clamped strictly outside asphalt + curbs)
    for (let pass = 0; pass < 14; pass++) {
      const nextPts = pts.map((v) => v.clone());
      for (let i = 0; i < WALL_SUBDIV; i++) {
        const ref = trackRefs[i];
        // Leave exact straight pit garage opening endpoints (and Abu Dhabi tunnel chute endpoints) untouched
        if (sideSign === pitSide && Math.abs(ref.p) <= 0.025) continue;
        if (isAbuDhabi && ref.p >= 0.032 && ref.p <= 0.110) continue;
        const a = pts[(i - 1 + WALL_SUBDIV) % WALL_SUBDIV];
        const b = pts[i];
        const c = pts[(i + 1) % WALL_SUBDIV];
        const v0 = b.clone().sub(a).setY(0);
        const v1 = c.clone().sub(b).setY(0);
        const l0 = v0.length();
        const l1 = v1.length();
        const cos = l0 > 0.02 && l1 > 0.02 ? v0.normalize().dot(v1.normalize()) : -1;
        if (cos < 0.997 || Math.min(l0, l1) < 1.35) {
          const avgX = (a.x + b.x * 2 + c.x) * 0.25;
          const avgZ = (a.z + b.z * 2 + c.z) * 0.25;
          const horizLen = Math.hypot(ref.right.x, ref.right.z) || 1;
          const latNew =
            ((avgX - ref.center.x) * ref.right.x + (avgZ - ref.center.z) * ref.right.z) /
            (horizLen * horizLen);
          const clampedLat =
            sideSign < 0 ? Math.min(latNew, ref.minSafeLat) : Math.max(latNew, ref.minSafeLat);
          const posSafe = ref.center.clone().addScaledVector(ref.right, clampedLat);
          nextPts[i].x = posSafe.x;
          nextPts[i].y = posSafe.y;
          nextPts[i].z = posSafe.z;
        }
      }
      for (let i = 0; i < WALL_SUBDIV; i++) {
        pts[i].copy(nextPts[i]);
      }
    }

    const wallNormals: THREE.Vector3[] = [];
    const wallTangents: THREE.Vector3[] = [];
    for (let i = 0; i < WALL_SUBDIV; i++) {
      const pPrev = pts[(i - 1 + WALL_SUBDIV) % WALL_SUBDIV];
      const pNext = pts[(i + 1) % WALL_SUBDIV];
      const tang = new THREE.Vector3().subVectors(pNext, pPrev);
      if (tang.lengthSq() < 1e-6) tang.copy(trackRefs[i].right).cross(up);
      tang.normalize();
      wallTangents.push(tang);
      // Track-facing horizontal normal (+right for left wall, +right for right wall)
      const horizTang = new THREE.Vector3(tang.x, 0, tang.z).normalize();
      const rt = new THREE.Vector3().crossVectors(horizTang, up).normalize();
      wallNormals.push(rt);
    }

    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const colTmp = new THREE.Color();
    const basePlinthColor = new THREE.Color(0x334155);
    const topCapColor = new THREE.Color(0x1e293b);
    // Track-facing normal sign: left wall faces +right (+1), right wall faces -right (-1)
    const inward = sideSign < 0 ? 1 : -1;
    const outward = -inward;

    const pushBoxSegment = (
      p0: THREE.Vector3,
      r0: THREE.Vector3,
      p1: THREE.Vector3,
      r1: THREE.Vector3,
      latIn: number,
      latOut: number,
      yBot: number,
      yTop: number,
      col: THREE.Color,
      capStart: boolean,
      capEnd: boolean
    ) => {
      const f0 = p0.clone().addScaledVector(r0, latIn);
      const b0 = p0.clone().addScaledVector(r0, latOut);
      const f1 = p1.clone().addScaledVector(r1, latIn);
      const b1 = p1.clone().addScaledVector(r1, latOut);
      const base = positions.length / 3;
      positions.push(
        f0.x, f0.y + yBot, f0.z, // 0
        f0.x, f0.y + yTop, f0.z, // 1
        b0.x, b0.y + yTop, b0.z, // 2
        b0.x, b0.y + yBot, b0.z, // 3
        f1.x, f1.y + yBot, f1.z, // 4
        f1.x, f1.y + yTop, f1.z, // 5
        b1.x, b1.y + yTop, b1.z, // 6
        b1.x, b1.y + yBot, b1.z  // 7
      );
      for (let v = 0; v < 8; v++) {
        colors.push(col.r, col.g, col.b);
      }
      if (sideSign < 0) {
        indices.push(
          base + 0, base + 4, base + 1, base + 1, base + 4, base + 5, // track face
          base + 1, base + 5, base + 2, base + 2, base + 5, base + 6, // top face
          base + 2, base + 6, base + 3, base + 3, base + 6, base + 7  // back face
        );
        if (capStart) {
          indices.push(base + 0, base + 1, base + 2, base + 0, base + 2, base + 3);
        }
        if (capEnd) {
          indices.push(base + 4, base + 6, base + 5, base + 4, base + 7, base + 6);
        }
      } else {
        indices.push(
          base + 0, base + 1, base + 4, base + 1, base + 5, base + 4, // track face
          base + 1, base + 2, base + 5, base + 2, base + 6, base + 5, // top face
          base + 2, base + 3, base + 6, base + 3, base + 7, base + 6  // back face
        );
        if (capStart) {
          indices.push(base + 0, base + 2, base + 1, base + 0, base + 3, base + 2);
        }
        if (capEnd) {
          indices.push(base + 4, base + 5, base + 6, base + 4, base + 6, base + 7);
        }
      }
    };

    const included: boolean[] = [];
    const nodes: WallNode[] = [];
    for (let i = 0; i < WALL_SUBDIV; i++) {
      const r0 = trackRefs[i];
      const r1 = trackRefs[(i + 1) % WALL_SUBDIV];
      const inc = !maskFn || maskFn(r0.t, r0.p, r1.t, r1.p, i);
      included.push(inc);
      nodes.push({
        t: r0.t,
        p: r0.p,
        pos: pts[i],
        normal: wallNormals[i],
        tangent: wallTangents[i],
        colorHex: colorFn(r0.t),
        sponsor: getCircuitWallSponsor(def.id, r0.t, sideSign < 0, r0.p),
        included: inc,
      });
    }

    const chunkCount = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi ? 4 : 1;
    const geos: THREE.BufferGeometry[] = [];
    for (let c = 0; c < chunkCount; c++) {
      const cStart = Math.floor((c * WALL_SUBDIV) / chunkCount);
      const cEnd = Math.floor(((c + 1) * WALL_SUBDIV) / chunkCount);
      const cPos: number[] = [];
      const cCols: number[] = [];
      const cIdx: number[] = [];
      const cColTmp = new THREE.Color();

      const pushBoxChunked = (
        p0: THREE.Vector3,
        r0: THREE.Vector3,
        p1: THREE.Vector3,
        r1: THREE.Vector3,
        latIn: number,
        latOut: number,
        yBot: number,
        yTop: number,
        col: THREE.Color,
        capStart: boolean,
        capEnd: boolean
      ) => {
        const f0 = p0.clone().addScaledVector(r0, latIn);
        const b0 = p0.clone().addScaledVector(r0, latOut);
        const f1 = p1.clone().addScaledVector(r1, latIn);
        const b1 = p1.clone().addScaledVector(r1, latOut);
        const base = cPos.length / 3;
        cPos.push(
          f0.x, f0.y + yBot, f0.z,
          f0.x, f0.y + yTop, f0.z,
          b0.x, b0.y + yTop, b0.z,
          b0.x, b0.y + yBot, b0.z,
          f1.x, f1.y + yBot, f1.z,
          f1.x, f1.y + yTop, f1.z,
          b1.x, b1.y + yTop, b1.z,
          b1.x, b1.y + yBot, b1.z
        );
        for (let v = 0; v < 8; v++) {
          cCols.push(col.r, col.g, col.b);
        }
        if (sideSign < 0) {
          cIdx.push(
            base + 0, base + 4, base + 1, base + 1, base + 4, base + 5,
            base + 1, base + 5, base + 2, base + 2, base + 5, base + 6,
            base + 2, base + 6, base + 3, base + 3, base + 6, base + 7
          );
          if (capStart) cIdx.push(base + 0, base + 1, base + 2, base + 0, base + 2, base + 3);
          if (capEnd) cIdx.push(base + 4, base + 6, base + 5, base + 4, base + 7, base + 6);
        } else {
          cIdx.push(
            base + 0, base + 1, base + 4, base + 1, base + 5, base + 4,
            base + 1, base + 2, base + 5, base + 2, base + 6, base + 5,
            base + 2, base + 3, base + 6, base + 3, base + 7, base + 6
          );
          if (capStart) cIdx.push(base + 0, base + 2, base + 1, base + 0, base + 3, base + 2);
          if (capEnd) cIdx.push(base + 4, base + 5, base + 6, base + 4, base + 6, base + 7);
        }
      };

      for (let i = cStart; i < cEnd; i++) {
        if (!included[i]) continue;
        const iNext = (i + 1) % WALL_SUBDIV;
        const capStart = !included[(i - 1 + WALL_SUBDIV) % WALL_SUBDIV];
        const capEnd = !included[iNext];

        const p0 = pts[i];
        const p1 = pts[iNext];
        const n0 = wallNormals[i];
        const n1 = wallNormals[iNext];
        cColTmp.setHex(nodes[i].colorHex === WALL_COLOR_WHITE ? WALL_COLOR_WHITE : 0x475569);

        pushBoxChunked(p0, n0, p1, n1, inward * 0.08, outward * 0.46, hasBankedSections ? -0.68 : -0.36, 0.24, basePlinthColor, capStart, capEnd);
        pushBoxChunked(p0, n0, p1, n1, 0.0, outward * 0.42, 0.24, 1.12, cColTmp, capStart, capEnd);
        pushBoxChunked(p0, n0, p1, n1, inward * 0.04, outward * 0.45, 1.12, 1.26, topCapColor, capStart, capEnd);
      }
      if (cPos.length === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cCols, 3));
      geo.setIndex(cIdx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      geos.push(geo);
    }
    return { geos, nodes };
  };

  const railMat = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi
    ? new THREE.MeshLambertMaterial({
        vertexColors: true,
        ...(isNightLit ? { emissive: 0x202836, emissiveIntensity: 0.44 } : {}),
        flatShading: true,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        ...(isNightLit ? { emissive: 0x1c222e, emissiveIntensity: 0.38 } : {}),
        roughness: 0.86,
        metalness: 0.02,
        envMapIntensity: 0.0,
        flatShading: true,
        side: THREE.DoubleSide,
      });
  // Pit-side perimeter wall opens completely across pit garage frontage (P_GARAGE_OPEN .. P_GARAGE_CLOSE) & Abu Dhabi tunnel chute portals
  const leftWallBuilt = buildBarrierWall(
    -1,
    (t, p) => getLeftWallOffset(t, p),
    (t) => def.getWallSectionColorHex(t, true, toPitParam(t)),
    (_t0, p0, _t1, p1Raw, segIdx) => {
      let p1 = p1Raw;
      if (p1 < p0 - 0.5) p1 += 1;
      const pMid = (p0 + p1) * 0.5;
      if (isAbuDhabi && pMid >= P_AD_TUN_UNDER_END - 0.0005 && pMid <= P_AD_TUN_CLIMB_END + 0.0005) {
        return false;
      }
      if (pitSide < 0) {
        if (pMid > P_GARAGE_OPEN && pMid < P_GARAGE_CLOSE) return false;
      }
      return !isOuterCornerSeg(-1, segIdx);
    }
  );
  const rightWallBuilt = buildBarrierWall(
    1,
    (t, p) => getRightWallOffset(p, t),
    (t) => def.getWallSectionColorHex(t, false, toPitParam(t)),
    (_t0, p0, _t1, p1Raw, segIdx) => {
      let p1 = p1Raw;
      if (p1 < p0 - 0.5) p1 += 1;
      const pMid = (p0 + p1) * 0.5;
      if (isAbuDhabi && pMid >= P_PIT_END - 0.0005 && pMid <= P_AD_TUN_DIVE_END + 0.0005) {
        return false;
      }
      if (pitSide > 0) {
        if (pMid > P_GARAGE_OPEN && pMid < P_GARAGE_CLOSE) return false;
      }
      return !isOuterCornerSeg(1, segIdx);
    }
  );
  for (const wGeo of leftWallBuilt.geos) {
    const m = new THREE.Mesh(wGeo, railMat);
    m.castShadow = false;
    m.receiveShadow = enableShadows;
    group.add(m);
    disposables.push(wGeo);
  }
  for (const wGeo of rightWallBuilt.geos) {
    const m = new THREE.Mesh(wGeo, railMat);
    m.castShadow = false;
    m.receiveShadow = enableShadows;
    group.add(m);
    disposables.push(wGeo);
  }
  disposables.push(railMat);

  // Flush volumetric perimeter return walls tying pit-side barrier directly into the entry and exit end-walls of Pit Garage wing
  const returnWallMat = new THREE.MeshLambertMaterial({
    color: 0x475569,
    ...(isNightLit ? { emissive: 0x1e2633, emissiveIntensity: 0.25 } : {}),
    flatShading: true,
  });
  const returnPlinthMat = new THREE.MeshLambertMaterial({
    color: 0x334155,
    flatShading: true,
  });
  const returnCapMat = new THREE.MeshLambertMaterial({
    color: 0x1e293b,
    flatShading: true,
  });
  disposables.push(returnWallMat, returnPlinthMat, returnCapMat);
  const retUnitGeo = new THREE.BoxGeometry(1, 1, 1);
  const retEdgeParams = [P_GARAGE_OPEN, P_GARAGE_CLOSE];
  const retPlinthInst = new THREE.InstancedMesh(retUnitGeo, returnPlinthMat, retEdgeParams.length);
  const retBodyInst = new THREE.InstancedMesh(retUnitGeo, returnWallMat, retEdgeParams.length);
  const retCapInst = new THREE.InstancedMesh(retUnitGeo, returnCapMat, retEdgeParams.length);
  const retDummy = new THREE.Object3D();
  const retRtTmp = new THREE.Vector3();
  const retMidTmp = new THREE.Vector3();
  const retChildLocal = new THREE.Matrix4();
  const retParentMat = new THREE.Matrix4();
  for (let ri = 0; ri < retEdgeParams.length; ri++) {
    const edgeP = retEdgeParams[ri];
    const u = ((edgeP % 1) + 1) % 1;
    const pt = curve.getPointAt(u);
    const tang = curve.getTangentAt(u).normalize();
    retRtTmp.crossVectors(tang, up).normalize();
    const outerWallLat = pitSide < 0 ? getLeftWallOffset(u, edgeP) : getRightWallOffset(edgeP, u);
    const garageFrontLat = pitSide * 27.08;
    const span = Math.max(0.5, Math.abs(outerWallLat - garageFrontLat));
    retMidTmp.copy(pt).addScaledVector(retRtTmp, (outerWallLat + garageFrontLat) * 0.5);
    retDummy.position.set(retMidTmp.x, retMidTmp.y, retMidTmp.z);
    retDummy.rotation.order = 'YXZ';
    retDummy.rotation.set(
      Math.asin(THREE.MathUtils.clamp(tang.y, -0.45, 0.45)),
      Math.atan2(-tang.x, -tang.z),
      0
    );
    retDummy.scale.set(1, 1, 1);
    retDummy.updateMatrix();
    retParentMat.copy(retDummy.matrix);

    retDummy.position.set(0, -0.06, 0);
    retDummy.rotation.set(0, 0, 0);
    retDummy.scale.set(span + 0.12, 0.60, 0.54);
    retDummy.updateMatrix();
    retChildLocal.multiplyMatrices(retParentMat, retDummy.matrix);
    retPlinthInst.setMatrixAt(ri, retChildLocal);

    retDummy.position.set(0, 0.68, 0);
    retDummy.scale.set(span, 0.88, 0.42);
    retDummy.updateMatrix();
    retChildLocal.multiplyMatrices(retParentMat, retDummy.matrix);
    retBodyInst.setMatrixAt(ri, retChildLocal);

    retDummy.position.set(0, 1.19, 0);
    retDummy.scale.set(span + 0.08, 0.14, 0.48);
    retDummy.updateMatrix();
    retChildLocal.multiplyMatrices(retParentMat, retDummy.matrix);
    retCapInst.setMatrixAt(ri, retChildLocal);
  }
  retPlinthInst.instanceMatrix.needsUpdate = true;
  retBodyInst.instanceMatrix.needsUpdate = true;
  retCapInst.instanceMatrix.needsUpdate = true;
  retPlinthInst.computeBoundingSphere();
  retBodyInst.computeBoundingSphere();
  retCapInst.computeBoundingSphere();
  group.add(retPlinthInst, retBodyInst, retCapInst);
  disposables.push(retUnitGeo);

  // 7a. Continuous Seamless 3D F1 Sponsor Wall Ribbons (9-10 varied brands per circuit along straights only)
  const circuitSponsorCfg = CIRCUIT_SPONSORS[def.id];

  const makeSponsorMat = (brand: SponsorBrand) => {
    const tex = createSponsorTexture(brand, maxAnisotropy);
    return new THREE.MeshStandardMaterial({
      map: tex,
      ...(isNightLit
        ? {
            emissive: 0xffffff,
            emissiveMap: tex,
            emissiveIntensity: 0.48,
          }
        : {}),
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  };
  const sponsorMaterials = {} as Record<SponsorBrand, THREE.MeshStandardMaterial>;
  for (const brand of circuitSponsorCfg.brands) {
    const mat = makeSponsorMat(brand);
    sponsorMaterials[brand] = mat;
    disposables.push(mat.map!, mat);
  }

  // Place circuit sponsors continuously across all walls except where short curb-colored corner protections or tunnel sit
  const isTSpanMatch = (tVal: number, start: number, end: number) => {
    if (start <= end) return tVal >= start && tVal <= end;
    return tVal >= start || tVal <= end;
  };

  const RIBBON_Y_BOT = 0.265;
  const RIBBON_Y_TOP = 1.095;
  const RIBBON_INWARD = 0.018;
  const IDEAL_TILE_W = (RIBBON_Y_TOP - RIBBON_Y_BOT) * (512 / 96);

  const ribbonBuffers: Partial<
    Record<SponsorBrand, { pos: number[]; norm: number[]; uv: number[]; idx: number[] }>
  > = {};
  for (const brand of circuitSponsorCfg.brands) {
    ribbonBuffers[brand] = { pos: [], norm: [], uv: [], idx: [] };
  }

  const _ribP = new THREE.Vector3();

  for (const [nodes, sideSign] of [
    [leftWallBuilt.nodes, -1 as const],
    [rightWallBuilt.nodes, 1 as const],
  ] as const) {
    const inward = sideSign < 0 ? 1 : -1;

    const isEligibleNode = (idx: number): SponsorBrand | null => {
      const node = nodes[idx];
      if (!node.included) return null;
      if (node.colorHex === WALL_COLOR_WHITE) return null;
      if (
        def.tunnelSpan &&
        isTSpanMatch(node.t, def.tunnelSpan[0] - 0.004, def.tunnelSpan[1] + 0.004)
      ) {
        return null;
      }
      return node.sponsor;
    };

    const eligibleBrand: Array<SponsorBrand | null> = new Array(WALL_SUBDIV);
    for (let i = 0; i < WALL_SUBDIV; i++) {
      eligibleBrand[i] = isEligibleNode(i);
    }

    type WallRun = { indices: number[]; brand: SponsorBrand };
    const runs: WallRun[] = [];
    let curRun: WallRun | null = null;
    for (let i = 0; i < WALL_SUBDIV; i++) {
      const brand = eligibleBrand[i];
      if (brand) {
        if (curRun && curRun.brand === brand) {
          curRun.indices.push(i);
        } else {
          if (curRun) runs.push(curRun);
          curRun = { indices: [i], brand };
        }
      } else if (curRun) {
        runs.push(curRun);
        curRun = null;
      }
    }
    if (curRun) runs.push(curRun);

    if (runs.length > 1 && runs[0].indices[0] === 0) {
      const last = runs[runs.length - 1];
      if (
        last.indices[last.indices.length - 1] === WALL_SUBDIV - 1 &&
        last.brand === runs[0].brand
      ) {
        runs[0] = {
          indices: [...last.indices, ...runs[0].indices],
          brand: runs[0].brand,
        };
        runs.pop();
      }
    }

    for (const run of runs) {
      if (run.indices.length === 0) continue;
      const vertIndices = [...run.indices, (run.indices[run.indices.length - 1] + 1) % WALL_SUBDIV];
      const cumDist: number[] = [0];
      for (let k = 1; k < vertIndices.length; k++) {
        const a = nodes[vertIndices[k - 1]].pos;
        const b = nodes[vertIndices[k]].pos;
        cumDist.push(cumDist[k - 1] + a.distanceTo(b));
      }

      const runLen = cumDist[cumDist.length - 1];
      if (runLen < 1.2) continue;

      const repeats = Math.max(1, Math.round(runLen / IDEAL_TILE_W));
      const buf = ribbonBuffers[run.brand];
      if (!buf) continue;
      const vStart = buf.pos.length / 3;

      for (let k = 0; k < vertIndices.length; k++) {
        const node = nodes[vertIndices[k]];
        const uFrac = cumDist[k] / runLen;
        const u = sideSign < 0 ? uFrac * repeats : (1 - uFrac) * repeats;
        const nx = node.normal.x * inward;
        const ny = node.normal.y * inward;
        const nz = node.normal.z * inward;

        _ribP.copy(node.pos).addScaledVector(node.normal, inward * RIBBON_INWARD);

        buf.pos.push(
          _ribP.x, _ribP.y + RIBBON_Y_BOT, _ribP.z,
          _ribP.x, _ribP.y + RIBBON_Y_TOP, _ribP.z
        );
        buf.norm.push(nx, ny, nz, nx, ny, nz);
        buf.uv.push(u, 0, u, 1);
      }

      for (let k = 0; k < vertIndices.length - 1; k++) {
        const a0 = vStart + k * 2;
        const a1 = a0 + 1;
        const b0 = a0 + 2;
        const b1 = a0 + 3;
        if (sideSign < 0) {
          buf.idx.push(a0, b0, a1, a1, b0, b1);
        } else {
          buf.idx.push(a0, a1, b0, a1, b1, b0);
        }
      }
    }
  }

  for (const brand of circuitSponsorCfg.brands) {
    const buf = ribbonBuffers[brand];
    if (!buf || buf.idx.length === 0) continue;
    const ribGeo = new THREE.BufferGeometry();
    ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    ribGeo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    ribGeo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    ribGeo.setIndex(buf.idx);
    ribGeo.computeBoundingSphere();

    const ribMesh = new THREE.Mesh(ribGeo, sponsorMaterials[brand]);
    ribMesh.castShadow = false;
    ribMesh.receiveShadow = enableShadows;
    group.add(ribMesh);
    disposables.push(ribGeo);
  }

  // 7b. Left/Right-Side Low-Poly Pit Lane (Seamless Entry, Parallel Pit Straight, Tapered Pit Wall, Garages & Exit)
  const pitAsphaltGeo = buildRibbonGeometry(
    (s) => pitBoundsClamped(toPitParam(s.t))[0],
    (s) => pitBoundsClamped(toPitParam(s.t))[1],
    -0.002,
    14,
    (s) => {
      const p = toPitParam(s.t);
      if (isAbuDhabi && p > P_PIT_END) return false;
      return pitBoundsForParam(p) !== null;
    }
  );
  const pitAsphaltMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: asphaltTex,
    ...(isNightLit
      ? {
          emissive: new THREE.Color(0x464d59),
          emissiveMap: asphaltTex,
          emissiveIntensity: 0.4,
        }
      : {}),
    roughness: 0.95,
    metalness: 0.0,
    specularIntensity: 0.04,
    envMapIntensity: isNightLit ? 0.28 : 0.2,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pitAsphaltMesh = new THREE.Mesh(pitAsphaltGeo, pitAsphaltMat);
  pitAsphaltMesh.receiveShadow = enableShadows;
  group.add(pitAsphaltMesh);
  disposables.push(pitAsphaltGeo, pitAsphaltMat);

  // Continuous White Pit Lane Boundary & Entry/Exit Blend Lines
  const pitInnerLineGeo = buildRibbonGeometry(
    (s) => {
      const p = toPitParam(s.t);
      const b = pitBoundsClamped(p);
      return pitSide < 0 ? b[1] - 0.34 : b[0] + 0.06;
    },
    (s) => {
      const p = toPitParam(s.t);
      const b = pitBoundsClamped(p);
      return pitSide < 0 ? b[1] - 0.06 : b[0] + 0.34;
    },
    0.015,
    14,
    (s) => {
      const p = toPitParam(s.t);
      if (isAbuDhabi) {
        return p >= P_GORE_ENTRY && p <= P_PIT_END;
      }
      return p >= P_GORE_ENTRY && p <= P_GORE_EXIT;
    }
  );
  const pitOuterLineGeo = buildRibbonGeometry(
    (s) => {
      const p = toPitParam(s.t);
      const b = pitBoundsClamped(p);
      return pitSide < 0 ? b[0] + 0.06 : b[1] - 0.34;
    },
    (s) => {
      const p = toPitParam(s.t);
      const b = pitBoundsClamped(p);
      return pitSide < 0 ? b[0] + 0.34 : b[1] - 0.06;
    },
    0.015,
    14,
    (s) => {
      const p = toPitParam(s.t);
      if (isAbuDhabi && p > P_PIT_END) return false;
      return pitBoundsForParam(p) !== null;
    }
  );
  // Crisp continuous white line dividing the Pit Fast Driving Lane from the Pit-Box Working Strip
  const [divMinLat, divMaxLat] = ordPair(pitSide * 20.31, pitSide * 20.59);
  const pitLaneDividerGeo = buildRibbonGeometry(
    () => divMinLat,
    () => divMaxLat,
    0.016,
    14,
    (s) => {
      const p = toPitParam(s.t);
      return p >= P_PIT_START && p <= P_PIT_END;
    }
  );
  group.add(
    new THREE.Mesh(pitInnerLineGeo, edgeLineMat),
    new THREE.Mesh(pitOuterLineGeo, edgeLineMat),
    new THREE.Mesh(pitLaneDividerGeo, edgeLineMat)
  );
  disposables.push(pitInnerLineGeo, pitOuterLineGeo, pitLaneDividerGeo);

  // Clean Pit Speed-Limit Entry & Exit Lines across the Pit Lane / Tunnel Exit Asphalt
  const pitLimitEntryMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const pitLimitExitMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const pitLimitLineGeo = new THREE.PlaneGeometry(Math.abs(PIT_INNER_LANE - PIT_OUTER_LANE) - 0.5, 0.42);
  pitLimitLineGeo.rotateX(-Math.PI / 2);
  disposables.push(pitLimitEntryMat, pitLimitExitMat, pitLimitLineGeo);

  for (const [limP, limMat, isExitLim] of [
    [PIT_LIMITER_START_P, pitLimitEntryMat, false],
    [PIT_LIMITER_END_P, pitLimitExitMat, true],
  ] as const) {
    const u = ((limP % 1) + 1) % 1;
    const pt = curve.getPointAt(u);
    const tang = curve.getTangentAt(u).normalize();
    const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
    let midLat = (PIT_INNER_LANE + PIT_OUTER_LANE) * 0.5;
    let lineGeo: THREE.BufferGeometry = pitLimitLineGeo;
    if (isAbuDhabi && isExitLim) {
      const bEnd = pitBoundsClamped(limP);
      midLat = (bEnd[0] + bEnd[1]) * 0.5;
      lineGeo = new THREE.PlaneGeometry(Math.max(5.0, Math.abs(bEnd[1] - bEnd[0]) - 0.4), 0.52);
      lineGeo.rotateX(-Math.PI / 2);
      disposables.push(lineGeo);
    }
    const linePos = pt.clone().addScaledVector(rt, midLat);
    const lineMesh = new THREE.Mesh(lineGeo, limMat);
    lineMesh.position.set(linePos.x, linePos.y + 0.022, linePos.z);
    lineMesh.rotation.order = 'YXZ';
    lineMesh.rotation.set(
      Math.asin(THREE.MathUtils.clamp(tang.y, -0.45, 0.45)),
      Math.atan2(-tang.x, -tang.z),
      0
    );
    group.add(lineMesh);

    // Trackside green/white limit-end gantry board strictly outside the left exit lane AFTER exiting Abu Dhabi's tunnel
    if (isAbuDhabi && isExitLim) {
      const bEnd = pitBoundsClamped(limP);
      const postPos = pt.clone().addScaledVector(rt, bEnd[0] - 0.75);
      const signYaw = Math.atan2(-tang.x, -tang.z);
      const exitBoardGrp = new THREE.Group();
      exitBoardGrp.position.set(postPos.x, postPos.y, postPos.z);
      exitBoardGrp.rotation.y = signYaw;
      const postGeo = new THREE.BoxGeometry(0.18, 2.75, 0.18);
      const boardGeo = new THREE.BoxGeometry(1.75, 1.05, 0.16);
      const trimGeo = new THREE.BoxGeometry(1.9, 0.16, 0.2);
      const postM = new THREE.Mesh(postGeo, railMat);
      postM.position.set(0, 1.38, 0);
      const boardM = new THREE.Mesh(boardGeo, pitLimitExitMat);
      boardM.position.set(0.75, 2.55, 0);
      const trimM = new THREE.Mesh(trimGeo, edgeLineMat);
      trimM.position.set(0.75, 3.12, 0);
      exitBoardGrp.add(postM, boardM, trimM);
      group.add(exitBoardGrp);
      disposables.push(postGeo, boardGeo, trimGeo);
    }
  }

  // Dividing Concrete Pit Wall on Left Side with smoothly tapered entry/exit nose profiles (p ∈ [-0.056 .. +0.040])
  const pitWallPositions: number[] = [];
  const pitWallIndices: number[] = [];
  const pitWallStripePositions: number[] = [];
  const pitWallStripeIndices: number[] = [];
  const P_PW_START = P_PIT_START;
  const P_PW_END = P_PIT_END;
  const getPitWallProfile = (p: number) => {
    const noseRampIn = THREE.MathUtils.smoothstep(p, P_PW_START, P_PW_START + 0.006);
    const noseRampOut = 1 - THREE.MathUtils.smoothstep(p, P_PW_END - 0.006, P_PW_END);
    const factor = Math.min(noseRampIn, noseRampOut);
    const halfThick = THREE.MathUtils.lerp(0.14, Math.abs(PIT_WALL_IN - PIT_WALL_OUT) * 0.5, factor);
    const topY = THREE.MathUtils.lerp(0.42, 0.95, factor);
    return { inLat: PIT_WALL_MID - halfThick, outLat: PIT_WALL_MID + halfThick, topY };
  };

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s0 = samples[i];
    const s1 = samples[(i + 1) % SAMPLE_COUNT];
    const p0Val = toPitParam(s0.t);
    const p1Val = toPitParam(s1.t);
    if (p0Val < P_PW_START || p0Val > P_PW_END || p1Val < P_PW_START || p1Val > P_PW_END) continue;

    const prof0 = getPitWallProfile(p0Val);
    const prof1 = getPitWallProfile(p1Val);
    const l0 = s0.point.clone().addScaledVector(s0.right, prof0.inLat);
    const r0 = s0.point.clone().addScaledVector(s0.right, prof0.outLat);
    const l1 = s1.point.clone().addScaledVector(s1.right, prof1.inLat);
    const r1 = s1.point.clone().addScaledVector(s1.right, prof1.outLat);

    const b = pitWallPositions.length / 3;
    pitWallPositions.push(
      l0.x, l0.y - 0.15, l0.z, // 0 bottom-left (pit-facing)
      l0.x, l0.y + prof0.topY, l0.z, // 1 top-left
      r0.x, r0.y + prof0.topY, r0.z, // 2 top-right (track-facing)
      r0.x, r0.y - 0.15, r0.z, // 3 bottom-right
      l1.x, l1.y - 0.15, l1.z, // 4 next bottom-left
      l1.x, l1.y + prof1.topY, l1.z, // 5 next top-left
      r1.x, r1.y + prof1.topY, r1.z, // 6 next top-right
      r1.x, r1.y - 0.15, r1.z  // 7 next bottom-right
    );
    pitWallIndices.push(
      b + 0, b + 4, b + 1, b + 1, b + 4, b + 5,
      b + 1, b + 5, b + 2, b + 2, b + 5, b + 6,
      b + 2, b + 6, b + 3, b + 3, b + 6, b + 7
    );

    const sb = pitWallStripePositions.length / 3;
    pitWallStripePositions.push(
      l0.x, l0.y + prof0.topY + 0.01, l0.z,
      r0.x, r0.y + prof0.topY + 0.01, r0.z,
      l1.x, l1.y + prof1.topY + 0.01, l1.z,
      r1.x, r1.y + prof1.topY + 0.01, r1.z
    );
    pitWallStripeIndices.push(sb, sb + 2, sb + 1, sb + 1, sb + 2, sb + 3);
  }
  const pitWallGeo = new THREE.BufferGeometry();
  pitWallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pitWallPositions, 3));
  pitWallGeo.setIndex(pitWallIndices);
  pitWallGeo.computeVertexNormals();
  const pitWallMat = new THREE.MeshLambertMaterial({
    color: UNIFIED_GRANDSTAND_WHITE,
    ...(isNightLit ? { emissive: 0x262f3b, emissiveIntensity: 0.34 } : {}),
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const pitWallMesh = new THREE.Mesh(pitWallGeo, pitWallMat);
  pitWallMesh.receiveShadow = enableShadows;
  group.add(pitWallMesh);

  const pitWallStripeGeo = new THREE.BufferGeometry();
  pitWallStripeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pitWallStripePositions, 3));
  pitWallStripeGeo.setIndex(pitWallStripeIndices);
  pitWallStripeGeo.computeVertexNormals();
  const pitWallRedMat = new THREE.MeshLambertMaterial({
    color: def.pitWallAccentHex,
    ...(isNightLit ? { emissive: def.pitWallAccentHex, emissiveIntensity: 0.32 } : {}),
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(pitWallStripeGeo, pitWallRedMat));
  disposables.push(pitWallGeo, pitWallMat, pitWallStripeGeo, pitWallRedMat);

  // Pit Wall Timing Stands
  const pitStandDarkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const pitStandScreenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  disposables.push(pitStandDarkMat, pitStandScreenMat);

  const standPositions = [-0.025, -0.008, 0.008, 0.025];
  const standDeskGeo = new THREE.BoxGeometry(1.3, 1.25, 4.4);
  const standCanopyGeo = new THREE.BoxGeometry(1.8, 0.18, 4.8);
  const standScreenGeo = new THREE.BoxGeometry(0.18, 0.45, 3.6);
  const standDeskInst = new THREE.InstancedMesh(standDeskGeo, pitStandDarkMat, standPositions.length);
  const standCanopyInst = new THREE.InstancedMesh(standCanopyGeo, pitWallMat, standPositions.length);
  const standScreenInst = new THREE.InstancedMesh(standScreenGeo, pitStandScreenMat, standPositions.length);
  const stDummy = new THREE.Object3D();
  const stParentMat = new THREE.Matrix4();
  const stLocalMat = new THREE.Matrix4();
  const stPosTmp = new THREE.Vector3();
  for (let si = 0; si < standPositions.length; si++) {
    const standP = standPositions[si];
    const idx = ((Math.round(standP * SAMPLE_COUNT) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    stPosTmp.copy(s.point).addScaledVector(s.right, pitSide * 14.15);
    stDummy.position.set(stPosTmp.x, stPosTmp.y, stPosTmp.z);
    stDummy.rotation.order = 'YXZ';
    stDummy.rotation.set(
      Math.asin(THREE.MathUtils.clamp(s.tangent.y, -0.45, 0.45)),
      Math.atan2(-s.tangent.x, -s.tangent.z),
      0
    );
    stDummy.scale.set(1, 1, 1);
    stDummy.updateMatrix();
    stParentMat.copy(stDummy.matrix);

    stLocalMat.makeTranslation(0, 1.35, 0).premultiply(stParentMat);
    standDeskInst.setMatrixAt(si, stLocalMat);
    stLocalMat.makeTranslation(0, 2.75, 0).premultiply(stParentMat);
    standCanopyInst.setMatrixAt(si, stLocalMat);
    stLocalMat.makeTranslation(-pitSide * 0.45, 1.85, 0).premultiply(stParentMat);
    standScreenInst.setMatrixAt(si, stLocalMat);
  }
  standDeskInst.instanceMatrix.needsUpdate = true;
  standCanopyInst.instanceMatrix.needsUpdate = true;
  standScreenInst.instanceMatrix.needsUpdate = true;
  standDeskInst.computeBoundingSphere();
  standCanopyInst.computeBoundingSphere();
  standScreenInst.computeBoundingSphere();
  group.add(standDeskInst, standCanopyInst, standScreenInst);
  disposables.push(standDeskGeo, standCanopyGeo, standScreenGeo);

  // Concrete Paddock Apron + Compact Real-Scale Continuous F1 Pit Garages Wing (100% open frontage)
  const [apronMinLat, apronMaxLat] = ordPair(pitSide * 24.8, pitSide * 33.4);
  const apronGeo = buildRibbonGeometry(
    () => apronMinLat,
    () => apronMaxLat,
    0.012,
    18,
    (s) => {
      const p = toPitParam(s.t);
      return p >= P_GARAGE_OPEN - 0.002 && p <= P_GARAGE_CLOSE + 0.002;
    }
  );
  const apronMat = new THREE.MeshLambertMaterial({
    color: 0x8b98a8,
    ...(isNightLit ? { emissive: 0x262f3b, emissiveIntensity: 0.36 } : {}),
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.receiveShadow = enableShadows;
  group.add(apronMesh);
  disposables.push(apronGeo, apronMat);

  // Extruded spline-hugging block builder (ensures continuous wall & roof aligned seamlessly with Pit Straight slope)
  const buildExtrudedPitBlock = (
    pStart: number,
    pEnd: number,
    inLat: number,
    outLat: number,
    yBot: number,
    yTop: number,
    steps = 12
  ) => {
    const positions: number[] = [];
    const indices: number[] = [];
    const slicePts: Array<{
      bl: THREE.Vector3;
      tl: THREE.Vector3;
      tr: THREE.Vector3;
      br: THREE.Vector3;
    }> = [];

    for (let k = 0; k <= steps; k++) {
      const pVal = THREE.MathUtils.lerp(pStart, pEnd, k / steps);
      const u = ((pVal % 1) + 1) % 1;
      const pt = curve.getPointAt(u);
      const tang = curve.getTangentAt(u).normalize();
      const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const l = pt.clone().addScaledVector(rt, inLat);
      const r = pt.clone().addScaledVector(rt, outLat);
      slicePts.push({
        bl: new THREE.Vector3(l.x, l.y + yBot, l.z),
        tl: new THREE.Vector3(l.x, l.y + yTop, l.z),
        tr: new THREE.Vector3(r.x, r.y + yTop, r.z),
        br: new THREE.Vector3(r.x, r.y + yBot, r.z),
      });
    }

    for (let k = 0; k < steps; k++) {
      const a = slicePts[k];
      const b = slicePts[k + 1];
      const idx = positions.length / 3;
      positions.push(
        a.bl.x, a.bl.y, a.bl.z, // 0
        a.tl.x, a.tl.y, a.tl.z, // 1
        a.tr.x, a.tr.y, a.tr.z, // 2
        a.br.x, a.br.y, a.br.z, // 3
        b.bl.x, b.bl.y, b.bl.z, // 4
        b.tl.x, b.tl.y, b.tl.z, // 5
        b.tr.x, b.tr.y, b.tr.z, // 6
        b.br.x, b.br.y, b.br.z  // 7
      );
      indices.push(
        idx + 0, idx + 4, idx + 1, idx + 1, idx + 4, idx + 5, // pit-facing wall
        idx + 1, idx + 5, idx + 2, idx + 2, idx + 5, idx + 6, // roof top
        idx + 2, idx + 6, idx + 3, idx + 3, idx + 6, idx + 7, // rear wall
        idx + 3, idx + 7, idx + 0, idx + 0, idx + 7, idx + 4  // bottom
      );
    }

    // Close front & rear end-caps cleanly
    const first = slicePts[0];
    const last = slicePts[steps];
    const cb = positions.length / 3;
    positions.push(
      first.bl.x, first.bl.y, first.bl.z,
      first.tl.x, first.tl.y, first.tl.z,
      first.tr.x, first.tr.y, first.tr.z,
      first.br.x, first.br.y, first.br.z,
      last.bl.x, last.bl.y, last.bl.z,
      last.tl.x, last.tl.y, last.tl.z,
      last.tr.x, last.tr.y, last.tr.z,
      last.br.x, last.br.y, last.br.z
    );
    indices.push(
      cb + 0, cb + 1, cb + 2, cb + 0, cb + 2, cb + 3,
      cb + 4, cb + 6, cb + 5, cb + 4, cb + 7, cb + 6
    );

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const garageWallMat = new THREE.MeshLambertMaterial({
    color: 0xd0d9e4,
    ...(isNightLit ? { emissive: 0x2a3342, emissiveIntensity: 0.36 } : {}),
    flatShading: true,
  });
  const garageDoorMat = new THREE.MeshLambertMaterial({
    color: 0x0f172a,
  });
  const garageRoofMat = new THREE.MeshLambertMaterial({
    color: 0x334155,
    flatShading: true,
  });
  const garageSeamMat = new THREE.MeshLambertMaterial({
    color: 0x64748b,
  });

  // Compact contiguous F1 garages building (~108m long x 5.8m deep x 3.05m tall) on pitSide
  const [bodyIn, bodyOut] = ordPair(pitSide * 27.0, pitSide * 32.8);
  const [roofIn, roofOut] = ordPair(pitSide * 25.15, pitSide * 33.15);
  const [trimIn, trimOut] = ordPair(pitSide * 25.05, pitSide * 25.25);
  const [rcIn, rcOut] = ordPair(pitSide * 28.2, pitSide * 32.6);
  const [rcGlassIn, rcGlassOut] = ordPair(pitSide * 28.1, pitSide * 28.26);
  const [rcCapIn, rcCapOut] = ordPair(pitSide * 27.6, pitSide * 32.95);

  const pitBuildingBodyGeo = buildExtrudedPitBlock(P_GARAGE_OPEN, P_GARAGE_CLOSE, bodyIn, bodyOut, -0.15, 3.05, 16);
  // Cantilevered pit roof overhang (zero intermediate columns!)
  const pitRoofSlabGeo = buildExtrudedPitBlock(P_GARAGE_OPEN - 0.0005, P_GARAGE_CLOSE + 0.0005, roofIn, roofOut, 2.86, 3.22, 16);
  const pitRoofTrimGeo = buildExtrudedPitBlock(P_GARAGE_OPEN - 0.0005, P_GARAGE_CLOSE + 0.0005, trimIn, trimOut, 2.88, 3.24, 16);
  // Compact upper Race Control & Paddock Mezzanine (~5.45m total height)
  const rcUpperGeo = buildExtrudedPitBlock(-0.0085, -0.0005, rcIn, rcOut, 3.22, 5.18, 6);
  const rcGlassStripGeo = buildExtrudedPitBlock(-0.0082, -0.0008, rcGlassIn, rcGlassOut, 3.56, 4.72, 6);
  const rcRoofCapGeo = buildExtrudedPitBlock(-0.0088, -0.0002, rcCapIn, rcCapOut, 5.18, 5.45, 6);

  group.add(
    new THREE.Mesh(pitBuildingBodyGeo, garageWallMat),
    new THREE.Mesh(pitRoofSlabGeo, garageRoofMat),
    new THREE.Mesh(pitRoofTrimGeo, pitWallRedMat),
    new THREE.Mesh(rcUpperGeo, garageWallMat),
    new THREE.Mesh(rcGlassStripGeo, garageDoorMat),
    new THREE.Mesh(rcRoofCapGeo, pitWallRedMat)
  );
  disposables.push(
    garageWallMat,
    garageDoorMat,
    garageRoofMat,
    garageSeamMat,
    pitBuildingBodyGeo,
    pitRoofSlabGeo,
    pitRoofTrimGeo,
    rcUpperGeo,
    rcGlassStripGeo,
    rcRoofCapGeo
  );

  const garageAccentColors = DEFAULT_TEAMS.map((tm) => tm.primaryColor);
  const bayFasciaMaterials: THREE.MeshStandardMaterial[] = [];

  // Proportionate pit box frame helper (3.2m wide x 5.8m long matching 2.02m x 4.76m F1 car)
  const buildPitFrameGroup = (w: number, l: number, lineW: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    const sideGeo = new THREE.PlaneGeometry(lineW, l);
    sideGeo.rotateX(-Math.PI / 2);
    const endGeo = new THREE.PlaneGeometry(w, lineW);
    endGeo.rotateX(-Math.PI / 2);
    const leftBar = new THREE.Mesh(sideGeo, mat);
    leftBar.position.set(-w * 0.5 + lineW * 0.5, 0, 0);
    const rightBar = new THREE.Mesh(sideGeo, mat);
    rightBar.position.set(w * 0.5 - lineW * 0.5, 0, 0);
    const frontBar = new THREE.Mesh(endGeo, mat);
    frontBar.position.set(0, 0, -l * 0.5 + lineW * 0.5);
    const backBar = new THREE.Mesh(endGeo, mat);
    backBar.position.set(0, 0, l * 0.5 - lineW * 0.5);
    g.add(leftBar, rightBar, frontBar, backBar);
    disposables.push(sideGeo, endGeo);
    return g;
  };

  const pitBoxMarkMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const bayStepP = 0.0025;
  const bayWidthM = bayStepP * totalLength; // ~10.8m narrower realistic team bay, touching edge-to-edge
  const bayDoorGeo = new THREE.BoxGeometry(0.16, 2.08, 6.2);
  const bayFasciaGeo = new THREE.BoxGeometry(0.18, 0.36, bayWidthM);
  const baySeamGeo = new THREE.BoxGeometry(0.14, 2.86, 0.16);
  disposables.push(pitBoxMarkMat, bayDoorGeo, bayFasciaGeo, baySeamGeo);

  const pitBoxes: Array<{ p: number; x: number; y: number; z: number; yaw: number; slopeX: number }> = [];
  const bayDoorInst = new THREE.InstancedMesh(bayDoorGeo, garageDoorMat, 10);
  const baySeamInst = new THREE.InstancedMesh(baySeamGeo, garageSeamMat, 9);
  const bayDummy = new THREE.Object3D();
  const bayParentMat = new THREE.Matrix4();
  const bayChildMat = new THREE.Matrix4();

  for (let b = 0; b < 10; b++) {
    const bayP = -0.01625 + b * bayStepP;
    const u = ((bayP % 1) + 1) % 1;
    const pt = curve.getPointAt(u);
    const tang = curve.getTangentAt(u).normalize();
    const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
    const rotY = Math.atan2(-tang.x, -tang.z);
    const slopeX = Math.asin(THREE.MathUtils.clamp(tang.y, -0.45, 0.45));

    // Painted Pit Stop Box in the pit-box strip next to garages (outside fast lane)
    const boxPos = pt.clone().addScaledVector(rt, pitSide * 22.85);
    const pitBoxFrame = buildPitFrameGroup(3.2, 5.8, 0.22, pitBoxMarkMat);
    pitBoxFrame.position.set(boxPos.x, boxPos.y + 0.024, boxPos.z);
    pitBoxFrame.rotation.order = 'YXZ';
    pitBoxFrame.rotation.set(slopeX, rotY, 0);
    group.add(pitBoxFrame);
    pitBoxes.push({ p: bayP, x: boxPos.x, y: boxPos.y, z: boxPos.z, yaw: rotY, slopeX });

    // Contiguous Compact Garage Bay Frontage (open directly onto the pit apron, zero barrier blocking)
    const gPos = pt.clone().addScaledVector(rt, pitSide * 26.96);
    bayDummy.position.set(gPos.x, gPos.y, gPos.z);
    bayDummy.rotation.order = 'YXZ';
    bayDummy.rotation.set(slopeX, rotY, 0);
    bayDummy.scale.set(1, 1, 1);
    bayDummy.updateMatrix();
    bayParentMat.copy(bayDummy.matrix);

    bayChildMat.makeTranslation(0, 1.04, 0).premultiply(bayParentMat);
    bayDoorInst.setMatrixAt(b, bayChildMat);

    const accentMat = new THREE.MeshStandardMaterial({
      color: garageAccentColors[b % garageAccentColors.length],
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.0,
    });
    const fascia = new THREE.Mesh(bayFasciaGeo, accentMat);
    bayChildMat.makeTranslation(-pitSide * 0.02, 2.42, 0).premultiply(bayParentMat);
    fascia.applyMatrix4(bayChildMat);
    bayFasciaMaterials.push(accentMat);
    disposables.push(accentMat);
    group.add(fascia);

    if (b < 9) {
      bayChildMat.makeTranslation(0, 1.43, -bayWidthM * 0.5).premultiply(bayParentMat);
      baySeamInst.setMatrixAt(b, bayChildMat);
    }
  }
  bayDoorInst.instanceMatrix.needsUpdate = true;
  baySeamInst.instanceMatrix.needsUpdate = true;
  bayDoorInst.computeBoundingSphere();
  baySeamInst.computeBoundingSphere();
  group.add(bayDoorInst, baySeamInst);

  // Highlighted Active Player Pit Box Elevated Floating Wide Marker + Pit Wall Stop Board (updated cleanly per selected team/bodywork color)
  const activePitTargetMat = new THREE.MeshStandardMaterial({
    color: 0xdc1e28,
    emissive: 0xdc1e28,
    emissiveIntensity: 0.45,
    roughness: 0.34,
    metalness: 0.12,
  });
  const activePitSignMat = new THREE.MeshStandardMaterial({
    color: 0xdc1e28,
    emissive: 0xdc1e28,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const activePitChevronInsetMat = new THREE.MeshStandardMaterial({
    color: 0x8f1219,
    emissive: 0x8f1219,
    emissiveIntensity: 0.24,
    roughness: 0.38,
    metalness: 0.1,
  });

  const pitBeaconCanvas = document.createElement('canvas');
  pitBeaconCanvas.width = 512;
  pitBeaconCanvas.height = 96;
  const pbCtx = pitBeaconCanvas.getContext('2d');
  const pitBeaconTex = new THREE.CanvasTexture(pitBeaconCanvas);
  pitBeaconTex.colorSpace = THREE.SRGBColorSpace;
  pitBeaconTex.anisotropy = maxAnisotropy;

  const _pitBannerColor = new THREE.Color();
  const renderPitBeaconTexture = (bgHex: string) => {
    if (!pbCtx) return;
    _pitBannerColor.set(bgHex);
    const linearLum =
      0.2126 * _pitBannerColor.r + 0.7152 * _pitBannerColor.g + 0.0722 * _pitBannerColor.b;
    const isLightBg = linearLum > 0.36;

    pbCtx.fillStyle = `#${_pitBannerColor.getHexString()}`;
    pbCtx.fillRect(0, 0, 512, 96);

    // Subtle crisp diagonal hazard/speed chevrons flanking the central "PIT BOX" readout
    pbCtx.fillStyle = isLightBg ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.18)';
    for (const sx of [26, 52, 78, 404, 430, 456]) {
      pbCtx.beginPath();
      pbCtx.moveTo(sx, 14);
      pbCtx.lineTo(sx + 16, 14);
      pbCtx.lineTo(sx + 6, 82);
      pbCtx.lineTo(sx - 10, 82);
      pbCtx.closePath();
      pbCtx.fill();
    }

    pbCtx.strokeStyle = isLightBg ? 'rgba(15, 23, 42, 0.42)' : 'rgba(255, 255, 255, 0.48)';
    pbCtx.lineWidth = 3;
    pbCtx.strokeRect(4, 4, 504, 88);

    pbCtx.font = '900 54px "Chakra Petch", sans-serif';
    pbCtx.textAlign = 'center';
    pbCtx.textBaseline = 'middle';
    if (!isLightBg) {
      pbCtx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      pbCtx.fillText('PIT BOX', 258, 52);
    }
    pbCtx.fillStyle = isLightBg ? '#0f172a' : '#ffffff';
    pbCtx.fillText('PIT BOX', 256, 50);
    pitBeaconTex.needsUpdate = true;
  };
  renderPitBeaconTexture(garageAccentColors[0] || '#DC1E28');

  const pitBeaconFaceMat = new THREE.MeshStandardMaterial({
    map: pitBeaconTex,
    emissiveMap: pitBeaconTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.36,
    roughness: 0.36,
  });

  const activePitTargetGroup = new THREE.Group();

  // Wide elevated floating 3D marker centered safely above car height (y = 2.65m hovering +/- 0.14m)
  const floatingPitBeaconBaseY = 2.65;
  const floatingPitBeaconGroup = new THREE.Group();
  floatingPitBeaconGroup.position.set(0, floatingPitBeaconBaseY, 0);

  const beaconCoreGeo = new THREE.BoxGeometry(4.04, 0.56, 0.24);
  const beaconRailGeo = new THREE.BoxGeometry(4.24, 0.09, 0.30);
  const beaconEndCapGeo = new THREE.BoxGeometry(0.14, 0.74, 0.32);
  const beaconWingGeo = new THREE.BoxGeometry(0.44, 0.14, 0.22);
  const beaconFaceGeo = new THREE.PlaneGeometry(3.84, 0.46);

  const beaconCore = new THREE.Mesh(beaconCoreGeo, activePitTargetMat);
  const beaconTopRail = new THREE.Mesh(beaconRailGeo, activePitTargetMat);
  beaconTopRail.position.set(0, 0.30, 0);
  const beaconBotRail = new THREE.Mesh(beaconRailGeo, activePitTargetMat);
  beaconBotRail.position.set(0, -0.30, 0);
  const beaconCapL = new THREE.Mesh(beaconEndCapGeo, activePitTargetMat);
  beaconCapL.position.set(-2.08, 0, 0);
  const beaconCapR = new THREE.Mesh(beaconEndCapGeo, activePitTargetMat);
  beaconCapR.position.set(2.08, 0, 0);

  const beaconWingL = new THREE.Mesh(beaconWingGeo, activePitTargetMat);
  beaconWingL.position.set(-2.36, 0.04, 0);
  beaconWingL.rotation.z = -0.38;
  const beaconWingR = new THREE.Mesh(beaconWingGeo, activePitTargetMat);
  beaconWingR.position.set(2.36, 0.04, 0);
  beaconWingR.rotation.z = 0.38;

  const beaconFaceFront = new THREE.Mesh(beaconFaceGeo, pitBeaconFaceMat);
  beaconFaceFront.position.set(0, 0, 0.125);
  const beaconFaceBack = new THREE.Mesh(beaconFaceGeo, pitBeaconFaceMat);
  beaconFaceBack.position.set(0, 0, -0.125);
  beaconFaceBack.rotation.y = Math.PI;

  // Wide 3D beveled downward chevron pointer suspended cleanly beneath the floating bar
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, -0.38);
  chevronShape.lineTo(1.12, 0.24);
  chevronShape.lineTo(0.74, 0.24);
  chevronShape.lineTo(0, -0.12);
  chevronShape.lineTo(-0.74, 0.24);
  chevronShape.lineTo(-1.12, 0.24);
  chevronShape.closePath();
  const beaconChevronGeo = new THREE.ExtrudeGeometry(chevronShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  beaconChevronGeo.translate(0, 0, -0.09);
  const beaconChevron = new THREE.Mesh(beaconChevronGeo, activePitTargetMat);
  beaconChevron.position.set(0, -0.62, 0);

  const beaconChevronCore = new THREE.Mesh(beaconChevronGeo, activePitChevronInsetMat);
  beaconChevronCore.position.set(0, -0.58, 0);
  beaconChevronCore.scale.set(0.56, 0.56, 1.12);

  floatingPitBeaconGroup.add(
    beaconCore,
    beaconTopRail,
    beaconBotRail,
    beaconCapL,
    beaconCapR,
    beaconWingL,
    beaconWingR,
    beaconFaceFront,
    beaconFaceBack,
    beaconChevron,
    beaconChevronCore
  );
  activePitTargetGroup.add(floatingPitBeaconGroup);

  const pitSignPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6);
  const pitSignBoardGeo = new THREE.BoxGeometry(0.18, 0.75, 1.35);
  const pitSignPole = new THREE.Mesh(pitSignPoleGeo, garageSeamMat);
  pitSignPole.position.set(-pitSide * 8.75, 0.75, 0);
  const pitSignBoard = new THREE.Mesh(pitSignBoardGeo, activePitSignMat);
  pitSignBoard.position.set(-pitSide * 8.75, 1.6, 0);
  activePitTargetGroup.add(pitSignPole, pitSignBoard);
  group.add(activePitTargetGroup);
  disposables.push(
    activePitTargetMat,
    activePitSignMat,
    activePitChevronInsetMat,
    pitBeaconTex,
    pitBeaconFaceMat,
    beaconCoreGeo,
    beaconRailGeo,
    beaconEndCapGeo,
    beaconWingGeo,
    beaconFaceGeo,
    beaconChevronGeo,
    pitSignPoleGeo,
    pitSignBoardGeo
  );

  const _pitColorTmp = new THREE.Color();
  const _pitInsetColorTmp = new THREE.Color();
  const setActivePitTeam = (teamIndex: number, teamColorHex?: string) => {
    const safeIdx = ((teamIndex % pitBoxes.length) + pitBoxes.length) % pitBoxes.length;
    const box = pitBoxes[safeIdx];
    activePitTargetGroup.position.set(box.x, box.y, box.z);
    activePitTargetGroup.rotation.order = 'YXZ';
    activePitTargetGroup.rotation.set(box.slopeX, box.yaw, 0);
    const resolvedColor = teamColorHex || garageAccentColors[safeIdx] || '#DC1E28';
    _pitColorTmp.set(resolvedColor);
    activePitTargetMat.color.copy(_pitColorTmp);
    activePitTargetMat.emissive.copy(_pitColorTmp);
    _pitInsetColorTmp.copy(_pitColorTmp).multiplyScalar(0.62);
    activePitChevronInsetMat.color.copy(_pitInsetColorTmp);
    activePitChevronInsetMat.emissive.copy(_pitInsetColorTmp);
    activePitSignMat.color.copy(_pitColorTmp);
    activePitSignMat.emissive.copy(_pitColorTmp);
    renderPitBeaconTexture(resolvedColor);
    for (let i = 0; i < bayFasciaMaterials.length; i++) {
      bayFasciaMaterials[i].color.set(
        i === safeIdx ? resolvedColor : garageAccentColors[i % garageAccentColors.length]
      );
    }
  };
  setActivePitTeam(0, garageAccentColors[0]);

  // 8. Spline-Aligned Runoff Traps (Sand #C8B382 for parkland, Dark Urban Asphalt #3B4452 for street, Deep Slate Tarmac + USA Stripes for Austin, Airfield Tarmac #374151 for Silverstone) & Curb-Styled Outer Corner Walls
  const isUsa = def.curbScheme === 'usa';
  const isSilverstone = def.curbScheme === 'silverstone';
  const gravelMat = isSingapore
    ? new THREE.MeshLambertMaterial({
        color: 0x3b4452,
        emissive: 0x26303d,
        emissiveIntensity: 0.44,
        flatShading: true,
      })
    : new THREE.MeshStandardMaterial({
        color: isUrban ? 0x3b4452 : isUsa ? 0x263448 : isSilverstone ? 0x374151 : isDesert ? 0xc2a270 : 0xc8b382,
        ...(isDesert
          ? { emissive: 0x453724, emissiveIntensity: 0.44 }
          : isNightLit
            ? { emissive: 0x242c38, emissiveIntensity: 0.40 }
            : {}),
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.0,
        flatShading: true,
      });
  const doubleCurbTex = createDoubleCurbTexture(maxAnisotropy, def.curbScheme);
  const cornerCurbWallMat = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi
    ? new THREE.MeshLambertMaterial({
        map: doubleCurbTex,
        ...(isNightLit
          ? {
              emissive: 0xffffff,
              emissiveMap: doubleCurbTex,
              emissiveIntensity: 0.48,
            }
          : {}),
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        map: doubleCurbTex,
        ...(isNightLit
          ? {
              emissive: 0xffffff,
              emissiveMap: doubleCurbTex,
              emissiveIntensity: 0.44,
            }
          : {}),
        roughness: 0.88,
        metalness: 0.0,
        envMapIntensity: 0.0,
        side: THREE.DoubleSide,
      });
  const cornerPlinthMat = new THREE.MeshLambertMaterial({
    color: 0x334155,
    ...(isNightLit ? { emissive: 0x1e2633, emissiveIntensity: 0.34 } : {}),
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const cornerCapMat = new THREE.MeshLambertMaterial({
    color: 0x1e293b,
    ...(isNightLit ? { emissive: 0x18212f, emissiveIntensity: 0.32 } : {}),
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const usaBorderMat = isUsa
    ? new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.0,
        flatShading: true,
      })
    : null;
  if (usaBorderMat) {
    disposables.push(usaBorderMat);
  }
  disposables.push(gravelMat, doubleCurbTex, cornerCurbWallMat, cornerPlinthMat, cornerCapMat);

  // Curved runoff ribbons tucked inside corner runoffs (omitted on Paul Ricard & Abu Dhabi where sky-blue paved runoff fills all space to outer walls with zero sand)
  const runoffInnerGap = isUrban ? halfWidth + 1.15 : isUsa ? halfWidth + 1.45 : isSilverstone ? halfWidth + 1.35 : halfWidth + 3.2;
  const runoffWallGap = isUrban ? 0.35 : isUsa ? 1.55 : isSilverstone ? 1.15 : 1.8;
  if (!isPaulRicard && !isAbuDhabi) {
    if (isSingapore) {
      const gravelGeo = buildRibbonGeometry(
        (s) => {
          const cz = cornerRunoffZones.find((z) => s.t >= z.tStart && s.t <= z.tEnd);
          if (!cz) return runoffInnerGap;
          return cz.side < 0 ? getLeftWallOffset(s.t, toPitParam(s.t)) + runoffWallGap : runoffInnerGap;
        },
        (s) => {
          const cz = cornerRunoffZones.find((z) => s.t >= z.tStart && s.t <= z.tEnd);
          if (!cz) return runoffInnerGap;
          return cz.side < 0 ? -runoffInnerGap : getRightWallOffset(toPitParam(s.t), s.t) - runoffWallGap;
        },
        -0.02,
        14,
        (s) => cornerRunoffZones.some((z) => s.t >= z.tStart && s.t <= z.tEnd)
      );
      const gravelMesh = new THREE.Mesh(gravelGeo, gravelMat);
      gravelMesh.receiveShadow = enableShadows;
      group.add(gravelMesh);
      disposables.push(gravelGeo);
    } else {
      for (const cz of cornerRunoffZones) {
        const gravelGeo = buildRibbonGeometry(
          (s) => (cz.side < 0 ? getLeftWallOffset(s.t, toPitParam(s.t)) + runoffWallGap : runoffInnerGap),
          (s) => (cz.side < 0 ? -runoffInnerGap : getRightWallOffset(toPitParam(s.t), s.t) - runoffWallGap),
          -0.02,
          14,
          (s) => s.t >= cz.tStart && s.t <= cz.tEnd
        );
        const gravelMesh = new THREE.Mesh(gravelGeo, gravelMat);
        gravelMesh.receiveShadow = enableShadows;
        group.add(gravelMesh);
        disposables.push(gravelGeo);

        if (isUsa && usaBorderMat) {
          const usaBorderGeo = buildRibbonGeometry(
            (s) =>
              cz.side < 0
                ? getLeftWallOffset(s.t, toPitParam(s.t)) + 0.35
                : getRightWallOffset(toPitParam(s.t), s.t) - runoffWallGap,
            (s) =>
              cz.side < 0
                ? getLeftWallOffset(s.t, toPitParam(s.t)) + runoffWallGap
                : getRightWallOffset(toPitParam(s.t), s.t) - 0.35,
            -0.012,
            6.6,
            (s) => s.t >= cz.tStart && s.t <= cz.tEnd
          );
          const usaBorderMesh = new THREE.Mesh(usaBorderGeo, usaBorderMat);
          usaBorderMesh.receiveShadow = enableShadows;
          group.add(usaBorderMesh);
          disposables.push(usaBorderGeo);
        }
      }
    }
  }

  // Rebuilt outer corner protection barriers at critical impact zones, aligned to WALL_SUBDIV nodes
  // with a clean light-gray FIA modular finish, concrete plinth, and slate coping rail.
  const cwFacePos: number[] = [];
  const cwFaceUvs: number[] = [];
  const cwFaceIdx: number[] = [];
  const cwPlinthPos: number[] = [];
  const cwPlinthIdx: number[] = [];
  const cwCapPos: number[] = [];
  const cwCapIdx: number[] = [];

  const pushSolidTier = (
    posArr: number[],
    idxArr: number[],
    sideSign: -1 | 1,
    p0: THREE.Vector3,
    n0: THREE.Vector3,
    p1: THREE.Vector3,
    n1: THREE.Vector3,
    latInBot: number,
    latInTop: number,
    latOutBot: number,
    latOutTop: number,
    yBot: number,
    yTop: number,
    capStart: boolean,
    capEnd: boolean
  ) => {
    const f0b = p0.clone().addScaledVector(n0, latInBot);
    const f0t = p0.clone().addScaledVector(n0, latInTop);
    const b0t = p0.clone().addScaledVector(n0, latOutTop);
    const b0b = p0.clone().addScaledVector(n0, latOutBot);
    const f1b = p1.clone().addScaledVector(n1, latInBot);
    const f1t = p1.clone().addScaledVector(n1, latInTop);
    const b1t = p1.clone().addScaledVector(n1, latOutTop);
    const b1b = p1.clone().addScaledVector(n1, latOutBot);

    const b = posArr.length / 3;
    posArr.push(
      f0b.x, f0b.y + yBot, f0b.z, // 0
      f0t.x, f0t.y + yTop, f0t.z, // 1
      b0t.x, b0t.y + yTop, b0t.z, // 2
      b0b.x, b0b.y + yBot, b0b.z, // 3
      f1b.x, f1b.y + yBot, f1b.z, // 4
      f1t.x, f1t.y + yTop, f1t.z, // 5
      b1t.x, b1t.y + yTop, b1t.z, // 6
      b1b.x, b1b.y + yBot, b1b.z  // 7
    );
    if (sideSign < 0) {
      idxArr.push(
        b + 0, b + 4, b + 1, b + 1, b + 4, b + 5,
        b + 1, b + 5, b + 2, b + 2, b + 5, b + 6,
        b + 2, b + 6, b + 3, b + 3, b + 6, b + 7
      );
      if (capStart) idxArr.push(b + 0, b + 1, b + 2, b + 0, b + 2, b + 3);
      if (capEnd) idxArr.push(b + 4, b + 6, b + 5, b + 4, b + 7, b + 6);
    } else {
      idxArr.push(
        b + 0, b + 1, b + 4, b + 1, b + 5, b + 4,
        b + 1, b + 2, b + 5, b + 2, b + 6, b + 5,
        b + 2, b + 3, b + 6, b + 3, b + 7, b + 6
      );
      if (capStart) idxArr.push(b + 0, b + 2, b + 1, b + 0, b + 3, b + 2);
      if (capEnd) idxArr.push(b + 4, b + 5, b + 6, b + 4, b + 6, b + 7);
    }
  };

  for (const cz of outerCornerZones) {
    const nodes = cz.side < 0 ? leftWallBuilt.nodes : rightWallBuilt.nodes;
    const inward = cz.side < 0 ? 1 : -1;
    const outward = -inward;
    let vAccum = 0;

    for (let i = cz.iStart; i < cz.iEnd; i++) {
      const iNext = (i + 1) % WALL_SUBDIV;
      const p0 = nodes[i].pos;
      const p1 = nodes[iNext].pos;
      const n0 = nodes[i].normal;
      const n1 = nodes[iNext].normal;
      const segLen = p0.distanceTo(p1);
      const v0 = vAccum;
      const v1 = vAccum + segLen / 6.6;
      vAccum = v1;

      const capStart = i === cz.iStart;
      const capEnd = i === cz.iEnd - 1;

      // 1. Anchored concrete base plinth (sits flush into shoulder/sand edge)
      pushSolidTier(
        cwPlinthPos,
        cwPlinthIdx,
        cz.side,
        p0,
        n0,
        p1,
        n1,
        inward * 0.07,
        inward * 0.04,
        outward * 0.56,
        outward * 0.54,
        hasBankedSections ? -0.68 : -0.36,
        0.22,
        capStart,
        capEnd
      );

      // 2. Curb-patterned chamfered barrier wall body (UV-mapped with red/white curbTex along arc length)
      const f0b = p0.clone().addScaledVector(n0, 0.0);
      const f0t = p0.clone().addScaledVector(n0, outward * 0.06);
      const b0t = p0.clone().addScaledVector(n0, outward * 0.48);
      const b0b = p0.clone().addScaledVector(n0, outward * 0.52);
      const f1b = p1.clone().addScaledVector(n1, 0.0);
      const f1t = p1.clone().addScaledVector(n1, outward * 0.06);
      const b1t = p1.clone().addScaledVector(n1, outward * 0.48);
      const b1b = p1.clone().addScaledVector(n1, outward * 0.52);

      const cb = cwFacePos.length / 3;
      cwFacePos.push(
        f0b.x, f0b.y + 0.22, f0b.z, // 0
        f0t.x, f0t.y + 1.14, f0t.z, // 1
        b0t.x, b0t.y + 1.14, b0t.z, // 2
        b0b.x, b0b.y + 0.22, b0b.z, // 3
        f1b.x, f1b.y + 0.22, f1b.z, // 4
        f1t.x, f1t.y + 1.14, f1t.z, // 5
        b1t.x, b1t.y + 1.14, b1t.z, // 6
        b1b.x, b1b.y + 0.22, b1b.z  // 7
      );
      cwFaceUvs.push(
        0.06, v0,
        0.72, v0,
        0.96, v0,
        0.16, v0,
        0.06, v1,
        0.72, v1,
        0.96, v1,
        0.16, v1
      );
      if (cz.side < 0) {
        cwFaceIdx.push(
          cb + 0, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5,
          cb + 1, cb + 5, cb + 2, cb + 2, cb + 5, cb + 6,
          cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7
        );
        if (capStart) cwFaceIdx.push(cb + 0, cb + 1, cb + 2, cb + 0, cb + 2, cb + 3);
        if (capEnd) cwFaceIdx.push(cb + 4, cb + 6, cb + 5, cb + 4, cb + 7, cb + 6);
      } else {
        cwFaceIdx.push(
          cb + 0, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4,
          cb + 1, cb + 2, cb + 5, cb + 2, cb + 6, cb + 5,
          cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6
        );
        if (capStart) cwFaceIdx.push(cb + 0, cb + 2, cb + 1, cb + 0, cb + 3, cb + 2);
        if (capEnd) cwFaceIdx.push(cb + 4, cb + 5, cb + 6, cb + 4, cb + 6, cb + 7);
      }

      // 3. Dark top coping cap rail
      pushSolidTier(
        cwCapPos,
        cwCapIdx,
        cz.side,
        p0,
        n0,
        p1,
        n1,
        outward * 0.03,
        outward * 0.05,
        outward * 0.51,
        outward * 0.50,
        1.14,
        1.27,
        capStart,
        capEnd
      );
    }
  }

  const cornerPlinthGeo = new THREE.BufferGeometry();
  cornerPlinthGeo.setAttribute('position', new THREE.Float32BufferAttribute(cwPlinthPos, 3));
  cornerPlinthGeo.setIndex(cwPlinthIdx);
  cornerPlinthGeo.computeVertexNormals();
  const cornerPlinthMesh = new THREE.Mesh(cornerPlinthGeo, cornerPlinthMat);
  cornerPlinthMesh.receiveShadow = enableShadows;

  const cornerCurbWallGeo = new THREE.BufferGeometry();
  cornerCurbWallGeo.setAttribute('position', new THREE.Float32BufferAttribute(cwFacePos, 3));
  cornerCurbWallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cwFaceUvs, 2));
  cornerCurbWallGeo.setIndex(cwFaceIdx);
  cornerCurbWallGeo.computeVertexNormals();
  const cornerCurbWallMesh = new THREE.Mesh(cornerCurbWallGeo, cornerCurbWallMat);
  cornerCurbWallMesh.castShadow =
    !isMobileTrackPerf &&
    !isSingapore &&
    !isPaulRicard &&
    !isPortimao &&
    !isIstanbul &&
    !isAbuDhabi &&
    enableShadows;
  cornerCurbWallMesh.receiveShadow = enableShadows;

  const cornerCapGeo = new THREE.BufferGeometry();
  cornerCapGeo.setAttribute('position', new THREE.Float32BufferAttribute(cwCapPos, 3));
  cornerCapGeo.setIndex(cwCapIdx);
  cornerCapGeo.computeVertexNormals();
  const cornerCapMesh = new THREE.Mesh(cornerCapGeo, cornerCapMat);
  cornerCapMesh.castShadow =
    !isMobileTrackPerf &&
    !isSingapore &&
    !isPaulRicard &&
    !isPortimao &&
    !isIstanbul &&
    !isAbuDhabi &&
    enableShadows;
  cornerCapMesh.receiveShadow = enableShadows;

  group.add(cornerPlinthMesh, cornerCurbWallMesh, cornerCapMesh);
  disposables.push(cornerPlinthGeo, cornerCurbWallGeo, cornerCapGeo);

  // 9. Upgraded Start/Finish Lights Gantry Bridge ("BOTEX") + Second Overhead Bridge ("Pinetti")
  const gantrySteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.35,
    roughness: 0.58,
    envMapIntensity: 0.12,
  });
  const gantryTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4d4,
    metalness: 0.15,
    roughness: 0.78,
    envMapIntensity: 0.0,
  });
  const gantryPlinthMat = new THREE.MeshLambertMaterial({
    color: 0x475569,
    flatShading: true,
  });
  const gLatA = PIT_WALL_MID;
  const gLatB = -pitSide * (halfWidth + 2.3);
  const gLeftLat = Math.min(gLatA, gLatB);
  const gRightLat = Math.max(gLatA, gLatB);
  const gSpan = gRightLat - gLeftLat + 1.4;
  const gMidX = (gLeftLat + gRightLat) * 0.5;
  const isShanghai = def.id === 'shanghai';
  const gantryBrand: SponsorBrand = isShanghai ? 'lemobo' : circuitSponsorCfg.startGantry;
  const bridge2Brand: SponsorBrand = circuitSponsorCfg.secondBridge;
  const gantryBeamH = isShanghai ? 2.65 : 1.85;
  const gantryBannerH = isShanghai ? 2.48 : 1.72;
  const gantryBeamY = isShanghai ? 9.85 : 7.55;
  const gantryPillarH = isShanghai ? 11.6 : 8.2;
  const gantryPillarY = isShanghai ? 6.1 : 4.4;
  const gantryPillarW = isShanghai ? 1.38 : 0.75;
  const gantryPillarD = isShanghai ? 1.85 : 0.95;

  const gBannerW = gSpan - 0.12;
  const gRepeats = isShanghai
    ? Math.max(2, Math.round(gBannerW / (gantryBannerH * 4.5)))
    : Math.max(2, Math.round(gBannerW / (1.72 * 4.9)));
  const gCanvasW = Math.min(2560, Math.max(1024, Math.round(128 * (gBannerW / gantryBannerH))));

  const bridge2Sample = samples[Math.floor(def.secondBridgeT * SAMPLE_COUNT) % SAMPLE_COUNT];
  const b2Left = getLeftWallOffset(bridge2Sample.t, toPitParam(bridge2Sample.t)) - 1.15;
  const b2Right = getRightWallOffset(toPitParam(bridge2Sample.t), bridge2Sample.t) + 1.15;
  const b2Span = b2Right - b2Left + 1.4;
  const b2MidX = (b2Left + b2Right) * 0.5;
  const b2BannerW = b2Span - 0.12;
  const b2Repeats = Math.max(2, Math.round(b2BannerW / (1.78 * 4.9)));
  const b2CanvasW = Math.min(2560, Math.max(1024, Math.round(128 * (b2BannerW / 1.78))));

  const gantryBotexTex = createSponsorTexture(gantryBrand, maxAnisotropy, gCanvasW, 128, gRepeats);
  const gantryBotexMat = new THREE.MeshStandardMaterial({
    map: gantryBotexTex,
    ...(isNightLit
      ? {
          emissive: 0xffffff,
          emissiveMap: gantryBotexTex,
          emissiveIntensity: 0.50,
        }
      : {}),
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.05,
  });
  const gantryPinettiTex = createSponsorTexture(bridge2Brand, maxAnisotropy, b2CanvasW, 128, b2Repeats);
  const gantryPinettiMat = new THREE.MeshStandardMaterial({
    map: gantryPinettiTex,
    ...(isNightLit
      ? {
          emissive: 0xffffff,
          emissiveMap: gantryPinettiTex,
          emissiveIntensity: 0.50,
        }
      : {}),
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.0,
  });
  disposables.push(
    gantrySteelMat,
    gantryTrimMat,
    gantryPlinthMat,
    gantryBotexTex,
    gantryBotexMat,
    gantryPinettiTex,
    gantryPinettiMat
  );

  const gantryGroup = new THREE.Group();
  const gantrySample = samples[2];
  const gantryYaw = Math.atan2(-gantrySample.tangent.x, -gantrySample.tangent.z);
  gantryGroup.position.set(gantrySample.point.x, gantrySample.point.y, gantrySample.point.z);
  gantryGroup.rotation.y = gantryYaw;

  const plinthGeo = new THREE.BoxGeometry(isShanghai ? 2.1 : 1.15, isShanghai ? 1.35 : 0.9, isShanghai ? 2.45 : 1.35);
  const pillarGeo = new THREE.BoxGeometry(gantryPillarW, gantryPillarH, gantryPillarD);
  const b2PlinthGeo = new THREE.BoxGeometry(1.15, 0.9, 1.35);
  const b2PillarGeo = new THREE.BoxGeometry(0.75, 8.2, 0.95);
  const braceGeo = new THREE.BoxGeometry(isShanghai ? 0.56 : 0.32, isShanghai ? 3.3 : 2.2, isShanghai ? 0.62 : 0.36);
  const beamGeo = new THREE.BoxGeometry(gSpan + (isShanghai ? 0.8 : 0), gantryBeamH, isShanghai ? 2.15 : 1.35);
  const deckTrimGeo = new THREE.BoxGeometry(gSpan + (isShanghai ? 1.4 : 0.3), isShanghai ? 0.28 : 0.16, isShanghai ? 2.42 : 1.55);
  const bannerFaceGeo = new THREE.PlaneGeometry(gBannerW, gantryBannerH);
  const lightPodGeo = new THREE.BoxGeometry(8.2, 0.92, 1.05);
  const bezelGeo = new THREE.RingGeometry(0.32, 0.40, 14);
  const bulbGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12);
  bulbGeo.rotateX(Math.PI / 2);

  for (const xPos of [gLeftLat, gRightLat]) {
    const plinth = new THREE.Mesh(plinthGeo, gantryPlinthMat);
    plinth.position.set(xPos, isShanghai ? 0.62 : 0.4, 0);
    const pillar = new THREE.Mesh(pillarGeo, gantrySteelMat);
    pillar.position.set(xPos, gantryPillarY, 0);
    const brace = new THREE.Mesh(braceGeo, gantrySteelMat);
    const sign = xPos < 0 ? 1 : -1;
    brace.position.set(xPos + sign * (isShanghai ? 1.45 : 0.9), isShanghai ? 8.15 : 6.2, 0);
    brace.rotation.z = sign * -0.78;
    gantryGroup.add(plinth, pillar, brace);
  }

  const beam = new THREE.Mesh(beamGeo, gantrySteelMat);
  beam.position.set(gMidX, gantryBeamY, 0);
  const topTrim = new THREE.Mesh(deckTrimGeo, gantryTrimMat);
  topTrim.position.set(gMidX, gantryBeamY + gantryBeamH * 0.5 + (isShanghai ? 0.14 : 0.07), 0);
  const botTrim = new THREE.Mesh(deckTrimGeo, gantryTrimMat);
  botTrim.position.set(gMidX, gantryBeamY - gantryBeamH * 0.5 - (isShanghai ? 0.14 : 0.07), 0);

  const bannerZOffset = isShanghai ? 1.09 : 0.69;
  const botexFront = new THREE.Mesh(bannerFaceGeo, gantryBotexMat);
  botexFront.position.set(gMidX, gantryBeamY, bannerZOffset);
  const botexBack = new THREE.Mesh(bannerFaceGeo, gantryBotexMat);
  botexBack.position.set(gMidX, gantryBeamY, -bannerZOffset);
  botexBack.rotation.y = Math.PI;

  if (isShanghai) {
    // Monumental Shanghai architectural crown arch, twin outer tower fins & suspended lights truss
    const shanghaiAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe2231a,
      roughness: 0.45,
      metalness: 0.15,
      envMapIntensity: 0.08,
    });
    const archSpanGeo = new THREE.BoxGeometry(gSpan * 0.72, 0.82, 1.35);
    const archSideGeo = new THREE.BoxGeometry(gSpan * 0.18, 0.68, 1.15);
    const towerCapGeo = new THREE.BoxGeometry(2.05, 1.65, 2.35);
    const dropStrutGeo = new THREE.BoxGeometry(0.42, 2.65, 0.52);
    const crownDeck = new THREE.Mesh(archSpanGeo, shanghaiAccentMat);
    crownDeck.position.set(gMidX, gantryBeamY + 2.35, 0);
    gantryGroup.add(crownDeck);
    for (const xPos of [gLeftLat, gRightLat]) {
      const cap = new THREE.Mesh(towerCapGeo, gantryTrimMat);
      cap.position.set(xPos, gantryPillarY + gantryPillarH * 0.5 + 0.55, 0);
      const sign = xPos < 0 ? 1 : -1;
      const slopeWing = new THREE.Mesh(archSideGeo, shanghaiAccentMat);
      slopeWing.position.set(xPos + sign * (gSpan * 0.095), gantryBeamY + 1.92, 0);
      slopeWing.rotation.z = sign * 0.34;
      gantryGroup.add(cap, slopeWing);
    }
    for (const sx of [-2.8, 2.8]) {
      const strut = new THREE.Mesh(dropStrutGeo, gantrySteelMat);
      strut.position.set(sx, 7.25, 0.12);
      gantryGroup.add(strut);
    }
    disposables.push(shanghaiAccentMat, archSpanGeo, archSideGeo, towerCapGeo, dropStrutGeo);
  }

  const lightPodY = isShanghai ? 6.0 : 5.82;
  const lightPod = new THREE.Mesh(lightPodGeo, gantrySteelMat);
  lightPod.position.set(0, lightPodY, 0.15);
  gantryGroup.add(beam, topTrim, botTrim, botexFront, botexBack, lightPod);

  const startLightsBulbs: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      emissive: 0x000000,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set((i - 2) * 1.4, lightPodY, 0.64);
    const bezel = new THREE.Mesh(bezelGeo, gantryTrimMat);
    bezel.position.set((i - 2) * 1.4, lightPodY, 0.74);
    gantryGroup.add(bulb, bezel);
    startLightsBulbs.push(bulbMat);
    disposables.push(bulbMat);
  }
  group.add(gantryGroup);
  disposables.push(plinthGeo, pillarGeo, b2PlinthGeo, b2PillarGeo, braceGeo, beamGeo, deckTrimGeo, bannerFaceGeo, lightPodGeo, bezelGeo, bulbGeo);

  // Second Overhead Circuit Bridge ("Pinetti")
  const bridge2Group = new THREE.Group();
  bridge2Group.position.set(bridge2Sample.point.x, bridge2Sample.point.y, bridge2Sample.point.z);
  bridge2Group.rotation.y = Math.atan2(-bridge2Sample.tangent.x, -bridge2Sample.tangent.z);

  const b2BeamGeo = new THREE.BoxGeometry(b2Span, 1.92, 1.45);
  const b2TrimGeo = new THREE.BoxGeometry(b2Span + 0.35, 0.16, 1.65);
  const b2BannerGeo = new THREE.PlaneGeometry(b2BannerW, 1.78);
  const b2BraceGeo = new THREE.BoxGeometry(0.32, 2.2, 0.36);
  disposables.push(b2BeamGeo, b2TrimGeo, b2BannerGeo, b2BraceGeo);

  for (const xPos of [b2Left, b2Right]) {
    const plinth = new THREE.Mesh(b2PlinthGeo, gantryPlinthMat);
    plinth.position.set(xPos, 0.4, 0);
    const pillar = new THREE.Mesh(b2PillarGeo, gantrySteelMat);
    pillar.position.set(xPos, 4.4, 0);
    const brace = new THREE.Mesh(b2BraceGeo, gantrySteelMat);
    const sign = xPos < 0 ? 1 : -1;
    brace.position.set(xPos + sign * 0.9, 6.2, 0);
    brace.rotation.z = sign * -0.78;
    bridge2Group.add(plinth, pillar, brace);
  }
  const b2Beam = new THREE.Mesh(b2BeamGeo, gantrySteelMat);
  b2Beam.position.set(b2MidX, 7.56, 0);
  const b2TopTrim = new THREE.Mesh(b2TrimGeo, gantryTrimMat);
  b2TopTrim.position.set(b2MidX, 8.58, 0);
  const b2BotTrim = new THREE.Mesh(b2TrimGeo, gantryTrimMat);
  b2BotTrim.position.set(b2MidX, 6.52, 0);
  const pinettiFront = new THREE.Mesh(b2BannerGeo, gantryPinettiMat);
  pinettiFront.position.set(b2MidX, 7.56, 0.74);
  const pinettiBack = new THREE.Mesh(b2BannerGeo, gantryPinettiMat);
  pinettiBack.position.set(b2MidX, 7.56, -0.74);
  pinettiBack.rotation.y = Math.PI;
  bridge2Group.add(b2Beam, b2TopTrim, b2BotTrim, pinettiFront, pinettiBack);
  group.add(bridge2Group);

  // 9b. Covered Illuminated Monaco Tunnel (concrete enclosure + architectural deck + instanced LED strips)
  if (def.tunnelSpan) {
    const [tTunStart, tTunEnd] = def.tunnelSpan;
    const TUN_STEPS = 56;
    const tunPos: number[] = [];
    const tunCols: number[] = [];
    const tunIdx: number[] = [];
    const tColTmp = new THREE.Color();

    const pushTunQuad = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      d: THREE.Vector3,
      hex: number
    ) => {
      const base = tunPos.length / 3;
      tunPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
      tColTmp.setHex(hex);
      for (let v = 0; v < 4; v++) tunCols.push(tColTmp.r, tColTmp.g, tColTmp.b);
      tunIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const tunSlices: Array<{
      pt: THREE.Vector3;
      right: THREE.Vector3;
      tang: THREE.Vector3;
      inL: number;
      outL: number;
      inR: number;
      outR: number;
    }> = [];

    for (let k = 0; k <= TUN_STEPS; k++) {
      const tVal = THREE.MathUtils.lerp(tTunStart, tTunEnd, k / TUN_STEPS);
      const pt = curve.getPointAt(tVal);
      const tang = curve.getTangentAt(tVal).normalize();
      const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const pVal = toPitParam(tVal);
      const lWall = getLeftWallOffset(tVal, pVal);
      const rWall = getRightWallOffset(pVal, tVal);
      tunSlices.push({
        pt,
        right: rt,
        tang,
        inL: lWall - 0.05,
        outL: lWall - 2.2,
        inR: rWall + 0.05,
        outR: rWall + 2.2,
      });
    }

    const ptAt = (sl: (typeof tunSlices)[number], lat: number, dy: number) =>
      new THREE.Vector3(
        sl.pt.x + sl.right.x * lat,
        sl.pt.y + dy,
        sl.pt.z + sl.right.z * lat
      );

    for (let k = 0; k < TUN_STEPS; k++) {
      const s0 = tunSlices[k];
      const s1 = tunSlices[k + 1];
      // Inner walls (dark architectural tunnel concrete #374151) & outer walls (#9ca3af Riviera terrace)
      pushTunQuad(ptAt(s0, s0.inL, -0.3), ptAt(s1, s1.inL, -0.3), ptAt(s1, s1.inL, 5.75), ptAt(s0, s0.inL, 5.75), 0x374151);
      pushTunQuad(ptAt(s1, s1.outL, -0.3), ptAt(s0, s0.outL, -0.3), ptAt(s0, s0.outL, 7.6), ptAt(s1, s1.outL, 7.6), 0x94a3b8);
      pushTunQuad(ptAt(s1, s1.inR, -0.3), ptAt(s0, s0.inR, -0.3), ptAt(s0, s0.inR, 5.75), ptAt(s1, s1.inR, 5.75), 0x374151);
      pushTunQuad(ptAt(s0, s0.outR, -0.3), ptAt(s1, s1.outR, -0.3), ptAt(s1, s1.outR, 7.6), ptAt(s0, s0.outR, 7.6), 0x94a3b8);

      // Tunnel Ceiling Slab (5.75m clear headroom — comfortably clears Chase camera 2.18m)
      pushTunQuad(ptAt(s0, s0.inL, 5.75), ptAt(s1, s1.inL, 5.75), ptAt(s1, s1.inR, 5.75), ptAt(s0, s0.inR, 5.75), 0x1f2937);
      // Exterior Upper Promenade Deck Roof & Parapet Edges
      pushTunQuad(ptAt(s1, s1.outL, 7.6), ptAt(s0, s0.outL, 7.6), ptAt(s0, s0.outR, 7.6), ptAt(s1, s1.outR, 7.6), 0xcbd5e1);
      pushTunQuad(ptAt(s0, s0.outL, 6.8), ptAt(s0, s0.outL - 0.6, 6.8), ptAt(s1, s1.outL - 0.6, 6.8), ptAt(s1, s1.outL, 6.8), 0x64748b);
    }

    // Entry & Exit Portal Arches (close wall cavities cleanly)
    const firstS = tunSlices[0];
    const lastS = tunSlices[TUN_STEPS];
    pushTunQuad(ptAt(firstS, firstS.outL, -0.3), ptAt(firstS, firstS.inL, -0.3), ptAt(firstS, firstS.inL, 5.75), ptAt(firstS, firstS.outL, 5.75), 0x475569);
    pushTunQuad(ptAt(firstS, firstS.inR, -0.3), ptAt(firstS, firstS.outR, -0.3), ptAt(firstS, firstS.outR, 5.75), ptAt(firstS, firstS.inR, 5.75), 0x475569);
    pushTunQuad(ptAt(firstS, firstS.outL, 5.75), ptAt(firstS, firstS.outR, 5.75), ptAt(firstS, firstS.outR, 7.6), ptAt(firstS, firstS.outL, 7.6), 0xdbe2ea);

    pushTunQuad(ptAt(lastS, lastS.inL, -0.3), ptAt(lastS, lastS.outL, -0.3), ptAt(lastS, lastS.outL, 5.75), ptAt(lastS, lastS.inL, 5.75), 0x475569);
    pushTunQuad(ptAt(lastS, lastS.outR, -0.3), ptAt(lastS, lastS.inR, -0.3), ptAt(lastS, lastS.inR, 5.75), ptAt(lastS, lastS.outR, 5.75), 0x475569);
    pushTunQuad(ptAt(lastS, lastS.outR, 5.75), ptAt(lastS, lastS.outL, 5.75), ptAt(lastS, lastS.outL, 7.6), ptAt(lastS, lastS.outR, 7.6), 0xdbe2ea);

    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.Float32BufferAttribute(tunPos, 3));
    tunnelGeo.setAttribute('color', new THREE.Float32BufferAttribute(tunCols, 3));
    tunnelGeo.setIndex(tunIdx);
    tunnelGeo.computeVertexNormals();

    const tunnelMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.0,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
    tunnelMesh.castShadow = !isMobileTrackPerf && enableShadows;
    tunnelMesh.receiveShadow = !isMobileTrackPerf && enableShadows;
    group.add(tunnelMesh);
    disposables.push(tunnelGeo, tunnelMat);

    // Instanced Warm Amber Tunnel Ceiling Light Bars + Side Guide Strips
    const lightCount = 22;
    const ceilLightGeo = new THREE.BoxGeometry(3.4, 0.14, 1.5);
    const ceilLightMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffc86b,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    const ceilLightInst = new THREE.InstancedMesh(ceilLightGeo, ceilLightMat, lightCount);
    const wallLightGeo = new THREE.BoxGeometry(0.14, 0.24, 1.8);
    const wallLightMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffa73b,
      emissiveIntensity: 1.15,
      roughness: 0.35,
    });
    const wallLightInst = new THREE.InstancedMesh(wallLightGeo, wallLightMat, lightCount * 2);
    const lDummy = new THREE.Object3D();
    lDummy.rotation.order = 'YXZ';

    for (let li = 0; li < lightCount; li++) {
      const frac = (li + 0.5) / lightCount;
      const tVal = THREE.MathUtils.lerp(tTunStart + 0.002, tTunEnd - 0.002, frac);
      const pt = curve.getPointAt(tVal);
      const tang = curve.getTangentAt(tVal).normalize();
      const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const yaw = Math.atan2(-tang.x, -tang.z);
      const pitchX = Math.asin(THREE.MathUtils.clamp(tang.y, -0.45, 0.45));

      lDummy.position.set(pt.x, pt.y + 5.62, pt.z);
      lDummy.rotation.set(pitchX, yaw, 0);
      lDummy.scale.set(1, 1, 1);
      lDummy.updateMatrix();
      ceilLightInst.setMatrixAt(li, lDummy.matrix);

      const pVal = toPitParam(tVal);
      const lLat = getLeftWallOffset(tVal, pVal) - 0.08;
      const rLat = getRightWallOffset(pVal, tVal) + 0.08;

      lDummy.position.set(pt.x + rt.x * lLat, pt.y + 2.55, pt.z + rt.z * lLat);
      lDummy.updateMatrix();
      wallLightInst.setMatrixAt(li * 2, lDummy.matrix);

      lDummy.position.set(pt.x + rt.x * rLat, pt.y + 2.55, pt.z + rt.z * rLat);
      lDummy.updateMatrix();
      wallLightInst.setMatrixAt(li * 2 + 1, lDummy.matrix);
    }
    ceilLightInst.instanceMatrix.needsUpdate = true;
    wallLightInst.instanceMatrix.needsUpdate = true;
    ceilLightInst.computeBoundingSphere();
    wallLightInst.computeBoundingSphere();
    group.add(ceilLightInst, wallLightInst);
    disposables.push(ceilLightGeo, ceilLightMat, wallLightGeo, wallLightMat);
  }

  // 9b2. Abu Dhabi Spacious White Subterranean Pit Exit Tunnel (10.6m wide, 5.75m tall, watertight 3-phase geometry) + Yas Hotel Canopy
  if (isAbuDhabi) {
    const adPos: number[] = [];
    const adCols: number[] = [];
    const adIdx: number[] = [];
    const adFloorPos: number[] = [];
    const adFloorUvs: number[] = [];
    const adFloorIdx: number[] = [];
    const adColTmp = new THREE.Color();

    const pushAdQuad = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      d: THREE.Vector3,
      hex: number
    ) => {
      const base = adPos.length / 3;
      adPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
      adColTmp.setHex(hex);
      for (let v = 0; v < 4; v++) adCols.push(adColTmp.r, adColTmp.g, adColTmp.b);
      adIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const sampleAdFrame = (pVal: number) => {
      const u = ((pVal % 1) + 1) % 1;
      const pt = curve.getPointAt(u);
      const tang = curve.getTangentAt(u).normalize();
      const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const prof = getAbuDhabiTunnelProfile(pVal);
      return { pVal, pt, tang, rt, ...prof };
    };

    const ptAd = (
      fr: { pt: THREE.Vector3; rt: THREE.Vector3 },
      lat: number,
      yAbsOffset: number
    ) =>
      new THREE.Vector3(
        fr.pt.x + fr.rt.x * lat,
        fr.pt.y + yAbsOffset,
        fr.pt.z + fr.rt.z * lat
      );

    // Find exact WALL_SUBDIV wall gap endpoints so Abu Dhabi tunnel retaining walls join leftWallBuilt & rightWallBuilt with ZERO cut/step
    let rwStopP = P_PIT_END;
    let rwResumeP = P_AD_TUN_DIVE_END;
    for (let i = 0; i < rightWallBuilt.nodes.length; i++) {
      const n0 = rightWallBuilt.nodes[i];
      const n1 = rightWallBuilt.nodes[(i + 1) % WALL_SUBDIV];
      if (n0.included && !n1.included && n0.p >= 0.032 && n0.p <= 0.046) {
        rwStopP = n1.p;
      }
      if (!n0.included && n1.included && n1.p >= 0.048 && n1.p <= 0.060) {
        rwResumeP = n1.p;
      }
    }
    let lwStopP = P_AD_TUN_UNDER_END;
    let lwResumeP = P_AD_TUN_CLIMB_END;
    for (let i = 0; i < leftWallBuilt.nodes.length; i++) {
      const n0 = leftWallBuilt.nodes[i];
      const n1 = leftWallBuilt.nodes[(i + 1) % WALL_SUBDIV];
      if (n0.included && !n1.included && n0.p >= 0.066 && n0.p <= 0.078) {
        lwStopP = n1.p;
      }
      if (!n0.included && n1.included && n1.p >= 0.082 && n1.p <= 0.094) {
        lwResumeP = n1.p;
      }
    }

    const makePhaseSlices = (pStart: number, pEnd: number, steps: number) => {
      const slices: ReturnType<typeof sampleAdFrame>[] = [];
      for (let i = 0; i <= steps; i++) {
        slices.push(sampleAdFrame(THREE.MathUtils.lerp(pStart, pEnd, i / steps)));
      }
      return slices;
    };

    const adExitResumeP = 85 / SAMPLE_COUNT;
    const adShoulderJoinP = 70 / SAMPLE_COUNT;
    const adGoreTipP = 76 / SAMPLE_COUNT;
    const phasePreSlices = makePhaseSlices(Math.min(rwStopP, P_PIT_END - 0.0012), P_PIT_END, 6);
    const phaseASlices = makePhaseSlices(P_PIT_END, P_AD_TUN_DIVE_END, 24);
    const phaseBSlices = makePhaseSlices(P_AD_TUN_DIVE_END, P_AD_TUN_UNDER_END, 36);
    const phaseCSlices = makePhaseSlices(P_AD_TUN_UNDER_END, P_AD_TUN_CLIMB_END, 24);
    const phaseDSlices = makePhaseSlices(P_AD_TUN_CLIMB_END, adExitResumeP, 28);

    let floorV = 0;
    const appendFloorAndMarkings = (slices: ReturnType<typeof sampleAdFrame>[], drawEdgeLines = true) => {
      for (let k = 0; k < slices.length - 1; k++) {
        const f0 = slices[k];
        const f1 = slices[k + 1];
        const segLen = f0.pt.distanceTo(f1.pt);
        const fl0 = ptAd(f0, f0.inLat, f0.yOff - 0.002);
        const fr0 = ptAd(f0, f0.outLat, f0.yOff - 0.002);
        const fl1 = ptAd(f1, f1.inLat, f1.yOff - 0.002);
        const fr1 = ptAd(f1, f1.outLat, f1.yOff - 0.002);
        const fb = adFloorPos.length / 3;
        adFloorPos.push(fl0.x, fl0.y, fl0.z, fr0.x, fr0.y, fr0.z, fl1.x, fl1.y, fl1.z, fr1.x, fr1.y, fr1.z);
        const v0 = floorV;
        const v1 = floorV + segLen / 14;
        floorV = v1;
        adFloorUvs.push(0, v0, 1, v0, 0, v1, 1, v1);
        adFloorIdx.push(fb, fb + 1, fb + 2, fb + 1, fb + 3, fb + 2);

        if (drawEdgeLines) {
          // Crisp white edge lines on tunnel/chute asphalt
          pushAdQuad(ptAd(f0, f0.inLat + 0.12, f0.yOff + 0.025), ptAd(f0, f0.inLat + 0.42, f0.yOff + 0.025), ptAd(f1, f1.inLat + 0.42, f1.yOff + 0.025), ptAd(f1, f1.inLat + 0.12, f1.yOff + 0.025), 0xffffff);
          pushAdQuad(ptAd(f0, f0.outLat - 0.42, f0.yOff + 0.025), ptAd(f0, f0.outLat - 0.12, f0.yOff + 0.025), ptAd(f1, f1.outLat - 0.12, f1.yOff + 0.025), ptAd(f1, f1.outLat - 0.42, f1.yOff + 0.025), 0xffffff);
        }
      }
    };

    appendFloorAndMarkings(phasePreSlices, false);
    appendFloorAndMarkings(phaseASlices, true);
    appendFloorAndMarkings(phaseBSlices, true);
    appendFloorAndMarkings(phaseCSlices, true);

    // Phase D asphalt: seamless merge floor starting flush at P_AD_TUN_CLIMB_END without overlapping blue runoff
    for (let k = 0; k < phaseDSlices.length - 1; k++) {
      const f0 = phaseDSlices[k];
      const f1 = phaseDSlices[k + 1];
      const segLen = f0.pt.distanceTo(f1.pt);
      const outR0 = f0.pVal >= adGoreTipP ? -halfWidth + 0.15 : f0.outLat;
      const outR1 = f1.pVal >= adGoreTipP ? -halfWidth + 0.15 : f1.outLat;
      const fl0 = ptAd(f0, f0.inLat, -0.002);
      const fr0 = ptAd(f0, outR0, -0.002);
      const fl1 = ptAd(f1, f1.inLat, -0.002);
      const fr1 = ptAd(f1, outR1, -0.002);
      const fb = adFloorPos.length / 3;
      adFloorPos.push(fl0.x, fl0.y, fl0.z, fr0.x, fr0.y, fr0.z, fl1.x, fl1.y, fl1.z, fr1.x, fr1.y, fr1.z);
      const v0 = floorV;
      const v1 = floorV + segLen / 14;
      floorV = v1;
      adFloorUvs.push(0, v0, 1, v0, 0, v1, 1, v1);
      adFloorIdx.push(fb, fb + 1, fb + 2, fb + 1, fb + 3, fb + 2);
    }

    // Dedicated post-climb sky-blue shoulders strictly outside pit-exit asphalt (zero asphalt intrusion)
    {
      const shPos: number[] = [];
      const shUvs: number[] = [];
      const shIdx: number[] = [];
      const addShoulderStrip = (
        slices: Array<{ pt: THREE.Vector3; rt: THREE.Vector3; left: number; right: number }>
      ) => {
        let vAcc = 0;
        for (let k = 0; k < slices.length - 1; k++) {
          const s0 = slices[k];
          const s1 = slices[k + 1];
          const segLen = s0.pt.distanceTo(s1.pt);
          const p0L = ptAd(s0, s0.left, -0.035);
          const p0R = ptAd(s0, s0.right, -0.035);
          const p1L = ptAd(s1, s1.left, -0.035);
          const p1R = ptAd(s1, s1.right, -0.035);
          const base = shPos.length / 3;
          shPos.push(p0L.x, p0L.y, p0L.z, p0R.x, p0R.y, p0R.z, p1L.x, p1L.y, p1L.z, p1R.x, p1R.y, p1R.z);
          const v0 = vAcc;
          const v1 = vAcc + segLen / 18;
          vAcc = v1;
          shUvs.push(0, v0, 1, v0, 0, v1, 1, v1);
          shIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      };

      // Left shoulder from tunnel mouth (0.087) to nonPitShoulderGeo resume (samples[85])
      const leftShSlices = phaseDSlices.map((f, idx) => {
        const isLast = idx === phaseDSlices.length - 1;
        const pNorm = ((f.pVal % 1) + 1) % 1;
        const pt = isLast ? samples[85].point : f.pt;
        const rt = isLast ? samples[85].right : f.rt;
        const wallLim = getLeftWallOffset(isLast ? samples[85].t : pNorm, f.pVal) - 0.35;
        return {
          pt,
          rt,
          left: wallLim,
          right: isLast ? -halfWidth : f.inLat + 0.05,
        };
      });
      addShoulderStrip(leftShSlices);

      // Right gore wedge (0.087..0.0875 behind retaining wall, then 0.0875..0.095 narrowing to V-tip)
      const fClimbEnd = sampleAdFrame(P_AD_TUN_CLIMB_END);
      const fJoin = sampleAdFrame(adShoulderJoinP);
      addShoulderStrip([
        { pt: fClimbEnd.pt, rt: fClimbEnd.rt, left: fClimbEnd.outLat - 0.05, right: -14.35 },
        { pt: samples[70].point, rt: samples[70].right, left: fJoin.outLat - 0.05, right: -14.35 },
      ]);
      const goreSteps = 16;
      const goreShSlices: Array<{ pt: THREE.Vector3; rt: THREE.Vector3; left: number; right: number }> = [];
      for (let k = 0; k <= goreSteps; k++) {
        const pVal = THREE.MathUtils.lerp(adShoulderJoinP, adGoreTipP, k / goreSteps);
        const f = sampleAdFrame(pVal);
        const isFirst = k === 0;
        const isLast = k === goreSteps;
        goreShSlices.push({
          pt: isFirst ? samples[70].point : isLast ? samples[76].point : f.pt,
          rt: isFirst ? samples[70].right : isLast ? samples[76].right : f.rt,
          left: isLast ? -halfWidth : f.outLat - 0.05,
          right: -halfWidth,
        });
      }
      addShoulderStrip(goreShSlices);

      const adShGeo = new THREE.BufferGeometry();
      adShGeo.setAttribute('position', new THREE.Float32BufferAttribute(shPos, 3));
      adShGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shUvs, 2));
      adShGeo.setIndex(shIdx);
      adShGeo.computeVertexNormals();
      const adShMesh = new THREE.Mesh(adShGeo, shoulderMat);
      adShMesh.receiveShadow = enableShadows;
      group.add(adShMesh);
      disposables.push(adShGeo);
    }

    // Continuous white exit lines joining Phase C seamlessly with leftEdgeLineGeo (no cut, no dangling stub)
    {
      const elPos: number[] = [];
      const elUvs: number[] = [];
      const elIdx: number[] = [];
      const addLineStrip = (
        slices: Array<{ pt: THREE.Vector3; rt: THREE.Vector3; left: number; right: number; y: number }>
      ) => {
        let vAcc = 0;
        for (let k = 0; k < slices.length - 1; k++) {
          const s0 = slices[k];
          const s1 = slices[k + 1];
          const segLen = s0.pt.distanceTo(s1.pt);
          const p0L = ptAd(s0, s0.left, s0.y);
          const p0R = ptAd(s0, s0.right, s0.y);
          const p1L = ptAd(s1, s1.left, s1.y);
          const p1R = ptAd(s1, s1.right, s1.y);
          const base = elPos.length / 3;
          elPos.push(p0L.x, p0L.y, p0L.z, p0R.x, p0R.y, p0R.z, p1L.x, p1L.y, p1L.z, p1R.x, p1R.y, p1R.z);
          const v0 = vAcc;
          const v1 = vAcc + segLen / 14;
          vAcc = v1;
          elUvs.push(0, v0, 1, v0, 0, v1, 1, v1);
          elIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      };

      const outerExitLineSlices = phaseDSlices.map((f, idx) => {
        const u = idx / (phaseDSlices.length - 1);
        const isLast = idx === phaseDSlices.length - 1;
        const baseLat = isLast ? -halfWidth : f.inLat;
        return {
          pt: isLast ? samples[85].point : f.pt,
          rt: isLast ? samples[85].right : f.rt,
          left: baseLat + THREE.MathUtils.lerp(0.12, 0.06, u),
          right: baseLat + THREE.MathUtils.lerp(0.42, 0.34, u),
          y: THREE.MathUtils.lerp(0.025, 0.015, Math.min(1, u * 4)),
        };
      });
      addLineStrip(outerExitLineSlices);

      const goreLineSteps = 18;
      const innerGoreLineSlices: Array<{ pt: THREE.Vector3; rt: THREE.Vector3; left: number; right: number; y: number }> = [];
      for (let k = 0; k <= goreLineSteps; k++) {
        const u = k / goreLineSteps;
        const pVal = THREE.MathUtils.lerp(P_AD_TUN_CLIMB_END, adGoreTipP, u);
        const f = sampleAdFrame(pVal);
        const isLast = k === goreLineSteps;
        const baseLat = isLast ? -halfWidth : f.outLat;
        innerGoreLineSlices.push({
          pt: isLast ? samples[76].point : f.pt,
          rt: isLast ? samples[76].right : f.rt,
          left: baseLat + THREE.MathUtils.lerp(-0.42, 0.06, u),
          right: baseLat + THREE.MathUtils.lerp(-0.12, 0.34, u),
          y: THREE.MathUtils.lerp(0.025, 0.015, Math.min(1, u * 4)),
        });
      }
      addLineStrip(innerGoreLineSlices);

      const adExitLinesGeo = new THREE.BufferGeometry();
      adExitLinesGeo.setAttribute('position', new THREE.Float32BufferAttribute(elPos, 3));
      adExitLinesGeo.setAttribute('uv', new THREE.Float32BufferAttribute(elUvs, 2));
      adExitLinesGeo.setIndex(elIdx);
      adExitLinesGeo.computeVertexNormals();
      const adExitLinesMesh = new THREE.Mesh(adExitLinesGeo, edgeLineMat);
      adExitLinesMesh.receiveShadow = enableShadows;
      group.add(adExitLinesMesh);
      disposables.push(adExitLinesGeo);
    }

    // Phase Pre-A bridge connecting rightWallBuilt outer wall (rwStopP) flush into Phase A chute outer wall (P_PIT_END)
    for (let k = 0; k < phasePreSlices.length - 1; k++) {
      const f0 = phasePreSlices[k];
      const f1 = phasePreSlices[k + 1];
      const u0 = (f0.pVal - rwStopP) / Math.max(1e-5, P_PIT_END - rwStopP);
      const u1 = (f1.pVal - rwStopP) / Math.max(1e-5, P_PIT_END - rwStopP);
      const out0 = THREE.MathUtils.lerp(24.95, f0.outLat, THREE.MathUtils.clamp(u0, 0, 1));
      const out1 = THREE.MathUtils.lerp(24.95, f1.outLat, THREE.MathUtils.clamp(u1, 0, 1));
      pushAdQuad(ptAd(f1, out1, -0.36), ptAd(f0, out0, -0.36), ptAd(f0, out0, 1.26), ptAd(f1, out1, 1.26), 0xf8fafc);
      pushAdQuad(ptAd(f0, out0 + 0.46, -0.36), ptAd(f1, out1 + 0.46, -0.36), ptAd(f1, out1 + 0.46, 1.26), ptAd(f0, out0 + 0.46, 1.26), 0xe2e8f0);
      pushAdQuad(ptAd(f0, out0, 1.26), ptAd(f1, out1, 1.26), ptAd(f1, out1 + 0.46, 1.26), ptAd(f0, out0 + 0.46, 1.26), 0xffffff);
    }

    // Phase A: Open white right-side sinking chute (inner face strictly flush with f.inLat, outer face flush with f.outLat)
    for (let k = 0; k < phaseASlices.length - 1; k++) {
      const f0 = phaseASlices[k];
      const f1 = phaseASlices[k + 1];
      const yBot0 = f0.yOff - 0.75;
      const yBot1 = f1.yOff - 0.75;
      const in0 = f0.inLat;
      const in1 = f1.inLat;
      const out0 = f0.outLat;
      const out1 = f1.outLat;

      // Inner white concrete retaining wall (track-facing edge aligns smoothly with right perimeter +14.20)
      pushAdQuad(ptAd(f0, in0 - 0.65, yBot0), ptAd(f1, in1 - 0.65, yBot1), ptAd(f1, in1 - 0.65, 1.26), ptAd(f0, in0 - 0.65, 1.26), 0xf1f5f9);
      pushAdQuad(ptAd(f1, in1, yBot1), ptAd(f0, in0, yBot0), ptAd(f0, in0, 1.26), ptAd(f1, in1, 1.26), 0xf8fafc);
      pushAdQuad(ptAd(f0, in0 - 0.65, 1.26), ptAd(f1, in1 - 0.65, 1.26), ptAd(f1, in1, 1.26), ptAd(f0, in0, 1.26), 0xffffff);
      // Sky-blue Yas accent band along upper chute wall
      pushAdQuad(ptAd(f1, in1 - 0.02, 0.78), ptAd(f0, in0 - 0.02, 0.78), ptAd(f0, in0 - 0.02, 1.08), ptAd(f1, in1 - 0.02, 1.08), 0x0ea5e9);

      // Outer white concrete retaining wall (chute-facing at f.outLat, outer face at f.outLat + 0.65)
      pushAdQuad(ptAd(f1, out1, yBot1), ptAd(f0, out0, yBot0), ptAd(f0, out0, 1.26), ptAd(f1, out1, 1.26), 0xf8fafc);
      pushAdQuad(ptAd(f0, out0 + 0.65, yBot0), ptAd(f1, out1 + 0.65, yBot1), ptAd(f1, out1 + 0.65, 1.26), ptAd(f0, out0 + 0.65, 1.26), 0xe2e8f0);
      pushAdQuad(ptAd(f0, out0, 1.26), ptAd(f1, out1, 1.26), ptAd(f1, out1 + 0.65, 1.26), ptAd(f0, out0 + 0.65, 1.26), 0xffffff);
      pushAdQuad(ptAd(f1, out1 + 0.02, 0.78), ptAd(f0, out0 + 0.02, 0.78), ptAd(f0, out0 + 0.02, 1.08), ptAd(f1, out1 + 0.02, 1.08), 0x0ea5e9);

      // Wide concrete perimeter deck + downward skirt sealing terrain trench completely
      pushAdQuad(ptAd(f0, out0 + 0.60, -0.02), ptAd(f0, out0 + 11.5, -0.02), ptAd(f1, out1 + 11.5, -0.02), ptAd(f1, out1 + 0.60, -0.02), 0x475569);
      pushAdQuad(ptAd(f0, out0 + 11.5, -2.6), ptAd(f1, out1 + 11.5, -2.6), ptAd(f1, out1 + 11.5, -0.02), ptAd(f0, out0 + 11.5, -0.02), 0x334155);
    }

    // Post-A bridge closing Phase A inner wall directly into rightWallBuilt (rwResumeP) with zero gap
    if (rwResumeP > P_AD_TUN_DIVE_END + 1e-4) {
      const rwBridge = makePhaseSlices(P_AD_TUN_DIVE_END, rwResumeP, 4);
      for (let k = 0; k < rwBridge.length - 1; k++) {
        const f0 = rwBridge[k];
        const f1 = rwBridge[k + 1];
        pushAdQuad(ptAd(f0, 14.15, -0.36), ptAd(f1, 14.15, -0.36), ptAd(f1, 14.15, 1.26), ptAd(f0, 14.15, 1.26), 0xf1f5f9);
        pushAdQuad(ptAd(f1, 14.62, -0.36), ptAd(f0, 14.62, -0.36), ptAd(f0, 14.62, 1.26), ptAd(f1, 14.62, 1.26), 0xe2e8f0);
        pushAdQuad(ptAd(f0, 14.15, 1.26), ptAd(f1, 14.15, 1.26), ptAd(f1, 14.62, 1.26), ptAd(f0, 14.62, 1.26), 0xffffff);
      }
    }

    // Phase B: Enclosed WHITE Subterranean Box Crossing Underneath Track (10.6 m wide, floor -6.4m, ceiling -0.65m = 5.75m clear height!)
    for (let k = 0; k < phaseBSlices.length - 1; k++) {
      const f0 = phaseBSlices[k];
      const f1 = phaseBSlices[k + 1];
      const yBot = -7.0;
      const yCeil = -0.65;
      const yRoof = -0.18;
      // Inner white tunnel walls (with outer shell 0.65m thick so zero side gaps exist from outside or inside)
      pushAdQuad(ptAd(f1, f1.inLat, yBot), ptAd(f0, f0.inLat, yBot), ptAd(f0, f0.inLat, yCeil), ptAd(f1, f1.inLat, yCeil), 0xf8fafc);
      pushAdQuad(ptAd(f0, f0.inLat - 0.65, yBot), ptAd(f1, f1.inLat - 0.65, yBot), ptAd(f1, f1.inLat - 0.65, yRoof), ptAd(f0, f0.inLat - 0.65, yRoof), 0xe2e8f0);
      pushAdQuad(ptAd(f0, f0.outLat, yBot), ptAd(f1, f1.outLat, yBot), ptAd(f1, f1.outLat, yCeil), ptAd(f0, f0.outLat, yCeil), 0xf8fafc);
      pushAdQuad(ptAd(f1, f1.outLat + 0.65, yBot), ptAd(f0, f0.outLat + 0.65, yBot), ptAd(f0, f0.outLat + 0.65, yRoof), ptAd(f1, f1.outLat + 0.65, yRoof), 0xe2e8f0);

      // Clean mid-wall sky-blue Yas Marina architectural accent stripe inside tunnel
      pushAdQuad(ptAd(f1, f1.inLat + 0.03, -3.55), ptAd(f0, f0.inLat + 0.03, -3.55), ptAd(f0, f0.inLat + 0.03, -3.15), ptAd(f1, f1.inLat + 0.03, -3.15), 0x0ea5e9);
      pushAdQuad(ptAd(f0, f0.outLat - 0.03, -3.55), ptAd(f1, f1.outLat - 0.03, -3.55), ptAd(f1, f1.outLat - 0.03, -3.15), ptAd(f0, f0.outLat - 0.03, -3.15), 0x0ea5e9);

      // White interior tunnel ceiling + sealed top structural concrete roof slab
      pushAdQuad(ptAd(f0, f0.inLat - 0.65, yCeil), ptAd(f0, f0.outLat + 0.65, yCeil), ptAd(f1, f1.outLat + 0.65, yCeil), ptAd(f1, f1.inLat - 0.65, yCeil), 0xffffff);
      pushAdQuad(ptAd(f0, f0.outLat + 0.65, yRoof), ptAd(f0, f0.inLat - 0.65, yRoof), ptAd(f1, f1.inLat - 0.65, yRoof), ptAd(f1, f1.outLat + 0.65, yRoof), 0xf1f5f9);

      // Surface perimeter sealing decks outside +/-14.2m covering tunnel trench edges cleanly
      if (Math.max(f0.outLat, f1.outLat) > 13.8) {
        const w0 = Math.max(14.1, f0.outLat + 11.5);
        const w1 = Math.max(14.1, f1.outLat + 11.5);
        pushAdQuad(ptAd(f0, 14.0, -0.02), ptAd(f0, w0, -0.02), ptAd(f1, w1, -0.02), ptAd(f1, 14.0, -0.02), 0x475569);
        pushAdQuad(ptAd(f0, w0, -2.6), ptAd(f1, w1, -2.6), ptAd(f1, w1, -0.02), ptAd(f0, w0, -0.02), 0x334155);
      }
      if (Math.min(f0.inLat, f1.inLat) < -13.8) {
        const w0 = Math.min(-14.1, f0.inLat - 11.5);
        const w1 = Math.min(-14.1, f1.inLat - 11.5);
        pushAdQuad(ptAd(f0, w0, -0.02), ptAd(f0, -14.0, -0.02), ptAd(f1, -14.0, -0.02), ptAd(f1, w1, -0.02), 0x475569);
        pushAdQuad(ptAd(f1, w1, -2.6), ptAd(f0, w0, -2.6), ptAd(f0, w0, -0.02), ptAd(f1, w1, -0.02), 0x334155);
      }
    }

    // Pre-C bridge closing leftWallBuilt (lwStopP) directly into Phase C left-track barrier (-14.15) with zero gap
    if (lwStopP < P_AD_TUN_UNDER_END - 1e-4) {
      const lwPreBridge = makePhaseSlices(lwStopP, P_AD_TUN_UNDER_END, 4);
      for (let k = 0; k < lwPreBridge.length - 1; k++) {
        const f0 = lwPreBridge[k];
        const f1 = lwPreBridge[k + 1];
        pushAdQuad(ptAd(f1, -14.15, -0.36), ptAd(f0, -14.15, -0.36), ptAd(f0, -14.15, 1.26), ptAd(f1, -14.15, 1.26), 0xf1f5f9);
        pushAdQuad(ptAd(f0, -14.62, -0.36), ptAd(f1, -14.62, -0.36), ptAd(f1, -14.62, 1.26), ptAd(f0, -14.62, 1.26), 0xe2e8f0);
        pushAdQuad(ptAd(f0, -14.62, 1.26), ptAd(f1, -14.62, 1.26), ptAd(f1, -14.15, 1.26), ptAd(f0, -14.15, 1.26), 0xffffff);
      }
    }

    // Phase C: Open white left-side ascending chute (flush at -25.40 outer and -14.80 inner)
    for (let k = 0; k < phaseCSlices.length - 1; k++) {
      const f0 = phaseCSlices[k];
      const f1 = phaseCSlices[k + 1];
      const yBot0 = f0.yOff - 0.75;
      const yBot1 = f1.yOff - 0.75;
      const outL0 = f0.inLat; // -25.4
      const outL1 = f1.inLat;
      const inR0 = f0.outLat; // -14.8
      const inR1 = f1.outLat;

      // Left outer white retaining wall (connects seamlessly to leftWallBuilt at P_AD_TUN_CLIMB_END)
      pushAdQuad(ptAd(f0, outL0, yBot0), ptAd(f1, outL1, yBot1), ptAd(f1, outL1, 1.26), ptAd(f0, outL0, 1.26), 0xf8fafc);
      pushAdQuad(ptAd(f1, outL1 - 0.65, yBot1), ptAd(f0, outL0 - 0.65, yBot0), ptAd(f0, outL0 - 0.65, 1.26), ptAd(f1, outL1 - 0.65, 1.26), 0xe2e8f0);
      pushAdQuad(ptAd(f0, outL0 - 0.65, 1.26), ptAd(f1, outL1 - 0.65, 1.26), ptAd(f1, outL1, 1.26), ptAd(f0, outL0, 1.26), 0xffffff);
      pushAdQuad(ptAd(f0, outL0 + 0.02, 0.78), ptAd(f1, outL1 + 0.02, 0.78), ptAd(f1, outL1 + 0.02, 1.08), ptAd(f0, outL0 + 0.02, 1.08), 0x0ea5e9);

      // Left chute outer apron & ground skirt sealing terrain edge completely
      pushAdQuad(ptAd(f0, outL0 - 11.5, -0.02), ptAd(f0, outL0 - 0.60, -0.02), ptAd(f1, outL1 - 0.60, -0.02), ptAd(f1, outL1 - 11.5, -0.02), 0x475569);
      pushAdQuad(ptAd(f1, outL1 - 11.5, -2.6), ptAd(f0, outL0 - 11.5, -2.6), ptAd(f0, outL0 - 11.5, -0.02), ptAd(f1, outL1 - 11.5, -0.02), 0x334155);

      // Inner white concrete retaining wall (-14.80 to -14.15, tapering cleanly flush down to ground at 0.087 — zero cut step!)
      const top0 = THREE.MathUtils.lerp(1.26, 0.0, THREE.MathUtils.smoothstep(f0.pVal, P_AD_TUN_CLIMB_END - 0.0055, P_AD_TUN_CLIMB_END));
      const top1 = THREE.MathUtils.lerp(1.26, 0.0, THREE.MathUtils.smoothstep(f1.pVal, P_AD_TUN_CLIMB_END - 0.0055, P_AD_TUN_CLIMB_END));
      pushAdQuad(ptAd(f1, inR1 + 0.65, yBot1), ptAd(f0, inR0 + 0.65, yBot0), ptAd(f0, inR0 + 0.65, top0), ptAd(f1, inR1 + 0.65, top1), 0xf1f5f9);
      pushAdQuad(ptAd(f0, inR0, yBot0), ptAd(f1, inR1, yBot1), ptAd(f1, inR1, top1), ptAd(f0, inR0, top0), 0xf8fafc);
      pushAdQuad(ptAd(f0, inR0, top0), ptAd(f1, inR1, top1), ptAd(f1, inR1 + 0.65, top1), ptAd(f0, inR0 + 0.65, top0), 0xffffff);
    }

    // Post-C bridge connecting Phase C left outer wall (-25.4) seamlessly into leftWallBuilt (lwResumeP) with ZERO gap/step
    if (lwResumeP > P_AD_TUN_CLIMB_END + 1e-4) {
      const lwPostBridge = makePhaseSlices(P_AD_TUN_CLIMB_END, lwResumeP, 4);
      for (let k = 0; k < lwPostBridge.length - 1; k++) {
        const f0 = lwPostBridge[k];
        const f1 = lwPostBridge[k + 1];
        const l0 = getLeftWallOffset(((f0.pVal % 1) + 1) % 1, f0.pVal);
        const l1 = getLeftWallOffset(((f1.pVal % 1) + 1) % 1, f1.pVal);
        pushAdQuad(ptAd(f0, l0, -0.36), ptAd(f1, l1, -0.36), ptAd(f1, l1, 1.26), ptAd(f0, l0, 1.26), 0xf8fafc);
        pushAdQuad(ptAd(f1, l1 - 0.65, -0.36), ptAd(f0, l0 - 0.65, -0.36), ptAd(f0, l0 - 0.65, 1.26), ptAd(f1, l1 - 0.65, 1.26), 0xe2e8f0);
        pushAdQuad(ptAd(f0, l0 - 0.65, 1.26), ptAd(f1, l1 - 0.65, 1.26), ptAd(f1, l1, 1.26), ptAd(f0, l0, 1.26), 0xffffff);
      }
    }

    // Watertight end-caps & WHITE architectural portal headwall frames at P_PIT_END, P_AD_TUN_DIVE_END, P_AD_TUN_UNDER_END
    const fEntry = phaseASlices[0];
    pushAdQuad(ptAd(fEntry, 24.8, -0.75), ptAd(fEntry, 25.45, -0.75), ptAd(fEntry, 25.45, 1.26), ptAd(fEntry, 24.8, 1.26), 0xf1f5f9);

    // Thick white concrete portal frames (with left/right pilasters down to -7.0m + overhead white lintel beam) sealing both tunnel portals
    const addWhitePortal = (fr: ReturnType<typeof sampleAdFrame>, faceSign: 1 | -1) => {
      const zOff = faceSign * 0.55;
      const tangShift = fr.tang.clone().multiplyScalar(zOff);
      const pPt = (lat: number, y: number) => ptAd(fr, lat, y).add(tangShift);
      const qPt = (lat: number, y: number) => ptAd(fr, lat, y);
      // Main overhead lintel slab (-0.65 up to +1.42) + pilasters wrapping outer tunnel walls (-0.75/+0.75)
      pushAdQuad(qPt(fr.inLat - 0.75, -0.65), qPt(fr.outLat + 0.75, -0.65), qPt(fr.outLat + 0.75, 1.42), qPt(fr.inLat - 0.75, 1.42), 0xffffff);
      pushAdQuad(pPt(fr.inLat - 0.75, -0.65), pPt(fr.outLat + 0.75, -0.65), pPt(fr.outLat + 0.75, 1.42), pPt(fr.inLat - 0.75, 1.42), 0xf8fafc);
      pushAdQuad(qPt(fr.inLat - 0.75, 1.42), qPt(fr.outLat + 0.75, 1.42), pPt(fr.outLat + 0.75, 1.42), pPt(fr.inLat - 0.75, 1.42), 0xffffff);
      // Left & right vertical portal piers down to tunnel floor (-7.0m) sealing wall joints
      pushAdQuad(qPt(fr.inLat - 0.75, -7.0), qPt(fr.inLat, -7.0), qPt(fr.inLat, 1.42), qPt(fr.inLat - 0.75, 1.42), 0xf1f5f9);
      pushAdQuad(qPt(fr.outLat, -7.0), qPt(fr.outLat + 0.75, -7.0), qPt(fr.outLat + 0.75, 1.42), qPt(fr.outLat, 1.42), 0xf1f5f9);
      // Sky-blue Yas Marina accent stripe across portal brow
      pushAdQuad(pPt(fr.inLat - 0.65, 0.85), pPt(fr.outLat + 0.65, 0.85), pPt(fr.outLat + 0.65, 1.15), pPt(fr.inLat - 0.65, 1.15), 0x0ea5e9);
    };
    addWhitePortal(sampleAdFrame(P_AD_TUN_DIVE_END), -1);
    addWhitePortal(sampleAdFrame(P_AD_TUN_UNDER_END), 1);

    const adGeo = new THREE.BufferGeometry();
    adGeo.setAttribute('position', new THREE.Float32BufferAttribute(adPos, 3));
    adGeo.setAttribute('color', new THREE.Float32BufferAttribute(adCols, 3));
    adGeo.setIndex(adIdx);
    adGeo.computeVertexNormals();
    const adWallMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: 0x4b5563,
      emissiveIntensity: 0.42,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const adWallMesh = new THREE.Mesh(adGeo, adWallMat);
    group.add(adWallMesh);

    const adFloorGeo = new THREE.BufferGeometry();
    adFloorGeo.setAttribute('position', new THREE.Float32BufferAttribute(adFloorPos, 3));
    adFloorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(adFloorUvs, 2));
    adFloorGeo.setIndex(adFloorIdx);
    adFloorGeo.computeVertexNormals();
    const adFloorMesh = new THREE.Mesh(adFloorGeo, pitAsphaltMat);
    group.add(adFloorMesh);

    // 18 Instanced bright white-cyan LED ceiling light strips along the wide subterranean box (p = 0.053..0.074)
    const adLightCount = 18;
    const adLedGeo = new THREE.BoxGeometry(4.2, 0.14, 1.6);
    const adLedMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    const adLedInst = new THREE.InstancedMesh(adLedGeo, adLedMat, adLightCount);
    const adDummy = new THREE.Object3D();
    for (let li = 0; li < adLightCount; li++) {
      const pVal = THREE.MathUtils.lerp(P_AD_TUN_DIVE_END + 0.001, P_AD_TUN_UNDER_END - 0.001, (li + 0.5) / adLightCount);
      const fr = sampleAdFrame(pVal);
      const midLat = (fr.inLat + fr.outLat) * 0.5;
      const lPos = ptAd(fr, midLat, -0.78);
      adDummy.position.copy(lPos);
      adDummy.rotation.set(0, Math.atan2(-fr.tang.x, -fr.tang.z), 0);
      adDummy.updateMatrix();
      adLedInst.setMatrixAt(li, adDummy.matrix);
    }
    adLedInst.instanceMatrix.needsUpdate = true;
    adLedInst.computeBoundingSphere();
    group.add(adLedInst);
    disposables.push(adGeo, adWallMat, adFloorGeo, adLedGeo, adLedMat);

    // Iconic Yas Hotel Illuminated Curved Canopy Arch spanning over Sector 3 (T14-T15 Marina corner)
    const yhPos: number[] = [];
    const yhCols: number[] = [];
    const yhIdx: number[] = [];
    const yhGlowPos: number[] = [];
    const yhGlowCols: number[] = [];
    const yhGlowIdx: number[] = [];
    const _yhCol = new THREE.Color();

    const pushYhQuad = (
      pOut: number[],
      cOut: number[],
      iOut: number[],
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      d: THREE.Vector3,
      hex: number
    ) => {
      const base = pOut.length / 3;
      pOut.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
      _yhCol.setHex(hex);
      for (let v = 0; v < 4; v++) cOut.push(_yhCol.r, _yhCol.g, _yhCol.b);
      iOut.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const YH_STEPS = 14;
    const YH_T_START = 0.838;
    const YH_T_END = 0.870;
    const YH_ARCH_SEGS = 8;
    const yhRings: Array<{ leftPts: THREE.Vector3[]; archPts: THREE.Vector3[] }> = [];

    for (let k = 0; k <= YH_STEPS; k++) {
      const u = k / YH_STEPS;
      const tVal = THREE.MathUtils.lerp(YH_T_START, YH_T_END, u);
      const pt = curve.getPointAt(tVal);
      const tang = curve.getTangentAt(tVal).normalize();
      const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const pVal = toPitParam(tVal);
      const lBase = getLeftWallOffset(tVal, pVal) - 3.6;
      const rBase = getRightWallOffset(pVal, tVal) + 3.6;
      const midLat = (lBase + rBase) * 0.5;
      const halfSpan = (rBase - lBase) * 0.5;
      const archPts: THREE.Vector3[] = [];
      for (let a = 0; a <= YH_ARCH_SEGS; a++) {
        const theta = (a / YH_ARCH_SEGS) * Math.PI;
        const lat = midLat - Math.cos(theta) * halfSpan;
        const h = 11.4 + Math.sin(theta) * 8.2 + Math.sin(u * Math.PI) * 2.4;
        archPts.push(new THREE.Vector3(pt.x + rt.x * lat, pt.y + h, pt.z + rt.z * lat));
      }
      yhRings.push({
        leftPts: [
          new THREE.Vector3(pt.x + rt.x * lBase, pt.y - 0.5, pt.z + rt.z * lBase),
          new THREE.Vector3(pt.x + rt.x * rBase, pt.y - 0.5, pt.z + rt.z * rBase),
        ],
        archPts,
      });
    }

    // Grounded outer support pillars + translucent illuminated grid-shell ribs
    for (let k = 0; k < YH_STEPS; k++) {
      const r0 = yhRings[k];
      const r1 = yhRings[k + 1];
      if (k % 3 === 0) {
        // Left & right support pylons strictly outside perimeter walls
        for (const sideIdx of [0, 1] as const) {
          const base0 = r0.leftPts[sideIdx];
          const top0 = sideIdx === 0 ? r0.archPts[0] : r0.archPts[YH_ARCH_SEGS];
          const base1 = r1.leftPts[sideIdx];
          const top1 = sideIdx === 0 ? r1.archPts[0] : r1.archPts[YH_ARCH_SEGS];
          pushYhQuad(yhPos, yhCols, yhIdx, base0, base1, top1, top0, 0xcbd5e1);
        }
      }
      for (let a = 0; a < YH_ARCH_SEGS; a++) {
        const a0 = r0.archPts[a];
        const a1 = r0.archPts[a + 1];
        const b0 = r1.archPts[a];
        const b1 = r1.archPts[a + 1];
        // Main roof shell panels (alternating dark slate & silver)
        pushYhQuad(yhPos, yhCols, yhIdx, a0, b0, b1, a1, (k + a) % 2 === 0 ? 0x1e293b : 0x334155);
        // Illuminated cyan/magenta/sky-blue exterior LED lattice ribbons
        const glowHex = (k + a) % 3 === 0 ? 0x38bdf8 : (k + a) % 3 === 1 ? 0xec4899 : 0x818cf8;
        const inset0 = a0.clone().lerp(a1, 0.14).add(new THREE.Vector3(0, 0.24, 0));
        const inset1 = a0.clone().lerp(a1, 0.86).add(new THREE.Vector3(0, 0.24, 0));
        const insetB0 = b0.clone().lerp(b1, 0.14).add(new THREE.Vector3(0, 0.24, 0));
        const insetB1 = b0.clone().lerp(b1, 0.86).add(new THREE.Vector3(0, 0.24, 0));
        pushYhQuad(yhGlowPos, yhGlowCols, yhGlowIdx, inset0, insetB0, insetB1, inset1, glowHex);
      }
    }

    const yhGeo = new THREE.BufferGeometry();
    yhGeo.setAttribute('position', new THREE.Float32BufferAttribute(yhPos, 3));
    yhGeo.setAttribute('color', new THREE.Float32BufferAttribute(yhCols, 3));
    yhGeo.setIndex(yhIdx);
    yhGeo.computeVertexNormals();
    const yhMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: 0x26344a,
      emissiveIntensity: 0.45,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const yhMesh = new THREE.Mesh(yhGeo, yhMat);

    const yhGlowGeo = new THREE.BufferGeometry();
    yhGlowGeo.setAttribute('position', new THREE.Float32BufferAttribute(yhGlowPos, 3));
    yhGlowGeo.setAttribute('color', new THREE.Float32BufferAttribute(yhGlowCols, 3));
    yhGlowGeo.setIndex(yhGlowIdx);
    yhGlowGeo.computeVertexNormals();
    const yhGlowMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: false,
    });
    const yhGlowMesh = new THREE.Mesh(yhGlowGeo, yhGlowMat);

    group.add(yhMesh, yhGlowMesh);
    disposables.push(yhGeo, yhMat, yhGlowGeo, yhGlowMat);
  }

  // 9c. Figure-8 Crossover Overpass Bridge Box-Girder Deck, End Abutments & Grounded Support Piers (1 merged draw call)
  if (def.bridgeDeckSpan) {
    const [bStart, bEnd] = def.bridgeDeckSpan;
    const BR_STEPS = 32;
    const brPos: number[] = [];
    const brCols: number[] = [];
    const brIdx: number[] = [];
    const bColTmp = new THREE.Color();

    const pushBrQuad = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      d: THREE.Vector3,
      hex: number
    ) => {
      const base = brPos.length / 3;
      brPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
      bColTmp.setHex(hex);
      for (let v = 0; v < 4; v++) brCols.push(bColTmp.r, bColTmp.g, bColTmp.b);
      brIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const brSlices: Array<{
      pt: THREE.Vector3;
      right: THREE.Vector3;
      topEdge: number;
      botEdge: number;
    }> = [];
    for (let k = 0; k <= BR_STEPS; k++) {
      const u = k / BR_STEPS;
      const tVal = bStart + u * (bEnd - bStart);
      const pt = curve.getPointAt(tVal);
      const tang = curve.getTangentAt(tVal).normalize();
      const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
      const leftOff = Math.abs(getLeftWallOffset(tVal, toPitParam(tVal)));
      const rightOff = Math.abs(getRightWallOffset(toPitParam(tVal), tVal));
      const halfSpan = Math.max(leftOff, rightOff) + 0.55;
      brSlices.push({ pt, right: rt, topEdge: halfSpan, botEdge: Math.max(8.4, halfSpan - 1.35) });
    }

    const ptAtBr = (sl: { pt: THREE.Vector3; right: THREE.Vector3 }, lat: number, yOff: number) =>
      new THREE.Vector3(sl.pt.x + sl.right.x * lat, sl.pt.y + yOff, sl.pt.z + sl.right.z * lat);

    for (let k = 0; k < BR_STEPS; k++) {
      const s0 = brSlices[k];
      const s1 = brSlices[k + 1];
      // Concrete deck top walkways flanking the asphalt (-0.025 m flush beneath barrier plinths)
      pushBrQuad(
        ptAtBr(s0, -s0.topEdge, -0.025),
        ptAtBr(s0, s0.topEdge, -0.025),
        ptAtBr(s1, s1.topEdge, -0.025),
        ptAtBr(s1, -s1.topEdge, -0.025),
        0x94a3b8
      );
      // Tapered box-girder underside soffit
      pushBrQuad(
        ptAtBr(s0, s0.botEdge, -1.45),
        ptAtBr(s0, -s0.botEdge, -1.45),
        ptAtBr(s1, -s1.botEdge, -1.45),
        ptAtBr(s1, s1.botEdge, -1.45),
        0x475569
      );
      // Left & Right chamfered concrete fascia & girder haunches
      pushBrQuad(
        ptAtBr(s0, -s0.topEdge, -0.025),
        ptAtBr(s1, -s1.topEdge, -0.025),
        ptAtBr(s1, -s1.topEdge, -0.52),
        ptAtBr(s0, -s0.topEdge, -0.52),
        0xcbd5e1
      );
      pushBrQuad(
        ptAtBr(s0, -s0.topEdge, -0.52),
        ptAtBr(s1, -s1.topEdge, -0.52),
        ptAtBr(s1, -s1.botEdge, -1.45),
        ptAtBr(s0, -s0.botEdge, -1.45),
        0x64748b
      );
      pushBrQuad(
        ptAtBr(s0, s0.topEdge, -0.52),
        ptAtBr(s1, s1.topEdge, -0.52),
        ptAtBr(s1, s1.topEdge, -0.025),
        ptAtBr(s0, s0.topEdge, -0.025),
        0xcbd5e1
      );
      pushBrQuad(
        ptAtBr(s0, s0.botEdge, -1.45),
        ptAtBr(s1, s1.botEdge, -1.45),
        ptAtBr(s1, s1.topEdge, -0.52),
        ptAtBr(s0, s0.topEdge, -0.52),
        0x64748b
      );
    }

    // Grounded concrete end abutment walls & wing blocks anchoring both ends into the terrain slopes
    const pushBrBox = (
      cx: number,
      cy: number,
      cz: number,
      tang: THREE.Vector3,
      rt: THREE.Vector3,
      w: number,
      h: number,
      d: number,
      hex: number
    ) => {
      const hw = w * 0.5;
      const hh = h * 0.5;
      const hd = d * 0.5;
      const p = (lx: number, ly: number, lz: number) =>
        new THREE.Vector3(
          cx + rt.x * lx + tang.x * lz,
          cy + ly,
          cz + rt.z * lx + tang.z * lz
        );
      const v000 = p(-hw, -hh, -hd);
      const v100 = p(hw, -hh, -hd);
      const v110 = p(hw, hh, -hd);
      const v010 = p(-hw, hh, -hd);
      const v001 = p(-hw, -hh, hd);
      const v101 = p(hw, -hh, hd);
      const v111 = p(hw, hh, hd);
      const v011 = p(-hw, hh, hd);
      pushBrQuad(v001, v101, v111, v011, hex);
      pushBrQuad(v100, v000, v010, v110, hex);
      pushBrQuad(v000, v001, v011, v010, hex);
      pushBrQuad(v101, v100, v110, v111, hex);
      pushBrQuad(v011, v111, v110, v010, hex);
      pushBrQuad(v000, v100, v101, v001, hex);
    };

    for (const tEndPt of [bStart, bEnd]) {
      const slPt = curve.getPointAt(tEndPt);
      const slTang = curve.getTangentAt(tEndPt).normalize();
      const slRt = new THREE.Vector3().crossVectors(slTang, up).normalize();
      pushBrBox(slPt.x, slPt.y - 6.8, slPt.z, slTang, slRt, 22.8, 12.8, 4.4, 0x64748b);
    }

    // Twin pairs of concrete support piers flanking safely outside the lower underpass corridor
    const pierUValues = [0.40, 0.68];
    for (const pu of pierUValues) {
      const tVal = bStart + pu * (bEnd - bStart);
      const slPt = curve.getPointAt(tVal);
      const slTang = curve.getTangentAt(tVal).normalize();
      const slRt = new THREE.Vector3().crossVectors(slTang, up).normalize();
      // Transverse pier cap beam under box girder
      pushBrBox(slPt.x, slPt.y - 2.0, slPt.z, slTang, slRt, 19.8, 1.35, 2.2, 0x94a3b8);
      for (const pLat of [-8.2, 8.2]) {
        const px = slPt.x + slRt.x * pLat;
        const pz = slPt.z + slRt.z * pLat;
        const groundBase = getTerrainHeight(px, pz) - 1.5;
        const topCapY = slPt.y - 2.4;
        const colH = Math.max(4.0, topCapY - groundBase);
        pushBrBox(px, groundBase + colH * 0.5, pz, slTang, slRt, 2.35, colH, 2.35, 0x64748b);
        pushBrBox(px, groundBase + 1.2, pz, slTang, slRt, 3.3, 1.4, 3.3, 0x475569);
      }
    }

    const bridgeGeo = new THREE.BufferGeometry();
    bridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(brPos, 3));
    bridgeGeo.setAttribute('color', new THREE.Float32BufferAttribute(brCols, 3));
    bridgeGeo.setIndex(brIdx);
    bridgeGeo.computeVertexNormals();
    const bridgeMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
    bridgeMesh.castShadow = !isMobileTrackPerf && enableShadows;
    bridgeMesh.receiveShadow = enableShadows;
    group.add(bridgeMesh);
    disposables.push(bridgeGeo, bridgeMat);
  }

  // 10. Architectural Grandstands & Flagship Pit Straight Double Grandstand Complex (4 shared merged draw calls)
  const grandstandSpots: Array<{ x: number; z: number }> = [];

  const createGrandstandConcreteTexture = (aniso: number): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#cfd5de';
    ctx.fillRect(0, 0, 256, 256);

    let seed = 4109;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Subtle aggregate grain & mineral mottling
    for (let i = 0; i < 1800; i++) {
      const gx = rand() * 256;
      const gy = rand() * 256;
      const sz = 1 + rand() * 3.5;
      const light = rand() > 0.5;
      ctx.fillStyle = light ? 'rgba(255,255,255,0.055)' : 'rgba(55,65,81,0.055)';
      ctx.fillRect(gx, gy, sz, sz);
    }

    // Precast architectural concrete slab seams (4x4 grid)
    const step = 64;
    ctx.strokeStyle = 'rgba(71,85,105,0.22)';
    ctx.lineWidth = 1.5;
    for (let p = 0; p < 256; p += step) {
      ctx.beginPath();
      ctx.moveTo(p + 0.5, 0);
      ctx.lineTo(p + 0.5, 256);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p + 0.5);
      ctx.lineTo(256, p + 0.5);
      ctx.stroke();

      // Subtle bevel highlight adjacent to seam
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(p + 1.5, 0, 1.5, 256);
      ctx.fillRect(0, p + 1.5, 256, 1.5);
    }

    // Tiny slab tonal shift + subtle tie-rod holes
    for (let ry = 0; ry < 4; ry++) {
      for (let rx = 0; rx < 4; rx++) {
        const shade = (rand() - 0.5) * 0.06;
        ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(30,41,59,${-shade})`;
        ctx.fillRect(rx * step + 1, ry * step + 1, step - 2, step - 2);
        ctx.fillStyle = 'rgba(71,85,105,0.28)';
        const ox = rx * step;
        const oy = ry * step;
        ctx.fillRect(ox + 10, oy + 12, 2, 2);
        ctx.fillRect(ox + step - 12, oy + 12, 2, 2);
        ctx.fillRect(ox + 10, oy + step - 14, 2, 2);
        ctx.fillRect(ox + step - 12, oy + step - 14, 2, 2);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(4, aniso);
    tex.needsUpdate = true;
    return tex;
  };

  const createGrandstandCrowdTexture = (aniso: number, nightLit: boolean): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    // Deep concrete seating bowl base
    ctx.fillStyle = nightLit ? '#262d38' : '#313946';
    ctx.fillRect(0, 0, 512, 256);

    let seed = 8821;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Sober realistic motorsport spectator clothing palette (no loud neon confetti)
    const clothesPalette = [
      '#1e293b', '#27303f', '#334155', '#475569', '#64748b',
      '#e2e8f0', '#cbd5e1', '#d6d3d1',
      '#7f1d1d', '#991b1b', '#b91c1c',
      '#1e3a5f', '#1d4ed8', '#2c4a70',
      '#14532d', '#3f4f3e', '#57534e', '#78350f', '#92400e',
    ];
    const seatEmptyPalette = ['#283240', '#2d3748', '#232c38', '#333e4f'];
    const skinTones = ['#d8b498', '#c69c7c', '#b08262', '#8f6347', '#e0bfa6'];
    const hairCaps = ['#1b1e24', '#2d2622', '#4a3728', '#334155', '#7f1d1d', '#e2e8f0', '#1e3a5f', '#57534e'];

    const rows = 8;
    const rowH = 256 / rows;
    const seatsPerRow = 18;
    const seatW = 512 / seatsPerRow;

    for (let r = 0; r < rows; r++) {
      const yTop = r * rowH;
      const yBase = yTop + rowH;
      // Subtle ambient occlusion darkening higher rows slightly
      const rowDepthShade = 0.78 + (r / (rows - 1)) * 0.22;

      // Concrete riser strip at front of each row + shadow crease under lip
      ctx.fillStyle = nightLit ? '#39414f' : '#5f6a79';
      ctx.fillRect(0, yBase - 4, 512, 4);
      ctx.fillStyle = 'rgba(15,23,42,0.52)';
      ctx.fillRect(0, yBase - 7, 512, 3);
      // Subtle seat deck highlight
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, yBase - 4, 512, 1);

      for (let sIdx = 0; sIdx < seatsPerRow; sIdx++) {
        const sx = sIdx * seatW;
        const cx = sx + seatW * 0.5;
        const gapOccupy = 0.16 + (r < 2 ? 0.08 : 0); // Natural empty seats scattered realistically

        // Draw empty stadium seat back behind/always
        ctx.fillStyle = seatEmptyPalette[Math.floor(rand() * seatEmptyPalette.length)];
        ctx.fillRect(sx + 1.2, yTop + 6, seatW - 2.4, rowH - 13);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(sx + 1.8, yTop + 6.5, seatW - 3.6, 1.5);

        if (rand() < gapOccupy) continue;

        // Seated spectator torso / shoulders
        const shirt = clothesPalette[Math.floor(rand() * clothesPalette.length)];
        const jitterX = (rand() - 0.5) * 1.6;
        const jitterY = (rand() - 0.5) * 2.2;
        const torsoW = seatW * (0.72 + rand() * 0.16);
        const torsoH = rowH * (0.50 + rand() * 0.12);
        const tx = cx + jitterX;
        const ty = yBase - 6 + jitterY;

        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.ellipse(tx, ty - torsoH * 0.42, torsoW * 0.5, torsoH * 0.58, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(tx + torsoW * 0.5, ty);
        ctx.lineTo(tx - torsoW * 0.5, ty);
        ctx.closePath();
        ctx.fill();

        // Subtle shoulder light/shadow modeling
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(tx - torsoW * 0.48, ty - 3.5, torsoW * 0.96, 3.5);
        ctx.fillStyle = nightLit ? 'rgba(226,232,240,0.22)' : 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.ellipse(tx, ty - torsoH * 0.86, torsoW * 0.34, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Head
        const headR = 3.4 + rand() * 0.7;
        const headY = ty - torsoH * 0.96 - headR * 0.44;
        ctx.fillStyle = skinTones[Math.floor(rand() * skinTones.length)];
        ctx.beginPath();
        ctx.arc(tx, headY, headR, 0, Math.PI * 2);
        ctx.fill();

        // Hair / cap silhouette
        ctx.fillStyle = hairCaps[Math.floor(rand() * hairCaps.length)];
        ctx.beginPath();
        ctx.arc(tx, headY - headR * 0.18, headR * 1.05, Math.PI * 0.95, Math.PI * 2.05);
        ctx.fill();
      }

      // Soft row-to-row depth darkening band
      if (rowDepthShade < 0.98) {
        ctx.fillStyle = `rgba(10,15,26,${(1 - rowDepthShade) * 0.58})`;
        ctx.fillRect(0, yTop, 512, rowH);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = Math.min(4, aniso);
    tex.needsUpdate = true;
    return tex;
  };

  const createGrandstandFasciaTexture = (aniso: number): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const ctx = c.getContext('2d')!;

    // Deep graphite anodized fascia base
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#1e2633');
    grad.addColorStop(0.5, '#151b24');
    grad.addColorStop(1, '#0f141c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 64);

    // Top & bottom machined silver trim hairlines
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    ctx.fillRect(0, 0, 512, 2);
    ctx.fillStyle = 'rgba(148,163,184,0.32)';
    ctx.fillRect(0, 62, 512, 2);

    // Sober modular panel seams + minimal architectural motorsport signage blocks
    const panels = 4;
    const pw = 512 / panels;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = ['GRANDSTAND', 'CIRCUIT GP', 'SECTOR', 'PADDOCK'];

    for (let i = 0; i < panels; i++) {
      const x0 = i * pw;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x0, 2, 1.5, 60);

      // Subtle slanted chevron motif on left edge of panel
      ctx.fillStyle = 'rgba(226,232,240,0.20)';
      ctx.beginPath();
      ctx.moveTo(x0 + 8, 52);
      ctx.lineTo(x0 + 18, 12);
      ctx.lineTo(x0 + 25, 12);
      ctx.lineTo(x0 + 15, 52);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(203,213,225,0.78)';
      ctx.font = '700 13px "Inter", system-ui, sans-serif';
      ctx.fillText(labels[i % labels.length], x0 + pw * 0.56, 33);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = Math.min(4, aniso);
    tex.needsUpdate = true;
    return tex;
  };

  const gsConcreteTex = createGrandstandConcreteTexture(maxAnisotropy);
  const gsCrowdTex = createGrandstandCrowdTexture(maxAnisotropy, isNightLit);
  const gsFasciaTex = createGrandstandFasciaTexture(maxAnisotropy);

  const unitBoxBase = new THREE.BoxGeometry(1, 1, 1);
  const unitBoxGeo = unitBoxBase.toNonIndexed();
  unitBoxBase.dispose();
  const unitBoxPosAttr = unitBoxGeo.attributes.position;
  const unitBoxNormAttr = unitBoxGeo.attributes.normal;
  const unitBoxUvAttr = unitBoxGeo.attributes.uv;
  const unitVertCount = unitBoxPosAttr.count;

  interface StandBuffer {
    pos: number[];
    norm: number[];
    uv: number[];
    col: number[];
  }
  const makeStandBuffer = (): StandBuffer => ({ pos: [], norm: [], uv: [], col: [] });
  const concBuf = makeStandBuffer();
  const steelBuf = makeStandBuffer();
  const crowdBuf = makeStandBuffer();
  const fasciaBuf = makeStandBuffer();

  const _gsPos = new THREE.Vector3();
  const _gsNorm = new THREE.Vector3();
  const _gsScale = new THREE.Vector3();
  const _gsEuler = new THREE.Euler();
  const _gsQuat = new THREE.Quaternion();
  const _gsLocalMat = new THREE.Matrix4();
  const _gsWorldMat = new THREE.Matrix4();
  const _gsNormMat = new THREE.Matrix3();
  const _gsCol = new THREE.Color();
  const _q0 = new THREE.Vector3();
  const _q1 = new THREE.Vector3();
  const _q2 = new THREE.Vector3();
  const _q3 = new THREE.Vector3();
  const _qE1 = new THREE.Vector3();
  const _qE2 = new THREE.Vector3();
  const _qN = new THREE.Vector3();

  const pushStandBox = (
    buf: StandBuffer,
    basis: THREE.Matrix4,
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    hexColor: number,
    rz = 0,
    uvMeters = 8
  ) => {
    _gsPos.set(lx, ly, lz);
    _gsEuler.set(0, 0, rz);
    _gsQuat.setFromEuler(_gsEuler);
    _gsScale.set(w, h, d);
    _gsLocalMat.compose(_gsPos, _gsQuat, _gsScale);
    _gsWorldMat.multiplyMatrices(basis, _gsLocalMat);
    _gsNormMat.getNormalMatrix(_gsWorldMat);
    _gsCol.setHex(hexColor);

    const invUv = uvMeters > 0 ? 1 / uvMeters : 0;
    for (let v = 0; v < unitVertCount; v++) {
      const lnx = unitBoxNormAttr.getX(v);
      const lny = unitBoxNormAttr.getY(v);
      const uRaw = unitBoxUvAttr.getX(v);
      const vRaw = unitBoxUvAttr.getY(v);
      let u = uRaw;
      let vv = vRaw;
      if (invUv > 0) {
        if (Math.abs(lnx) > 0.5) {
          u = uRaw * d * invUv;
          vv = vRaw * h * invUv;
        } else if (Math.abs(lny) > 0.5) {
          u = uRaw * w * invUv;
          vv = vRaw * d * invUv;
        } else {
          u = uRaw * w * invUv;
          vv = vRaw * h * invUv;
        }
      }

      _gsPos.fromBufferAttribute(unitBoxPosAttr, v).applyMatrix4(_gsWorldMat);
      _gsNorm.fromBufferAttribute(unitBoxNormAttr, v).applyMatrix3(_gsNormMat).normalize();
      buf.pos.push(_gsPos.x, _gsPos.y, _gsPos.z);
      buf.norm.push(_gsNorm.x, _gsNorm.y, _gsNorm.z);
      buf.uv.push(u, vv);
      buf.col.push(_gsCol.r, _gsCol.g, _gsCol.b);
    }
  };

  const pushStandQuad = (
    buf: StandBuffer,
    basis: THREE.Matrix4,
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    x3: number, y3: number, z3: number,
    u0: number, v0: number,
    u1: number, v1: number,
    hexColor: number
  ) => {
    _q0.set(x0, y0, z0).applyMatrix4(basis);
    _q1.set(x1, y1, z1).applyMatrix4(basis);
    _q2.set(x2, y2, z2).applyMatrix4(basis);
    _q3.set(x3, y3, z3).applyMatrix4(basis);
    _qE1.subVectors(_q1, _q0);
    _qE2.subVectors(_q2, _q0);
    _qN.crossVectors(_qE1, _qE2).normalize();
    _gsCol.setHex(hexColor);

    const pushV = (p: THREE.Vector3, u: number, v: number) => {
      buf.pos.push(p.x, p.y, p.z);
      buf.norm.push(_qN.x, _qN.y, _qN.z);
      buf.uv.push(u, v);
      buf.col.push(_gsCol.r, _gsCol.g, _gsCol.b);
    };
    pushV(_q0, u0, v0);
    pushV(_q1, u1, v0);
    pushV(_q2, u1, v1);
    pushV(_q0, u0, v0);
    pushV(_q2, u1, v1);
    pushV(_q3, u0, v1);
  };

  const pushThinBeam = (
    buf: StandBuffer,
    basis: THREE.Matrix4,
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    thicknessY: number,
    thicknessZ: number,
    hexColor: number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const angle = Math.atan2(dy, dx);
    pushStandBox(buf, basis, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, len, thicknessY, thicknessZ, hexColor, angle, 0);
  };

  const buildStandGeometry = (buf: StandBuffer): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.computeBoundingSphere();
    return geo;
  };

  const appendGrandstand = (opts: GrandstandConfig) => {
    const { tFrac, lateralDist, length, doubleDeck, roofless, accentHex } = opts;
    const normT = ((tFrac % 1) + 1) % 1;
    const s = samples[Math.floor(normT * SAMPLE_COUNT) % SAMPLE_COUNT];

    const wx = s.point.x + s.right.x * lateralDist;
    const wz = s.point.z + s.right.z * lateralDist;
    const wy = s.bankAngle !== 0 ? Math.max(s.point.y, getTerrainHeight(wx, wz) + 0.25) : s.point.y;

    // Track-aligned right-handed basis: +X outward away from track, +Z forward along stand, +Y perpendicular up
    const sideSign = lateralDist >= 0 ? 1 : -1;
    const xAxis = new THREE.Vector3(s.right.x * sideSign, 0, s.right.z * sideSign).normalize();
    const zAxis = s.tangent.clone().multiplyScalar(-sideSign).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    basis.setPosition(wx, wy, wz);

    for (const frac of [-0.38, 0, 0.38]) {
      grandstandSpots.push({
        x: wx + zAxis.x * (length * frac) + xAxis.x * 2.5,
        z: wz + zAxis.z * (length * frac) + xAxis.z * 2.5,
      });
    }

    // Refined architectural concrete & brushed steel palette
    const CONC_MAIN = 0xbac2cd;
    const CONC_STEP = 0x9aa4b2;
    const CONC_DARK = 0x707b8a;
    const CONC_PORTAL = 0x202733;
    const ROOF_CLAD = 0xc5ccd6;
    const ROOF_SOFFIT = 0x525c6b;
    const STEEL_FRAME = 0x454f5e;
    const STEEL_DARK = 0x2e3643;
    const RAIL_METAL = 0x2a313d;

    const halfL = length * 0.5;
    const innerHalfL = halfL - 0.68;
    const bayCount = Math.max(4, Math.round(length / 13.5));
    const bayStep = (length - 2.4) / bayCount;
    const aisleZList: number[] = [];
    for (let b = 1; b < bayCount; b++) {
      aisleZList.push(-halfL + 1.2 + b * bayStep);
    }

    // Build contiguous horizontal Z-spans between stair aisles so crowd textures never clip through stairs
    const seatSpans: Array<[number, number]> = [];
    const aisleHalfW = 0.62;
    let cursorZ = -innerHalfL;
    for (const az of aisleZList) {
      const spanEnd = az - aisleHalfW;
      if (spanEnd - cursorZ > 0.35) seatSpans.push([cursorZ, spanEnd]);
      cursorZ = az + aisleHalfW;
    }
    if (innerHalfL - cursorZ > 0.35) seatSpans.push([cursorZ, innerHalfL]);

    const pushSafetyRailing = (rx: number, ryBase: number, zStart: number, zEnd: number, railH = 0.96, postSpacing = 3.2) => {
      const rLen = zEnd - zStart;
      if (rLen < 0.4) return;
      const rMid = (zStart + zEnd) * 0.5;
      // Top handrail + mid guard rail
      pushStandBox(steelBuf, basis, rx, ryBase + railH, rMid, 0.08, 0.07, rLen, RAIL_METAL, 0, 0);
      pushStandBox(steelBuf, basis, rx, ryBase + railH * 0.54, rMid, 0.05, 0.045, rLen, STEEL_FRAME, 0, 0);
      const posts = Math.max(2, Math.round(rLen / postSpacing));
      for (let p = 0; p <= posts; p++) {
        const pz = zStart + (p / posts) * rLen;
        pushStandBox(steelBuf, basis, rx, ryBase + railH * 0.5, pz, 0.06, railH, 0.06, STEEL_DARK, 0, 0);
      }
    };

    const pushDeckSeating = (
      xStart: number,
      yStart: number,
      tierCount: number,
      stepX: number,
      stepY: number,
      shadedByCanopy: boolean
    ) => {
      const xEnd = xStart + tierCount * stepX;
      const yEnd = yStart + tierCount * stepY;

      for (let t = 0; t < tierCount; t++) {
        const tx = xStart + t * stepX;
        const txNext = tx + stepX;
        const ty = yStart + t * stepY;
        const tyBot = ty - stepY;

        // Concrete structural riser + overhanging step nosing
        pushStandBox(concBuf, basis, tx + stepX * 0.5, ty - stepY * 0.5, 0, stepX, stepY, length - 1.0, CONC_STEP, 0, 8);
        pushStandBox(concBuf, basis, tx + 0.03, ty + 0.03, 0, 0.14, 0.08, length - 1.0, CONC_MAIN, 0, 8);

        // Realistic textured crowd seating bands split cleanly around stair aisles (1:1 row mapping prevents slicing)
        const rowIdx = t % 8;
        const v0 = rowIdx / 8 + 0.004;
        const v1 = (rowIdx + 1) / 8 - 0.004;
        // Bake subtle canopy shadow gradient toward upper rows so overhangs read crisply on mobile too
        const crowdTint = shadedByCanopy
          ? (t >= tierCount - 2 ? 0x9aa4b4 : t >= tierCount - 3 ? 0xb8c0cc : 0xdde2e8)
          : 0xe6eaf0;

        for (const [za, zb] of seatSpans) {
          const u0 = (za + halfL) / 10.5;
          const u1 = (zb + halfL) / 10.5;
          pushStandQuad(
            crowdBuf,
            basis,
            tx + 0.08, ty + 0.06, za,
            tx + 0.08, ty + 0.06, zb,
            txNext - 0.02, ty + stepY * 0.92, zb,
            txNext - 0.02, ty + stepY * 0.92, za,
            u0, v0, u1, v1,
            crowdTint
          );
        }

        // Real concrete stairway treads inside each aisle cutout
        for (const az of aisleZList) {
          // Two intermediate stair treads per seating tier
          pushStandBox(concBuf, basis, tx + stepX * 0.25, tyBot + stepY * 0.58, az, stepX * 0.54, stepY * 0.36, aisleHalfW * 2.0, CONC_MAIN, 0, 4);
          pushStandBox(concBuf, basis, tx + stepX * 0.75, ty + 0.08, az, stepX * 0.54, stepY * 0.36, aisleHalfW * 2.0, CONC_MAIN, 0, 4);
        }
      }

      // Centered steel safety handrails running cleanly up each stairway
      for (const az of aisleZList) {
        pushThinBeam(steelBuf, basis, xStart + 0.15, yStart + 0.96, az, xEnd - 0.1, yEnd + 0.88, az, 0.055, 0.055, RAIL_METAL);
        pushStandBox(steelBuf, basis, xStart + 0.2, yStart + 0.48, az, 0.05, 0.96, 0.05, STEEL_DARK, 0, 0);
        pushStandBox(steelBuf, basis, xEnd - 0.2, yEnd + 0.44, az, 0.05, 0.88, 0.05, STEEL_DARK, 0, 0);
      }
    };

    const pushFasciaBand = (fx: number, fy: number, fh: number, fLen: number, rz = 0, useAccent = false) => {
      const hHalf = fh * 0.5;
      const zHalf = fLen * 0.5;
      if (useAccent) {
        pushStandBox(steelBuf, basis, fx, fy, 0, 0.08, fh, fLen, accentHex, rz, 0);
      } else {
        const uRepeat = Math.max(1, Math.round(fLen / 18));
        pushStandQuad(
          fasciaBuf, basis,
          fx, fy - hHalf, -zHalf,
          fx, fy - hHalf, zHalf,
          fx, fy + hHalf, zHalf,
          fx, fy + hHalf, -zHalf,
          0, 0, uRepeat, 1,
          0xffffff
        );
      }
    };

    if (doubleDeck) {
      // Grounded concrete podium plinth (-2.4..+1.82) with crisp drip coping
      pushStandBox(concBuf, basis, 1.0, -0.29, 0, 14.8, 4.22, length, CONC_MAIN, 0, 8);
      pushStandBox(concBuf, basis, -6.32, 1.84, 0, 0.36, 0.18, length + 0.16, CONC_DARK, 0, 8);

      // Front lower parapet wall + sober signage fascia + accent hairline + steel perimeter railing
      pushStandBox(concBuf, basis, -6.15, 2.26, 0, 0.42, 0.72, length, CONC_MAIN, 0, 8);
      pushFasciaBand(-6.40, 2.26, 0.62, length - 0.3, 0, false);
      pushStandBox(steelBuf, basis, -6.41, 1.92, 0, 0.05, 0.10, length - 0.2, accentHex, 0, 0);
      pushSafetyRailing(-6.12, 2.62, -halfL + 0.3, halfL - 0.3, 0.68, 3.2);

      // Lower Bowl: 5 concrete stepped tiers with crowd texture & aisles
      const lowerStart = -5.65;
      pushDeckSeating(lowerStart, 2.42, 5, 1.44, 0.72, true);

      // Concourse recessed rear wall with dark entry portals & structural H-columns
      pushStandBox(concBuf, basis, 7.65, 7.6, 0, 0.65, 11.6, length - 0.2, CONC_MAIN, 0, 8);
      for (const az of aisleZList) {
        // Dark concourse entry vomitory portals behind each lower-bowl aisle
        pushStandBox(concBuf, basis, 7.28, 4.1, az, 0.14, 2.5, 2.0, CONC_PORTAL, 0, 0);
        pushStandBox(concBuf, basis, 7.26, 9.6, az, 0.14, 2.3, 2.0, CONC_PORTAL, 0, 0);
      }
      // Subtle recessed shaded under-deck concourse shadow band
      pushStandBox(concBuf, basis, 2.1, 4.6, 0, 1.1, 4.6, length - 0.8, CONC_DARK, 0, 8);

      const colCount = Math.max(5, Math.round(length / 15));
      for (let c = 0; c <= colCount; c++) {
        const cz = -halfL + 1.2 + (c / colCount) * (length - 2.4);
        // Rear steel column + base flange + upper-deck cantilever girder
        pushStandBox(steelBuf, basis, 8.05, 8.2, cz, 0.50, 13.0, 0.52, STEEL_FRAME, 0, 0);
        pushStandBox(steelBuf, basis, 8.05, 1.9, cz, 0.82, 0.34, 0.82, STEEL_DARK, 0, 0);
        pushStandBox(steelBuf, basis, 2.0, 7.02, cz, 9.2, 0.44, 0.38, STEEL_FRAME, 0, 0);
        // Angled partial cantilevered canopy truss + diagonal steel tension stay rod
        pushThinBeam(steelBuf, basis, -3.25, 15.62, cz, 8.35, 14.22, cz, 0.36, 0.32, STEEL_FRAME);
        pushThinBeam(steelBuf, basis, -0.6, 15.32, cz, 7.85, 11.4, cz, 0.14, 0.14, STEEL_DARK);
        // Rear mast stub anchoring upper tie cable
        pushStandBox(steelBuf, basis, 8.05, 15.4, cz, 0.28, 2.2, 0.28, STEEL_DARK, 0, 0);
        pushThinBeam(steelBuf, basis, -2.6, 15.72, cz, 8.05, 16.4, cz, 0.08, 0.08, RAIL_METAL);
      }

      // Cantilevered Upper Deck structural underside slab + front signage fascia + glass/steel balustrade
      pushStandBox(concBuf, basis, 2.3, 6.84, 0, 9.6, 0.56, length, CONC_STEP, 0, 8);
      pushStandBox(concBuf, basis, -2.55, 7.18, 0, 0.52, 0.96, length + 0.3, CONC_MAIN, 0, 8);
      pushFasciaBand(-2.85, 7.20, 0.78, length + 0.2, 0, false);
      pushStandBox(steelBuf, basis, -2.86, 6.76, 0, 0.06, 0.12, length + 0.2, accentHex, 0, 0);
      pushSafetyRailing(-2.52, 7.66, -halfL, halfL, 0.86, 2.8);

      // Upper Deck: 5 elevated concrete tiers with crowd texture & aisles
      pushDeckSeating(-2.15, 7.85, 5, 1.56, 0.82, true);

      // Clean architectural side cheek panels (sloped monoliths framed by steel pilasters — no chunky stairs!)
      for (const endSign of [-1, 1]) {
        const zFace = endSign * halfL;
        const zIn = endSign * (halfL - 0.62);
        const zMid = (zFace + zIn) * 0.5;
        pushStandBox(concBuf, basis, 1.2, 8.0, zMid, 12.6, 12.4, 0.62, CONC_MAIN, 0, 8);
        // Clean outer architectural inset panel
        const zPanel = endSign * (halfL + 0.03);
        const zPil = endSign * (halfL + 0.04);
        pushStandBox(concBuf, basis, 2.2, 8.2, zPanel, 9.2, 9.4, 0.06, CONC_STEP, 0, 8);
        // Slim vertical steel pilasters framing the side wall
        pushStandBox(steelBuf, basis, -4.95, 8.0, zPil, 0.32, 12.6, 0.12, STEEL_FRAME, 0, 0);
        pushStandBox(steelBuf, basis, 2.4, 8.0, zPil, 0.22, 12.6, 0.10, STEEL_DARK, 0, 0);
        pushStandBox(steelBuf, basis, 7.35, 8.0, zPil, 0.32, 12.6, 0.12, STEEL_FRAME, 0, 0);
        // Sloped side fascia edge cap matching canopy pitch
        pushThinBeam(steelBuf, basis, -3.45, 15.86, zMid, 8.45, 14.42, zMid, 0.28, 0.72, STEEL_DARK);
      }

      // Partial cantilevered canopy roof (covers back ~85% of upper deck so front catches sun and casts a crisp diagonal shadow!)
      pushStandBox(concBuf, basis, 2.55, 15.16, 0, 11.8, 0.30, length + 1.4, ROOF_CLAD, -0.12, 8);
      pushStandBox(concBuf, basis, 2.55, 14.95, 0, 11.4, 0.14, length + 1.1, ROOF_SOFFIT, -0.12, 0);
      // Canopy purlins running along stand length
      for (const px of [-2.4, 0.2, 2.8, 5.4]) {
        const py = 14.92 + (2.55 - px) * 0.12;
        pushStandBox(steelBuf, basis, px, py, 0, 0.18, 0.18, length + 0.8, STEEL_DARK, -0.12, 0);
      }
      // Crisp thin front rain gutter / fascia lip + subtle circuit accent stripe
      pushStandBox(steelBuf, basis, -3.32, 15.86, 0, 0.20, 0.44, length + 1.48, STEEL_DARK, -0.12, 0);
      pushStandBox(steelBuf, basis, -3.42, 15.88, 0, 0.06, 0.18, length + 1.50, accentHex, -0.12, 0);
      if (isNightLit) {
        pushStandBox(steelBuf, basis, -2.55, 14.84, 0, 0.22, 0.08, length - 0.6, 0xe8edf5, -0.12, 0);
      }
    } else if (roofless) {
      // Open-air roofless single-tier architectural grandstand
      pushStandBox(concBuf, basis, 0.1, -0.29, 0, 12.6, 4.22, length, CONC_MAIN, 0, 8);
      pushStandBox(concBuf, basis, -6.12, 1.84, 0, 0.34, 0.16, length + 0.14, CONC_DARK, 0, 8);

      pushStandBox(concBuf, basis, -5.95, 2.22, 0, 0.40, 0.68, length, CONC_MAIN, 0, 8);
      pushFasciaBand(-6.19, 2.22, 0.58, length - 0.3, 0, false);
      pushStandBox(steelBuf, basis, -6.20, 1.90, 0, 0.05, 0.09, length - 0.2, accentHex, 0, 0);
      pushSafetyRailing(-5.94, 2.56, -halfL + 0.3, halfL - 0.3, 0.64, 3.2);

      pushDeckSeating(-5.42, 2.40, 6, 1.48, 0.72, false);

      // Clean rear wall with coping cap, dark vomitories & steel safety balustrade
      pushStandBox(concBuf, basis, 4.95, 4.55, 0, 0.58, 5.5, length - 0.2, CONC_MAIN, 0, 8);
      pushStandBox(concBuf, basis, 4.95, 7.38, 0, 0.74, 0.22, length, CONC_DARK, 0, 8);
      pushSafetyRailing(4.95, 7.49, -halfL + 0.4, halfL - 0.4, 0.88, 3.0);
      for (const az of aisleZList) {
        pushStandBox(concBuf, basis, 4.62, 5.1, az, 0.12, 2.0, 1.8, CONC_PORTAL, 0, 0);
      }

      // Clean sloped solid architectural side cheek walls framed with slim steel caps
      for (const endSign of [-1, 1]) {
        const zOuter = endSign * halfL;
        const zInner = endSign * (halfL - 0.60);
        const zMid = (zOuter + zInner) * 0.5;
        const zPil = endSign * (halfL + 0.02);
        // Outer and inner sloped trapezoid faces (right-handed outward normals)
        if (endSign > 0) {
          pushStandQuad(concBuf, basis, -5.9, 1.8, zOuter, 4.9, 1.8, zOuter, 4.9, 7.4, zOuter, -5.9, 2.8, zOuter, 0, 0, 1.35, 0.7, CONC_MAIN);
          pushStandQuad(concBuf, basis, 4.9, 1.8, zInner, -5.9, 1.8, zInner, -5.9, 2.8, zInner, 4.9, 7.4, zInner, 0, 0, 1.35, 0.7, CONC_STEP);
        } else {
          pushStandQuad(concBuf, basis, 4.9, 1.8, zOuter, -5.9, 1.8, zOuter, -5.9, 2.8, zOuter, 4.9, 7.4, zOuter, 0, 0, 1.35, 0.7, CONC_MAIN);
          pushStandQuad(concBuf, basis, -5.9, 1.8, zInner, 4.9, 1.8, zInner, 4.9, 7.4, zInner, -5.9, 2.8, zInner, 0, 0, 1.35, 0.7, CONC_STEP);
        }
        // Front vertical cheek cap closing the leading edge
        pushStandBox(concBuf, basis, -5.9, 2.3, zMid, 0.16, 1.0, 0.60, CONC_MAIN, 0, 8);
        // Top sloped steel coping cap bridging zOuter and zInner seamlessly
        pushThinBeam(steelBuf, basis, -5.94, 2.86, zMid, 4.96, 7.44, zMid, 0.24, 0.66, STEEL_DARK);
        pushStandBox(steelBuf, basis, 4.95, 4.6, zPil, 0.28, 5.6, 0.10, STEEL_FRAME, 0, 0);
      }
    } else {
      // Single-tier architectural corner grandstand with partial cantilevered canopy
      pushStandBox(concBuf, basis, 0.1, -0.29, 0, 12.6, 4.22, length, CONC_MAIN, 0, 8);
      pushStandBox(concBuf, basis, -6.12, 1.84, 0, 0.34, 0.16, length + 0.14, CONC_DARK, 0, 8);

      pushStandBox(concBuf, basis, -5.95, 2.22, 0, 0.40, 0.68, length, CONC_MAIN, 0, 8);
      pushFasciaBand(-6.19, 2.22, 0.58, length - 0.3, 0, false);
      pushStandBox(steelBuf, basis, -6.20, 1.90, 0, 0.05, 0.09, length - 0.2, accentHex, 0, 0);
      pushSafetyRailing(-5.94, 2.56, -halfL + 0.3, halfL - 0.3, 0.64, 3.2);

      pushDeckSeating(-5.42, 2.40, 6, 1.48, 0.72, true);

      // Rear wall with recessed dark entry portals & steel H-columns
      pushStandBox(concBuf, basis, 5.2, 5.2, 0, 0.58, 6.8, length - 0.2, CONC_MAIN, 0, 8);
      for (const az of aisleZList) {
        pushStandBox(concBuf, basis, 4.88, 5.1, az, 0.12, 2.1, 1.8, CONC_PORTAL, 0, 0);
      }

      const colCount = Math.max(4, Math.round(length / 14.5));
      for (let c = 0; c <= colCount; c++) {
        const cz = -halfL + 1.2 + (c / colCount) * (length - 2.4);
        pushStandBox(steelBuf, basis, 5.58, 5.65, cz, 0.46, 7.8, 0.48, STEEL_FRAME, 0, 0);
        pushStandBox(steelBuf, basis, 5.58, 1.9, cz, 0.74, 0.30, 0.74, STEEL_DARK, 0, 0);
        pushThinBeam(steelBuf, basis, -3.55, 9.88, cz, 5.75, 8.67, cz, 0.32, 0.28, STEEL_FRAME);
        pushThinBeam(steelBuf, basis, -0.8, 9.52, cz, 5.4, 6.4, cz, 0.12, 0.12, STEEL_DARK);
      }

      // Clean architectural side cheek walls framed with steel pilasters & sloped roof cap
      for (const endSign of [-1, 1]) {
        const zMid = endSign * (halfL - 0.31);
        const zPil = endSign * (halfL + 0.03);
        pushStandBox(concBuf, basis, 0.15, 5.15, zMid, 10.6, 6.7, 0.60, CONC_MAIN, 0, 8);
        pushStandBox(concBuf, basis, 0.65, 5.15, endSign * (halfL + 0.02), 8.2, 4.8, 0.06, CONC_STEP, 0, 8);
        pushStandBox(steelBuf, basis, -5.0, 5.15, zPil, 0.26, 6.8, 0.10, STEEL_FRAME, 0, 0);
        pushStandBox(steelBuf, basis, 5.3, 5.15, zPil, 0.26, 6.8, 0.10, STEEL_FRAME, 0, 0);
        pushThinBeam(steelBuf, basis, -3.7, 10.12, zMid, 5.85, 8.88, zMid, 0.24, 0.66, STEEL_DARK);
      }

      // Partial cantilevered canopy roof (leaves front edge open to sun for crisp canopy shadow across seating)
      pushStandBox(concBuf, basis, 1.15, 9.54, 0, 9.4, 0.26, length + 1.2, ROOF_CLAD, -0.13, 8);
      pushStandBox(concBuf, basis, 1.15, 9.36, 0, 9.0, 0.12, length + 0.9, ROOF_SOFFIT, -0.13, 0);
      for (const px of [-2.4, 0.0, 2.4, 4.4]) {
        const py = 9.33 + (1.15 - px) * 0.13;
        pushStandBox(steelBuf, basis, px, py, 0, 0.15, 0.16, length + 0.7, STEEL_DARK, -0.13, 0);
      }
      pushStandBox(steelBuf, basis, -3.52, 10.16, 0, 0.18, 0.38, length + 1.28, STEEL_DARK, -0.13, 0);
      pushStandBox(steelBuf, basis, -3.60, 10.18, 0, 0.06, 0.16, length + 1.30, accentHex, -0.13, 0);
      if (isNightLit) {
        pushStandBox(steelBuf, basis, -2.85, 9.26, 0, 0.20, 0.07, length - 0.5, 0xe8edf5, -0.13, 0);
      }
    }
  };

  for (const gsCfg of allGrandstands) {
    appendGrandstand(gsCfg);
  }

  unitBoxGeo.dispose();

  const canCastStandShadows = !isMobileTrackPerf && !isSingapore && !isAbuDhabi && enableShadows;

  const canReceiveStandShadows = !isMobileTrackPerf && !isSingapore && !isAbuDhabi && enableShadows;

  const standConcGeo = buildStandGeometry(concBuf);
  const standConcMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: gsConcreteTex,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.16,
    ...(isNightLit ? { emissive: 0x262f3b, emissiveIntensity: 0.30 } : {}),
  });
  const standConcMesh = new THREE.Mesh(standConcGeo, standConcMat);
  standConcMesh.castShadow = canCastStandShadows;
  standConcMesh.receiveShadow = canReceiveStandShadows;
  standConcMesh.frustumCulled = true;
  group.add(standConcMesh);

  const standSteelGeo = buildStandGeometry(steelBuf);
  const standSteelMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.44,
    metalness: 0.62,
    envMapIntensity: 0.36,
    ...(isNightLit ? { emissive: 0x1b222d, emissiveIntensity: 0.26 } : {}),
  });
  const standSteelMesh = new THREE.Mesh(standSteelGeo, standSteelMat);
  standSteelMesh.castShadow = canCastStandShadows;
  standSteelMesh.receiveShadow = canReceiveStandShadows;
  standSteelMesh.frustumCulled = true;
  group.add(standSteelMesh);

  const standCrowdGeo = buildStandGeometry(crowdBuf);
  const standCrowdMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: gsCrowdTex,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.12,
    ...(isNightLit ? { emissive: 0x3b4252, emissiveMap: gsCrowdTex, emissiveIntensity: 0.42 } : {}),
  });
  const standCrowdMesh = new THREE.Mesh(standCrowdGeo, standCrowdMat);
  standCrowdMesh.castShadow = false;
  standCrowdMesh.receiveShadow = canReceiveStandShadows;
  standCrowdMesh.frustumCulled = true;
  group.add(standCrowdMesh);

  const standFasciaGeo = buildStandGeometry(fasciaBuf);
  const standFasciaMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: gsFasciaTex,
    roughness: 0.48,
    metalness: 0.24,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
    ...(isNightLit ? { emissive: 0x334155, emissiveMap: gsFasciaTex, emissiveIntensity: 0.50 } : {}),
  });
  const standFasciaMesh = new THREE.Mesh(standFasciaGeo, standFasciaMat);
  standFasciaMesh.castShadow = false;
  standFasciaMesh.receiveShadow = canReceiveStandShadows;
  standFasciaMesh.frustumCulled = true;
  group.add(standFasciaMesh);

  disposables.push(
    gsConcreteTex,
    gsCrowdTex,
    gsFasciaTex,
    standConcGeo,
    standConcMat,
    standSteelGeo,
    standSteelMat,
    standCrowdGeo,
    standCrowdMat,
    standFasciaGeo,
    standFasciaMat
  );

  // 10a. Stylized Low-Poly Observation Tower Landmark (e.g. COTA Austin Carousel/Stadium Infield, 1 single draw call!)
  if (def.observationTower) {
    const twX = def.observationTower[0] * scaleXZ;
    const twZ = def.observationTower[1] * scaleXZ;
    const twY = getTerrainHeight(twX, twZ) - 1.2;
    grandstandSpots.push({ x: twX, z: twZ });

    const twPositions: number[] = [];
    const twNormals: number[] = [];
    const twColors: number[] = [];
    const twBoxBase = new THREE.BoxGeometry(1, 1, 1);
    const twBox = twBoxBase.toNonIndexed();
    twBoxBase.dispose();
    const twPosAttr = twBox.attributes.position;
    const twNormAttr = twBox.attributes.normal;
    const twVerts = twPosAttr.count;
    const _twP = new THREE.Vector3();
    const _twN = new THREE.Vector3();
    const _twS = new THREE.Vector3();
    const _twE = new THREE.Euler();
    const _twQ = new THREE.Quaternion();
    const _twMat = new THREE.Matrix4();
    const _twNMat = new THREE.Matrix3();
    const _twCol = new THREE.Color();

    const pushTowerBox = (
      lx: number,
      ly: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      rx: number,
      ry: number,
      rz: number,
      hex: number
    ) => {
      _twP.set(twX + lx, twY + ly, twZ + lz);
      _twE.set(rx, ry, rz, 'YXZ');
      _twQ.setFromEuler(_twE);
      _twS.set(w, h, d);
      _twMat.compose(_twP, _twQ, _twS);
      _twNMat.getNormalMatrix(_twMat);
      _twCol.setHex(hex);
      for (let v = 0; v < twVerts; v++) {
        _twP.fromBufferAttribute(twPosAttr, v).applyMatrix4(_twMat);
        _twN.fromBufferAttribute(twNormAttr, v).applyMatrix3(_twNMat).normalize();
        twPositions.push(_twP.x, _twP.y, _twP.z);
        twNormals.push(_twN.x, _twN.y, _twN.z);
        twColors.push(_twCol.r, _twCol.g, _twCol.b);
      }
    };

    const TW_CONCRETE = 0x64748b;
    const TW_LIGHT = 0xe2e8f0;
    const TW_DARK = 0x1e293b;
    const TW_NAVY = 0x0f172a;
    const TW_SILVER = 0xcbd5e1;
    const TW_RED = 0xdc2626;
    const TW_GLASS = 0x38bdf8;

    // Stepped plaza podium & central core
    pushTowerBox(0, 1.5, 0, 26, 3.0, 26, 0, 0, 0, TW_CONCRETE);
    pushTowerBox(0, 1.5, 0, 26, 3.0, 26, 0, Math.PI / 4, 0, TW_CONCRETE);
    pushTowerBox(0, 3.6, 0, 18, 1.4, 18, 0, Math.PI / 8, 0, TW_LIGHT);
    pushTowerBox(0, 35.0, 0, 5.2, 64.0, 5.2, 0, 0, 0, TW_DARK);
    pushTowerBox(0, 35.0, 0, 5.6, 1.6, 5.6, 0, Math.PI / 4, 0, TW_RED);
    // Four structural silver steel support struts around shaft
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const sx = Math.cos(a) * 4.1;
      const sz = Math.sin(a) * 4.1;
      pushTowerBox(sx, 31.0, sz, 1.1, 56.0, 1.1, 0, a, 0.03, TW_SILVER);
    }

    // Elevated panoramic Observation Deck Pod (y = 58..64m)
    pushTowerBox(0, 58.6, 0, 17.5, 1.8, 17.5, 0, 0, 0, TW_NAVY);
    pushTowerBox(0, 58.6, 0, 17.5, 1.8, 17.5, 0, Math.PI / 4, 0, TW_NAVY);
    pushTowerBox(0, 61.2, 0, 15.8, 3.4, 15.8, 0, 0, 0, TW_GLASS);
    pushTowerBox(0, 61.2, 0, 15.8, 3.4, 15.8, 0, Math.PI / 4, 0, TW_GLASS);
    pushTowerBox(0, 63.4, 0, 18.2, 1.3, 18.2, 0, 0, 0, TW_NAVY);
    pushTowerBox(0, 63.4, 0, 18.2, 1.3, 18.2, 0, Math.PI / 4, 0, TW_NAVY);
    pushTowerBox(0, 63.6, 0, 18.6, 0.55, 18.6, 0, Math.PI / 8, 0, TW_RED);

    // Sweeping Crimson COTA Steel Veil Arch Canopy rising from plaza up over observation pod
    const veilSteps = 12;
    for (let v = 0; v < veilSteps; v++) {
      const u = (v + 0.5) / veilSteps;
      const vy = 4.5 + u * 66.5;
      const vx = THREE.MathUtils.lerp(11.5, -3.5, Math.pow(u, 1.15));
      const tilt = THREE.MathUtils.lerp(-0.18, 0.36, u);
      const spanZ = THREE.MathUtils.lerp(13.5, 8.2, u * 0.65);
      pushTowerBox(vx, vy, -spanZ * 0.5, 1.25, 6.4, 1.1, 0, 0, tilt, TW_RED);
      pushTowerBox(vx, vy, spanZ * 0.5, 1.25, 6.4, 1.1, 0, 0, tilt, TW_RED);
      pushTowerBox(vx + 0.4, vy, 0, 0.65, 0.9, spanZ + 1.0, 0, 0, tilt, v % 2 === 0 ? TW_RED : TW_LIGHT);
    }
    // Crown mast spire
    pushTowerBox(0, 71.0, 0, 0.9, 14.0, 0.9, 0, 0, 0, TW_LIGHT);

    twBox.dispose();
    const towerGeo = new THREE.BufferGeometry();
    towerGeo.setAttribute('position', new THREE.Float32BufferAttribute(twPositions, 3));
    towerGeo.setAttribute('normal', new THREE.Float32BufferAttribute(twNormals, 3));
    towerGeo.setAttribute('color', new THREE.Float32BufferAttribute(twColors, 3));
    towerGeo.computeBoundingSphere();

    const towerMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
    });
    const towerMesh = new THREE.Mesh(towerGeo, towerMat);
    towerMesh.castShadow = !isMobileTrackPerf && enableShadows;
    towerMesh.receiveShadow = !isMobileTrackPerf && enableShadows;
    group.add(towerMesh);
    disposables.push(towerGeo, towerMat);
  }

  // 10b-landmark. Stylized Low-Poly Rotating Ferris Wheel Landmark (Suzuka Paddock, 2 draw calls)
  if (def.ferrisWheel) {
    const fwX = def.ferrisWheel[0] * scaleXZ;
    const fwZ = def.ferrisWheel[1] * scaleXZ;
    const fwY = getTerrainHeight(fwX, fwZ) - 0.8;
    grandstandSpots.push({ x: fwX, z: fwZ });

    const ferrisGroup = new THREE.Group();
    ferrisGroup.position.set(fwX, fwY, fwZ);
    ferrisGroup.rotation.y = -Math.PI * 0.24;

    const fwBoxBase = new THREE.BoxGeometry(1, 1, 1);
    const fwBox = fwBoxBase.toNonIndexed();
    fwBoxBase.dispose();
    const fwPosAttr = fwBox.attributes.position;
    const fwNormAttr = fwBox.attributes.normal;
    const fwVerts = fwPosAttr.count;
    const _fwP = new THREE.Vector3();
    const _fwN = new THREE.Vector3();
    const _fwS = new THREE.Vector3();
    const _fwE = new THREE.Euler();
    const _fwQ = new THREE.Quaternion();
    const _fwMat = new THREE.Matrix4();
    const _fwNMat = new THREE.Matrix3();
    const _fwCol = new THREE.Color();

    const appendFwBox = (
      pArr: number[],
      nArr: number[],
      cArr: number[],
      lx: number,
      ly: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      rz: number,
      hex: number,
      rx = 0
    ) => {
      _fwP.set(lx, ly, lz);
      _fwE.set(rx, 0, rz, 'YXZ');
      _fwQ.setFromEuler(_fwE);
      _fwS.set(w, h, d);
      _fwMat.compose(_fwP, _fwQ, _fwS);
      _fwNMat.getNormalMatrix(_fwMat);
      _fwCol.setHex(hex);
      for (let v = 0; v < fwVerts; v++) {
        _fwP.fromBufferAttribute(fwPosAttr, v).applyMatrix4(_fwMat);
        _fwN.fromBufferAttribute(fwNormAttr, v).applyMatrix3(_fwNMat).normalize();
        pArr.push(_fwP.x, _fwP.y, _fwP.z);
        nArr.push(_fwN.x, _fwN.y, _fwN.z);
        cArr.push(_fwCol.r, _fwCol.g, _fwCol.b);
      }
    };

    const HUB_Y = 48.0;
    const WHEEL_R = 36.0;

    // 1. Static Podium & Twin A-Frame Support Towers
    const basePos: number[] = [];
    const baseNorm: number[] = [];
    const baseCol: number[] = [];
    appendFwBox(basePos, baseNorm, baseCol, 0, 1.0, 0, 34, 2.0, 22, 0, 0x64748b);
    appendFwBox(basePos, baseNorm, baseCol, 0, 2.3, 0, 28, 0.8, 16, 0, 0xe2e8f0);
    for (const zSide of [-4.4, 4.4]) {
      const legLen = Math.hypot(11.0, HUB_Y - 2.0);
      const legTilt = Math.atan2(11.0, HUB_Y - 2.0);
      appendFwBox(basePos, baseNorm, baseCol, -5.5, 2.0 + (HUB_Y - 2.0) * 0.5, zSide, 1.8, legLen, 1.8, -legTilt, 0xf8fafc);
      appendFwBox(basePos, baseNorm, baseCol, 5.5, 2.0 + (HUB_Y - 2.0) * 0.5, zSide, 1.8, legLen, 1.8, legTilt, 0xf8fafc);
      appendFwBox(basePos, baseNorm, baseCol, 0, 22.0, zSide, 12.0, 1.2, 1.2, 0, 0xdc2626);
    }
    // Central hub axle beam
    appendFwBox(basePos, baseNorm, baseCol, 0, HUB_Y, 0, 4.2, 4.2, 11.5, Math.PI / 4, 0xdc2626);

    const ferrisBaseGeo = new THREE.BufferGeometry();
    ferrisBaseGeo.setAttribute('position', new THREE.Float32BufferAttribute(basePos, 3));
    ferrisBaseGeo.setAttribute('normal', new THREE.Float32BufferAttribute(baseNorm, 3));
    ferrisBaseGeo.setAttribute('color', new THREE.Float32BufferAttribute(baseCol, 3));
    ferrisBaseGeo.computeBoundingSphere();

    // 2. Rotating Wheel Rotor (twin outer rims, 16 radial spokes, 16 colorful passenger gondolas)
    const rotPos: number[] = [];
    const rotNorm: number[] = [];
    const rotCol: number[] = [];
    const SEGS = 16;
    const gondolaColors = [0xef4444, 0xfacc15, 0x38bdf8, 0x22c55e, 0xf8fafc, 0xf97316];
    const chordOuter = 2 * WHEEL_R * Math.sin(Math.PI / SEGS) + 0.45;
    const chordInner = 2 * (WHEEL_R - 3.2) * Math.sin(Math.PI / SEGS) + 0.45;

    for (let s = 0; s < SEGS; s++) {
      const a0 = (s / SEGS) * Math.PI * 2;
      const aMid = a0 + Math.PI / SEGS;
      // Radial spoke
      const spX = Math.cos(a0) * (WHEEL_R * 0.5);
      const spY = Math.sin(a0) * (WHEEL_R * 0.5);
      for (const zRim of [-2.4, 2.4]) {
        appendFwBox(rotPos, rotNorm, rotCol, spX, spY, zRim, WHEEL_R, 0.55, 0.55, a0, 0xe2e8f0);
        // Outer & inner rim segments
        appendFwBox(
          rotPos, rotNorm, rotCol,
          Math.cos(aMid) * WHEEL_R, Math.sin(aMid) * WHEEL_R, zRim,
          0.95, chordOuter, 0.85, aMid, s % 2 === 0 ? 0xdc2626 : 0xf8fafc
        );
        appendFwBox(
          rotPos, rotNorm, rotCol,
          Math.cos(aMid) * (WHEEL_R - 3.2), Math.sin(aMid) * (WHEEL_R - 3.2), zRim,
          0.75, chordInner, 0.75, aMid, 0x94a3b8
        );
      }
      // Crossbar + Passenger Gondola pod
      const gx = Math.cos(a0) * (WHEEL_R + 0.4);
      const gy = Math.sin(a0) * (WHEEL_R + 0.4);
      const gColor = gondolaColors[s % gondolaColors.length];
      appendFwBox(rotPos, rotNorm, rotCol, gx, gy, 0, 0.65, 0.65, 5.2, a0, 0x334155);
      appendFwBox(rotPos, rotNorm, rotCol, gx, gy, 0, 3.0, 2.8, 3.4, a0, gColor);
      appendFwBox(rotPos, rotNorm, rotCol, gx, gy, 0, 3.2, 0.55, 3.6, a0, 0xf8fafc);
    }
    fwBox.dispose();

    const ferrisRotorGeo = new THREE.BufferGeometry();
    ferrisRotorGeo.setAttribute('position', new THREE.Float32BufferAttribute(rotPos, 3));
    ferrisRotorGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rotNorm, 3));
    ferrisRotorGeo.setAttribute('color', new THREE.Float32BufferAttribute(rotCol, 3));
    ferrisRotorGeo.computeBoundingSphere();

    const ferrisMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      ...(isSingapore
        ? { emissive: 0x3b4c63, emissiveIntensity: 0.62 }
        : isNightLit
          ? { emissive: 0x334155, emissiveIntensity: 0.58 }
          : {}),
      flatShading: true,
    });
    const ferrisBaseMesh = new THREE.Mesh(ferrisBaseGeo, ferrisMat);
    ferrisBaseMesh.castShadow = !isMobileTrackPerf && !isSingapore && enableShadows;
    ferrisBaseMesh.receiveShadow = !isMobileTrackPerf && !isSingapore && enableShadows;

    ferrisRotorMesh = new THREE.Mesh(ferrisRotorGeo, ferrisMat);
    ferrisRotorMesh.position.set(0, HUB_Y, 0);
    ferrisRotorMesh.castShadow = !isMobileTrackPerf && !isSingapore && enableShadows;

    ferrisGroup.add(ferrisBaseMesh, ferrisRotorMesh);
    group.add(ferrisGroup);
    disposables.push(ferrisBaseGeo, ferrisRotorGeo, ferrisMat);
  }

  // 10b. Lightweight Instanced FIA Catch-Fencing Behind Perimeter Walls & Braking Distance Boards (T1, T4, T11/12)
  const fenceSamples: Array<{ s: TrackSample; lat: number; nextLat: number; nextPt: THREE.Vector3 }> = [];
  const fenceZones = def.fenceZones;
  const fenceStep = isPaulRicard || isPortimao || isIstanbul || isAbuDhabi ? 5 : 3;
  for (const [fStart, fEnd, side] of fenceZones) {
    const i0 = Math.floor(fStart * SAMPLE_COUNT);
    const i1 = Math.min(SAMPLE_COUNT - 1, Math.floor(fEnd * SAMPLE_COUNT));
    for (let i = i0; i <= i1; i += fenceStep) {
      const s = samples[i];
      const sNext = samples[(i + fenceStep) % SAMPLE_COUNT];
      const lat = (side < 0 ? getLeftWallOffset(s.t, toPitParam(s.t)) : getRightWallOffset(toPitParam(s.t), s.t)) + side * 0.52;
      const nextLat = (side < 0 ? getLeftWallOffset(sNext.t, toPitParam(sNext.t)) : getRightWallOffset(toPitParam(sNext.t), sNext.t)) + side * 0.52;
      fenceSamples.push({ s, lat, nextLat, nextPt: sNext.point });
    }
  }
  const fencePostGeo = new THREE.BoxGeometry(0.14, 2.75, 0.14);
  const fenceRailGeo = new THREE.BoxGeometry(0.08, 0.12, 1.0);
  const fenceSteelMat = isSingapore || isPaulRicard || isPortimao || isAbuDhabi
    ? new THREE.MeshLambertMaterial({
        color: 0x334155,
        ...(isNightLit ? { emissive: 0x16202e, emissiveIntensity: 0.3 } : {}),
      })
    : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const fencePostInst = new THREE.InstancedMesh(fencePostGeo, fenceSteelMat, Math.max(1, fenceSamples.length));
  const fenceRailInst = new THREE.InstancedMesh(fenceRailGeo, fenceSteelMat, Math.max(1, fenceSamples.length));
  const fDummy = new THREE.Object3D();
  for (let i = 0; i < fenceSamples.length; i++) {
    const item = fenceSamples[i];
    const pA = item.s.point.clone().addScaledVector(item.s.right, item.lat);
    const sN = samples[(item.s.index + fenceStep) % SAMPLE_COUNT];
    const pB = sN.point.clone().addScaledVector(sN.right, item.nextLat);

    fDummy.position.set(pA.x, pA.y + 1.35, pA.z);
    fDummy.rotation.set(0, Math.atan2(-item.s.tangent.x, -item.s.tangent.z), 0);
    fDummy.scale.set(1, 1, 1);
    fDummy.updateMatrix();
    fencePostInst.setMatrixAt(i, fDummy.matrix);

    const mid = pA.clone().add(pB).multiplyScalar(0.5);
    const segSpan = Math.max(0.5, pA.distanceTo(pB));
    fDummy.position.set(mid.x, mid.y + 2.65, mid.z);
    fDummy.lookAt(pB.x, pB.y + 2.65, pB.z);
    fDummy.scale.set(1, 1, segSpan);
    fDummy.updateMatrix();
    fenceRailInst.setMatrixAt(i, fDummy.matrix);
  }
  fencePostInst.instanceMatrix.needsUpdate = true;
  fenceRailInst.instanceMatrix.needsUpdate = true;
  fencePostInst.computeBoundingSphere();
  fenceRailInst.computeBoundingSphere();
  group.add(fencePostInst, fenceRailInst);
  disposables.push(fencePostGeo, fenceRailGeo, fenceSteelMat);

  // Clean Low-Poly Braking Distance Boards (150 / 100 / 50) placed outside right barrier wall before S do Senna, Descida do Lago & Mergulho
  const createMeterBoardTexture = (label: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 244, 180);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 112px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 102);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = maxAnisotropy;
    return tx;
  };

  const boardGeo = new THREE.BoxGeometry(0.16, 1.38, 1.92);
  const boardPostGeo = new THREE.BoxGeometry(0.14, 1.85, 0.14);
  const boardTextures = ['150', '100', '50'].map((lbl) => {
    const tx = createMeterBoardTexture(lbl);
    const mat = new THREE.MeshStandardMaterial({
      map: tx,
      ...(isNightLit
        ? {
            emissive: 0xffffff,
            emissiveMap: tx,
            emissiveIntensity: 0.64,
          }
        : {}),
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.0,
    });
    disposables.push(tx, mat);
    return mat;
  });
  disposables.push(boardGeo, boardPostGeo);

  const totalBrakingBoards = def.brakingMarkers.length * 3;
  if (totalBrakingBoards > 0) {
    const boardPostInst = new THREE.InstancedMesh(boardPostGeo, fenceSteelMat, totalBrakingBoards);
    const bpDummy = new THREE.Object3D();
    const bpParentMat = new THREE.Matrix4();
    const bpLocalMat = new THREE.Matrix4();
    let bpIdx = 0;
    for (const { markers: [t150, t100, t50], side } of def.brakingMarkers) {
      const arr = [t150, t100, t50];
      for (let idxB = 0; idxB < 3; idxB++) {
        const s = samples[Math.floor(arr[idxB] * SAMPLE_COUNT) % SAMPLE_COUNT];
        const wallLat =
          side < 0 ? getLeftWallOffset(s.t, toPitParam(s.t)) : getRightWallOffset(toPitParam(s.t), s.t);
        const lat = wallLat + side * 0.95;
        const bPosX = s.point.x + s.right.x * lat;
        const bPosY = s.point.y + s.right.y * lat;
        const bPosZ = s.point.z + s.right.z * lat;
        const rotY = Math.atan2(-s.tangent.x, -s.tangent.z);

        bpDummy.position.set(bPosX, bPosY, bPosZ);
        bpDummy.rotation.set(0, rotY, 0);
        bpDummy.scale.set(1, 1, 1);
        bpDummy.updateMatrix();
        bpParentMat.copy(bpDummy.matrix);

        bpLocalMat.makeTranslation(0, 0.92, 0).premultiply(bpParentMat);
        boardPostInst.setMatrixAt(bpIdx++, bpLocalMat);

        const face = new THREE.Mesh(boardGeo, boardTextures[idxB]);
        face.position.set(bPosX, bPosY + 1.88, bPosZ);
        face.rotation.set(0, rotY + Math.PI / 2, 0);
        group.add(face);
      }
    }
    boardPostInst.instanceMatrix.needsUpdate = true;
    boardPostInst.computeBoundingSphere();
    group.add(boardPostInst);
  }

  // Advance Pit Entry Signboards (large, high-contrast 100m warning + gate marker on active pitSide before pit entrance)
  const createPitEntrySignTexture = (
    topLabel: string,
    distLabel: string | null,
    isRightPit: boolean
  ) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 464;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, 1024, 464);

    // High-contrast F1 amber-yellow outer border
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 24;
    ctx.strokeRect(14, 14, 996, 436);

    // Top amber accent header strip
    ctx.fillStyle = '#facc15';
    ctx.fillRect(24, 24, 976, 178);

    ctx.fillStyle = '#0b1220';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 5;
    ctx.font = distLabel ? '900 132px "Chakra Petch", sans-serif' : '900 144px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(topLabel, 512, 116);
    ctx.fillText(topLabel, 512, 116);

    // Helper: draw extra-bold crisp geometric chevron arrow pointing right (+1) or left (-1)
    const drawChevron = (cx: number, cy: number, dir: 1 | -1, halfH: number, color: string) => {
      const tipShift = halfH * 0.84;
      const bodyW = halfH * 0.78;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - dir * bodyW, cy - halfH);
      ctx.lineTo(cx + dir * (tipShift - bodyW * 0.42), cy - halfH);
      ctx.lineTo(cx + dir * tipShift, cy);
      ctx.lineTo(cx + dir * (tipShift - bodyW * 0.42), cy + halfH);
      ctx.lineTo(cx - dir * bodyW, cy + halfH);
      ctx.lineTo(cx + dir * (tipShift - bodyW * 0.82), cy);
      ctx.closePath();
      ctx.fill();
    };

    const arrowDir: 1 | -1 = isRightPit ? 1 : -1;
    if (distLabel) {
      // Bottom band: huge bold "100m  >>>" for right-side pit or "<<<  100m" for left-side pit
      const textX = isRightPit ? 286 : 738;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.font = '900 160px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(distLabel, textX, 326);
      ctx.fillText(distLabel, textX, 326);

      const baseArrowX = isRightPit ? 608 : 416;
      drawChevron(baseArrowX, 324, arrowDir, 76, '#facc15');
      drawChevron(baseArrowX + arrowDir * 106, 324, arrowDir, 76, '#fde047');
      drawChevron(baseArrowX + arrowDir * 212, 324, arrowDir, 76, '#fef08a');
    } else {
      // Gate board: massive full-width directional chevrons + PIT IN emphasis
      const offsets = [-306, -102, 102, 306];
      offsets.forEach((ox, idx) => {
        const col = idx === 3 || idx === 0 ? '#fef08a' : '#facc15';
        drawChevron(512 + ox * arrowDir, 324, arrowDir, 88, col);
      });
    }

    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = maxAnisotropy;
    return tx;
  };

  const pitSignGeo = new THREE.BoxGeometry(5.20, 2.30, 0.18);
  const pitSignPostGeo = new THREE.BoxGeometry(0.22, 2.95, 0.22);
  const pitSignArmGeo = new THREE.BoxGeometry(1.45, 0.20, 0.24);
  const isRightPit = pitSide > 0;
  const pitAdvTex = createPitEntrySignTexture('PIT ENTRY', '100m', isRightPit);
  const pitGateTex = createPitEntrySignTexture('PIT IN', null, isRightPit);
  const pitAdvMat = new THREE.MeshStandardMaterial({
    map: pitAdvTex,
    emissive: 0xffffff,
    emissiveMap: pitAdvTex,
    emissiveIntensity: isNightLit ? 0.54 : 0.28,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.0,
  });
  const pitGateMat = new THREE.MeshStandardMaterial({
    map: pitGateTex,
    emissive: 0xffffff,
    emissiveMap: pitGateTex,
    emissiveIntensity: isNightLit ? 0.54 : 0.28,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.0,
  });
  disposables.push(pitSignGeo, pitSignPostGeo, pitSignArmGeo, pitAdvTex, pitGateTex, pitAdvMat, pitGateMat);

  const pPitAdvance = P_ENTRY_START - Math.min(0.032, 100 / totalLength);
  const pPitGate = P_ENTRY_START - Math.min(0.006, 18 / totalLength);
  const pitSignPt = new THREE.Vector3();
  const pitSignTang = new THREE.Vector3();
  const pitSignRt = new THREE.Vector3();

  for (const [signP, faceMat] of [
    [pPitAdvance, pitAdvMat],
    [pPitGate, pitGateMat],
  ] as const) {
    const uSign = ((signP % 1) + 1) % 1;
    curve.getPointAt(uSign, pitSignPt);
    curve.getTangentAt(uSign, pitSignTang).normalize();
    pitSignRt.crossVectors(pitSignTang, up).normalize();
    const wallLat = pitSide < 0 ? getLeftWallOffset(uSign, signP) : getRightWallOffset(signP, uSign);
    const postPos = pitSignPt.clone().addScaledVector(pitSignRt, wallLat + pitSide * 1.10);

    const signGroup = new THREE.Group();
    signGroup.position.set(postPos.x, postPos.y, postPos.z);
    signGroup.rotation.y = Math.atan2(-pitSignTang.x, -pitSignTang.z);

    // Rear-mounted post and support arm stay strictly behind the signboard (z < -0.09) so nothing crosses letters or arrows
    const post = new THREE.Mesh(pitSignPostGeo, fenceSteelMat);
    post.position.set(0, 1.475, -0.34);
    const arm = new THREE.Mesh(pitSignArmGeo, fenceSteelMat);
    arm.position.set(-pitSide * 0.65, 2.95, -0.22);
    const faceMesh = new THREE.Mesh(pitSignGeo, [
      fenceSteelMat,
      fenceSteelMat,
      fenceSteelMat,
      fenceSteelMat,
      faceMat,
      fenceSteelMat,
    ]);
    faceMesh.position.set(-pitSide * 1.05, 2.98, 0);

    signGroup.add(post, arm, faceMesh);
    group.add(signGroup);
  }

  // 11 & 12. Circuit Backdrop Scenery: Alpine Pines & Snow Peaks (non-urban) OR Monte Carlo Urban Cityscape, Yachts & Cliffs (urbanMode)
  const isNearTrackOrStand = (x: number, z: number, extraStandPad = 0) => {
    for (const gs of grandstandSpots) {
      const dx = x - gs.x;
      const dz = z - gs.z;
      const r = 46 + extraStandPad;
      if (dx * dx + dz * dz < r * r) return true;
    }
    for (let i = 0; i < SAMPLE_COUNT; i += 4) {
      const s = samples[i];
      const sp = s.point;
      const dx = x - sp.x;
      const dz = z - sp.z;
      const p = toPitParam(s.t);
      const maxWallHere = Math.max(Math.abs(getLeftWallOffset(s.t, p)), getRightWallOffset(p, s.t));
      const minDist = (p >= -0.105 && p <= 0.095 ? 48 : maxWallHere + 12.5) + extraStandPad;
      if (dx * dx + dz * dz < minDist * minDist) return true;
    }
    return false;
  };

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // 10c. Nocturnal Dual-Side Stadium Floodlight Towers (Bahrain & Singapore, 3 InstancedMesh draw calls)
  const floodlightSpots: Array<{ x: number; z: number }> = [];
  if (isNightLit) {
    const towerPlacements: Array<{ x: number; y: number; z: number; yaw: number }> = [];
    const totalStations = isAbuDhabi ? 92 : isSingapore ? 112 : isBahrain ? 72 : 156;
    for (let i = 0; i < totalStations; i++) {
      const tPosFrac = i / totalStations;
      const pVal = toPitParam(tPosFrac);
      const sIdx = Math.floor(tPosFrac * SAMPLE_COUNT) % SAMPLE_COUNT;
      const s = samples[sIdx];
      const onPitStraight = Math.abs(pVal) <= 0.088;
      const sideOrder: readonly (-1 | 1)[] =
        isBahrain && i % 2 === 1 ? [1, -1] : [-1, 1];

      for (const sideSign of sideOrder) {
        const baseWall =
          sideSign < 0
            ? Math.abs(getLeftWallOffset(s.t, pVal))
            : getRightWallOffset(pVal, s.t);
        const poleLat =
          sideSign *
          (onPitStraight && sideSign === pitSide
            ? Math.max(baseWall + 8.5, 33.5)
            : baseWall + (isUrban ? 2.15 : 4.4));
        const px = s.point.x + s.right.x * poleLat;
        const pz = s.point.z + s.right.z * poleLat;

        // Guarantee zero collision with grandstands, track surface, pit lane, harbor water, or neighboring towers
        let blocked = false;
        for (const gs of grandstandSpots) {
          const dx = px - gs.x;
          const dz = pz - gs.z;
          if (dx * dx + dz * dz < 40 * 40) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (const kp of standKeepoutPts) {
            const dx = px - kp.x;
            const dz = pz - kp.z;
            if (dx * dx + dz * dz < 26 * 26) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked && isUrban && isInUrbanHarborZone(px, pz)) {
          blocked = true;
        }
        if (!blocked) {
          for (let j = 0; j < SAMPLE_COUNT; j += 2) {
            const sp = samples[j].point;
            const dx = px - sp.x;
            const dz = pz - sp.z;
            const jp = toPitParam(samples[j].t);
            const minClear =
              Math.abs(jp) <= 0.095 || (isAbuDhabi && jp >= 0.038 && jp <= 0.110)
                ? 28.5
                : isUrban
                  ? halfWidth + 4.1
                  : 16.8;
            if (dx * dx + dz * dz < minClear * minClear) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          const minTowerSep = isAbuDhabi ? 38.0 : isSingapore ? 25.0 : isBahrain ? 44.0 : 19.5;
          for (const existing of towerPlacements) {
            const dx = px - existing.x;
            const dz = pz - existing.z;
            if (dx * dx + dz * dz < minTowerSep * minTowerSep) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          const py = getTerrainHeight(px, pz);
          // Orient stadium floodlight bank inward toward the track centerline
          const dirToTrackX = s.point.x - px;
          const dirToTrackZ = s.point.z - pz;
          const yaw = Math.atan2(dirToTrackX, dirToTrackZ);
          towerPlacements.push({ x: px, y: py, z: pz, yaw });
          floodlightSpots.push({ x: px, z: pz });
        }
      }
    }

    if (towerPlacements.length > 0) {
      const poleGeo = isSingapore
        ? new THREE.CylinderGeometry(0.24, 0.44, 17.5, 4, 1, true)
        : new THREE.CylinderGeometry(0.26, 0.48, 17.5, 6);
      poleGeo.translate(0, 8.75, 0);
      const poleMat = isSingapore
        ? new THREE.MeshLambertMaterial({
            color: 0x94a3b8,
            emissive: 0x263448,
            emissiveIntensity: 0.42,
            flatShading: true,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            emissive: 0x1e293b,
            emissiveIntensity: 0.35,
            roughness: 0.55,
            metalness: 0.35,
            flatShading: true,
          });

      const headGeo = new THREE.BoxGeometry(5.8, 1.35, 1.15);
      headGeo.rotateX(0.32);
      headGeo.translate(0, 17.6, 0.55);
      const headMat = isSingapore
        ? new THREE.MeshLambertMaterial({
            color: 0x334155,
            emissive: 0x202b3d,
            emissiveIntensity: 0.36,
            flatShading: true,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x334155,
            emissive: 0x1e293b,
            emissiveIntensity: 0.3,
            roughness: 0.5,
            metalness: 0.28,
            flatShading: true,
          });

      const ledGeo = new THREE.BoxGeometry(5.35, 1.05, 0.30);
      ledGeo.rotateX(0.32);
      ledGeo.translate(0, 17.42, 1.12);
      const ledMat = new THREE.MeshBasicMaterial({
        color: 0xfffce8,
        fog: false,
      });

      const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, towerPlacements.length);
      const headInst = new THREE.InstancedMesh(headGeo, headMat, towerPlacements.length);
      const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, towerPlacements.length);
      const towerDummy = new THREE.Object3D();

      for (let i = 0; i < towerPlacements.length; i++) {
        const tp = towerPlacements[i];
        towerDummy.position.set(tp.x, tp.y, tp.z);
        towerDummy.rotation.set(0, tp.yaw, 0);
        towerDummy.scale.setScalar(1);
        towerDummy.updateMatrix();
        poleInst.setMatrixAt(i, towerDummy.matrix);
        headInst.setMatrixAt(i, towerDummy.matrix);
        ledInst.setMatrixAt(i, towerDummy.matrix);
      }
      poleInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
      ledInst.instanceMatrix.needsUpdate = true;
      poleInst.computeBoundingSphere();
      headInst.computeBoundingSphere();
      ledInst.computeBoundingSphere();
      group.add(poleInst, headInst, ledInst);
      disposables.push(poleGeo, poleMat, headGeo, headMat, ledGeo, ledMat);
    }
  }

  if (isUrban) {
    // 11U. Merged Low-Poly Urban Multi-Story Buildings (spatial 3x3 frustum-culled chunks on Singapore)
    const cityChunkCount = isSingapore ? 9 : 1;
    const uChunkPos: number[][] = Array.from({ length: cityChunkCount }, () => []);
    const uChunkNorm: number[][] = Array.from({ length: cityChunkCount }, () => []);
    const uChunkCol: number[][] = Array.from({ length: cityChunkCount }, () => []);
    const gChunkPos: number[][] = Array.from({ length: cityChunkCount }, () => []);
    const gChunkNorm: number[][] = Array.from({ length: cityChunkCount }, () => []);
    const gChunkCol: number[][] = Array.from({ length: cityChunkCount }, () => []);
    const getCityChunkIdx = (wx: number, wz: number) => {
      if (!isSingapore) return 0;
      const gx = Math.max(0, Math.min(2, Math.floor(((wx - minX) / Math.max(1, spanX)) * 3)));
      const gz = Math.max(0, Math.min(2, Math.floor(((wz - minZ) / Math.max(1, spanZ)) * 3)));
      return gz * 3 + gx;
    };
    const ubUnitBase = new THREE.BoxGeometry(1, 1, 1);
    const ubUnit = ubUnitBase.toNonIndexed();
    ubUnitBase.dispose();
    const ubPosAttr = ubUnit.attributes.position;
    const ubNormAttr = ubUnit.attributes.normal;
    const ubVerts = ubPosAttr.count;
    const _ubP = new THREE.Vector3();
    const _ubN = new THREE.Vector3();
    const _ubS = new THREE.Vector3();
    const _ubE = new THREE.Euler();
    const _ubQ = new THREE.Quaternion();
    const _ubMat = new THREE.Matrix4();
    const _ubNMat = new THREE.Matrix3();
    const _ubCol = new THREE.Color();

    const pushBoxInto = (
      posOut: number[],
      normOut: number[],
      colOut: number[],
      cx: number,
      cy: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      rotY: number,
      hex: number
    ) => {
      _ubP.set(cx, cy, cz);
      _ubE.set(0, rotY, 0);
      _ubQ.setFromEuler(_ubE);
      _ubS.set(w, h, d);
      _ubMat.compose(_ubP, _ubQ, _ubS);
      _ubNMat.getNormalMatrix(_ubMat);
      _ubCol.setHex(hex);
      for (let v = 0; v < ubVerts; v++) {
        _ubP.fromBufferAttribute(ubPosAttr, v).applyMatrix4(_ubMat);
        _ubN.fromBufferAttribute(ubNormAttr, v).applyMatrix3(_ubNMat).normalize();
        posOut.push(_ubP.x, _ubP.y, _ubP.z);
        normOut.push(_ubN.x, _ubN.y, _ubN.z);
        colOut.push(_ubCol.r, _ubCol.g, _ubCol.b);
      }
    };

    const pushCityBox = (
      cx: number,
      cy: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      rotY: number,
      hex: number,
      chunkIdx = getCityChunkIdx(cx, cz)
    ) => pushBoxInto(uChunkPos[chunkIdx], uChunkNorm[chunkIdx], uChunkCol[chunkIdx], cx, cy, cz, w, h, d, rotY, hex);

    const pushGlowBox = (
      cx: number,
      cy: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      rotY: number,
      hex: number,
      chunkIdx = getCityChunkIdx(cx, cz)
    ) => pushBoxInto(gChunkPos[chunkIdx], gChunkNorm[chunkIdx], gChunkCol[chunkIdx], cx, cy, cz, w, h, d, rotY, hex);

    const rivieraPalette = isSingapore
      ? [0x1e293b, 0x263449, 0x2d3f59, 0x1c314d, 0x334155, 0x253244]
      : isBaku
        ? [0xd8c7a8, 0xcab28b, 0xbfa37a, 0xe2d8c5, 0x62778d, 0x4b5f75, 0xb87352]
        : [0xd8cfc0, 0xcab89e, 0xc97b5d, 0xd4a373, 0xe5e0d6, 0x7b8794, 0xb8866b];
    const singaporeGlowPalette = [0xfde68a, 0xfef08a, 0xe0f2fe, 0xbae6fd, 0xfcd34d, 0xa5f3fc];
    const placedBuildings: Array<{ x: number; z: number; r: number }> = [];
    const tryPlaceBuilding = (bx: number, bz: number, w: number, d: number, h: number, rotY: number) => {
      const footprintR = Math.hypot(w, d) * 0.54;
      if (isNearTrackOrStand(bx, bz, footprintR + 2)) return false;
      if (isInUrbanHarborZone(bx, bz)) return false;
      if (isSingapore) {
        for (const fp of floodlightSpots) {
          const dx = bx - fp.x;
          const dz = bz - fp.z;
          if (dx * dx + dz * dz < (footprintR + 4.5) ** 2) return false;
        }
      }
      // Avoid clipping over harbor edge or steep distant hills
      const baseH = getTerrainHeight(bx, bz);
      if (baseH < 4.8) return false;
      for (const pb of placedBuildings) {
        const dx = bx - pb.x;
        const dz = bz - pb.z;
        const minSep = pb.r + footprintR + 3.0;
        if (dx * dx + dz * dz < minSep * minSep) return false;
      }
      placedBuildings.push({ x: bx, z: bz, r: footprintR });

      const chunkIdx = getCityChunkIdx(bx, bz);
      const facadeHex = rivieraPalette[Math.floor(rand() * rivieraPalette.length)];
      const roofHex = isSingapore
        ? rand() < 0.5
          ? 0x0f172a
          : 0x334155
        : isBaku
          ? rand() < 0.45
            ? 0xa3613e
            : 0x334155
          : rand() < 0.4
            ? 0x9c4a35
            : 0x475569;
      const groundFloorY = baseH - 1.5;
      // Main tower body
      pushCityBox(bx, groundFloorY + h * 0.5, bz, w, h, d, rotY, facadeHex, chunkIdx);
      // Horizontal window/balcony bands (lightweight bold lit glass bands on Singapore, max 6 per tower)
      const buildingGlowHex = singaporeGlowPalette[Math.floor(rand() * singaporeGlowPalette.length)];
      if (isSingapore) {
        const bandStep = 10.0;
        const bands = Math.min(6, Math.max(2, Math.floor(h / bandStep)));
        for (let st = 1; st <= bands; st++) {
          const wy = groundFloorY + (st / (bands + 1)) * h;
          pushGlowBox(bx, wy, bz, w + 0.30, 2.2, d + 0.30, rotY, buildingGlowHex, chunkIdx);
        }
      } else {
        const stories = Math.max(2, Math.floor(h / 5.4));
        for (let st = 1; st < stories; st++) {
          const wy = groundFloorY + st * 5.2;
          pushCityBox(bx, wy, bz, w + 0.3, 1.35, d + 0.3, rotY, 0x263244, chunkIdx);
        }
      }
      // Roof parapet / terrace + stepped upper penthouse
      pushCityBox(bx, groundFloorY + h + 0.45, bz, w + 0.5, 0.9, d + 0.5, rotY, roofHex, chunkIdx);
      if (isSingapore && h > 34) {
        pushGlowBox(bx, groundFloorY + h + 1.0, bz, w + 0.35, 0.48, d + 0.35, rotY, buildingGlowHex, chunkIdx);
      }
      if ((!isSingapore && h > 18 && rand() < 0.68) || (isSingapore && h > 36 && rand() < 0.38)) {
        const pw = w * 0.56;
        const pd = d * 0.56;
        const ph = 3.5 + rand() * 4.5;
        pushCityBox(bx, groundFloorY + h + 0.9 + ph * 0.5, bz, pw, ph, pd, rotY, facadeHex, chunkIdx);
        pushCityBox(bx, groundFloorY + h + 0.9 + ph + 0.35, bz, pw + 0.35, 0.7, pd + 0.35, rotY, roofHex, chunkIdx);
      }
      return true;
    };

    // Iconic Marina Bay Triple-Tower SkyPark Landmark across the waterfront (merged into local chunk!)
    if (isSingapore) {
      const mbsX = -155 * scaleXZ;
      const mbsZ = 510 * scaleXZ;
      const mbsChunk = getCityChunkIdx(mbsX, mbsZ);
      const mbsBaseY = 4.2;
      const mbsRot = -0.14;
      const cosR = Math.cos(mbsRot);
      const sinR = Math.sin(mbsRot);
      pushCityBox(mbsX, 2.9, mbsZ, 118, 2.8, 38, mbsRot, 0x1e293b, mbsChunk);
      pushGlowBox(mbsX, 4.35, mbsZ, 119, 0.35, 38.6, mbsRot, 0xbae6fd, mbsChunk);
      for (const offset of [-32, 0, 32]) {
        const tx = mbsX + cosR * offset;
        const tz = mbsZ - sinR * offset;
        placedBuildings.push({ x: tx, z: tz, r: 22 });
        pushCityBox(tx, mbsBaseY + 46, tz, 16, 92, 24, mbsRot, 0x273549, mbsChunk);
        for (let floor = 1; floor <= 7; floor++) {
          const fy = mbsBaseY + floor * 11.5;
          pushGlowBox(tx, fy, tz, 16.4, 2.6, 24.4, mbsRot, floor % 2 === 0 ? 0xbae6fd : 0xfef08a, mbsChunk);
        }
      }
      // Cantilevered SkyPark Boat Deck crowning all three towers
      pushCityBox(mbsX + cosR * 8, mbsBaseY + 95, mbsZ - sinR * 8, 114, 4.4, 28, mbsRot, 0x1e293b, mbsChunk);
      pushGlowBox(mbsX + cosR * 8, mbsBaseY + 97.4, mbsZ - sinR * 8, 115, 1.0, 28.5, mbsRot, 0xfde68a, mbsChunk);
    }

    // Dense urban blocks flanking track & city skyline (track-hugging boulevards + perimeter skyline)
    const maxBuildings = isSingapore ? 136 : isBaku ? 220 : 185;
    const maxAttempts = isSingapore ? 1250 : isBaku ? 1900 : 1500;
    const nearPriorityCount = isSingapore ? 560 : isBaku ? 720 : 520;
    for (let attempt = 0; attempt < maxAttempts && placedBuildings.length < maxBuildings; attempt++) {
      let bx: number;
      let bz: number;
      if (attempt < nearPriorityCount) {
        const sIdx =
          isBaku && attempt < 180
            ? Math.floor((0.46 + rand() * 0.12) * SAMPLE_COUNT) % SAMPLE_COUNT
            : Math.floor(rand() * SAMPLE_COUNT);
        const s = samples[sIdx];
        const side = rand() < 0.5 ? -1 : 1;
        const inOldTown = isBaku && s.t >= 0.46 && s.t <= 0.58;
        const offset = (inOldTown ? 24 + rand() * 44 : 34 + rand() * 94) * side;
        bx = s.point.x + s.right.x * offset + (rand() - 0.5) * 18;
        bz = s.point.z + s.right.z * offset + (rand() - 0.5) * 18;
        const w = inOldTown ? 13 + rand() * 10 : isSingapore ? 17 + rand() * 16 : 15 + rand() * 14;
        const d = inOldTown ? 13 + rand() * 10 : isSingapore ? 16 + rand() * 15 : 14 + rand() * 14;
        const h = inOldTown ? 12 + rand() * 14 : isSingapore ? 24 + rand() * 50 : 15 + rand() * 32;
        const rot = Math.atan2(-s.tangent.x, -s.tangent.z);
        tryPlaceBuilding(bx, bz, w, d, h, rot);
      } else {
        bx = isBaku || isSingapore ? minX - 180 + rand() * (spanX + 320) : centerX - 780 + rand() * 1450;
        bz = isBaku || isSingapore ? minZ - 180 + rand() * (spanZ + 360) : centerZ - 820 + rand() * 1160;
        const w = isSingapore ? 22 + rand() * 18 : 18 + rand() * 18;
        const d = isSingapore ? 20 + rand() * 16 : 16 + rand() * 16;
        const h = isSingapore ? 28 + rand() * 54 : isBaku ? 18 + rand() * 36 : 16 + rand() * 30;
        tryPlaceBuilding(bx, bz, w, d, h, Math.floor(rand() * 4) * (Math.PI * 0.5) * 0.35);
      }
    }

    ubUnit.dispose();
    const cityMat = isSingapore
      ? new THREE.MeshLambertMaterial({
          vertexColors: true,
          emissive: 0x162236,
          emissiveIntensity: 0.48,
          flatShading: true,
        })
      : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.88,
          metalness: 0.04,
          envMapIntensity: 0.0,
          flatShading: true,
        });
    disposables.push(cityMat);

    let cityGlowMat: THREE.MeshBasicMaterial | null = null;
    for (let c = 0; c < cityChunkCount; c++) {
      if (uChunkPos[c].length > 0) {
        const cityGeo = new THREE.BufferGeometry();
        cityGeo.setAttribute('position', new THREE.Float32BufferAttribute(uChunkPos[c], 3));
        cityGeo.setAttribute('normal', new THREE.Float32BufferAttribute(uChunkNorm[c], 3));
        cityGeo.setAttribute('color', new THREE.Float32BufferAttribute(uChunkCol[c], 3));
        cityGeo.computeBoundingSphere();
        const cityMesh = new THREE.Mesh(cityGeo, cityMat);
        cityMesh.castShadow = false;
        cityMesh.receiveShadow = !isMobileTrackPerf && !isSingapore && enableShadows;
        group.add(cityMesh);
        disposables.push(cityGeo);
      }
      if (gChunkPos[c].length > 0) {
        if (!cityGlowMat) {
          cityGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
          disposables.push(cityGlowMat);
        }
        const cityGlowGeo = new THREE.BufferGeometry();
        cityGlowGeo.setAttribute('position', new THREE.Float32BufferAttribute(gChunkPos[c], 3));
        cityGlowGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gChunkNorm[c], 3));
        cityGlowGeo.setAttribute('color', new THREE.Float32BufferAttribute(gChunkCol[c], 3));
        cityGlowGeo.computeBoundingSphere();
        group.add(new THREE.Mesh(cityGlowGeo, cityGlowMat));
        disposables.push(cityGlowGeo);
      }
    }

    // 11Y. Moored Low-Poly Yachts in Harbor / Caspian Bay / Marina Bay (2 instanced draw calls)
    const yachtSpots: Array<{ x: number; z: number; rot: number; scale: number }> = [];
    const maxYachts = isSingapore ? 12 : 18;
    for (let yAttempt = 0; yAttempt < 450 && yachtSpots.length < maxYachts; yAttempt++) {
      const yx = isSingapore
        ? (-310 + rand() * 620) * scaleXZ
        : isBaku
          ? maxX + 120 + rand() * 520
          : centerX - 240 + rand() * 880;
      const yz = isSingapore
        ? (-320 + rand() * 500) * scaleXZ
        : isBaku
          ? centerZ - 640 + rand() * 1280
          : centerZ + 80 + rand() * 840;
      if (!isInUrbanHarborZone(yx, yz)) continue;
      if (isNearTrackOrStand(yx, yz, 30)) continue;
      if (getTerrainHeight(yx, yz) > 2.4) continue;
      let tooClose = false;
      for (const ys of yachtSpots) {
        const dx = yx - ys.x;
        const dz = yz - ys.z;
        if (dx * dx + dz * dz < 36 * 36) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        yachtSpots.push({ x: yx, z: yz, rot: (rand() - 0.5) * 0.4 + Math.PI * 0.35, scale: 0.85 + rand() * 0.65 });
      }
    }
    if (yachtSpots.length > 0) {
      const hullGeo = new THREE.BoxGeometry(5.8, 2.0, 19.5);
      const cabinGeo = new THREE.BoxGeometry(4.2, 2.1, 9.6);
      const hullMat = isSingapore
        ? new THREE.MeshLambertMaterial({
            color: 0xf8fafc,
            emissive: 0x334155,
            emissiveIntensity: 0.38,
            flatShading: true,
          })
        : new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            ...(isNightLit ? { emissive: 0x334155, emissiveIntensity: 0.35 } : {}),
            roughness: 0.45,
            metalness: 0.05,
            flatShading: true,
          });
      const cabinMat = isSingapore
        ? new THREE.MeshLambertMaterial({
            color: 0x1e293b,
            emissive: 0xfde68a,
            emissiveIntensity: 0.30,
            flatShading: true,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            ...(isNightLit ? { emissive: 0xfde68a, emissiveIntensity: 0.25 } : {}),
            roughness: 0.35,
            metalness: 0.15,
            flatShading: true,
          });
      const hullInst = new THREE.InstancedMesh(hullGeo, hullMat, yachtSpots.length);
      const cabinInst = new THREE.InstancedMesh(cabinGeo, cabinMat, yachtSpots.length);
      const yDummy = new THREE.Object3D();
      for (let i = 0; i < yachtSpots.length; i++) {
        const ys = yachtSpots[i];
        yDummy.position.set(ys.x, 3.65, ys.z);
        yDummy.rotation.set(0, ys.rot, 0);
        yDummy.scale.setScalar(ys.scale);
        yDummy.updateMatrix();
        hullInst.setMatrixAt(i, yDummy.matrix);
        yDummy.position.set(ys.x, 3.65 + 1.8 * ys.scale, ys.z);
        yDummy.updateMatrix();
        cabinInst.setMatrixAt(i, yDummy.matrix);
      }
      hullInst.instanceMatrix.needsUpdate = true;
      cabinInst.instanceMatrix.needsUpdate = true;
      hullInst.computeBoundingSphere();
      cabinInst.computeBoundingSphere();
      group.add(hullInst, cabinInst);
      disposables.push(hullGeo, cabinGeo, hullMat, cabinMat);
    }

    // 12U. Urban Coastal Ridge (Monaco NW limestone ridge / Baku inland western hills opening to Caspian Sea East; skipped in flat Marina Bay)
    if (!isSingapore) {
      const cliffAngSegs = 88;
      const cliffRings = 6;
      const cliffRadii = [
        960 + extraRadius,
        1090 + extraRadius,
        1240 + extraRadius,
        1400 + extraRadius,
        1580 + extraRadius,
        1760 + extraRadius,
      ];
      const cliffProfiles = [0.0, 0.36, 0.78, 1.0, 0.74, 0.12];
      const cPos: number[] = [];
      const cCols: number[] = [];
      const cIdx: number[] = [];
      const cCol = new THREE.Color();

      for (let r = 0; r < cliffRings; r++) {
        const baseR = cliffRadii[r];
        for (let a = 0; a < cliffAngSegs; a++) {
          const theta = (a / cliffAngSegs) * Math.PI * 2;
          const seaFade = isBaku
            ? THREE.MathUtils.clamp(
                1 - THREE.MathUtils.smoothstep(Math.cos(theta), -0.10, 0.45),
                0,
                1
              )
            : THREE.MathUtils.clamp(
                1 - THREE.MathUtils.smoothstep(Math.sin(theta) * 0.75 + Math.cos(theta) * 0.55, -0.05, 0.55),
                0,
                1
              );
          const jitter = r > 0 && r < cliffRings - 1 ? Math.sin(theta * 8 + r * 1.4) * 24 : 0;
          const rad = baseR + jitter;
          const px = centerX + Math.cos(theta) * rad;
          const pz = centerZ + Math.sin(theta) * rad;
          const wave = 0.72 + Math.sin(theta * 4 + 0.5) * 0.25 + Math.cos(theta * 7 - 0.8) * 0.18;
          const py = r === 0 ? getTerrainHeight(px, pz) - 4 : Math.max(-4, (isBaku ? 128 : 155) * wave * cliffProfiles[r] * seaFade - 4);
          cPos.push(px, py, pz);
          const altT = THREE.MathUtils.clamp((py - 10) / 145, 0, 1);
          cCol.setRGB(
            (isBaku ? 0.29 : 0.26) + altT * 0.26,
            (isBaku ? 0.25 : 0.24) + altT * 0.22,
            (isBaku ? 0.19 : 0.21) + altT * 0.16
          );
          cCols.push(cCol.r, cCol.g, cCol.b);
        }
      }
      for (let r = 0; r < cliffRings - 1; r++) {
        for (let a = 0; a < cliffAngSegs; a++) {
          const nextA = (a + 1) % cliffAngSegs;
          const i00 = r * cliffAngSegs + a;
          const i10 = r * cliffAngSegs + nextA;
          const i01 = (r + 1) * cliffAngSegs + a;
          const i11 = (r + 1) * cliffAngSegs + nextA;
          cIdx.push(i00, i01, i10, i10, i01, i11);
        }
      }
      const cliffGeo = new THREE.BufferGeometry();
      cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      cliffGeo.setAttribute('color', new THREE.Float32BufferAttribute(cCols, 3));
      cliffGeo.setIndex(cIdx);
      cliffGeo.computeVertexNormals();
      const cliffMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.0,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      group.add(new THREE.Mesh(cliffGeo, cliffMat));
      disposables.push(cliffGeo, cliffMat);
    }
  } else if (isDesert) {
    // 11D. Bahrain & Abu Dhabi Nocturnal Desert Environment: Low-Poly Desert Dunes (+ Sakhir VIP Tower on Bahrain only)
    if (!isAbuDhabi) {
      // Iconic Sakhir VIP Desert Spire Tower inside open central infield (verified well clear of track)
      const spireX = centerX - 165;
      const spireZ = centerZ - 40;
      const spireY = getTerrainHeight(spireX, spireZ);
      const spireGroup = new THREE.Group();
      spireGroup.position.set(spireX, spireY, spireZ);
      const spireBaseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65, flatShading: true });
      const spireDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, flatShading: true });
      const spireGlowGoldMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
      const spireGlowRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false });
      const spirePodiumGeo = new THREE.CylinderGeometry(16, 20, 6, 8);
      const spireShaftGeo = new THREE.CylinderGeometry(5.5, 11.5, 42, 8);
      const spireDeckGeo = new THREE.CylinderGeometry(12.5, 9.0, 5.5, 8);
      const spireRingGeo = new THREE.CylinderGeometry(12.8, 12.8, 1.4, 8);
      const spireCapGeo = new THREE.ConeGeometry(6.5, 22, 8);
      const sPodium = new THREE.Mesh(spirePodiumGeo, spireDarkMat);
      sPodium.position.y = 3;
      const sShaft = new THREE.Mesh(spireShaftGeo, spireBaseMat);
      sShaft.position.y = 26;
      const sDeck = new THREE.Mesh(spireDeckGeo, spireDarkMat);
      sDeck.position.y = 48.5;
      const sRing = new THREE.Mesh(spireRingGeo, spireGlowGoldMat);
      sRing.position.y = 48.5;
      const sCap = new THREE.Mesh(spireCapGeo, spireGlowRedMat);
      sCap.position.y = 62;
      spireGroup.add(sPodium, sShaft, sDeck, sRing, sCap);
      group.add(spireGroup);
      disposables.push(
        spireBaseMat, spireDarkMat, spireGlowGoldMat, spireGlowRedMat,
        spirePodiumGeo, spireShaftGeo, spireDeckGeo, spireRingGeo, spireCapGeo
      );
    } else {
      // Rich Low-Poly Modern Yas Marina Autodrome Infrastructure (6 batched draw calls total -> smooth zero-lag FPS)
      const ymPos: number[] = [];
      const ymCols: number[] = [];
      const ymIdx: number[] = [];
      const ymGlowPos: number[] = [];
      const ymGlowCols: number[] = [];
      const ymGlowIdx: number[] = [];
      const _ymCol = new THREE.Color();

      const addYmBox = (
        pArr: number[],
        cArr: number[],
        iArr: number[],
        cx: number,
        cy: number,
        cz: number,
        w: number,
        h: number,
        d: number,
        yaw: number,
        hex: number
      ) => {
        const hw = w * 0.5;
        const hd = d * 0.5;
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        const corners = [
          [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
        ];
        const base = pArr.length / 3;
        _ymCol.setHex(hex);
        for (const [lx, lz] of corners) {
          const rx = cx + lx * cos - lz * sin;
          const rz = cz + lx * sin + lz * cos;
          pArr.push(rx, cy, rz, rx, cy + h, rz);
          cArr.push(_ymCol.r, _ymCol.g, _ymCol.b, _ymCol.r, _ymCol.g, _ymCol.b);
        }
        // Sides + Top
        iArr.push(
          base + 0, base + 2, base + 1, base + 1, base + 2, base + 3,
          base + 2, base + 4, base + 3, base + 3, base + 4, base + 5,
          base + 4, base + 6, base + 5, base + 5, base + 6, base + 7,
          base + 6, base + 0, base + 7, base + 7, base + 0, base + 1,
          base + 1, base + 3, base + 7, base + 3, base + 5, base + 7
        );
      };

      // Helper for sleek white modern autodrome pavilions + cantilevered roofs + glowing glass strips
      const addModernPavilion = (
        px: number,
        pz: number,
        w: number,
        h: number,
        d: number,
        yaw: number,
        accentHex: number,
        twoTier = false
      ) => {
        const py = getTerrainHeight(px, pz) - 0.6;
        // Concrete podium plinth
        addYmBox(ymPos, ymCols, ymIdx, px, py, pz, w + 4, 1.4, d + 4, yaw, 0x94a3b8);
        // Main crisp white building volume
        addYmBox(ymPos, ymCols, ymIdx, px, py + 1.4, pz, w, h, d, yaw, 0xf1f5f9);
        // Cantilevered overhang roof canopy
        addYmBox(ymPos, ymCols, ymIdx, px, py + 1.4 + h, pz, w + 3.2, 0.9, d + 3.2, yaw, 0xffffff);
        // Illuminated panoramic glass fascia strip around middle
        addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, px, py + 1.4 + h * 0.42, pz, w + 0.35, h * 0.24, d + 0.35, yaw, 0x38bdf8);
        // Illuminated rooftop trim accent
        addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, px, py + 1.4 + h + 0.9, pz, w + 2.4, 0.35, d + 2.4, yaw, accentHex);
        if (twoTier) {
          addYmBox(ymPos, ymCols, ymIdx, px, py + 2.3 + h, pz, w * 0.64, h * 0.55, d * 0.68, yaw, 0xf8fafc);
          addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, px, py + 2.3 + h * 1.22, pz, w * 0.66, h * 0.16, d * 0.70, yaw, 0xe0f2fe);
          addYmBox(ymPos, ymCols, ymIdx, px, py + 2.3 + h * 1.55, pz, w * 0.76, 0.85, d * 0.78, yaw, 0xffffff);
        }
      };

      // 1) Flagship Modern Paddock Club Hospitality Campus behind Right-Side Pit Wing (lat +42..+62)
      for (const padP of [-0.028, -0.008, 0.012]) {
        const uPad = ((padP % 1) + 1) % 1;
        const pt = curve.getPointAt(uPad);
        const tang = curve.getTangentAt(uPad).normalize();
        const rt = new THREE.Vector3().crossVectors(tang, up).normalize();
        const yaw = Math.atan2(-tang.x, -tang.z);
        const pCenter = pt.clone().addScaledVector(rt, 50.0);
        addModernPavilion(pCenter.x, pCenter.z, 22, 8.5, 44, yaw, 0x0ea5e9, padP === -0.008);
      }

      // 2) Open Infield Modern Autodrome Complex (Yas Sun Dome / Media Center / Race Operations / Support Pavilions)
      const sunX = -120 * scaleXZ;
      const sunZ = -40 * scaleXZ;
      const sunY = getTerrainHeight(sunX, sunZ) - 0.5;
      addYmBox(ymPos, ymCols, ymIdx, sunX, sunY, sunZ, 68, 3.0, 68, 0.25, 0xcbd5e1);
      addYmBox(ymPos, ymCols, ymIdx, sunX, sunY + 3.0, sunZ, 44, 14.0, 44, 0.78, 0xf8fafc);
      addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, sunX, sunY + 12.0, sunZ, 48, 2.2, 48, 0.78, 0x38bdf8);
      addYmBox(ymPos, ymCols, ymIdx, sunX, sunY + 17.0, sunZ, 54, 2.5, 54, 0.78, 0xffffff);
      addYmBox(ymPos, ymCols, ymIdx, sunX, sunY + 19.5, sunZ, 12, 24.0, 12, 0.0, 0xf1f5f9);
      addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, sunX, sunY + 41.0, sunZ, 13.5, 2.6, 13.5, 0.0, 0xec4899);

      // Additional well-spaced modern circuit facilities across infield & perimeter plazas
      const circuitPavilions: Array<[number, number, number, number, number, number, number, boolean]> = [
        [-125 * scaleXZ, -430 * scaleXZ, 46, 9.0, 26, 0.12, 0x0ea5e9, true],  // Infield North Media & Karting HQ
        [-105 * scaleXZ,  310 * scaleXZ, 52, 8.5, 28, -0.35, 0x38bdf8, true], // Infield South Engineering Center
        [-585 * scaleXZ, -140 * scaleXZ, 28, 9.5, 54, 0.02, 0xec4899, false], // West Back-Straight VIP Hospitality
        [-610 * scaleXZ, -675 * scaleXZ, 40, 8.0, 32, 0.65, 0x0ea5e9, false], // T5 Hairpin Fan Zone Pavilion
        [ 555 * scaleXZ,  135 * scaleXZ, 42, 9.5, 26, 0.45, 0x38bdf8, true],  // Yas Plaza Exhibition Hall
        [-190 * scaleXZ,  865 * scaleXZ, 48, 8.5, 26, -0.25, 0xec4899, false],// South Marina Club Pavilion
      ];
      for (const [bx, bz, bw, bh, bd, byaw, bAcc, bTwo] of circuitPavilions) {
        if (!isNearTrackOrStand(bx, bz, 22)) {
          addModernPavilion(bx, bz, bw, bh, bd, byaw, bAcc, bTwo);
        }
      }

      // 3) Illuminated Yas Marina Harbour Basin + White Boardwalk Quays + Moored Low-Poly Yachts (South-East Outer Marina)
      const marinaWaterPos: number[] = [];
      const marinaWaterIdx: number[] = [];
      const addMarinaHarbour = (hx: number, hz: number, hw: number, hd: number, hyaw: number) => {
        const hy = getTerrainHeight(hx, hz) - 0.15;
        const cos = Math.cos(hyaw);
        const sin = Math.sin(hyaw);
        const ptH = (lx: number, lz: number): [number, number] => [
          hx + lx * cos - lz * sin,
          hz + lx * sin + lz * cos,
        ];
        const [ax, az] = ptH(-hw, -hd);
        const [bx, bz] = ptH(hw, -hd);
        const [cx, cz] = ptH(hw, hd);
        const [dx, dz] = ptH(-hw, hd);
        const wb = marinaWaterPos.length / 3;
        marinaWaterPos.push(ax, hy + 0.55, az, bx, hy + 0.55, bz, cx, hy + 0.55, cz, dx, hy + 0.55, dz);
        marinaWaterIdx.push(wb, wb + 2, wb + 1, wb, wb + 3, wb + 2);
        // Perimeter white promenade quays framing the marina water
        addYmBox(ymPos, ymCols, ymIdx, (ax + bx) * 0.5, hy, (az + bz) * 0.5, hw * 2 + 12, 1.3, 9, hyaw, 0xe2e8f0);
        addYmBox(ymPos, ymCols, ymIdx, (dx + cx) * 0.5, hy, (dz + cz) * 0.5, hw * 2 + 12, 1.3, 9, hyaw, 0xe2e8f0);
        addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, (ax + bx) * 0.5, hy + 1.15, (az + bz) * 0.5, hw * 2 + 8, 0.25, 0.6, hyaw, 0x38bdf8);

        // Moored white low-poly luxury yachts inside basin
        for (let yi = -1; yi <= 1; yi++) {
          const [yx, yz] = ptH(yi * (hw * 0.52), 0);
          const yHullW = 8.5;
          const yHullL = 28.0;
          addYmBox(ymPos, ymCols, ymIdx, yx, hy + 0.55, yz, yHullW, 2.2, yHullL, hyaw, 0xffffff);
          addYmBox(ymPos, ymCols, ymIdx, yx, hy + 2.75, yz, yHullW * 0.68, 2.1, yHullL * 0.52, hyaw, 0xf8fafc);
          addYmBox(ymGlowPos, ymGlowCols, ymGlowIdx, yx, hy + 3.05, yz, yHullW * 0.71, 0.55, yHullL * 0.44, hyaw, 0x38bdf8);
        }
      };
      addMarinaHarbour(855 * scaleXZ, 540 * scaleXZ, 95, 130, 0.08);
      addMarinaHarbour(305 * scaleXZ, 910 * scaleXZ, 125, 78, -0.05);

      // Flush Yas Marina Geometries (only 3 GPU draw calls!)
      const ymGeo = new THREE.BufferGeometry();
      ymGeo.setAttribute('position', new THREE.Float32BufferAttribute(ymPos, 3));
      ymGeo.setAttribute('color', new THREE.Float32BufferAttribute(ymCols, 3));
      ymGeo.setIndex(ymIdx);
      ymGeo.computeVertexNormals();
      const ymMat = new THREE.MeshLambertMaterial({
        vertexColors: true,
        emissive: 0x334155,
        emissiveIntensity: 0.40,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      group.add(new THREE.Mesh(ymGeo, ymMat));

      const ymGlowGeo = new THREE.BufferGeometry();
      ymGlowGeo.setAttribute('position', new THREE.Float32BufferAttribute(ymGlowPos, 3));
      ymGlowGeo.setAttribute('color', new THREE.Float32BufferAttribute(ymGlowCols, 3));
      ymGlowGeo.setIndex(ymGlowIdx);
      const ymGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(ymGlowGeo, ymGlowMat));

      const ymWaterGeo = new THREE.BufferGeometry();
      ymWaterGeo.setAttribute('position', new THREE.Float32BufferAttribute(marinaWaterPos, 3));
      ymWaterGeo.setIndex(marinaWaterIdx);
      ymWaterGeo.computeVertexNormals();
      const ymWaterMat = new THREE.MeshLambertMaterial({
        color: 0x0c4a6e,
        emissive: 0x0369a1,
        emissiveIntensity: 0.38,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      group.add(new THREE.Mesh(ymWaterGeo, ymWaterMat));
      disposables.push(ymGeo, ymMat, ymGlowGeo, ymGlowMat, ymWaterGeo, ymWaterMat);

      // 4) Boulevard Date Palms (2 InstancedMesh draw calls: trunks + palm crowns) around circuit plazas & boulevards
      const palmSpots: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
      const palmClusters: Array<[number, number, number, number]> = [
        [sunX, sunZ, 95, 18],
        [-125 * scaleXZ, -430 * scaleXZ, 75, 12],
        [-105 * scaleXZ,  310 * scaleXZ, 75, 12],
        [ 555 * scaleXZ,  135 * scaleXZ, 75, 10],
        [ 755 * scaleXZ,  540 * scaleXZ, 85, 12],
        [ 305 * scaleXZ,  815 * scaleXZ, 95, 12],
        [-565 * scaleXZ, -150 * scaleXZ, 85, 10],
      ];
      for (const [cx, cz, rad, count] of palmClusters) {
        for (let k = 0; k < count * 2 && palmSpots.length < 96; k++) {
          const ang = (k / count) * Math.PI * 2 + rand() * 0.4;
          const dist = rad * (0.45 + rand() * 0.55);
          const px = cx + Math.cos(ang) * dist;
          const pz = cz + Math.sin(ang) * dist;
          if (!isNearTrackOrStand(px, pz, 18)) {
            palmSpots.push({ x: px, y: getTerrainHeight(px, pz) - 0.3, z: pz, s: 0.85 + rand() * 0.45, r: rand() * Math.PI * 2 });
          }
        }
      }
      if (palmSpots.length > 0) {
        const palmTrunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 8.5, 6);
        palmTrunkGeo.translate(0, 4.25, 0);
        const palmCrownGeo = new THREE.ConeGeometry(3.6, 2.8, 7);
        palmCrownGeo.scale(1, 0.55, 1);
        palmCrownGeo.translate(0, 8.6, 0);
        const palmTrunkMat = new THREE.MeshLambertMaterial({ color: 0x78553a, emissive: 0x261a10, emissiveIntensity: 0.35, flatShading: true });
        const palmCrownMat = new THREE.MeshLambertMaterial({ color: 0x15803d, emissive: 0x14532d, emissiveIntensity: 0.45, flatShading: true });
        const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmSpots.length);
        const palmCrownInst = new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmSpots.length);
        const pDummy = new THREE.Object3D();
        palmSpots.forEach((ps, idx) => {
          pDummy.position.set(ps.x, ps.y, ps.z);
          pDummy.rotation.set(0, ps.r, 0);
          pDummy.scale.setScalar(ps.s);
          pDummy.updateMatrix();
          palmTrunkInst.setMatrixAt(idx, pDummy.matrix);
          palmCrownInst.setMatrixAt(idx, pDummy.matrix);
        });
        palmTrunkInst.instanceMatrix.needsUpdate = true;
        palmCrownInst.instanceMatrix.needsUpdate = true;
        group.add(palmTrunkInst, palmCrownInst);
        disposables.push(palmTrunkGeo, palmCrownGeo, palmTrunkMat, palmCrownMat);
      }
    }

    // Low-Poly Nocturnal Perimeter Desert Dunes & Sandstone Mesas (zero alpine snow)
    const duneAngSegs = 96;
    const duneRings = 7;
    const duneRadii = [
      960 + extraRadius,
      1080 + extraRadius,
      1210 + extraRadius,
      1340 + extraRadius,
      1480 + extraRadius,
      1630 + extraRadius,
      1780 + extraRadius,
    ];
    const duneProfiles = [0.0, 0.35, 0.72, 1.0, 0.82, 0.48, 0.08];
    const dPos: number[] = [];
    const dCols: number[] = [];
    const dIdx: number[] = [];
    const dCol = new THREE.Color();

    for (let r = 0; r < duneRings; r++) {
      const baseRadius = duneRadii[r];
      for (let a = 0; a < duneAngSegs; a++) {
        const theta = (a / duneAngSegs) * Math.PI * 2;
        const radialJitter =
          r > 0 && r < duneRings - 1
            ? Math.sin(theta * 8 + r * 1.5) * 26 + Math.cos(theta * 12 - r) * 16
            : 0;
        const rad = baseRadius + radialJitter;
        const px = centerX + Math.cos(theta) * rad;
        const pz = centerZ + Math.sin(theta) * rad;
        const wave = 0.65 + Math.sin(theta * 3.0 + 0.6) * 0.25 + Math.cos(theta * 5.0 - 0.9) * 0.22;
        const py = r === 0 ? getTerrainHeight(px, pz) - 4 : Math.max(-4, 118 * wave * duneProfiles[r] - 4);
        dPos.push(px, py, pz);
        const altT = THREE.MathUtils.clamp((py - 10) / 118, 0, 1);
        dCol.setRGB(
          0.09 + altT * 0.11,
          0.07 + altT * 0.08,
          0.048 + altT * 0.055
        );
        dCols.push(dCol.r, dCol.g, dCol.b);
      }
    }
    for (let r = 0; r < duneRings - 1; r++) {
      for (let a = 0; a < duneAngSegs; a++) {
        const nextA = (a + 1) % duneAngSegs;
        const i00 = r * duneAngSegs + a;
        const i10 = r * duneAngSegs + nextA;
        const i01 = (r + 1) * duneAngSegs + a;
        const i11 = (r + 1) * duneAngSegs + nextA;
        if ((a + r) % 2 === 0) {
          dIdx.push(i00, i01, i10, i10, i01, i11);
        } else {
          dIdx.push(i00, i01, i11, i00, i11, i10);
        }
      }
    }
    const duneGeo = new THREE.BufferGeometry();
    duneGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
    duneGeo.setAttribute('color', new THREE.Float32BufferAttribute(dCols, 3));
    duneGeo.setIndex(dIdx);
    duneGeo.computeVertexNormals();
    const duneMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.0,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    group.add(new THREE.Mesh(duneGeo, duneMat));
    disposables.push(duneGeo, duneMat);
  } else {
    // 11. Clustered Low-Poly 2-Tier Pine Groves (grounded onto terrain outside track, braking, runoffs, grandstands & corner sightlines)
    const isSpa = def.id === 'spa';
    const isMonza = def.id === 'monza';
    const isAustria = def.id === 'austria';
    const isDensePerimeterForest = isSpa || isMonza || isCanada;

    const treePositions: { x: number; y: number; z: number; scale: number; rot: number }[] = [];

    const inSpanWithPad = (tVal: number, start: number, end: number, pad = 0.008) => {
      const s = ((start - pad) % 1 + 1) % 1;
      const e = ((end + pad) % 1 + 1) % 1;
      if (s <= e) return tVal >= s && tVal <= e;
      return tVal >= s || tVal <= e;
    };

    const hasRunoffOnSide = (tVal: number, sideSign: -1 | 1): boolean => {
      if (def.runoffZones) {
        for (const rz of def.runoffZones) {
          if (rz.side === sideSign && inSpanWithPad(tVal, rz.tStart, rz.tEnd)) return true;
        }
      }
      for (const oz of def.outerCornerZones) {
        if (oz.side === sideSign && inSpanWithPad(tVal, oz.tStart, oz.tEnd)) return true;
      }
      return false;
    };

    // High-resolution clearance guard protecting track, pit lane, runoffs, grandstands, sightlines, and min trunk spacing
    const isClearForPerimeterTree = (x: number, z: number, minTrunkSepSq = 16.0): boolean => {
      for (const gs of grandstandSpots) {
        const dx = x - gs.x;
        const dz = z - gs.z;
        if (dx * dx + dz * dz < 50 * 50) return false;
      }
      for (let i = 0; i < SAMPLE_COUNT; i += 2) {
        const s = samples[i];
        const sp = s.point;
        const dx = x - sp.x;
        const dz = z - sp.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 95 * 95) continue;

        const p = toPitParam(s.t);
        if (p >= -0.105 && p <= 0.095) {
          if (distSq < 48 * 48) return false;
          continue;
        }

        const leftW = Math.abs(getLeftWallOffset(s.t, p));
        const rightW = getRightWallOffset(p, s.t);
        const maxWallHere = Math.max(leftW, rightW);
        const lat = dx * s.right.x + dz * s.right.z;
        const sideSignHere: -1 | 1 = lat >= 0 ? 1 : -1;
        const wallSide = sideSignHere < 0 ? leftW : rightW;

        let minDist = Math.max(wallSide, maxWallHere * 0.88) + 14.0;
        if (hasRunoffOnSide(s.t, sideSignHere)) {
          minDist += 4.5;
        }
        // Keep inner apex sightlines clear across medium/sharp corners
        const absCurv = Math.abs(s.curvature);
        if (absCurv > 0.14 && sideSignHere * s.curvature > 0) {
          minDist += Math.min(20, (absCurv - 0.14) * 34);
        }
        if (distSq < minDist * minDist) return false;
      }

      if (minTrunkSepSq > 0) {
        for (let k = 0; k < treePositions.length; k++) {
          const tp = treePositions[k];
          const dx = x - tp.x;
          const dz = z - tp.z;
          if (dx * dx + dz * dz < minTrunkSepSq) return false;
        }
      }
      return true;
    };

    const isDryTreeGround = (x: number, z: number, treeY: number): boolean =>
      (!isMelbourne && !isCanada && !isCoastalDune) ||
      (isCoastalDune && treeY >= 10.6 && x / scaleXZ >= -315) ||
      ((isMelbourne || isCanada) &&
        treeY >= 9.15 &&
        (!isMelbourne || getMelbourneLakeNorm(x, z) >= 1.18));

    const addPerimeterGroves = (opts: {
      tPredicate: (t: number) => boolean;
      maxAdded: number;
      bandDepth: number;
      clusterMin: number;
      clusterMax: number;
      clusterRadMin: number;
      clusterRadMax: number;
      sampleStep: number;
      scaleMin: number;
      scaleMax: number;
    }) => {
      const startCount = treePositions.length;
      const limitCount = startCount + opts.maxAdded;
      const candidateAnchors: Array<{ x: number; z: number; rad: number }> = [];

      for (let idx = 0; idx < SAMPLE_COUNT; idx += opts.sampleStep) {
        const s = samples[idx];
        if (!opts.tPredicate(s.t)) continue;
        const p = toPitParam(s.t);
        if (p >= -0.095 && p <= 0.085) continue;

        for (const sideSign of [-1, 1] as const) {
          if (rand() < 0.14) continue;
          const wallSide = sideSign < 0 ? Math.abs(getLeftWallOffset(s.t, p)) : getRightWallOffset(p, s.t);
          const absCurv = Math.abs(s.curvature);
          const insideSightPad =
            absCurv > 0.14 && sideSign * s.curvature > 0
              ? Math.min(20, (absCurv - 0.14) * 34)
              : 0;
          const runoffPad = hasRunoffOnSide(s.t, sideSign) ? 4.5 : 0;
          const latDist = wallSide + 17.5 + runoffPad + insideSightPad + rand() * opts.bandDepth;
          const ax = s.point.x + s.right.x * (sideSign * latDist);
          const az = s.point.z + s.right.z * (sideSign * latDist);
          const ay = getTerrainHeight(ax, az);
          if (!isDryTreeGround(ax, az, ay)) continue;
          if (!isClearForPerimeterTree(ax, az, 0)) continue;
          candidateAnchors.push({
            x: ax,
            z: az,
            rad: opts.clusterRadMin + rand() * (opts.clusterRadMax - opts.clusterRadMin),
          });
        }
      }

      // Shuffle anchors deterministically so perimeter density spreads evenly before hitting quota
      for (let i = candidateAnchors.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = candidateAnchors[i];
        candidateAnchors[i] = candidateAnchors[j];
        candidateAnchors[j] = tmp;
      }

      for (let pass = 0; pass < 2 && treePositions.length < limitCount; pass++) {
        for (let a = 0; a < candidateAnchors.length && treePositions.length < limitCount; a++) {
          const anchor = candidateAnchors[a];
          const countInCluster =
            opts.clusterMin + Math.floor(rand() * (opts.clusterMax - opts.clusterMin + 1));
          for (let c = 0; c < countInCluster && treePositions.length < limitCount; c++) {
            const ang = rand() * Math.PI * 2;
            const r = (0.12 + 0.88 * Math.sqrt(rand())) * anchor.rad;
            const tx = anchor.x + Math.cos(ang) * r;
            const tz = anchor.z + Math.sin(ang) * r;
            const ty = getTerrainHeight(tx, tz);
            if (!isDryTreeGround(tx, tz, ty)) continue;
            if (!isClearForPerimeterTree(tx, tz, 17.5)) continue;
            treePositions.push({
              x: tx,
              y: ty,
              z: tz,
              scale: opts.scaleMin + rand() * (opts.scaleMax - opts.scaleMin),
              rot: rand() * Math.PI * 2,
            });
          }
        }
      }
    };

    // Generate natural alpine/Ardennes grove centers + clustered pines (same 2 GPU draw calls)
    const groveHalfX = 880 + extraRadius;
    const groveHalfZ = 780 + extraRadius;
    const treeHalfX = 950 + extraRadius;
    const treeHalfZ = 850 + extraRadius;
    const targetTreeCount = isSpa
      ? 860
      : isMonza
        ? 820
        : isCanada
          ? 800
          : isHockenheim
            ? 500
            : isPaulRicard
              ? 220
              : isPortimao || isIstanbul
                ? 250
                : extraRadius > 0
                  ? 520
                  : 400;

    if (isDensePerimeterForest) {
      // 1) Dense, close-knit perimeter & lateral forest bands flanking the circuit
      const perimeterQuota = isSpa ? 600 : isMonza ? 570 : 540;
      addPerimeterGroves({
        tPredicate: () => true,
        maxAdded: perimeterQuota,
        bandDepth: isCanada ? 26 : 44,
        clusterMin: 5,
        clusterMax: 9,
        clusterRadMin: isCanada ? 10 : 12,
        clusterRadMax: isCanada ? 20 : 25,
        sampleStep: isSpa ? 8 : 9,
        scaleMin: 0.88,
        scaleMax: 1.62,
      });

      // 2) Fill remaining quota with surrounding hillside / parkland / island groves
      const bgGroveCenters: Array<{ x: number; z: number; radius: number }> = [];
      for (let gAttempt = 0; gAttempt < 220 && bgGroveCenters.length < 30; gAttempt++) {
        const gx = isCanada
          ? centerX + (rand() - 0.5) * 620
          : centerX - groveHalfX + rand() * groveHalfX * 2;
        const gz = isCanada
          ? centerZ + (rand() - 0.5) * 1650
          : centerZ - groveHalfZ + rand() * groveHalfZ * 2;
        const gy = getTerrainHeight(gx, gz);
        if (isDryTreeGround(gx, gz, gy) && isClearForPerimeterTree(gx, gz, 0)) {
          bgGroveCenters.push({ x: gx, z: gz, radius: isCanada ? 24 + rand() * 32 : 34 + rand() * 48 });
        }
      }

      for (let attempt = 0; attempt < 3400 && treePositions.length < targetTreeCount; attempt++) {
        let x: number;
        let z: number;
        if (bgGroveCenters.length > 0 && rand() < 0.78) {
          const grove = bgGroveCenters[Math.floor(rand() * bgGroveCenters.length)];
          const ang = rand() * Math.PI * 2;
          const r = Math.sqrt(rand()) * grove.radius;
          x = grove.x + Math.cos(ang) * r;
          z = grove.z + Math.sin(ang) * r;
        } else {
          x = centerX - treeHalfX + rand() * treeHalfX * 2;
          z = centerZ - treeHalfZ + rand() * treeHalfZ * 2;
        }
        const treeY = getTerrainHeight(x, z);
        if (isDryTreeGround(x, z, treeY) && isClearForPerimeterTree(x, z, 17.5)) {
          treePositions.push({
            x,
            y: treeY,
            z,
            scale: 0.9 + rand() * 0.65,
            rot: rand() * Math.PI * 2,
          });
        }
      }

      // Top up any remaining slots along perimeter if island water rejected background attempts (e.g. Canada)
      if (treePositions.length < targetTreeCount) {
        addPerimeterGroves({
          tPredicate: () => true,
          maxAdded: targetTreeCount - treePositions.length,
          bandDepth: isCanada ? 30 : 52,
          clusterMin: 4,
          clusterMax: 8,
          clusterRadMin: 11,
          clusterRadMax: 24,
          sampleStep: 7,
          scaleMin: 0.88,
          scaleMax: 1.58,
        });
      }
    } else {
      // Standard grove placement for all other circuits (keeps Austria S1/S2 & rest of calendar identical)
      const groveCenters: Array<{ x: number; z: number; radius: number }> = [];
      for (let gAttempt = 0; gAttempt < 140 && groveCenters.length < (extraRadius > 0 ? 28 : 22); gAttempt++) {
        const gx = centerX - groveHalfX + rand() * groveHalfX * 2;
        const gz = centerZ - groveHalfZ + rand() * groveHalfZ * 2;
        if (!isNearTrackOrStand(gx, gz)) {
          groveCenters.push({ x: gx, z: gz, radius: 48 + rand() * 65 });
        }
      }

      for (let attempt = 0; attempt < 2800 && treePositions.length < targetTreeCount; attempt++) {
        let x: number;
        let z: number;
        if (groveCenters.length > 0 && rand() < 0.72) {
          const grove = groveCenters[Math.floor(rand() * groveCenters.length)];
          const ang = rand() * Math.PI * 2;
          const r = Math.sqrt(rand()) * grove.radius;
          x = grove.x + Math.cos(ang) * r;
          z = grove.z + Math.sin(ang) * r;
        } else {
          x = centerX - treeHalfX + rand() * treeHalfX * 2;
          z = centerZ - treeHalfZ + rand() * treeHalfZ * 2;
        }
        if (!isNearTrackOrStand(x, z)) {
          const treeY = getTerrainHeight(x, z);
          if (isDryTreeGround(x, z, treeY)) {
            treePositions.push({
              x,
              y: treeY,
              z,
              scale: isCoastalDune ? 0.58 + rand() * 0.52 : 0.9 + rand() * 0.65,
              rot: rand() * Math.PI * 2,
            });
          }
        }
      }

      // Austria Sector 3 ONLY (T6 exit -> Rindt T7/T8 -> T9/T10 -> Pit Straight entry): denser, closer pine groves
      if (isAustria) {
        addPerimeterGroves({
          tPredicate: (t) => t >= 0.64 && t <= 0.945,
          maxAdded: 220,
          bandDepth: 38,
          clusterMin: 4,
          clusterMax: 8,
          clusterRadMin: 10,
          clusterRadMax: 20,
          sampleStep: 6,
          scaleMin: 0.90,
          scaleMax: 1.60,
        });
      }
    }

    const trunkGeo = new THREE.CylinderGeometry(0.30, 0.54, 2.8, 6);
    trunkGeo.translate(0, 1.4, 0);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4423, flatShading: true });

    // Merge 2 low-poly cones/umbrella crowns into one clean foliage mesh (1 draw call)
    const lowerCone = isMediterranean || isCoastalDune || isSepang
      ? new THREE.CylinderGeometry(2.55, 1.45, 2.3, 7)
      : new THREE.ConeGeometry(2.65, 4.9, 7);
    lowerCone.translate(0, isMediterranean || isCoastalDune || isSepang ? 3.8 : 4.4, 0);
    const upperCone = isMediterranean || isCoastalDune || isSepang
      ? new THREE.ConeGeometry(2.25, 1.75, 7)
      : new THREE.ConeGeometry(1.95, 4.5, 7);
    upperCone.translate(0, isMediterranean || isCoastalDune || isSepang ? 5.65 : 6.7, 0);
    const lcNonIdx = lowerCone.toNonIndexed();
    const ucNonIdx = upperCone.toNonIndexed();
    const lcPos = lcNonIdx.attributes.position;
    const ucPos = ucNonIdx.attributes.position;
    const mergedFolPos = new Float32Array((lcPos.count + ucPos.count) * 3);
    mergedFolPos.set(lcPos.array as Float32Array, 0);
    mergedFolPos.set(ucPos.array as Float32Array, lcPos.count * 3);
    const foliageGeo = new THREE.BufferGeometry();
    foliageGeo.setAttribute('position', new THREE.BufferAttribute(mergedFolPos, 3));
    foliageGeo.computeVertexNormals();
    lowerCone.dispose();
    upperCone.dispose();
    lcNonIdx.dispose();
    ucNonIdx.dispose();

    const foliageMat = new THREE.MeshLambertMaterial({
      color: isSepang ? 0x226825 : isMediterranean || isCoastalDune ? 0x2c5c20 : 0x1d471d,
      flatShading: true,
    });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treePositions.length);
    // Keep shadow pass fast on mobile for circuits with dense tree counts
    foliageInst.castShadow =
      !isMobileTrackPerf &&
      !isSepang &&
      !isHockenheim &&
      !isPaulRicard &&
      !isPortimao &&
      !isIstanbul &&
      !isSpa &&
      !isMonza &&
      !isCanada &&
      !isAustria &&
      enableShadows;

    const tColor = new THREE.Color();
    const treeDummy = new THREE.Object3D();
    for (let i = 0; i < treePositions.length; i++) {
      const tp = treePositions[i];
      treeDummy.position.set(tp.x, tp.y, tp.z);
      treeDummy.rotation.set(0, tp.rot, 0);
      treeDummy.scale.setScalar(tp.scale);
      treeDummy.updateMatrix();
      trunkInst.setMatrixAt(i, treeDummy.matrix);
      foliageInst.setMatrixAt(i, treeDummy.matrix);
      if (isCoastalDune) {
        tColor.setHSL(0.27 + (rand() - 0.5) * 0.06, 0.40, 0.20 + rand() * 0.08);
      } else if (isMediterranean) {
        tColor.setHSL(0.25 + (rand() - 0.5) * 0.06, 0.44, 0.19 + rand() * 0.08);
      } else if (isSepang) {
        tColor.setHSL(0.31 + (rand() - 0.5) * 0.05, 0.52, 0.21 + rand() * 0.08);
      } else if (isCanada) {
        tColor.setHSL(0.29 + (rand() - 0.5) * 0.07, 0.47, 0.17 + rand() * 0.09);
      } else {
        tColor.setHSL(0.32 + (rand() - 0.5) * 0.04, 0.48, 0.16 + rand() * 0.08);
      }
      foliageInst.setColorAt(i, tColor);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    foliageInst.instanceMatrix.needsUpdate = true;
    if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    foliageInst.computeBoundingSphere();
    group.add(trunkInst, foliageInst);
    disposables.push(trunkGeo, trunkMat, foliageGeo, foliageMat);

    // 12. Continuous Sculpted Low-Poly Perimeter Mountain Range / Gentle Mediterranean Hills / Coastal Dunes
    const mountainAngSegs = 96;
    const mountainRings = 7;
    const ringRadii = [
      960 + extraRadius,
      1080 + extraRadius,
      1210 + extraRadius,
      1340 + extraRadius,
      1480 + extraRadius,
      1630 + extraRadius,
      1780 + extraRadius,
    ];
    const ringProfiles = [0.0, 0.34, 0.72, 1.0, 0.86, 0.52, 0.08];

    const mPositions: number[] = [];
    const mColors: number[] = [];
    const mIndices: number[] = [];
    const mCol = new THREE.Color();

    const ridgeSample = (theta: number, rIdx: number): number => {
      const wave1 = Math.sin(theta * 3.0 + 0.4) * 0.34 + Math.cos(theta * 5.0 - 1.1) * 0.28;
      const wave2 = (1 - Math.abs(Math.sin(theta * 7.0 + rIdx * 0.65))) * 0.44;
      const wave3 = Math.sin(theta * 11.0 + 2.2) * 0.18 + Math.cos(theta * 15.0 + 0.8) * 0.12;
      const ridgeBase = Math.max(0.22, 0.72 + wave1 + wave2 * 0.65 + wave3);
      const seaFade = isCoastalDune
        ? 1 - THREE.MathUtils.smoothstep(-Math.cos(theta), 0.05, 0.55)
        : 1;
      const peakScale = isCoastalDune ? 58 : isMediterranean ? 96 : isCanada ? 108 : 185;
      const heightPeak = peakScale * ridgeBase * ringProfiles[rIdx] * seaFade;
      return heightPeak - 6;
    };

    for (let r = 0; r < mountainRings; r++) {
      const baseRadius = ringRadii[r];
      for (let a = 0; a < mountainAngSegs; a++) {
        const theta = (a / mountainAngSegs) * Math.PI * 2;
        const radialJitter =
          r > 0 && r < mountainRings - 1
            ? Math.sin(theta * 9 + r * 1.7) * 28 + Math.cos(theta * 13 - r) * 18
            : 0;
        const rad = baseRadius + radialJitter;
        const px = centerX + Math.cos(theta) * rad;
        const pz = centerZ + Math.sin(theta) * rad;
        const py = r === 0 ? getTerrainHeight(px, pz) - 4 : ridgeSample(theta, r);

        mPositions.push(px, py, pz);

        if (isCoastalDune) {
          const altT = THREE.MathUtils.clamp((py - 4) / 52, 0, 1);
          const grassMix = Math.sin(theta * 6 + r) * 0.5 + 0.5;
          mCol.setRGB(
            THREE.MathUtils.lerp(0.10, 0.36, altT * 0.6 + grassMix * 0.4),
            THREE.MathUtils.lerp(0.18, 0.32, altT * 0.6 + grassMix * 0.4),
            THREE.MathUtils.lerp(0.06, 0.19, altT * 0.6 + grassMix * 0.4)
          );
        } else if (isMediterranean || isCanada) {
          const altT = THREE.MathUtils.clamp((py - 8) / (isCanada ? 108 : 96), 0, 1);
          if (altT < 0.58) {
            mCol.setRGB(0.055 + altT * 0.10, 0.13 + altT * 0.08, 0.045 + altT * 0.06);
          } else {
            const crestT = (altT - 0.58) / 0.42;
            mCol.setRGB(0.14 + crestT * 0.16, 0.17 + crestT * 0.10, 0.10 + crestT * 0.09);
          }
        } else {
          const altT = THREE.MathUtils.clamp((py - 15) / 185, 0, 1);
          if (altT < 0.28) {
            mCol.setRGB(0.032 + altT * 0.08, 0.105 + altT * 0.06, 0.042 + altT * 0.08);
          } else if (altT < 0.72) {
            const rockT = (altT - 0.28) / 0.44;
            mCol.setRGB(0.09 + rockT * 0.11, 0.12 + rockT * 0.11, 0.16 + rockT * 0.12);
          } else {
            const snowT = (altT - 0.72) / 0.28;
            mCol.setRGB(0.20 + snowT * 0.36, 0.24 + snowT * 0.36, 0.29 + snowT * 0.36);
          }
        }
        mColors.push(mCol.r, mCol.g, mCol.b);
      }
    }

    for (let r = 0; r < mountainRings - 1; r++) {
      for (let a = 0; a < mountainAngSegs; a++) {
        const nextA = (a + 1) % mountainAngSegs;
        const i00 = r * mountainAngSegs + a;
        const i10 = r * mountainAngSegs + nextA;
        const i01 = (r + 1) * mountainAngSegs + a;
        const i11 = (r + 1) * mountainAngSegs + nextA;
        if ((a + r) % 2 === 0) {
          mIndices.push(i00, i01, i10, i10, i01, i11);
        } else {
          mIndices.push(i00, i01, i11, i00, i11, i10);
        }
      }
    }

    const mountainGeo = new THREE.BufferGeometry();
    mountainGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPositions, 3));
    mountainGeo.setAttribute('color', new THREE.Float32BufferAttribute(mColors, 3));
    mountainGeo.setIndex(mIndices);
    mountainGeo.computeVertexNormals();

    const mountainMat = isPaulRicard || isPortimao || isIstanbul
      ? new THREE.MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.96,
          metalness: 0.0,
          envMapIntensity: 0.0,
          flatShading: true,
          side: THREE.DoubleSide,
        });
    const mountainMesh = new THREE.Mesh(mountainGeo, mountainMat);
    group.add(mountainMesh);
    disposables.push(mountainGeo, mountainMat);
  }

  // 13. Lightweight Low-Poly Stylized Clouds (single InstancedMesh draw call, mobile-friendly)
  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(centerX, 0, centerZ);
  const puffOffsets: Array<[number, number, number, number, number, number]> = [
    [0, 0.12, 0, 1.45, 0.82, 1.05],
    [-1.15, -0.14, 0.22, 1.02, 0.64, 0.86],
    [1.18, -0.1, -0.18, 1.08, 0.68, 0.88],
    [-0.45, 0.36, -0.35, 0.95, 0.62, 0.78],
    [0.52, 0.28, 0.36, 0.88, 0.58, 0.76],
  ];
  const basePuff = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
  const puffPosAttr = basePuff.attributes.position;
  const puffNormAttr = basePuff.attributes.normal;
  const puffCountVerts = puffPosAttr.count;
  const mergedCloudPos = new Float32Array(puffOffsets.length * puffCountVerts * 3);
  const mergedCloudNorm = new Float32Array(puffOffsets.length * puffCountVerts * 3);

  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  puffOffsets.forEach(([ox, oy, oz, sx, sy, sz], pIdx) => {
    const baseOffset = pIdx * puffCountVerts * 3;
    for (let v = 0; v < puffCountVerts; v++) {
      tmpV.set(
        puffPosAttr.getX(v) * sx + ox,
        Math.max(-0.52, puffPosAttr.getY(v) * sy + oy),
        puffPosAttr.getZ(v) * sz + oz
      );
      tmpN.set(puffNormAttr.getX(v) / sx, puffNormAttr.getY(v) / sy, puffNormAttr.getZ(v) / sz).normalize();
      mergedCloudPos[baseOffset + v * 3] = tmpV.x;
      mergedCloudPos[baseOffset + v * 3 + 1] = tmpV.y;
      mergedCloudPos[baseOffset + v * 3 + 2] = tmpV.z;
      mergedCloudNorm[baseOffset + v * 3] = tmpN.x;
      mergedCloudNorm[baseOffset + v * 3 + 1] = tmpN.y;
      mergedCloudNorm[baseOffset + v * 3 + 2] = tmpN.z;
    }
  });
  basePuff.dispose();

  const cloudClusterGeo = new THREE.BufferGeometry();
  cloudClusterGeo.setAttribute('position', new THREE.BufferAttribute(mergedCloudPos, 3));
  cloudClusterGeo.setAttribute('normal', new THREE.BufferAttribute(mergedCloudNorm, 3));
  cloudClusterGeo.computeVertexNormals();

  const cloudMat = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi
    ? new THREE.MeshLambertMaterial({
        color: isNightLit ? 0x11192b : 0xeef6ff,
        emissive: isNightLit ? 0x070c16 : 0xbfd9f2,
        emissiveIntensity: isNightLit ? 0.05 : 0.08,
        flatShading: true,
      })
    : new THREE.MeshStandardMaterial({
        color: isNightLit ? 0x11192b : 0xeef6ff,
        emissive: isNightLit ? 0x070c16 : 0xbfd9f2,
        emissiveIntensity: isNightLit ? 0.05 : 0.08,
        roughness: 0.96,
        metalness: 0.0,
        flatShading: true,
        envMapIntensity: 0.0,
      });

  const cloudCount = isSingapore || isPaulRicard || isPortimao || isIstanbul || isAbuDhabi ? 12 : 24;
  const cloudInst = new THREE.InstancedMesh(cloudClusterGeo, cloudMat, cloudCount);
  const cloudDummy = new THREE.Object3D();
  for (let i = 0; i < cloudCount; i++) {
    const angle = (i / cloudCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const dist = isSingapore ? 420 + rand() * 480 : 540 + rand() * 880;
    const alt = 195 + rand() * 115;
    cloudDummy.position.set(Math.cos(angle) * dist, alt, Math.sin(angle) * dist);
    cloudDummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const scaleBase = 24 + rand() * 24;
    cloudDummy.scale.set(scaleBase * (1.1 + rand() * 0.4), scaleBase * 0.42, scaleBase * (0.85 + rand() * 0.3));
    cloudDummy.updateMatrix();
    cloudInst.setMatrixAt(i, cloudDummy.matrix);
  }
  cloudInst.instanceMatrix.needsUpdate = true;
  cloudInst.computeBoundingSphere();
  cloudGroup.add(cloudInst);
  group.add(cloudGroup);
  disposables.push(cloudClusterGeo, cloudMat);

  // Continuous zero-allocation spatial projection helper
  const _projPt = new THREE.Vector3();
  const _projTang = new THREE.Vector3();
  const _projRt = new THREE.Vector3();

  const projectPointInto = (
    pos: THREE.Vector3,
    hintIndex: number | undefined,
    out: ProjectPointResult
  ): ProjectPointResult => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined) {
      for (let offset = -6; offset <= 10; offset++) {
        const idx = (hintIndex + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
        const p = samples[idx].point;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq > 110) {
        for (let offset = -40; offset <= 40; offset++) {
          const idx = (hintIndex + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
          const p = samples[idx].point;
          const dx = pos.x - p.x;
          const dz = pos.z - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = idx;
          }
        }
      }
      if (bestDistSq > 1200) {
        bestDistSq = Infinity;
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const p = samples[i].point;
          const dx = pos.x - p.x;
          const dz = pos.z - p.z;
          const dy = hasBridge ? pos.y - p.y : 0;
          const dSq = dx * dx + dz * dz + dy * dy * 9;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const p = samples[i].point;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dy = hasBridge ? pos.y - p.y : 0;
        const dSq = dx * dx + dz * dz + dy * dy * 9;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const prevIdx = (bestIdx - 1 + SAMPLE_COUNT) % SAMPLE_COUNT;
    const nextIdx = (bestIdx + 1) % SAMPLE_COUNT;
    const sPrev = samples[prevIdx];
    const sCurr = samples[bestIdx];
    const sNext = samples[nextIdx];

    // Project continuously onto whichever adjacent centerline segment (prev->curr or curr->next) is closer in XZ
    const ax1 = sCurr.point.x - sPrev.point.x;
    const az1 = sCurr.point.z - sPrev.point.z;
    const lenSq1 = ax1 * ax1 + az1 * az1 || 1;
    const u1 = THREE.MathUtils.clamp(
      ((pos.x - sPrev.point.x) * ax1 + (pos.z - sPrev.point.z) * az1) / lenSq1,
      0,
      1
    );
    const d1Sq =
      (pos.x - (sPrev.point.x + ax1 * u1)) ** 2 +
      (pos.z - (sPrev.point.z + az1 * u1)) ** 2;

    const ax2 = sNext.point.x - sCurr.point.x;
    const az2 = sNext.point.z - sCurr.point.z;
    const lenSq2 = ax2 * ax2 + az2 * az2 || 1;
    const u2 = THREE.MathUtils.clamp(
      ((pos.x - sCurr.point.x) * ax2 + (pos.z - sCurr.point.z) * az2) / lenSq2,
      0,
      1
    );
    const d2Sq =
      (pos.x - (sCurr.point.x + ax2 * u2)) ** 2 +
      (pos.z - (sCurr.point.z + az2 * u2)) ** 2;

    let sA: TrackSample;
    let sB: TrackSample;
    let segAlpha: number;
    let tCont: number;
    if (d1Sq <= d2Sq) {
      sA = sPrev;
      sB = sCurr;
      segAlpha = u1;
      tCont = (((bestIdx - 1 + u1) / SAMPLE_COUNT) % 1 + 1) % 1;
    } else {
      sA = sCurr;
      sB = sNext;
      segAlpha = u2;
      tCont = (((bestIdx + u2) / SAMPLE_COUNT) % 1 + 1) % 1;
    }

    _projPt.lerpVectors(sA.point, sB.point, segAlpha);
    _projTang.lerpVectors(sA.tangent, sB.tangent, segAlpha).normalize();
    _projRt.crossVectors(_projTang, up).normalize();

    const relX = pos.x - _projPt.x;
    const relZ = pos.z - _projPt.z;
    const horizLat = relX * _projRt.x + relZ * _projRt.z;
    const bankAngle =
      sA.bankAngle !== 0 || sB.bankAngle !== 0
        ? THREE.MathUtils.lerp(sA.bankAngle, sB.bankAngle, segAlpha)
        : 0;
    let lateralOffset = horizLat;
    let groundY = _projPt.y;
    if (bankAngle !== 0) {
      lateralOffset = horizLat / Math.cos(bankAngle);
      const bankedRightY = THREE.MathUtils.lerp(sA.right.y, sB.right.y, segAlpha);
      groundY = _projPt.y + lateralOffset * bankedRightY;
    }

    out.sampleIndex = bestIdx;
    out.t = tCont;
    out.distance = tCont * totalLength;
    out.lateralOffset = lateralOffset;
    out.groundY = groundY;
    out.bankAngle = bankAngle;
    out.tangent = _projTang;
    out.right = _projRt;
    out.closestPoint = _projPt;
    return out;
  };

  const projectPoint = (pos: THREE.Vector3, hintIndex?: number): ProjectPointResult => {
    const res = projectPointInto(pos, hintIndex, {
      sampleIndex: 0,
      t: 0,
      distance: 0,
      lateralOffset: 0,
      groundY: 0,
      bankAngle: 0,
      tangent: _projTang,
      right: _projRt,
      closestPoint: _projPt,
    });
    return {
      ...res,
      tangent: res.tangent.clone(),
      right: res.right.clone(),
      closestPoint: res.closestPoint.clone(),
    };
  };

  const getLateralBoundsInto = (
    t: number,
    lateralOffset: number,
    allowPitLane: boolean,
    out: LateralBoundsResult,
    inPitTunnel = false
  ): LateralBoundsResult => {
    const p = toPitParam(t);

    if (isAbuDhabi && inPitTunnel && p >= P_PIT_END - 0.002 && p <= P_AD_TUN_CLIMB_END + 0.001) {
      const tp = getAbuDhabiTunnelProfile(THREE.MathUtils.clamp(p, P_PIT_END, P_AD_TUN_CLIMB_END));
      out.minLat = tp.inLat + 1.10;
      out.maxLat = tp.outLat - 1.10;
      return out;
    }

    const minTrackLat = getLeftWallOffset(t, p) + 1.35;
    const maxTrackLat = getRightWallOffset(p, t) - 1.35;

    // Smoothly taper dividing pit-wall nose thickness + car clearance matching visual pit wall
    const pitWallInRamp = THREE.MathUtils.smoothstep(p, P_PIT_START, P_PIT_START + 0.006);
    const pitWallOutRamp = isAbuDhabi
      ? 1
      : 1 - THREE.MathUtils.smoothstep(p, P_PIT_END - 0.006, P_PIT_END);
    const pitWallFactor = Math.min(pitWallInRamp, pitWallOutRamp);
    const pitWallHalfThick = THREE.MathUtils.lerp(0.14, 0.35, pitWallFactor);
    const pitWallPad = THREE.MathUtils.lerp(0.22, 1.15, pitWallFactor);

    // Smoothly taper garage apron widening so cars entering/exiting pit boxes never hit a hard step
    const garageOpenBlend = THREE.MathUtils.smoothstep(p, P_GARAGE_OPEN - 0.004, P_GARAGE_OPEN + 0.002);
    const garageCloseBlend = 1 - THREE.MathUtils.smoothstep(p, P_GARAGE_CLOSE - 0.002, P_GARAGE_CLOSE + 0.004);
    const garageBlend = Math.min(garageOpenBlend, garageCloseBlend);

    if (pitSide < 0) {
      if (!allowPitLane) {
        const wallInnerLim = PIT_WALL_MID + pitWallHalfThick + 1.15;
        if (p >= P_GORE_ENTRY && p < P_PIT_START) {
          const uNoPit = THREE.MathUtils.smoothstep(p, P_GORE_ENTRY, P_PIT_START);
          out.minLat = THREE.MathUtils.lerp(minTrackLat, wallInnerLim, uNoPit);
        } else if (p >= P_PIT_START && p <= P_PIT_END) {
          out.minLat = wallInnerLim;
        } else if (p > P_PIT_END && p <= P_GORE_EXIT) {
          const uNoPit = 1 - THREE.MathUtils.smoothstep(p, P_PIT_END, P_GORE_EXIT);
          out.minLat = THREE.MathUtils.lerp(minTrackLat, wallInnerLim, uNoPit);
        } else {
          out.minLat = minTrackLat;
        }
        out.maxLat = maxTrackLat;
        return out;
      }

      const leftOuterLimit = THREE.MathUtils.lerp(
        minTrackLat,
        Math.min(minTrackLat, -25.4),
        garageBlend
      );
      if (p >= P_PIT_START && p <= P_PIT_END) {
        if (lateralOffset <= PIT_WALL_MID) {
          out.minLat = leftOuterLimit;
          out.maxLat = PIT_WALL_MID - pitWallHalfThick - pitWallPad;
          return out;
        }
        out.minLat = PIT_WALL_MID + pitWallHalfThick + pitWallPad;
        out.maxLat = maxTrackLat;
        return out;
      }
      out.minLat = leftOuterLimit;
      out.maxLat = maxTrackLat;
      return out;
    } else {
      if (isAbuDhabi) {
        // Keep main-track & non-tunnel cars strictly clear of open sunken pit-exit chutes on right (0.040..0.052) and left (0.072..0.084)
        const minSafeAd =
          p >= P_AD_TUN_UNDER_END && p <= P_AD_TUN_CLIMB_END ? Math.max(minTrackLat, -14.2 + 1.35) : minTrackLat;
        const maxSafeAd =
          p > P_PIT_END && p <= P_AD_TUN_DIVE_END ? Math.min(maxTrackLat, 14.2 - 1.35) : maxTrackLat;
        if (!allowPitLane) {
          const wallInnerLim = PIT_WALL_MID - pitWallHalfThick - 1.15;
          if (p >= P_GORE_ENTRY && p < P_PIT_START) {
            const uNoPit = THREE.MathUtils.smoothstep(p, P_GORE_ENTRY, P_PIT_START);
            out.maxLat = THREE.MathUtils.lerp(maxSafeAd, wallInnerLim, uNoPit);
          } else if (p >= P_PIT_START && p <= P_PIT_END) {
            out.maxLat = wallInnerLim;
          } else {
            out.maxLat = maxSafeAd;
          }
          out.minLat = minSafeAd;
          return out;
        }
        const rightOuterLimit = THREE.MathUtils.lerp(
          maxSafeAd,
          Math.max(maxSafeAd, 25.4),
          garageBlend
        );
        if (p >= P_PIT_START && p <= P_PIT_END) {
          if (lateralOffset >= PIT_WALL_MID) {
            out.minLat = PIT_WALL_MID + pitWallHalfThick + pitWallPad;
            out.maxLat = rightOuterLimit;
            return out;
          }
          out.minLat = minSafeAd;
          out.maxLat = PIT_WALL_MID - pitWallHalfThick - pitWallPad;
          return out;
        }
        out.minLat = minSafeAd;
        out.maxLat = rightOuterLimit;
        return out;
      }

      if (!allowPitLane) {
        const wallInnerLim = PIT_WALL_MID - pitWallHalfThick - 1.15;
        if (p >= P_GORE_ENTRY && p < P_PIT_START) {
          const uNoPit = THREE.MathUtils.smoothstep(p, P_GORE_ENTRY, P_PIT_START);
          out.maxLat = THREE.MathUtils.lerp(maxTrackLat, wallInnerLim, uNoPit);
        } else if (p >= P_PIT_START && p <= P_PIT_END) {
          out.maxLat = wallInnerLim;
        } else if (p > P_PIT_END && p <= P_GORE_EXIT) {
          const uNoPit = 1 - THREE.MathUtils.smoothstep(p, P_PIT_END, P_GORE_EXIT);
          out.maxLat = THREE.MathUtils.lerp(maxTrackLat, wallInnerLim, uNoPit);
        } else {
          out.maxLat = maxTrackLat;
        }
        out.minLat = minTrackLat;
        return out;
      }

      const rightOuterLimit = THREE.MathUtils.lerp(
        maxTrackLat,
        Math.max(maxTrackLat, 25.4),
        garageBlend
      );
      if (p >= P_PIT_START && p <= P_PIT_END) {
        if (lateralOffset >= PIT_WALL_MID) {
          out.minLat = PIT_WALL_MID + pitWallHalfThick + pitWallPad;
          out.maxLat = rightOuterLimit;
          return out;
        }
        out.minLat = minTrackLat;
        out.maxLat = PIT_WALL_MID - pitWallHalfThick - pitWallPad;
        return out;
      }
      out.minLat = minTrackLat;
      out.maxLat = rightOuterLimit;
      return out;
    }
  };

  const _wetAsphaltDry = new THREE.Color(0xffffff);
  const _wetAsphaltWet = new THREE.Color(0xc6d0dc);
  const _wetCloudDry = new THREE.Color(isNightLit ? 0x11192b : 0xeef6ff);
  const _wetCloudWet = new THREE.Color(isNightLit ? 0x0b1220 : 0x7d8fa3);
  const _wetCloudEmissiveDry = new THREE.Color(isNightLit ? 0x070c16 : 0xbfd9f2);
  const _wetCloudEmissiveWet = new THREE.Color(isNightLit ? 0x050912 : 0x475569);
  let lastAppliedWetness = -1;
  let pitBeaconTime = 0;

  // Freeze static track scene-graph matrices & ensure instanced bounding spheres for clean frustum culling
  const dynamicTrackNodes = new Set<THREE.Object3D>([
    cloudGroup,
    floatingPitBeaconGroup,
    activePitTargetGroup,
  ]);
  if (ferrisRotorMesh) dynamicTrackNodes.add(ferrisRotorMesh);
  const dynamicAncestors = new Set<THREE.Object3D>([group]);
  dynamicTrackNodes.forEach((node) => {
    let p: THREE.Object3D | null = node.parent;
    while (p) {
      dynamicAncestors.add(p);
      p = p.parent;
    }
  });
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (dynamicTrackNodes.has(obj) || dynamicAncestors.has(obj)) return;
    let p: THREE.Object3D | null = obj.parent;
    while (p) {
      if (dynamicTrackNodes.has(p)) return;
      p = p.parent;
    }
    obj.matrixAutoUpdate = false;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) {
      const im = obj as THREE.InstancedMesh;
      if (im !== rlInst && !im.boundingSphere) {
        im.computeBoundingSphere();
      }
    }
  });

  return {
    circuitId: def.id,
    pitSide,
    sectorGates: def.sectorGates,
    group,
    curve,
    samples,
    totalLength,
    halfWidth,
    wallOffset,
    racingOffsets,
    minimapPath,
    minimapBounds: { minX, maxX, minZ, maxZ },
    startLightsBulbs,
    racingLineGroup,
    setRacingLineVisible(visible: boolean) {
      racingLineGroup.visible = visible;
    },
    setWetness(wetness: number) {
      const w = THREE.MathUtils.clamp(wetness, 0, 1);
      if (Math.abs(w - lastAppliedWetness) < 0.01 && !(w === 0 && lastAppliedWetness !== 0)) {
        return;
      }
      lastAppliedWetness = w;
      const rough = THREE.MathUtils.lerp(0.95, 0.48, w);
      const spec = THREE.MathUtils.lerp(0.04, 0.22, w);
      trackMat.color.copy(_wetAsphaltDry).lerp(_wetAsphaltWet, w);
      trackMat.roughness = rough;
      trackMat.specularIntensity = spec;
      if (isNightLit) {
        trackMat.emissiveIntensity = THREE.MathUtils.lerp(0.4, 0.28, w);
        pitAsphaltMat.emissiveIntensity = trackMat.emissiveIntensity;
      }
      pitAsphaltMat.color.copy(trackMat.color);
      pitAsphaltMat.roughness = rough;
      pitAsphaltMat.specularIntensity = spec;
      cloudMat.color.copy(_wetCloudDry).lerp(_wetCloudWet, w);
      cloudMat.emissive.copy(_wetCloudEmissiveDry).lerp(_wetCloudEmissiveWet, w);
    },
    updateEnvironment(dt: number) {
      cloudGroup.rotation.y += dt * 0.0032;
      if (ferrisRotorMesh) {
        ferrisRotorMesh.rotation.z += dt * 0.14;
      }
      pitBeaconTime += dt;
      floatingPitBeaconGroup.position.y = floatingPitBeaconBaseY + Math.sin(pitBeaconTime * 2.8) * 0.14;
      activePitTargetMat.emissiveIntensity = 0.45 + Math.sin(pitBeaconTime * 4.2) * 0.12;
    },
    worldToMinimap,
    worldToMinimapInto,
    hasPitExitTunnel: isAbuDhabi,
    getPitTunnelFloorOffsetY,
    isOnPitSurface(t: number, lateralOffset: number, inPitTunnel = false) {
      const p = toPitParam(t);
      if (isAbuDhabi && p > P_PIT_END && p < P_AD_TUN_CLIMB_END && !inPitTunnel) {
        return false;
      }
      const b = pitBoundsForParam(p);
      if (!b) return false;
      return lateralOffset >= b[0] - 0.4 && lateralOffset <= b[1] + 0.4;
    },
    getLateralBounds(t: number, lateralOffset: number, allowPitLane = true, inPitTunnel = false) {
      return getLateralBoundsInto(t, lateralOffset, allowPitLane, { minLat: 0, maxLat: 0 }, inPitTunnel);
    },
    getLateralBoundsInto,
    pitBoxes,
    pitLimiterStartP: PIT_LIMITER_START_P,
    pitLimiterEndP: PIT_LIMITER_END_P,
    setActivePitTeam,
    projectPoint,
    projectPointInto,
    resetDynamicState() {
      cloudGroup.rotation.y = 0;
      pitBeaconTime = 0;
      floatingPitBeaconGroup.position.y = floatingPitBeaconBaseY;
      activePitTargetMat.emissiveIntensity = 0.45;
      if (lastAppliedWetness !== 0) {
        lastAppliedWetness = -1;
      }
      startLightsBulbs.forEach((mat) => {
        mat.color.setHex(0x3f3f46);
        mat.emissive.setHex(0x000000);
      });
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
