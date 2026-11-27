import gsap from 'gsap';
import { LAYER_BURST_VECTORS, type LayerId } from '../config/movement';
import {
  notifyStage,
  resetLayerOffsets,
  resetWatchPose,
  setActiveChapter,
  setDrawerOpen,
  setFocusLayer,
  setSectionCutEnabled,
  stage,
} from '../state/stage';
import { prefersReducedMotion } from './scrollEngine';

const CONVERGE_ORDER: readonly LayerId[] = [
  'caseback',
  'mainplate',
  'gearTrain',
  'tourbillon',
  'hands',
  'bezel',
  'crystal',
];

let activeTimeline: gsap.core.Timeline | null = null;

function killActiveTimeline(): void {
  if (activeTimeline) {
    activeTimeline.kill();
    activeTimeline = null;
  }
}

/**
 * Plays the 3.2 s Commission assembly sequence (§7):
 * 0.0-0.8s: UI dims to 15%, Meridian vertical sweep runs, WristForm fades in, camera tilts toward 3/4 view.
 * 0.8-1.4s: 7 layers burst outward inside a bounded sphere (r <= 4.5 < 6.0).
 * 1.4-2.8s: Layers converge onto strap anchor in order Caseback -> Crystal with settle bounce.
 * 2.8-3.2s: Single champagne crystal glint pulse, UI restores, AcquireDrawer opens.
 */
export function startCommissionSequence(): void {
  killActiveTimeline();

  resetWatchPose();
  stage.explode = 0;
  setSectionCutEnabled(false);
  setFocusLayer(null, true);
  setActiveChapter('commission');

  if (prefersReducedMotion()) {
    resetLayerOffsets();
    stage.commissionActive = true;
    stage.commissionPlaying = false;
    stage.commissionCameraMix = 1;
    stage.wristFormOpacity = 1;
    stage.uiDimmed = false;
    stage.meridianSweep = 0;
    stage.crystalPulse = 0;
    setDrawerOpen(true);
    return;
  }

  stage.drawerOpen = false;
  stage.commissionActive = true;
  stage.commissionPlaying = true;
  stage.uiDimmed = true;
  stage.meridianSweep = 0;
  stage.crystalPulse = 0;
  resetLayerOffsets();
  notifyStage();

  const tl = gsap.timeline({
    onComplete: () => {
      activeTimeline = null;
      resetLayerOffsets();
      stage.commissionPlaying = false;
      stage.commissionCameraMix = 1;
      stage.wristFormOpacity = 1;
      stage.uiDimmed = false;
      stage.meridianSweep = 0;
      stage.crystalPulse = 0;
      setDrawerOpen(true);
    },
  });

  activeTimeline = tl;

  // 0.0 - 0.8s: Meridian sweep + WristForm fade-in + camera approach
  tl.to(
    stage,
    {
      meridianSweep: 1,
      duration: 0.8,
      ease: 'power2.inOut',
    },
    0,
  )
    .to(
      stage,
      {
        wristFormOpacity: 1,
        duration: 0.7,
        ease: 'power2.out',
      },
      0.1,
    )
    .to(
      stage,
      {
        commissionCameraMix: 0.65,
        duration: 0.8,
        ease: 'power2.inOut',
      },
      0,
    );

  // 0.8 - 1.4s: Bounded outward burst of all 7 layers
  for (const id of CONVERGE_ORDER) {
    const vec = LAYER_BURST_VECTORS[id];
    tl.to(
      stage.layerOffsets[id],
      {
        x: vec.pos[0],
        y: vec.pos[1],
        z: vec.pos[2],
        rx: vec.rot[0],
        ry: vec.rot[1],
        duration: 0.56,
        ease: 'power2.out',
      },
      0.8,
    );
  }

  // 1.4 - 2.8s: Ordered convergence Caseback -> Crystal with subtle settle bounce
  CONVERGE_ORDER.forEach((id, idx) => {
    const startAt = 1.4 + idx * 0.14; // Last starts at 2.24s + 0.56s = 2.80s
    tl.to(
      stage.layerOffsets[id],
      {
        x: 0,
        y: 0,
        z: 0,
        rx: 0,
        ry: 0,
        duration: 0.56,
        ease: 'back.out(1.35)',
      },
      startAt,
    );
  });

  // 2.8 - 3.2s: Finalize 3/4 camera framing + single champagne crystal glint pulse
  tl.to(
    stage,
    {
      commissionCameraMix: 1,
      duration: 0.4,
      ease: 'power2.out',
    },
    2.8,
  )
    .to(
      stage,
      {
        crystalPulse: 1,
        duration: 0.18,
        ease: 'power2.out',
      },
      2.8,
    )
    .to(
      stage,
      {
        crystalPulse: 0,
        duration: 0.22,
        ease: 'power2.in',
      },
      2.98,
    );
}

/**
 * Esc key during playback skips immediately to the assembled state and opens AcquireDrawer.
 */
export function skipCommissionSequence(): void {
  if (!stage.commissionPlaying) return;
  killActiveTimeline();
  resetLayerOffsets();
  stage.commissionActive = true;
  stage.commissionPlaying = false;
  stage.commissionCameraMix = 1;
  stage.wristFormOpacity = 1;
  stage.uiDimmed = false;
  stage.meridianSweep = 0;
  stage.crystalPulse = 0;
  setDrawerOpen(true);
}

/**
 * 1.6 s reverse transition triggered by Return inside AcquireDrawer.
 */
export function reverseCommissionSequence(): void {
  killActiveTimeline();
  resetLayerOffsets();
  stage.drawerOpen = false;
  stage.uiDimmed = false;
  stage.meridianSweep = 0;
  stage.crystalPulse = 0;

  if (prefersReducedMotion()) {
    stage.commissionCameraMix = 0;
    stage.wristFormOpacity = 0;
    stage.commissionActive = false;
    stage.commissionPlaying = false;
    notifyStage();
    return;
  }

  stage.commissionPlaying = true;
  notifyStage();

  const tl = gsap.timeline({
    onComplete: () => {
      activeTimeline = null;
      stage.commissionCameraMix = 0;
      stage.wristFormOpacity = 0;
      stage.commissionActive = false;
      stage.commissionPlaying = false;
      notifyStage();
    },
  });

  activeTimeline = tl;

  tl.to(
    stage,
    {
      commissionCameraMix: 0,
      wristFormOpacity: 0,
      duration: 1.6,
      ease: 'power2.inOut',
    },
    0,
  );
}

export function cleanupCommissionTimeline(): void {
  killActiveTimeline();
}
