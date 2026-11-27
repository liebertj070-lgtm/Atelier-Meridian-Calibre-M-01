import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  CASE_DIMENSIONS,
  MATERIAL_VALUES,
  PALETTE,
  WATCH_FINISHES,
} from '../../config/movement';
import { createBrushedMetalTexture } from '../../utils/proceduralTextures';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

function createLugGeometry(signY: 1 | -1, signX: 1 | -1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const xInner = 0.72 * signX;
  const xOuter = 1.06 * signX;
  const yStart = 1.62 * signY;
  const yTip = (CASE_DIMENSIONS.lugToLug / 2) * signY;

  const pts: [number, number][] = [
    [xInner, yStart],
    [xOuter, yStart],
    [0.92 * signX, yTip],
    [0.64 * signX, yTip],
  ];

  // Ensure counter-clockwise winding regardless of quadrant sign
  if (signX * signY < 0) {
    pts.reverse();
  }

  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
    geo.translate(0, 0, -cz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function BezelLayer({
  detail,
  castShadow,
  opacity = 1,
  clippingPlanes = null,
  finish = WATCH_FINISHES[0],
}: LayerComponentProps) {
  const ticksRef = useRef<THREE.InstancedMesh>(null);
  const hoursRef = useRef<THREE.InstancedMesh>(null);
  const knurlsRef = useRef<THREE.InstancedMesh>(null);
  const brushed = useMemo(() => createBrushedMetalTexture(512), []);

  const segs = detail === 'high' ? 72 : detail === 'medium' ? 52 : 36;
  const bevelSegs = detail === 'high' ? 3 : 2;

  const caseMiddleGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, CASE_DIMENSIONS.radius, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.74, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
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

  const bezelGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 2.02, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.75, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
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

  const rehautGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 1.76, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.59, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: segs,
    });
    geo.computeBoundingBox();
    if (geo.boundingBox) {
      const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
      geo.translate(0, 0, -cz);
    }
    geo.computeVertexNormals();
    return geo;
  }, [segs]);

  const lugGeos = useMemo(
    () => [
      createLugGeometry(1, -1),
      createLugGeometry(1, 1),
      createLugGeometry(-1, -1),
      createLugGeometry(-1, 1),
    ],
    [],
  );

  const tickGeo = useMemo(() => new THREE.BoxGeometry(0.012, 0.055, 0.015), []);
  const hourGeo = useMemo(() => new THREE.BoxGeometry(0.036, 0.13, 0.028), []);
  const knurlGeo = useMemo(() => new THREE.BoxGeometry(0.022, 0.022, 0.22), []);

  useEffect(() => {
    return () => {
      caseMiddleGeo.dispose();
      bezelGeo.dispose();
      rehautGeo.dispose();
    };
  }, [caseMiddleGeo, bezelGeo, rehautGeo]);

  useEffect(() => {
    return () => {
      lugGeos.forEach((g) => g.dispose());
      tickGeo.dispose();
      hourGeo.dispose();
      knurlGeo.dispose();
    };
  }, [lugGeos, tickGeo, hourGeo, knurlGeo]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (ticksRef.current) {
      for (let i = 0; i < 60; i++) {
        const angle = (i / 60) * Math.PI * 2;
        const r = 1.69;
        dummy.position.set(Math.sin(angle) * r, Math.cos(angle) * r, 0.06);
        dummy.rotation.set(0, 0, -angle);
        dummy.scale.set(1, i % 5 === 0 ? 1.2 : 1.0, 1);
        dummy.updateMatrix();
        ticksRef.current.setMatrixAt(i, dummy.matrix);
      }
      ticksRef.current.instanceMatrix.needsUpdate = true;
      ticksRef.current.computeBoundingSphere();
    }

    if (hoursRef.current) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const r = 1.64;
        dummy.position.set(Math.sin(angle) * r, Math.cos(angle) * r, 0.068);
        dummy.rotation.set(0, 0, -angle);
        dummy.scale.set(i === 0 ? 1.35 : 1, i === 0 ? 1.15 : 1, 1);
        dummy.updateMatrix();
        hoursRef.current.setMatrixAt(i, dummy.matrix);
        hoursRef.current.setColorAt(
          i,
          new THREE.Color(i === 0 ? finish.accentColor : PALETTE.bone),
        );
      }
      hoursRef.current.instanceMatrix.needsUpdate = true;
      if (hoursRef.current.instanceColor) {
        hoursRef.current.instanceColor.needsUpdate = true;
      }
      hoursRef.current.computeBoundingSphere();
    }

    if (knurlsRef.current) {
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2;
        dummy.position.set(2.23, Math.cos(angle) * 0.195, Math.sin(angle) * 0.195 - 0.18);
        dummy.rotation.set(angle, Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        knurlsRef.current.setMatrixAt(i, dummy.matrix);
      }
      knurlsRef.current.instanceMatrix.needsUpdate = true;
      knurlsRef.current.computeBoundingSphere();
    }
  }, [finish.accentColor]);

  const solidMat = applyLayerTransparency(false, 1, opacity);

  return (
    <group>
      {/* Titanium case middle */}
      <mesh
        geometry={caseMiddleGeo}
        position={[0, 0, -0.22]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={finish.caseColor}
          metalness={finish.caseMetalness}
          roughness={finish.caseRoughness}
          envMapIntensity={finish.caseEnvIntensity}
          roughnessMap={brushed.roughnessMap}
          bumpMap={brushed.bumpMap}
          bumpScale={0.03}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* 4 sculpted lugs */}
      {lugGeos.map((geo, idx) => (
        <mesh
          key={idx}
          geometry={geo}
          position={[0, 0, -0.22]}
          castShadow={castShadow}
          receiveShadow={castShadow}
        >
          <meshStandardMaterial
            color={finish.caseColor}
            metalness={finish.caseMetalness}
            roughness={finish.caseRoughness}
            envMapIntensity={finish.caseEnvIntensity}
            roughnessMap={brushed.roughnessMap}
            bumpMap={brushed.bumpMap}
            bumpScale={0.025}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>
      ))}

      {/* Front brushed bezel */}
      <mesh
        geometry={bezelGeo}
        position={[0, 0, 0.08]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={finish.caseColor}
          metalness={finish.caseMetalness}
          roughness={finish.bezelRoughness}
          envMapIntensity={finish.caseEnvIntensity}
          roughnessMap={brushed.roughnessMap}
          bumpMap={brushed.bumpMap}
          bumpScale={0.028}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Graphite inner dial rehaut chapter ring */}
      <mesh
        geometry={rehautGeo}
        position={[0, 0, 0.02]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={PALETTE.graphite}
          metalness={0.85}
          roughness={0.48}
          envMapIntensity={0.8}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* 60 instanced minute ticks */}
      <instancedMesh ref={ticksRef} args={[tickGeo, undefined, 60]}>
        <meshStandardMaterial
          color={PALETTE.bone}
          metalness={0.5}
          roughness={0.32}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </instancedMesh>

      {/* 12 instanced applied hour baton indices */}
      <instancedMesh ref={hoursRef} args={[hourGeo, undefined, 12]}>
        <meshStandardMaterial
          color="#ffffff"
          metalness={0.72}
          roughness={0.25}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </instancedMesh>

      {/* Knurled crown at 3 o'clock */}
      <group>
        <mesh position={[2.06, 0, -0.18]} rotation={[0, 0, Math.PI / 2]} castShadow={castShadow}>
          <cylinderGeometry args={[0.09, 0.09, 0.22, 16]} />
          <meshStandardMaterial
            color={MATERIAL_VALUES.steel.color}
            metalness={MATERIAL_VALUES.steel.metalness}
            roughness={MATERIAL_VALUES.steel.roughness}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>
        <mesh position={[2.23, 0, -0.18]} rotation={[0, 0, Math.PI / 2]} castShadow={castShadow}>
          <cylinderGeometry args={[0.19, 0.19, 0.21, 28]} />
          <meshStandardMaterial
            color={finish.caseColor}
            metalness={finish.caseMetalness}
            roughness={finish.caseRoughness}
            envMapIntensity={finish.caseEnvIntensity}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>
        <instancedMesh ref={knurlsRef} args={[knurlGeo, undefined, 18]}>
          <meshStandardMaterial
            color={MATERIAL_VALUES.steel.color}
            metalness={MATERIAL_VALUES.steel.metalness}
            roughness={0.25}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </instancedMesh>
        {/* Ruby cabochon tip */}
        <mesh position={[2.345, 0, -0.18]} rotation={[0, 0, -Math.PI / 2]}>
          <sphereGeometry args={[0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            color={MATERIAL_VALUES.ruby.color}
            metalness={0}
            roughness={MATERIAL_VALUES.ruby.roughness}
            clearcoat={MATERIAL_VALUES.ruby.clearcoat}
            ior={MATERIAL_VALUES.ruby.ior}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>
      </group>
    </group>
  );
}
