import type * as THREE from 'three';
import type { WatchFinishSpec } from '../../config/movement';
import type { GearDetailLevel } from '../../utils/quality';

export interface LayerComponentProps {
  detail: GearDetailLevel;
  castShadow: boolean;
  opacity?: number;
  clippingPlanes?: THREE.Plane[] | null;
  finish?: WatchFinishSpec;
}

export function applyLayerTransparency(
  baseTransparent: boolean,
  baseOpacity: number,
  layerOpacity = 1,
): { transparent: boolean; opacity: number; depthWrite: boolean } {
  const effectiveOpacity = baseOpacity * layerOpacity;
  const isGhost = layerOpacity < 0.99;
  return {
    transparent: baseTransparent || isGhost,
    opacity: effectiveOpacity,
    depthWrite: !baseTransparent && !isGhost,
  };
}
