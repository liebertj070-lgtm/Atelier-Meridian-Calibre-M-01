import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getWatchFinish,
  MOVEMENT_LAYERS,
  PALETTE,
  type LayerId,
  type WatchFinishId,
} from '../config/movement';
import {
  resetWatchPose,
  setOrientationAngles,
  stage,
  subscribeStage,
  toggleOscillatorPaused,
} from '../state/stage';
import type { GearDetailLevel } from '../utils/quality';
import { prefersReducedMotion } from '../utils/scrollEngine';
import { updateCalloutPositions } from './Callouts';
import { BezelLayer } from './layers/BezelLayer';
import { CasebackLayer } from './layers/CasebackLayer';
import { CrystalLayer } from './layers/CrystalLayer';
import { GearTrainLayer } from './layers/GearTrainLayer';
import { HandsLayer } from './layers/HandsLayer';
import { MainplateLayer } from './layers/MainplateLayer';
import { TourbillonLayer } from './layers/TourbillonLayer';

interface CalibreProps {
  detail: GearDetailLevel;
  castShadow: boolean;
}

const MAX_ELEVATION_RAD = THREE.MathUtils.degToRad(35);
const KEY_STEP_RAD = THREE.MathUtils.degToRad(5);

export function Calibre({ detail, castShadow }: CalibreProps) {
  const { gl, camera, size } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const isDraggingRef = useRef(false);

  const [focusLayer, setFocusLayer] = useState<LayerId | null>(stage.focusLayer);
  const [sectionCutEnabled, setSectionCutEnabled] = useState<boolean>(
    stage.sectionCutEnabled,
  );
  const [watchFinish, setWatchFinishState] = useState<WatchFinishId>(stage.watchFinish);

  // Reusable world-space vertical Meridian clipping plane (-x + constant >= 0)
  const clipPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10), []);
  const clippingPlanes = useMemo(() => [clipPlane], [clipPlane]);
  const clipConstantRef = useRef(10);

  // Thin 1px vertical Meridian ring guide when section cut is active
  const meridianLine = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const r = 2.25;
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(0, Math.cos(a) * r, Math.sin(a) * r * 1.65));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: PALETTE.champagne,
      transparent: true,
      opacity: 0.42,
    });
    return new THREE.Line(geo, mat);
  }, []);

  useEffect(() => {
    return () => {
      meridianLine.geometry.dispose();
      (meridianLine.material as THREE.Material).dispose();
    };
  }, [meridianLine]);

  const layerRefs = useRef<Record<LayerId, THREE.Group | null>>({
    caseback: null,
    mainplate: null,
    gearTrain: null,
    tourbillon: null,
    hands: null,
    bezel: null,
    crystal: null,
  });

  useEffect(() => {
    return subscribeStage(() => {
      setFocusLayer(stage.focusLayer);
      setSectionCutEnabled(stage.sectionCutEnabled);
      setWatchFinishState(stage.watchFinish);
    });
  }, []);

  // 360° pointer drag + double-click reset + keyboard controls (§6.4)
  useEffect(() => {
    const canvas = gl.domElement;
    let lastX = 0;
    let lastY = 0;
    let lastTapTime = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (stage.commissionPlaying) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDraggingRef.current = true;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      stage.targetAzimuthRad += dx * 0.0075;
      stage.targetElevationRad = THREE.MathUtils.clamp(
        stage.targetElevationRad + dy * 0.006,
        -MAX_ELEVATION_RAD,
        MAX_ELEVATION_RAD,
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (e.pointerType !== 'mouse') {
        const now = performance.now();
        if (now - lastTapTime < 300) {
          resetWatchPose();
        }
        lastTapTime = now;
      }
    };

    const onDblClick = () => {
      resetWatchPose();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (stage.commissionPlaying) {
        return;
      }

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          stage.targetAzimuthRad -= KEY_STEP_RAD;
          break;
        case 'ArrowRight':
          e.preventDefault();
          stage.targetAzimuthRad += KEY_STEP_RAD;
          break;
        case 'ArrowUp':
          e.preventDefault();
          stage.targetElevationRad = THREE.MathUtils.clamp(
            stage.targetElevationRad - KEY_STEP_RAD,
            -MAX_ELEVATION_RAD,
            MAX_ELEVATION_RAD,
          );
          break;
        case 'ArrowDown':
          e.preventDefault();
          stage.targetElevationRad = THREE.MathUtils.clamp(
            stage.targetElevationRad + KEY_STEP_RAD,
            -MAX_ELEVATION_RAD,
            MAX_ELEVATION_RAD,
          );
          break;
        case 'r':
        case 'R':
          resetWatchPose();
          break;
        case ' ':
          // Avoid intercepting Space when a button/link has focus
          if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) {
            return;
          }
          e.preventDefault();
          toggleOscillatorPaused();
          break;
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('dblclick', onDblClick);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('dblclick', onDblClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gl]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const reduced = prefersReducedMotion();

    // 90 s auto-rotating macro during Metallurgy (§6.3 #4)
    if (
      stage.chapter === 'metallurgy' &&
      !isDraggingRef.current &&
      !reduced &&
      !stage.oscillatorPaused
    ) {
      stage.targetAzimuthRad += dt * ((Math.PI * 2) / 90);
    }

    if (rootRef.current) {
      // Damped 360° inspection rotation (lambda = 6)
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        stage.targetAzimuthRad,
        6,
        dt,
      );
      rootRef.current.rotation.x = THREE.MathUtils.damp(
        rootRef.current.rotation.x,
        stage.targetElevationRad,
        6,
        dt,
      );

      // Slow idle float (±0.04 units) in Genesis
      const floatY =
        !reduced && stage.chapter === 'genesis'
          ? Math.sin(clock.getElapsedTime() * 1.1) * 0.04
          : 0;
      rootRef.current.position.y = THREE.MathUtils.damp(
        rootRef.current.position.y,
        floatY,
        5,
        dt,
      );

      setOrientationAngles(
        THREE.MathUtils.radToDeg(rootRef.current.rotation.y),
        THREE.MathUtils.radToDeg(rootRef.current.rotation.x),
      );
    }

    // Axial layer Z explosion + Commission burst/convergence offsets
    const explode = stage.explode;
    const isCommissionPlaying = stage.commissionPlaying;
    for (const spec of MOVEMENT_LAYERS) {
      const grp = layerRefs.current[spec.id];
      if (!grp) continue;
      const offset = stage.layerOffsets[spec.id];
      const targetX = offset.x;
      const targetY = offset.y;
      const targetZ = THREE.MathUtils.lerp(spec.baseZ, spec.explodedZ, explode) + offset.z;

      if (isCommissionPlaying) {
        grp.position.set(targetX, targetY, targetZ);
        grp.rotation.set(offset.rx, offset.ry, 0);
      } else {
        grp.position.x = THREE.MathUtils.damp(grp.position.x, targetX, 8, dt);
        grp.position.y = THREE.MathUtils.damp(grp.position.y, targetY, 8, dt);
        grp.position.z = THREE.MathUtils.damp(grp.position.z, targetZ, 8, dt);
        grp.rotation.x = THREE.MathUtils.damp(grp.rotation.x, offset.rx, 8, dt);
        grp.rotation.y = THREE.MathUtils.damp(grp.rotation.y, offset.ry, 8, dt);
      }
    }

    // Meridian section-cut plane sweep
    const targetClip = stage.sectionCutEnabled ? 0.0 : 5.0;
    clipConstantRef.current = THREE.MathUtils.damp(
      clipConstantRef.current,
      targetClip,
      7,
      dt,
    );
    clipPlane.constant = clipConstantRef.current;
    meridianLine.position.x = clipConstantRef.current;

    // Project 3D anchors to DOM callout chips
    if (rootRef.current) {
      updateCalloutPositions(camera, rootRef.current, size.width, size.height);
    }
  });

  const opacityFor = (id: LayerId) => {
    if (!focusLayer) return 1;
    return focusLayer === id ? 1 : 0.18;
  };

  const layerBaseZ = (id: LayerId) =>
    MOVEMENT_LAYERS.find((l) => l.id === id)?.baseZ ?? 0;

  const activePlanes = sectionCutEnabled ? clippingPlanes : null;
  const finishSpec = useMemo(() => getWatchFinish(watchFinish), [watchFinish]);

  return (
    <>
      <group ref={rootRef} position={[0, 0, 0]} rotation={[0, 0, 0]}>
        <group
          ref={(el) => {
            layerRefs.current.caseback = el;
          }}
          position={[0, 0, layerBaseZ('caseback')]}
        >
          <CasebackLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('caseback')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>

        <group
          ref={(el) => {
            layerRefs.current.mainplate = el;
          }}
          position={[0, 0, layerBaseZ('mainplate')]}
        >
          <MainplateLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('mainplate')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>

        <group
          ref={(el) => {
            layerRefs.current.gearTrain = el;
          }}
          position={[0, 0, layerBaseZ('gearTrain')]}
        >
          <GearTrainLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('gearTrain')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>

        <group
          ref={(el) => {
            layerRefs.current.tourbillon = el;
          }}
          position={[0, 0, layerBaseZ('tourbillon')]}
        >
          <TourbillonLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('tourbillon')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>

        <group
          ref={(el) => {
            layerRefs.current.hands = el;
          }}
          position={[0, 0, layerBaseZ('hands')]}
        >
          <HandsLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('hands')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>

        <group
          ref={(el) => {
            layerRefs.current.bezel = el;
          }}
          position={[0, 0, layerBaseZ('bezel')]}
        >
          <BezelLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('bezel')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>

        <group
          ref={(el) => {
            layerRefs.current.crystal = el;
          }}
          position={[0, 0, layerBaseZ('crystal')]}
        >
          <CrystalLayer
            detail={detail}
            castShadow={castShadow}
            opacity={opacityFor('crystal')}
            clippingPlanes={activePlanes}
            finish={finishSpec}
          />
        </group>
      </group>

      {/* Meridian section-plane hairline indicator when section cut is active */}
      {sectionCutEnabled && <primitive object={meridianLine} />}
    </>
  );
}
