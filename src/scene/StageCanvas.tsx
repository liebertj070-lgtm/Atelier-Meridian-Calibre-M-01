import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { QualityTier } from '../config/movement';
import { markStageReady, setQualityTier, stage, subscribeStage } from '../state/stage';
import { QUALITY_SETTINGS, stepQualityTier } from '../utils/quality';
import { Calibre } from './Calibre';
import { CameraRig } from './CameraRig';
import { Motes } from './Motes';
import { Studio } from './Studio';
import { WristForm } from './WristForm';

export function StageCanvas() {
  const [tier, setTier] = useState<QualityTier>(stage.tier);
  const [isPageVisible, setIsPageVisible] = useState<boolean>(
    typeof document !== 'undefined' ? !document.hidden : true,
  );
  const [contextLost, setContextLost] = useState(false);
  const [showRecoveryOverlay, setShowRecoveryOverlay] = useState(false);

  const initialAntialiasRef = useRef<boolean>(QUALITY_SETTINGS[stage.tier].antialias);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const recoveryTimerRef = useRef<number | null>(null);
  const lowFpsSinceRef = useRef<number | null>(null);
  const highFpsSinceRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeStage(() => {
      setTier(stage.tier);
    });
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      stage.pointerNdcX = (e.clientX / window.innerWidth) * 2 - 1;
      stage.pointerNdcY = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      setIsPageVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
      }
    };
  }, []);

  const tierConfig = QUALITY_SETTINGS[tier];

  const handlePerformanceChange = (fps: number) => {
    if (!stage.tierAuto) {
      lowFpsSinceRef.current = null;
      highFpsSinceRef.current = null;
      return;
    }

    const now = performance.now();

    if (fps < 45) {
      highFpsSinceRef.current = null;
      if (lowFpsSinceRef.current === null) {
        lowFpsSinceRef.current = now;
      } else if (now - lowFpsSinceRef.current >= 2000) {
        const nextTier = stepQualityTier(stage.tier, 'down');
        if (nextTier !== stage.tier) {
          setQualityTier(nextTier, false);
        }
        lowFpsSinceRef.current = now;
      }
    } else if (fps > 58) {
      lowFpsSinceRef.current = null;
      if (highFpsSinceRef.current === null) {
        highFpsSinceRef.current = now;
      } else if (now - highFpsSinceRef.current >= 5000) {
        const nextTier = stepQualityTier(stage.tier, 'up');
        if (nextTier !== stage.tier) {
          setQualityTier(nextTier, false);
        }
        highFpsSinceRef.current = now;
      }
    } else {
      lowFpsSinceRef.current = null;
      highFpsSinceRef.current = null;
    }
  };

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-auto touch-pan-y"
    >
      <Canvas
        dpr={[1, tierConfig.dprCap]}
        shadows={tierConfig.shadows}
        frameloop={isPageVisible ? 'always' : 'demand'}
        camera={{ position: [0, 0.6, 15], fov: 28, near: 0.1, far: 100 }}
        gl={{
          antialias: initialAntialiasRef.current,
          powerPreference: 'high-performance',
          alpha: false,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.AgXToneMapping;
          gl.toneMappingExposure = 1.0;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.shadowMap.type = THREE.PCFShadowMap;
          gl.localClippingEnabled = true;
          window.requestAnimationFrame(() => markStageReady());

          const canvas = gl.domElement;

          const onContextLost = (event: Event) => {
            event.preventDefault();
            setContextLost(true);
            if (recoveryTimerRef.current !== null) {
              window.clearTimeout(recoveryTimerRef.current);
            }
            recoveryTimerRef.current = window.setTimeout(() => {
              setShowRecoveryOverlay(true);
            }, 3000);
          };

          const onContextRestored = () => {
            if (recoveryTimerRef.current !== null) {
              window.clearTimeout(recoveryTimerRef.current);
              recoveryTimerRef.current = null;
            }
            setContextLost(false);
            setShowRecoveryOverlay(false);
          };

          canvas.addEventListener('webglcontextlost', onContextLost, false);
          canvas.addEventListener('webglcontextrestored', onContextRestored, false);

          cleanupListenersRef.current?.();
          cleanupListenersRef.current = () => {
            canvas.removeEventListener('webglcontextlost', onContextLost, false);
            canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
          };
        }}
      >
        <PerformanceMonitor
          ms={250}
          iterations={8}
          bounds={() => [45, 58]}
          onChange={({ fps }) => handlePerformanceChange(fps)}
        />
        <CameraRig />
        <Studio tierConfig={tierConfig} />
        <Calibre
          detail={tierConfig.gearSegments}
          castShadow={tierConfig.shadows}
        />
        <WristForm tierConfig={tierConfig} />
        <Motes count={tierConfig.motesCount} />
        {tierConfig.postProcessing && (
          <EffectComposer multisampling={0} enableNormalPass={false}>
            <Bloom
              luminanceThreshold={0.9}
              luminanceSmoothing={0.22}
              intensity={0.25}
              mipmapBlur
            />
            <Vignette eskil={false} offset={0.28} darkness={0.42} />
            <ToneMapping />
          </EffectComposer>
        )}
      </Canvas>

      {/* Calm WebGL context-loss recovery overlay after 3 s (§10) */}
      {contextLost && showRecoveryOverlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(9,9,11,0.92)] px-6">
          <div className="editorial-panel max-w-sm p-6 text-center">
            <p className="text-[12px] font-mono-tabular uppercase text-[var(--champagne)] mb-2">
              Graphics Context Paused
            </p>
            <p className="text-[15px] text-[var(--ash)] leading-[1.6] mb-5">
              The 3D viewport was paused by the browser graphics driver. Reload to restore the
              stage.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2 text-[13px] font-medium bg-[var(--bone)] text-[var(--obsidian)] hover:bg-[var(--champagne)] transition-colors"
            >
              Reload
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
