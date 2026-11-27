import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MATERIAL_VALUES, WATCH_FINISHES } from '../../config/movement';
import { createBrushedMetalTexture } from '../../utils/proceduralTextures';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

export function CasebackLayer({
  detail,
  castShadow,
  opacity = 1,
  clippingPlanes = null,
  finish = WATCH_FINISHES[0],
}: LayerComponentProps) {
  const screwsRef = useRef<THREE.InstancedMesh>(null);
  const brushed = useMemo(() => createBrushedMetalTexture(512), []);

  const ringGeo = useMemo(() => {
    const segs = detail === 'high' ? 64 : detail === 'medium' ? 48 : 32;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 2.01, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.58, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: detail === 'high' ? 3 : 2,
      curveSegments: segs,
    });
    geo.computeBoundingBox();
    if (geo.boundingBox) {
      const cz = (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2;
      geo.translate(0, 0, -cz);
    }
    geo.computeVertexNormals();
    return geo;
  }, [detail]);

  const screwGeo = useMemo(() => new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), []);
  const exhibitionPaneGeo = useMemo(() => new THREE.CircleGeometry(1.59, 48), []);

  useEffect(() => {
    return () => {
      ringGeo.dispose();
    };
  }, [ringGeo]);

  useEffect(() => {
    return () => {
      screwGeo.dispose();
      exhibitionPaneGeo.dispose();
    };
  }, [screwGeo, exhibitionPaneGeo]);

  useEffect(() => {
    if (!screwsRef.current) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      dummy.position.set(Math.cos(angle) * 1.82, Math.sin(angle) * 1.82, -0.055);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      screwsRef.current.setMatrixAt(i, dummy.matrix);
    }
    screwsRef.current.instanceMatrix.needsUpdate = true;
    screwsRef.current.computeBoundingSphere();
  }, []);

  const solidMat = applyLayerTransparency(false, 1, opacity);
  const glassMat = applyLayerTransparency(true, MATERIAL_VALUES.crystal.opacity, opacity);

  return (
    <group>
      {/* Titanium exhibition caseback flange */}
      <mesh geometry={ringGeo} castShadow={castShadow} receiveShadow={castShadow}>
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

      {/* Inner beveled flange lip */}
      <mesh position={[0, 0, -0.04]} castShadow={castShadow}>
        <torusGeometry args={[1.6, 0.038, 12, detail === 'high' ? 64 : 40]} />
        <meshStandardMaterial
          color={finish.caseColor}
          metalness={finish.caseMetalness}
          roughness={finish.bezelRoughness}
          envMapIntensity={finish.caseEnvIntensity}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* 6 recessed steel caseback screws */}
      <instancedMesh ref={screwsRef} args={[screwGeo, undefined, 6]}>
        <meshStandardMaterial
          color={MATERIAL_VALUES.steel.color}
          metalness={MATERIAL_VALUES.steel.metalness}
          roughness={MATERIAL_VALUES.steel.roughness}
          envMapIntensity={MATERIAL_VALUES.steel.envMapIntensity}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </instancedMesh>

      {/* Exhibition sapphire rear crystal */}
      <mesh geometry={exhibitionPaneGeo} position={[0, 0, -0.02]} renderOrder={2}>
        <meshPhysicalMaterial
          color="#e8effa"
          roughness={MATERIAL_VALUES.crystal.roughness}
          metalness={0}
          clearcoat={MATERIAL_VALUES.crystal.clearcoat}
          clearcoatRoughness={MATERIAL_VALUES.crystal.clearcoatRoughness}
          ior={MATERIAL_VALUES.crystal.ior}
          specularIntensity={MATERIAL_VALUES.crystal.specularIntensity}
          envMapIntensity={MATERIAL_VALUES.crystal.envMapIntensity}
          side={THREE.DoubleSide}
          clippingPlanes={clippingPlanes}
          {...glassMat}
        />
      </mesh>
    </group>
  );
}
