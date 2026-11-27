import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CAMERA_KEYFRAMES,
  CASE_DIMENSIONS,
  COMMISSION_THREE_QUARTER_CAMERA,
  SPECIMEN_CAMERA_TARGETS,
} from '../config/movement';
import { stage } from '../state/stage';
import { prefersReducedMotion } from '../utils/scrollEngine';

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _specPos = new THREE.Vector3();
const _specTarget = new THREE.Vector3();
const _commPos = new THREE.Vector3(...COMMISSION_THREE_QUARTER_CAMERA.position);
const _commTarget = new THREE.Vector3(...COMMISSION_THREE_QUARTER_CAMERA.target);

export function CameraRig() {
  const { camera, size } = useThree();
  const smoothProgressRef = useRef(stage.progress);
  const specimenWeightRef = useRef(0);
  const drawerOffsetWeightRef = useRef(0);
  const dampedSpecPosRef = useRef(
    new THREE.Vector3(...SPECIMEN_CAMERA_TARGETS.titanium.position),
  );
  const dampedSpecTargetRef = useRef(
    new THREE.Vector3(...SPECIMEN_CAMERA_TARGETS.titanium.target),
  );
  const dampedSpecFovRef = useRef<number>(SPECIMEN_CAMERA_TARGETS.titanium.fov);

  const lastViewRef = useRef({
    w: 0,
    h: 0,
    ox: Number.NaN,
    oy: Number.NaN,
    fov: Number.NaN,
  });

  const curves = useMemo(() => {
    const posPoints = CAMERA_KEYFRAMES.map(
      (k) => new THREE.Vector3(k.position[0], k.position[1], k.position[2]),
    );
    const targetPoints = CAMERA_KEYFRAMES.map(
      (k) => new THREE.Vector3(k.target[0], k.target[1], k.target[2]),
    );
    return {
      posCurve: new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.35),
      targetCurve: new THREE.CatmullRomCurve3(targetPoints, false, 'catmullrom', 0.35),
    };
  }, []);

  useFrame((_, delta) => {
    const persp = camera as THREE.PerspectiveCamera;
    if (!persp.isPerspectiveCamera) return;

    const dt = Math.min(delta, 0.05);
    const reduced = prefersReducedMotion();

    // Smoothly track progress (instant step target under reduced motion)
    const targetProgress = reduced
      ? stage.chapterIndex / (CAMERA_KEYFRAMES.length - 1)
      : stage.progress;

    smoothProgressRef.current = reduced
      ? targetProgress
      : THREE.MathUtils.damp(smoothProgressRef.current, targetProgress, 7, dt);

    const t = THREE.MathUtils.clamp(smoothProgressRef.current, 0, 1);

    // Sample Catmull-Rom paths for camera position and look-at target
    curves.posCurve.getPoint(t, _pos);
    curves.targetCurve.getPoint(t, _target);

    // Piece-wise linear interpolation of FOV and stage offset across the 5 keyframes
    const segCount = CAMERA_KEYFRAMES.length - 1;
    const scaled = t * segCount;
    const i0 = Math.min(segCount - 1, Math.floor(scaled));
    const i1 = i0 + 1;
    const alpha = scaled - i0;

    const kf0 = CAMERA_KEYFRAMES[i0];
    const kf1 = CAMERA_KEYFRAMES[i1];

    let fov = THREE.MathUtils.lerp(kf0.fov, kf1.fov, alpha);

    // Blend smoothly toward active Metallurgy specimen macro when in chapter 04
    const targetSpecWeight = stage.chapter === 'metallurgy' && !stage.commissionActive ? 1 : 0;
    specimenWeightRef.current = reduced
      ? targetSpecWeight
      : THREE.MathUtils.damp(specimenWeightRef.current, targetSpecWeight, 5.5, dt);

    if (specimenWeightRef.current > 0.002) {
      const spec = SPECIMEN_CAMERA_TARGETS[stage.activeSpecimen];
      _specPos.set(spec.position[0], spec.position[1], spec.position[2]);
      _specTarget.set(spec.target[0], spec.target[1], spec.target[2]);

      if (reduced) {
        dampedSpecPosRef.current.copy(_specPos);
        dampedSpecTargetRef.current.copy(_specTarget);
        dampedSpecFovRef.current = spec.fov;
      } else {
        dampedSpecPosRef.current.x = THREE.MathUtils.damp(
          dampedSpecPosRef.current.x,
          _specPos.x,
          5.5,
          dt,
        );
        dampedSpecPosRef.current.y = THREE.MathUtils.damp(
          dampedSpecPosRef.current.y,
          _specPos.y,
          5.5,
          dt,
        );
        dampedSpecPosRef.current.z = THREE.MathUtils.damp(
          dampedSpecPosRef.current.z,
          _specPos.z,
          5.5,
          dt,
        );

        dampedSpecTargetRef.current.x = THREE.MathUtils.damp(
          dampedSpecTargetRef.current.x,
          _specTarget.x,
          5.5,
          dt,
        );
        dampedSpecTargetRef.current.y = THREE.MathUtils.damp(
          dampedSpecTargetRef.current.y,
          _specTarget.y,
          5.5,
          dt,
        );
        dampedSpecTargetRef.current.z = THREE.MathUtils.damp(
          dampedSpecTargetRef.current.z,
          _specTarget.z,
          5.5,
          dt,
        );

        dampedSpecFovRef.current = THREE.MathUtils.damp(
          dampedSpecFovRef.current,
          spec.fov,
          5.5,
          dt,
        );
      }

      _pos.lerp(dampedSpecPosRef.current, specimenWeightRef.current);
      _target.lerp(dampedSpecTargetRef.current, specimenWeightRef.current);
      fov = THREE.MathUtils.lerp(fov, dampedSpecFovRef.current, specimenWeightRef.current);
    }

    // If visitor scrolled out of Commission without clicking Return, relax wrist form & camera mix smoothly
    if (!stage.commissionActive && !stage.commissionPlaying) {
      if (stage.commissionCameraMix > 0.001) {
        stage.commissionCameraMix = reduced
          ? 0
          : THREE.MathUtils.damp(stage.commissionCameraMix, 0, 5, dt);
      }
      if (stage.wristFormOpacity > 0.001) {
        stage.wristFormOpacity = reduced
          ? 0
          : THREE.MathUtils.damp(stage.wristFormOpacity, 0, 5, dt);
      }
    }

    // Blend smoothly toward 3/4 Commission hero framing when Commission is active
    const commMix = THREE.MathUtils.clamp(stage.commissionCameraMix, 0, 1);
    if (commMix > 0.001) {
      _pos.lerp(_commPos, commMix);
      _target.lerp(_commTarget, commMix);
      fov = THREE.MathUtils.lerp(fov, COMMISSION_THREE_QUARTER_CAMERA.fov, commMix);
    }

    // Subtle pointer parallax (<= 0.14 units, disabled under reduced motion or Commission playback)
    if (!reduced && !stage.commissionPlaying) {
      _pos.x += stage.pointerNdcX * 0.14;
      _pos.y += stage.pointerNdcY * 0.12;
    }

    // Enforce minimum focus distance >= 6.0 units to any rendered surface (§6.2 & §13 #3)
    _dir.subVectors(_pos, _target);
    const dist = _dir.length();
    if (dist < CASE_DIMENSIONS.minCameraDistance && dist > 0.0001) {
      _dir.normalize();
      _pos.copy(_target).addScaledVector(_dir, CASE_DIMENSIONS.minCameraDistance);
    }

    persp.position.copy(_pos);
    persp.lookAt(_target);

    fov = THREE.MathUtils.clamp(fov, 24, 32);

    const isMobile = size.width < 768;
    const baseOffsetXFrac = isMobile
      ? 0
      : THREE.MathUtils.lerp(kf0.subjectOffsetX, kf1.subjectOffsetX, alpha);

    // When AcquireDrawer opens on desktop during Commission, shift subject slightly left so it stays clear
    const targetDrawerOffset = !isMobile && stage.drawerOpen ? 0.14 : 0;
    drawerOffsetWeightRef.current = reduced
      ? targetDrawerOffset
      : THREE.MathUtils.damp(drawerOffsetWeightRef.current, targetDrawerOffset, 6, dt);

    const offsetXFrac = THREE.MathUtils.lerp(
      baseOffsetXFrac,
      drawerOffsetWeightRef.current,
      commMix,
    );
    const offsetYFrac = isMobile ? THREE.MathUtils.lerp(0.18, 0.08, commMix) : 0;

    const ox = Math.round(offsetXFrac * size.width);
    const oy = Math.round(offsetYFrac * size.height);

    const last = lastViewRef.current;
    if (
      last.w !== size.width ||
      last.h !== size.height ||
      last.ox !== ox ||
      last.oy !== oy ||
      Math.abs(last.fov - fov) > 0.01
    ) {
      persp.fov = fov;
      if (ox === 0 && oy === 0) {
        persp.clearViewOffset();
      } else {
        persp.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
      }
      last.w = size.width;
      last.h = size.height;
      last.ox = ox;
      last.oy = oy;
      last.fov = fov;
    }
  });

  return null;
}
