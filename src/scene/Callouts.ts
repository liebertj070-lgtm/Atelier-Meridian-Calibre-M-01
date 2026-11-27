import * as THREE from 'three';
import { MOVEMENT_LAYERS, type LayerId } from '../config/movement';
import { stage } from '../state/stage';

export interface CalloutDomRefs {
  container: HTMLDivElement | null;
  items: Partial<Record<LayerId, HTMLDivElement | null>>;
  lines: Partial<Record<LayerId, SVGLineElement | null>>;
}

export const calloutDomRefs: CalloutDomRefs = {
  container: null,
  items: {},
  lines: {},
};

const _anchor = new THREE.Vector3();
const _projected = new THREE.Vector3();

/**
 * Projects 3D layer anchors to viewport pixel coordinates and writes
 * transforms directly to DOM refs (zero React re-renders per frame).
 */
export function updateCalloutPositions(
  camera: THREE.Camera,
  calibreGroup: THREE.Object3D,
  viewportWidth: number,
  viewportHeight: number,
): void {
  const container = calloutDomRefs.container;
  if (!container) return;

  const isMobile = viewportWidth < 768;
  const explodeVisibility = THREE.MathUtils.smoothstep(stage.explode, 0.38, 0.78);
  const visibleOpacity = !isMobile && explodeVisibility > 0.02 ? explodeVisibility : 0;

  container.style.opacity = String(visibleOpacity);
  if (visibleOpacity <= 0.01) {
    return;
  }

  calibreGroup.updateMatrixWorld(true);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  const safeTop = 88;
  const safeBottom = viewportHeight - 122;
  const safeLeft = Math.min(520, viewportWidth * 0.42) + 56;
  const safeRight = viewportWidth - 24;

  for (const spec of MOVEMENT_LAYERS) {
    const itemEl = calloutDomRefs.items[spec.id];
    const lineEl = calloutDomRefs.lines[spec.id];
    if (!itemEl || !lineEl) continue;

    const currentZ = THREE.MathUtils.lerp(spec.baseZ, spec.explodedZ, stage.explode);
    _anchor.set(spec.anchor[0], spec.anchor[1], currentZ);
    _anchor.applyMatrix4(calibreGroup.matrixWorld);
    _projected.copy(_anchor).project(camera);

    const sx = ((_projected.x + 1) * 0.5) * viewportWidth;
    const sy = ((-_projected.y + 1) * 0.5) * viewportHeight;

    // Offset label cleanly away from the watch center while respecting header/dock/panel safe zones
    const labelOffsetX = spec.anchor[0] >= 0 ? 52 : -184;
    const labelOffsetY = spec.anchor[1] >= 0 ? -18 : 14;

    const lx = THREE.MathUtils.clamp(sx + labelOffsetX, safeLeft, safeRight - 170);
    const ly = THREE.MathUtils.clamp(sy + labelOffsetY, safeTop, safeBottom - 28);

    itemEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;

    const isFocused = stage.focusLayer === spec.id;
    const isDimmed = stage.focusLayer !== null && !isFocused;
    itemEl.style.opacity = isDimmed ? '0.25' : '1';

    // Leader line endpoint meets the left or right edge of the label chip
    const lineEndX = lx < sx ? lx + 150 : lx - 6;
    const lineEndY = ly + 10;

    lineEl.setAttribute('x1', sx.toFixed(1));
    lineEl.setAttribute('y1', sy.toFixed(1));
    lineEl.setAttribute('x2', lineEndX.toFixed(1));
    lineEl.setAttribute('y2', lineEndY.toFixed(1));
    lineEl.style.opacity = isDimmed ? '0.18' : '0.65';
  }
}
