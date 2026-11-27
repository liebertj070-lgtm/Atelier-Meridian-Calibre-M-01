import { useEffect, useState } from 'react';
import { BRAND } from '../config/content';
import { stage, subscribeStage } from '../state/stage';
import {
  createBrushedMetalTexture,
  createGoldAuraTexture,
  createLeatherGrainBumpTexture,
  createPerlageTexture,
  createSoftParticleTexture,
} from '../utils/proceduralTextures';
import { prefersReducedMotion } from '../utils/scrollEngine';

export function Preloader() {
  const [splitting, setSplitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // Warm procedural textures immediately on mount
    try {
      createBrushedMetalTexture(512);
      createPerlageTexture(512);
      createSoftParticleTexture(128);
      createGoldAuraTexture(256);
      createLeatherGrainBumpTexture(256);
    } catch {
      // Ignore offscreen canvas restrictions in headless environments
    }

    const minDelayPromise = new Promise<void>((resolve) => {
      window.setTimeout(resolve, prefersReducedMotion() ? 150 : 620);
    });

    const fontsPromise: Promise<void> =
      typeof document !== 'undefined' && document.fonts?.ready
        ? document.fonts.ready.then(() => undefined).catch(() => undefined)
        : Promise.resolve();

    const stagePromise = new Promise<void>((resolve) => {
      if (stage.stageReady) {
        resolve();
        return;
      }
      const unsub = subscribeStage(() => {
        if (stage.stageReady) {
          unsub();
          resolve();
        }
      });
    });

    const maxFallbackPromise = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 6000);
    });

    const readyRace = Promise.race([
      Promise.all([minDelayPromise, fontsPromise, stagePromise]).then(() => undefined),
      maxFallbackPromise,
    ]);

    readyRace.then(() => {
      if (cancelled) return;
      if (prefersReducedMotion()) {
        setDone(true);
        return;
      }
      setSplitting(true);
      window.setTimeout(() => {
        if (!cancelled) {
          setDone(true);
        }
      }, 620);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (done) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Atelier Meridian stage"
      className="fixed inset-0 z-[80] overflow-hidden pointer-events-auto"
    >
      {/* Left Meridian curtain */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1/2 bg-[var(--obsidian)] border-r border-[var(--hairline)] transition-transform duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          splitting ? '-translate-x-full' : 'translate-x-0'
        }`}
      />

      {/* Right Meridian curtain */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 right-0 w-1/2 bg-[var(--obsidian)] border-l border-[var(--hairline)] transition-transform duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          splitting ? 'translate-x-full' : 'translate-x-0'
        }`}
      />

      {/* Center Meridian hairline + editorial mark */}
      <div
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center transition-opacity duration-300 ${
          splitting ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[var(--champagne)] to-transparent opacity-55"
        />
        <div className="relative bg-[var(--obsidian)] px-6 py-4">
          <p className="text-[12px] font-mono-tabular uppercase text-[var(--champagne)] mb-2">
            {BRAND.calibre} · {BRAND.origin}
          </p>
          <p className="font-display text-3xl sm:text-4xl text-[var(--bone)] tracking-tight">
            {BRAND.name}
          </p>
        </div>
      </div>
    </div>
  );
}
