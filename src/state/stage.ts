import type { StrapOption } from '../config/content';
import type {
  ChapterId,
  LayerId,
  QualityTier,
  WatchFinishId,
} from '../config/movement';
import { getInitialQualityTier } from '../utils/quality';

export interface LayerOffset {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
}

export interface StageState {
  progress: number;
  chapter: ChapterId;
  chapterIndex: number;
  explode: number;
  sectionCutEnabled: boolean;
  focusLayer: LayerId | null;
  lockedLayer: LayerId | null;
  cameraKey: ChapterId;
  tier: QualityTier;
  tierAuto: boolean;
  dockOpen: boolean;
  azimuthDeg: number;
  elevationDeg: number;
  targetAzimuthRad: number;
  targetElevationRad: number;
  pointerNdcX: number;
  pointerNdcY: number;
  frequencyHz: 4 | 5 | 0;
  slowMotion: boolean;
  oscillatorPaused: boolean;
  drawerOpen: boolean;
  activeSpecimen: 'titanium' | 'gold' | 'ruby' | 'sapphire';
  strapId: StrapOption['id'];
  commissionActive: boolean;
  commissionPlaying: boolean;
  commissionCameraMix: number;
  wristFormOpacity: number;
  uiDimmed: boolean;
  meridianSweep: number;
  crystalPulse: number;
  layerOffsets: Record<LayerId, LayerOffset>;
  stageReady: boolean;
  watchFinish: WatchFinishId;
}

export const CHAPTER_ORDER: readonly ChapterId[] = [
  'genesis',
  'anatomy',
  'cadence',
  'metallurgy',
  'commission',
];

const DOCK_STORAGE_KEY = 'atelier_meridian_dock_open';

function readInitialDockState(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(DOCK_STORAGE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
    return window.innerWidth >= 768;
  } catch {
    return true;
  }
}

function createZeroOffsets(): Record<LayerId, LayerOffset> {
  return {
    caseback: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
    mainplate: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
    gearTrain: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
    tourbillon: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
    hands: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
    bezel: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
    crystal: { x: 0, y: 0, z: 0, rx: 0, ry: 0 },
  };
}

export const stage: StageState = {
  progress: 0,
  chapter: 'genesis',
  chapterIndex: 0,
  explode: 0,
  sectionCutEnabled: false,
  focusLayer: null,
  lockedLayer: null,
  cameraKey: 'genesis',
  tier: getInitialQualityTier(),
  tierAuto: true,
  dockOpen: readInitialDockState(),
  azimuthDeg: 0,
  elevationDeg: 0,
  targetAzimuthRad: 0,
  targetElevationRad: 0,
  pointerNdcX: 0,
  pointerNdcY: 0,
  frequencyHz: 4,
  slowMotion: true,
  oscillatorPaused: false,
  drawerOpen: false,
  activeSpecimen: 'titanium',
  strapId: 'obsidian-calf',
  commissionActive: false,
  commissionPlaying: false,
  commissionCameraMix: 0,
  wristFormOpacity: 0,
  uiDimmed: false,
  meridianSweep: 0,
  crystalPulse: 0,
  layerOffsets: createZeroOffsets(),
  stageReady: false,
  watchFinish: 'titanium',
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeStage(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyStage(): void {
  listeners.forEach((listener) => listener());
}

export function setActiveChapter(chapter: ChapterId): void {
  const idx = CHAPTER_ORDER.indexOf(chapter);
  if (idx === -1) return;
  if (stage.chapter === chapter && stage.chapterIndex === idx) return;
  stage.chapter = chapter;
  stage.chapterIndex = idx;
  stage.cameraKey = chapter;
  notifyStage();
}

export function setFocusLayer(layer: LayerId | null, locked = false): void {
  if (locked) {
    stage.lockedLayer = stage.lockedLayer === layer ? null : layer;
    stage.focusLayer = stage.lockedLayer;
  } else {
    stage.focusLayer = layer ?? stage.lockedLayer;
  }
  notifyStage();
}

export function setSectionCutEnabled(enabled?: boolean): void {
  stage.sectionCutEnabled =
    typeof enabled === 'boolean' ? enabled : !stage.sectionCutEnabled;
  notifyStage();
}

export function setQualityTier(tier: QualityTier, manual = true): void {
  stage.tier = tier;
  if (manual) {
    stage.tierAuto = false;
  }
  notifyStage();
}

export function toggleDock(next?: boolean): void {
  stage.dockOpen = typeof next === 'boolean' ? next : !stage.dockOpen;
  try {
    window.localStorage.setItem(DOCK_STORAGE_KEY, String(stage.dockOpen));
  } catch {
    // Ignore storage quota errors
  }
  notifyStage();
}

export function setDrawerOpen(open: boolean): void {
  stage.drawerOpen = open;
  notifyStage();
}

export function setStrapId(strapId: StrapOption['id']): void {
  stage.strapId = strapId;
  notifyStage();
}

export function resetLayerOffsets(): void {
  for (const key of Object.keys(stage.layerOffsets) as LayerId[]) {
    const o = stage.layerOffsets[key];
    o.x = 0;
    o.y = 0;
    o.z = 0;
    o.rx = 0;
    o.ry = 0;
  }
}

export function resetWatchPose(): void {
  stage.targetAzimuthRad = 0;
  stage.targetElevationRad = 0;
  setOrientationAngles(0, 0);
}

export function toggleOscillatorPaused(): void {
  stage.oscillatorPaused = !stage.oscillatorPaused;
  notifyStage();
}

export function setFrequencyHz(hz: 4 | 5 | 0): void {
  stage.frequencyHz = hz;
  if (hz !== 0 && stage.oscillatorPaused) {
    stage.oscillatorPaused = false;
  }
  notifyStage();
}

export function setSlowMotion(slow: boolean): void {
  stage.slowMotion = slow;
  notifyStage();
}

export function setActiveSpecimen(
  specimen: 'titanium' | 'gold' | 'ruby' | 'sapphire',
): void {
  stage.activeSpecimen = specimen;
  notifyStage();
}

export function setOrientationAngles(azimuthDeg: number, elevationDeg: number): void {
  const nextAz = Math.round(((azimuthDeg % 360) + 360) % 360);
  const nextEl = Math.round(elevationDeg);
  if (nextAz === stage.azimuthDeg && nextEl === stage.elevationDeg) return;
  stage.azimuthDeg = nextAz;
  stage.elevationDeg = nextEl;
  notifyStage();
}

export function markStageReady(): void {
  if (stage.stageReady) return;
  stage.stageReady = true;
  notifyStage();
}

export function setWatchFinish(finish: WatchFinishId): void {
  if (stage.watchFinish === finish) return;
  stage.watchFinish = finish;
  notifyStage();
}
