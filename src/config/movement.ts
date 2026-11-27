export type ChapterId =
  | 'genesis'
  | 'anatomy'
  | 'cadence'
  | 'metallurgy'
  | 'commission';

export type LayerId =
  | 'caseback'
  | 'mainplate'
  | 'gearTrain'
  | 'tourbillon'
  | 'hands'
  | 'bezel'
  | 'crystal';

export type QualityTier = 'studio' | 'balanced' | 'lite';

export interface LayerSpec {
  id: LayerId;
  index: number;
  name: string;
  materialLabel: string;
  baseZ: number;
  explodedZ: number;
  anchor: [number, number, number];
}

export interface CameraKeyframe {
  chapter: ChapterId;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  /** Horizontal viewport fraction offset to keep subject clear of text panel */
  subjectOffsetX: number;
  panelSide: 'left' | 'right';
}

/**
 * Units: 1 scene unit = 10 mm.
 * Case diameter 4.1 (41 mm), thickness 1.1 (11 mm), lug-to-lug 4.9 (49 mm).
 */
export const CASE_DIMENSIONS = {
  diameter: 4.1,
  radius: 2.05,
  thickness: 1.1,
  lugToLug: 4.9,
  minCameraDistance: 6.0,
} as const;

export const PALETTE = {
  obsidian: '#09090b',
  surface: '#101014',
  graphite: '#1b1b21',
  bone: '#ece6da',
  ash: '#a39d92',
  champagne: '#cfa56b',
  ruby: '#b3172b',
} as const;

/**
 * PBR material specification (§5.3).
 */
export const MATERIAL_VALUES = {
  titanium: {
    color: '#8e9096',
    metalness: 1.0,
    roughness: 0.34,
    bumpScale: 0.4,
    envMapIntensity: 0.9,
  },
  bridges: {
    color: '#2a2a30',
    metalness: 0.9,
    roughness: 0.45,
    envMapIntensity: 0.85,
  },
  gold: {
    color: '#b98a4a',
    metalness: 1.0,
    roughness: 0.28,
    envMapIntensity: 0.8,
  },
  steel: {
    color: '#c6c8cc',
    metalness: 1.0,
    roughness: 0.22,
    envMapIntensity: 0.9,
  },
  ruby: {
    color: '#7a0b1a',
    roughness: 0.08,
    clearcoat: 1.0,
    ior: 1.76,
  },
  hands: {
    color: '#ece6da',
    metalness: 0.6,
    roughness: 0.3,
  },
  crystal: {
    transmission: 0,
    opacity: 0.12,
    roughness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.76,
    specularIntensity: 1.0,
    envMapIntensity: 1.4,
  },
} as const;

/**
 * Kinematic gear parameters sharing a single module so neighbors mesh cleanly.
 */
export const GEAR_KINEMATICS = {
  module: 0.024,
  escapeModule: 0.016,
  teeth: {
    barrel: 48,
    pinion: 28,
    planetary: 20,
    escape: 15,
  },
  positions: {
    pinion: [0, 0] as const,
    barrel: [-0.3416, 0.8456] as const,
    planetary1: [0.5478, -0.1780] as const,
    planetary2: [0.4620, 0.7039] as const,
    tourbillon: [0, -0.92] as const,
  },
  /** Center distance = module * (N1 + N2) / 2 */
  centerDistance(n1: number, n2: number): number {
    return (this.module * (n1 + n2)) / 2;
  },
  /** Angular velocity ratio: omega2 = -omega1 * N1 / N2 */
  drivenOmega(omega1: number, n1: number, n2: number): number {
    return (-omega1 * n1) / n2;
  },
  /**
   * Closed-form initial rotation phase for gear 2 driven by gear 1
   * so teeth and valleys mesh with zero interpenetration at all t.
   */
  meshingPhase(
    p1: readonly [number, number],
    p2: readonly [number, number],
    n1: number,
    n2: number,
    phi1Zero = 0,
  ): number {
    const theta = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
    return theta + Math.PI + (n1 * (theta - phi1Zero) - Math.PI) / n2;
  },
  /** Tourbillon cage: exactly 6 deg/s = 1 rev/min */
  tourbillonRadPerSec: (6 * Math.PI) / 180,
} as const;

/**
 * Seven axial strata from rear (caseback) to front (sapphire crystal).
 */
export const MOVEMENT_LAYERS: readonly LayerSpec[] = [
  {
    id: 'caseback',
    index: 1,
    name: 'Exhibition Caseback',
    materialLabel: 'Grade 5 Titanium',
    baseZ: -0.45,
    explodedZ: -3.3,
    anchor: [1.5, -1.1, -3.3],
  },
  {
    id: 'mainplate',
    index: 2,
    name: 'Skeleton Mainplate & Bridges',
    materialLabel: 'DLC Brushed Brass',
    baseZ: -0.22,
    explodedZ: -2.2,
    anchor: [-1.4, 1.2, -2.2],
  },
  {
    id: 'gearTrain',
    index: 3,
    name: 'Going Gear Train',
    materialLabel: '18k Champagne Gold',
    baseZ: -0.02,
    explodedZ: -1.1,
    anchor: [1.3, 0.9, -1.1],
  },
  {
    id: 'tourbillon',
    index: 4,
    name: 'Flying Tourbillon Cage',
    materialLabel: 'Titanium & Ruby',
    baseZ: 0.08,
    explodedZ: 0.0,
    anchor: [0.0, -0.95, 0.0],
  },
  {
    id: 'hands',
    index: 5,
    name: 'Cathedral Hands',
    materialLabel: 'Bone Lacquer & Gold',
    baseZ: 0.24,
    explodedZ: 1.1,
    anchor: [-1.2, 0.5, 1.1],
  },
  {
    id: 'bezel',
    index: 6,
    name: 'Case Middle & Bezel',
    materialLabel: 'Grade 5 Titanium',
    baseZ: 0.34,
    explodedZ: 2.2,
    anchor: [1.7, 0.3, 2.2],
  },
  {
    id: 'crystal',
    index: 7,
    name: 'Domed Sapphire Crystal',
    materialLabel: 'Synthetic Corundum',
    baseZ: 0.48,
    explodedZ: 3.3,
    anchor: [-1.3, 1.4, 3.3],
  },
] as const;

export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  {
    chapter: 'genesis',
    position: [0.0, 0.6, 15.0],
    target: [0, 0, 0],
    fov: 28,
    subjectOffsetX: 0.22,
    panelSide: 'right',
  },
  {
    chapter: 'anatomy',
    position: [3.5, 2.2, 17.0],
    target: [0, 0, 0.5],
    fov: 28,
    subjectOffsetX: -0.2,
    panelSide: 'left',
  },
  {
    chapter: 'cadence',
    position: [-0.45, -0.35, 6.7],
    target: [0, -0.92, 0.08],
    fov: 24,
    subjectOffsetX: 0.22,
    panelSide: 'right',
  },
  {
    chapter: 'metallurgy',
    position: [2.0, 1.4, 9.0],
    target: [0.8, 0.4, 0.2],
    fov: 26,
    subjectOffsetX: -0.2,
    panelSide: 'left',
  },
  {
    chapter: 'commission',
    position: [0.0, 1.2, 14.0],
    target: [0, 0, 0],
    fov: 28,
    subjectOffsetX: 0,
    panelSide: 'right',
  },
] as const;

export type SpecimenId = 'titanium' | 'gold' | 'ruby' | 'sapphire';

export const SPECIMEN_CAMERA_TARGETS: Record<
  SpecimenId,
  { position: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  titanium: {
    position: [2.8, 1.9, 8.2],
    target: [1.15, 0.85, 0.12],
    fov: 26,
  },
  gold: {
    position: [-1.6, 1.8, 7.6],
    target: [-0.34, 0.84, 0.0],
    fov: 25,
  },
  ruby: {
    position: [1.3, -0.3, 7.2],
    target: [0.0, -0.92, 0.08],
    fov: 25,
  },
  sapphire: {
    position: [2.4, 1.5, 8.4],
    target: [0.1, 0.15, 0.45],
    fov: 26,
  },
};

/**
 * Bounded scatter vectors (strictly inside radius <= 4.5 < 6.0 units) for the
 * 3.2 s Commission assembly sequence (§7).
 */
export const LAYER_BURST_VECTORS: Record<
  LayerId,
  { pos: [number, number, number]; rot: [number, number] }
> = {
  caseback: { pos: [-2.4, -1.6, -2.6], rot: [0.35, -0.45] },
  mainplate: { pos: [2.6, 1.5, -1.8], rot: [-0.28, 0.4] },
  gearTrain: { pos: [-2.8, 1.9, 0.8], rot: [0.24, 0.35] },
  tourbillon: { pos: [2.3, -2.0, 1.4], rot: [-0.3, -0.32] },
  hands: { pos: [-1.8, -1.2, 2.6], rot: [0.2, 0.5] },
  bezel: { pos: [2.8, 0.6, 2.2], rot: [-0.22, -0.38] },
  crystal: { pos: [0.4, 2.6, 3.4], rot: [0.3, 0.2] },
};

export const COMMISSION_THREE_QUARTER_CAMERA = {
  position: [5.4, 2.6, 12.8] as const,
  target: [0.0, -0.35, -1.6] as const,
  fov: 28,
};

export type WatchFinishId =
  | 'titanium'
  | 'gold'
  | 'black-metallic'
  | 'metallic-pink';

export interface WatchFinishSpec {
  id: WatchFinishId;
  label: string;
  shortLabel: string;
  swatch: string;
  caseColor: string;
  caseMetalness: number;
  caseRoughness: number;
  bezelRoughness: number;
  caseEnvIntensity: number;
  bridgeColor: string;
  bridgeRoughness: number;
  movementColor: string;
  accentColor: string;
}

export const WATCH_FINISHES: readonly WatchFinishSpec[] = [
  {
    id: 'titanium',
    label: 'Grade 5 Titanium',
    shortLabel: 'Titanium',
    swatch: '#8e9096',
    caseColor: '#8e9096',
    caseMetalness: 1.0,
    caseRoughness: 0.34,
    bezelRoughness: 0.28,
    caseEnvIntensity: 0.9,
    bridgeColor: '#2a2a30',
    bridgeRoughness: 0.45,
    movementColor: '#b98a4a',
    accentColor: '#cfa56b',
  },
  {
    id: 'gold',
    label: 'Champagne Gold',
    shortLabel: 'Gold',
    swatch: '#cfa56b',
    caseColor: '#cfa56b',
    caseMetalness: 1.0,
    caseRoughness: 0.25,
    bezelRoughness: 0.2,
    caseEnvIntensity: 0.85,
    bridgeColor: '#212026',
    bridgeRoughness: 0.44,
    movementColor: '#d7b279',
    accentColor: '#e4c38e',
  },
  {
    id: 'black-metallic',
    label: 'Black Metallic',
    shortLabel: 'Black',
    swatch: '#262933',
    caseColor: '#262933',
    caseMetalness: 0.96,
    caseRoughness: 0.28,
    bezelRoughness: 0.23,
    caseEnvIntensity: 1.0,
    bridgeColor: '#17181f',
    bridgeRoughness: 0.42,
    movementColor: '#b98a4a',
    accentColor: '#cfa56b',
  },
  {
    id: 'metallic-pink',
    label: 'Metallic Pink',
    shortLabel: 'Rose Pink',
    swatch: '#d692a0',
    caseColor: '#d692a0',
    caseMetalness: 1.0,
    caseRoughness: 0.24,
    bezelRoughness: 0.19,
    caseEnvIntensity: 0.88,
    bridgeColor: '#2b2228',
    bridgeRoughness: 0.44,
    movementColor: '#dba2ae',
    accentColor: '#e4aeb9',
  },
] as const;

export function getWatchFinish(id: WatchFinishId): WatchFinishSpec {
  return WATCH_FINISHES.find((f) => f.id === id) ?? WATCH_FINISHES[0];
}
