import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STRAP_OPTIONS, type StrapOption } from '../config/content';
import { getWatchFinish, PALETTE, type WatchFinishId } from '../config/movement';
import { stage, subscribeStage } from '../state/stage';
import {
  createBrushedMetalTexture,
  createLeatherGrainBumpTexture,
} from '../utils/proceduralTextures';
import type { TierConfig } from '../utils/quality';

interface WristFormProps {
  tierConfig: TierConfig;
}

const WRIST_CENTER_Z = -3.02;
const WRIST_RY = 2.38;
const WRIST_RZ = 2.5;
const STRAP_WIDTH = 1.24;

/**
 * Generates an extruded strap half (top = +1 for 12 o'clock, bottom = -1 for 6 o'clock)
 * curving from the lug spring bar around the elliptical wrist form to the underside buckle.
 */
function createStrapHalfGeometry(side: 1 | -1, curveSteps: number): THREE.ExtrudeGeometry {
  const outerPts: THREE.Vector2[] = [];
  const innerPts: THREE.Vector2[] = [];

  // Start inside the lug spring-bar pocket and sweep smoothly onto the wrist ellipse
  const startTheta = 0.34;
  const endTheta = side === 1 ? Math.PI - 0.06 : Math.PI - 0.14;

  // Entry segment from spring bar (z = 0.06, y = ±2.26) onto wrist tangent
  const entryOuter: [number, number][] = [
    [0.14, side * 2.18],
    [0.02, side * 2.38],
    [-0.24, side * 2.48],
    [-0.58, side * 2.51],
  ];
  const entryInner: [number, number][] = [
    [-0.02, side * 2.16],
    [-0.14, side * 2.27],
    [-0.35, side * 2.34],
    [-0.62, side * 2.36],
  ];

  for (const [z, y] of entryOuter) {
    outerPts.push(new THREE.Vector2(z, y));
  }
  for (const [z, y] of entryInner) {
    innerPts.push(new THREE.Vector2(z, y));
  }

  for (let i = 1; i <= curveSteps; i++) {
    const t = i / curveSteps;
    const theta = THREE.MathUtils.lerp(startTheta, endTheta, t);
    // Taper thickness subtly toward the buckle end
    const thickness = THREE.MathUtils.lerp(0.145, 0.11, t);
    const rYInner = WRIST_RY - 0.01;
    const rZInner = WRIST_RZ - 0.01;
    const rYOuter = rYInner + thickness;
    const rZOuter = rZInner + thickness;

    const sinT = Math.sin(theta) * side;
    const cosT = Math.cos(theta);

    outerPts.push(new THREE.Vector2(WRIST_CENTER_Z + rZOuter * cosT, rYOuter * sinT));
    innerPts.push(new THREE.Vector2(WRIST_CENTER_Z + rZInner * cosT, rYInner * sinT));
  }

  const shape = new THREE.Shape();
  if (side === 1) {
    shape.moveTo(outerPts[0].x, outerPts[0].y);
    for (let i = 1; i < outerPts.length; i++) {
      shape.lineTo(outerPts[i].x, outerPts[i].y);
    }
    for (let i = innerPts.length - 1; i >= 0; i--) {
      shape.lineTo(innerPts[i].x, innerPts[i].y);
    }
  } else {
    // Reverse winding for side = -1 to preserve counter-clockwise normals
    shape.moveTo(innerPts[0].x, innerPts[0].y);
    for (let i = 1; i < innerPts.length; i++) {
      shape.lineTo(innerPts[i].x, innerPts[i].y);
    }
    for (let i = outerPts.length - 1; i >= 0; i--) {
      shape.lineTo(outerPts[i].x, outerPts[i].y);
    }
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: STRAP_WIDTH,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 16,
  });

  // Center extrusion around Z=0, then rotate -90° around Y so 2D X -> world +Z and depth -> world X
  geo.translate(0, 0, -STRAP_WIDTH / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function WristForm({ tierConfig }: WristFormProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [strapId, setStrapId] = useState<StrapOption['id']>(stage.strapId);
  const [watchFinish, setWatchFinishState] = useState<WatchFinishId>(stage.watchFinish);

  const leatherBump = useMemo(() => createLeatherGrainBumpTexture(256), []);
  const brushed = useMemo(() => createBrushedMetalTexture(512), []);

  useEffect(() => {
    return subscribeStage(() => {
      if (stage.strapId !== strapId) {
        setStrapId(stage.strapId);
      }
      if (stage.watchFinish !== watchFinish) {
        setWatchFinishState(stage.watchFinish);
      }
    });
  }, [strapId, watchFinish]);

  const finishSpec = useMemo(() => getWatchFinish(watchFinish), [watchFinish]);

  const activeStrap = useMemo(
    () => STRAP_OPTIONS.find((s) => s.id === strapId) ?? STRAP_OPTIONS[0],
    [strapId],
  );

  const curveSteps =
    tierConfig.gearSegments === 'high' ? 28 : tierConfig.gearSegments === 'medium' ? 22 : 16;

  const strapTopGeo = useMemo(() => createStrapHalfGeometry(1, curveSteps), [curveSteps]);
  const strapBottomGeo = useMemo(() => createStrapHalfGeometry(-1, curveSteps), [curveSteps]);

  // Abstract horizontal elliptical wrist form (zero organic anatomy)
  const wristGeo = useMemo(() => {
    const segs = tierConfig.gearSegments === 'high' ? 40 : 28;
    const geo = new THREE.CapsuleGeometry(1, 11.4, 14, segs);
    geo.rotateZ(Math.PI / 2);
    geo.scale(1.0, WRIST_RY, WRIST_RZ);
    geo.computeVertexNormals();
    return geo;
  }, [tierConfig.gearSegments]);

  // Low chamfered architectural plinth
  const plinthGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const w = 7.4;
    const d = 3.5;
    const c = 0.28;
    shape.moveTo(-w + c, -d);
    shape.lineTo(w - c, -d);
    shape.lineTo(w, -d + c);
    shape.lineTo(w, d - c);
    shape.lineTo(w - c, d);
    shape.lineTo(-w + c, d);
    shape.lineTo(-w, d - c);
    shape.lineTo(-w, -d + c);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Underside buckle frame
  const buckleGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const ow = 0.72;
    const oh = 0.24;
    shape.moveTo(-ow, -oh);
    shape.lineTo(ow, -oh);
    shape.lineTo(ow, oh);
    shape.lineTo(-ow, oh);
    shape.closePath();

    const hole = new THREE.Path();
    const iw = 0.58;
    const ih = 0.13;
    hole.moveTo(-iw, -ih);
    hole.lineTo(-iw, ih);
    hole.lineTo(iw, ih);
    hole.lineTo(iw, -ih);
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.045);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Keeper loop around strap tail
  const keeperGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const ow = 0.69;
    const od = 0.18;
    shape.moveTo(-ow, -od);
    shape.lineTo(ow, -od);
    shape.lineTo(ow, od);
    shape.lineTo(-ow, od);
    shape.closePath();

    const hole = new THREE.Path();
    const iw = 0.61;
    const id = 0.12;
    hole.moveTo(-iw, -id);
    hole.lineTo(-iw, id);
    hole.lineTo(iw, id);
    hole.lineTo(iw, -id);
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 1,
    });
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      strapTopGeo.dispose();
      strapBottomGeo.dispose();
      wristGeo.dispose();
      plinthGeo.dispose();
      buckleGeo.dispose();
      keeperGeo.dispose();
    };
  }, [strapTopGeo, strapBottomGeo, wristGeo, plinthGeo, buckleGeo, keeperGeo]);

  const wristMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const plinthMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cradle1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cradle2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const strapTopMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const strapBottomMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const springBar1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const springBar2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const hardwareMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const keeperMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lastOpacityRef = useRef(-1);

  useFrame(() => {
    const grp = groupRef.current;
    if (!grp) return;

    const op = THREE.MathUtils.clamp(stage.wristFormOpacity, 0, 1);
    const shouldShow = op > 0.005;
    if (grp.visible !== shouldShow) {
      grp.visible = shouldShow;
    }
    if (!shouldShow) return;

    if (Math.abs(op - lastOpacityRef.current) > 0.002) {
      lastOpacityRef.current = op;
      const isTranslucent = op < 0.995;
      const mats = [
        wristMatRef.current,
        plinthMatRef.current,
        cradle1MatRef.current,
        cradle2MatRef.current,
        strapTopMatRef.current,
        strapBottomMatRef.current,
        springBar1MatRef.current,
        springBar2MatRef.current,
        hardwareMatRef.current,
        keeperMatRef.current,
      ];
      for (const m of mats) {
        if (!m) continue;
        m.opacity = op;
        if (m.transparent !== isTranslucent) {
          m.transparent = isTranslucent;
          m.depthWrite = !isTranslucent;
          m.needsUpdate = true;
        }
      }
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Elliptical ceramic wrist display form (horizontal along X, rear face touches caseback at z = -0.52) */}
      <mesh
        geometry={wristGeo}
        position={[0, 0, WRIST_CENTER_Z]}
        castShadow={tierConfig.shadows}
        receiveShadow={tierConfig.shadows}
      >
        <meshStandardMaterial
          ref={wristMatRef}
          color={PALETTE.graphite}
          metalness={0.15}
          roughness={0.58}
          envMapIntensity={0.75}
          transparent={false}
          opacity={1}
        />
      </mesh>

      {/* Two matte titanium cradle supports anchoring the wrist form to the plinth */}
      {([-3.8, 3.8] as const).map((xPos) => (
        <mesh
          key={xPos}
          position={[xPos, -2.4, WRIST_CENTER_Z]}
          castShadow={tierConfig.shadows}
          receiveShadow={tierConfig.shadows}
        >
          <boxGeometry args={[0.52, 0.36, 2.8]} />
          <meshStandardMaterial
            ref={xPos < 0 ? cradle1MatRef : cradle2MatRef}
            color="#222229"
            metalness={0.8}
            roughness={0.44}
            envMapIntensity={0.8}
            transparent={false}
            opacity={1}
          />
        </mesh>
      ))}

      {/* Low chamfered architectural plinth */}
      <mesh
        geometry={plinthGeo}
        position={[0, -2.56, WRIST_CENTER_Z]}
        receiveShadow={tierConfig.shadows}
      >
        <meshStandardMaterial
          ref={plinthMatRef}
          color="#111116"
          metalness={0.22}
          roughness={0.68}
          envMapIntensity={0.55}
          transparent={false}
          opacity={1}
        />
      </mesh>

      {/* Fitted two-piece extruded strap hugging the elliptical wrist cross-section */}
      <mesh
        geometry={strapTopGeo}
        castShadow={tierConfig.shadows}
        receiveShadow={tierConfig.shadows}
      >
        <meshStandardMaterial
          ref={strapTopMatRef}
          color={activeStrap.color}
          metalness={0.04}
          roughness={activeStrap.roughness}
          bumpMap={leatherBump}
          bumpScale={0.045}
          envMapIntensity={0.55}
          transparent={false}
          opacity={1}
        />
      </mesh>

      <mesh
        geometry={strapBottomGeo}
        castShadow={tierConfig.shadows}
        receiveShadow={tierConfig.shadows}
      >
        <meshStandardMaterial
          ref={strapBottomMatRef}
          color={activeStrap.color}
          metalness={0.04}
          roughness={activeStrap.roughness}
          bumpMap={leatherBump}
          bumpScale={0.045}
          envMapIntensity={0.55}
          transparent={false}
          opacity={1}
        />
      </mesh>

      {/* Titanium lug spring bars connecting strap to ±Y lugs */}
      {([-2.28, 2.28] as const).map((yPos) => (
        <mesh
          key={yPos}
          position={[0, yPos, 0.05]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow={tierConfig.shadows}
        >
          <cylinderGeometry args={[0.048, 0.048, 1.38, 14]} />
          <meshStandardMaterial
            ref={yPos < 0 ? springBar1MatRef : springBar2MatRef}
            color={finishSpec.caseColor}
            metalness={finishSpec.caseMetalness}
            roughness={finishSpec.caseRoughness}
            envMapIntensity={finishSpec.caseEnvIntensity}
            transparent={false}
            opacity={1}
          />
        </mesh>
      ))}

      {/* Brushed pin buckle on underside matching selected watch finish */}
      <mesh
        geometry={buckleGeo}
        position={[0, -0.14, WRIST_CENTER_Z - WRIST_RZ - 0.14]}
        castShadow={tierConfig.shadows}
      >
        <meshStandardMaterial
          ref={hardwareMatRef}
          color={finishSpec.caseColor}
          metalness={finishSpec.caseMetalness}
          roughness={finishSpec.bezelRoughness}
          roughnessMap={brushed.roughnessMap}
          envMapIntensity={finishSpec.caseEnvIntensity}
          transparent={false}
          opacity={1}
        />
      </mesh>

      {/* Strap keeper loop */}
      <mesh
        geometry={keeperGeo}
        position={[0, -0.68, WRIST_CENTER_Z - WRIST_RZ - 0.05]}
        rotation={[0.25, 0, 0]}
        castShadow={tierConfig.shadows}
      >
        <meshStandardMaterial
          ref={keeperMatRef}
          color={activeStrap.color}
          metalness={0.04}
          roughness={activeStrap.roughness}
          bumpMap={leatherBump}
          bumpScale={0.035}
          envMapIntensity={0.5}
          transparent={false}
          opacity={1}
        />
      </mesh>
    </group>
  );
}
