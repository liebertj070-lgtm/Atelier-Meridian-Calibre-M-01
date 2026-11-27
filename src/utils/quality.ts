import type { QualityTier } from '../config/movement';
import { detectSoftwareWebGL } from './proceduralTextures';

export type GearDetailLevel = 'high' | 'medium' | 'low';

export interface TierConfig {
  tier: QualityTier;
  dprCap: number;
  shadows: boolean;
  shadowMapSize: number;
  contactShadows: boolean;
  envResolution: number;
  postProcessing: boolean;
  motesCount: number;
  gearSegments: GearDetailLevel;
  antialias: boolean;
}

export const QUALITY_SETTINGS: Record<QualityTier, TierConfig> = {
  studio: {
    tier: 'studio',
    dprCap: 1.75,
    shadows: true,
    shadowMapSize: 1024,
    contactShadows: true,
    envResolution: 256,
    postProcessing: true,
    motesCount: 360,
    gearSegments: 'high',
    antialias: true,
  },
  balanced: {
    tier: 'balanced',
    dprCap: 1.5,
    shadows: true,
    shadowMapSize: 512,
    contactShadows: true,
    envResolution: 192,
    postProcessing: false,
    motesCount: 220,
    gearSegments: 'medium',
    antialias: true,
  },
  lite: {
    tier: 'lite',
    dprCap: 1,
    shadows: false,
    shadowMapSize: 0,
    contactShadows: false,
    envResolution: 128,
    postProcessing: false,
    motesCount: 90,
    gearSegments: 'low',
    antialias: false,
  },
};

export function shouldForceLite(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 768) return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  if (detectSoftwareWebGL()) return true;
  return false;
}

export function getInitialQualityTier(): QualityTier {
  return shouldForceLite() ? 'lite' : 'balanced';
}

export function stepQualityTier(
  current: QualityTier,
  direction: 'up' | 'down',
): QualityTier {
  if (direction === 'down') {
    if (current === 'studio') return 'balanced';
    return 'lite';
  }
  if (current === 'lite') return shouldForceLite() ? 'lite' : 'balanced';
  return 'studio';
}
