import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GEAR_KINEMATICS, MATERIAL_VALUES, WATCH_FINISHES } from '../../config/movement';
import { createPerlageTexture } from '../../utils/proceduralTextures';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

function createCurvedArmGeometry(
  points: [number, number][],
  halfWidth: number,
  thickness: number,
  bevelSegments: number,
): THREE.ExtrudeGeometry {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const samples = 24;
  const leftPts: THREE.Vector2[] = [];
  const rightPts: THREE.Vector2[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const norm = new THREE.Vector2(-tan.y, tan.x);
    // Taper slightly in the middle for an elegant horological waist
    const waist = 1 - 0.18 * Math.sin(t * Math.PI);
    const w = halfWidth * waist;
    leftPts.push(pt.clone().addScaledVector(norm, w));
    rightPts.push(pt.clone().addScaledVector(norm, -w));
  }

  const shape = new THREE.Shape();
  shape.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) {
    shape.lineTo(leftPts[i].x, leftPts[i].y);
  }
  // Rounded end cap
  const endPt = points[points.length - 1];
  const endTan = curve.getTangent(1).normalize();
  const endAngle = Math.atan2(endTan.y, endTan.x);
  shape.absarc(
    endPt[0],
    endPt[1],
    halfWidth,
    endAngle + Math.PI / 2,
    endAngle - Math.PI / 2,
    true,
  );
  for (let i = rightPts.length - 1; i >= 0; i--) {
    shape.lineTo(rightPts[i].x, rightPts[i].y);
  }
  const startPt = points[0];
  const startTan = curve.getTangent(0).normalize();
  const startAngle = Math.atan2(startTan.y, startTan.x);
  shape.absarc(
    startPt[0],
    startPt[1],
    halfWidth,
    startAngle - Math.PI / 2,
    startAngle + Math.PI / 2,
    true,
  );
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments,
  });
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
    geo.translate(0, 0, -cz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function MainplateLayer({
  detail,
  castShadow,
  opacity = 1,
  clippingPlanes = null,
  finish = WATCH_FINISHES[0],
}: LayerComponentProps) {
  const screwsRef = useRef<THREE.InstancedMesh>(null);
  const perlageMap = useMemo(() => createPerlageTexture(512), []);

  const segs = detail === 'high' ? 64 : detail === 'medium' ? 48 : 32;
  const bevelSegs = detail === 'high' ? 3 : 2;

  // Open annulus mainplate with central void + 6 perimeter arc cut-outs
  const mainplateGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 1.66, 0, Math.PI * 2, false);

    // Large central open void leaving the outer carrier ring
    const centerVoid = new THREE.Path();
    centerVoid.absarc(0, 0, 1.44, 0, Math.PI * 2, true);
    shape.holes.push(centerVoid);

    // 6 skeletonized perimeter arc cut-outs between the screw bosses
    const rIn = 1.485;
    const rOut = 1.605;
    const slotCount = 6;
    const arcSteps = 10;
    for (let i = 0; i < slotCount; i++) {
      const aStart = (i / slotCount) * Math.PI * 2 + 0.14;
      const aEnd = ((i + 1) / slotCount) * Math.PI * 2 - 0.14;
      const hole = new THREE.Path();
      hole.moveTo(Math.cos(aStart) * rIn, Math.sin(aStart) * rIn);
      hole.lineTo(Math.cos(aStart) * rOut, Math.sin(aStart) * rOut);
      for (let k = 1; k <= arcSteps; k++) {
        const a = aStart + ((aEnd - aStart) * k) / arcSteps;
        hole.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      }
      hole.lineTo(Math.cos(aEnd) * rIn, Math.sin(aEnd) * rIn);
      for (let k = 1; k <= arcSteps; k++) {
        const a = aEnd - ((aEnd - aStart) * k) / arcSteps;
        hole.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      hole.closePath();
      shape.holes.push(hole);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: bevelSegs,
      curveSegments: segs,
    });
    geo.computeBoundingBox();
    if (geo.boundingBox) {
      const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
      geo.translate(0, 0, -cz);
    }
    geo.computeVertexNormals();
    return geo;
  }, [bevelSegs, segs]);

  // Delicate 6 o'clock tourbillon aperture ring
  const tourbillonRingGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const [tx, ty] = GEAR_KINEMATICS.positions.tourbillon;
    shape.absarc(tx, ty, 0.56, 0, Math.PI * 2, false);
    const inner = new THREE.Path();
    inner.absarc(tx, ty, 0.48, 0, Math.PI * 2, true);
    shape.holes.push(inner);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: bevelSegs,
      curveSegments: segs,
    });
    geo.computeBoundingBox();
    if (geo.boundingBox) {
      const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
      geo.translate(0, 0, -cz);
    }
    geo.computeVertexNormals();
    return geo;
  }, [bevelSegs, segs]);

  // Skeletonized curved bridge arms (max width 0.11, never blocking center movement)
  const bridgeGeos = useMemo(() => {
    const { barrel, pinion, planetary1, planetary2, tourbillon } = GEAR_KINEMATICS.positions;

    // 1. Upper barrel arch from 10 o'clock perimeter -> barrel pivot -> planetary 2 -> 2 o'clock perimeter
    const upperArch = createCurvedArmGeometry(
      [
        [-1.12, 1.06],
        [barrel[0], barrel[1]],
        [0.08, 0.88],
        [planetary2[0], planetary2[1]],
        [1.18, 0.96],
      ],
      0.055,
      0.075,
      bevelSegs,
    );

    // 2. Center-to-planetary1 curved spur from 9 o'clock perimeter -> center pinion -> planetary1 -> 4 o'clock perimeter
    const centerBridge = createCurvedArmGeometry(
      [
        [-1.52, 0.14],
        [-0.78, 0.12],
        [pinion[0], pinion[1]],
        [planetary1[0], planetary1[1]],
        [1.48, -0.34],
      ],
      0.05,
      0.075,
      bevelSegs,
    );

    // 3. Lower tourbillon cradle struts connecting 7 o'clock and 5 o'clock perimeter to tourbillon ring
    const leftCradle = createCurvedArmGeometry(
      [
        [-1.24, -0.92],
        [-0.76, -0.94],
        [tourbillon[0] - 0.5, tourbillon[1]],
      ],
      0.045,
      0.07,
      bevelSegs,
    );

    const rightCradle = createCurvedArmGeometry(
      [
        [tourbillon[0] + 0.5, tourbillon[1]],
        [0.76, -0.94],
        [1.24, -0.92],
      ],
      0.045,
      0.07,
      bevelSegs,
    );

    return [upperArch, centerBridge, leftCradle, rightCradle];
  }, [bevelSegs]);

  const screwGeo = useMemo(() => new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), []);

  useEffect(() => {
    return () => {
      mainplateGeo.dispose();
      tourbillonRingGeo.dispose();
      bridgeGeos.forEach((g) => g.dispose());
    };
  }, [mainplateGeo, tourbillonRingGeo, bridgeGeos]);

  useEffect(() => {
    return () => {
      screwGeo.dispose();
    };
  }, [screwGeo]);

  useEffect(() => {
    if (!screwsRef.current) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
      dummy.position.set(Math.cos(angle) * 1.56, Math.sin(angle) * 1.56, 0.045);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      screwsRef.current.setMatrixAt(i, dummy.matrix);
    }
    screwsRef.current.instanceMatrix.needsUpdate = true;
    screwsRef.current.computeBoundingSphere();
  }, []);

  const solidMat = applyLayerTransparency(false, 1, opacity);

  return (
    <group>
      {/* Open skeleton mainplate perimeter ring */}
      <mesh geometry={mainplateGeo} castShadow={castShadow} receiveShadow={castShadow}>
        <meshStandardMaterial
          color={finish.bridgeColor}
          metalness={MATERIAL_VALUES.bridges.metalness}
          roughness={finish.bridgeRoughness}
          envMapIntensity={MATERIAL_VALUES.bridges.envMapIntensity}
          bumpMap={perlageMap}
          bumpScale={0.015}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Tourbillon aperture carrier ring */}
      <mesh geometry={tourbillonRingGeo} castShadow={castShadow} receiveShadow={castShadow}>
        <meshStandardMaterial
          color={finish.bridgeColor}
          metalness={MATERIAL_VALUES.bridges.metalness}
          roughness={finish.bridgeRoughness}
          envMapIntensity={MATERIAL_VALUES.bridges.envMapIntensity}
          bumpMap={perlageMap}
          bumpScale={0.015}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Slim skeletonized curved bridges */}
      {bridgeGeos.map((geo, idx) => (
        <mesh
          key={idx}
          geometry={geo}
          position={[0, 0, 0.025]}
          castShadow={castShadow}
          receiveShadow={castShadow}
        >
          <meshStandardMaterial
            color={finish.bridgeColor}
            metalness={MATERIAL_VALUES.bridges.metalness}
            roughness={finish.bridgeRoughness}
            envMapIntensity={MATERIAL_VALUES.bridges.envMapIntensity}
            bumpMap={perlageMap}
            bumpScale={0.014}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>
      ))}

      {/* 8 perimeter screws */}
      <instancedMesh ref={screwsRef} args={[screwGeo, undefined, 8]}>
        <meshStandardMaterial
          color={finish.movementColor}
          metalness={MATERIAL_VALUES.gold.metalness}
          roughness={MATERIAL_VALUES.gold.roughness}
          envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </instancedMesh>
    </group>
  );
}
