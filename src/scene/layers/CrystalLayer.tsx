import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MATERIAL_VALUES } from '../../config/movement';
import { stage } from '../../state/stage';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

/**
 * Layer 7: Domed sapphire crystal.
 * Uses non-transmissive clearcoat glass (§5.3) to eliminate screen-space refraction smearing.
 */
export function CrystalLayer({
  detail,
  opacity = 1,
  clippingPlanes = null,
}: LayerComponentProps) {
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);

  const domeGeo = useMemo(() => {
    const widthSegs = detail === 'high' ? 64 : detail === 'medium' ? 48 : 32;
    const heightSegs = detail === 'high' ? 24 : detail === 'medium' ? 16 : 12;
    const sphereRadius = 4.6;
    const thetaLength = 0.391; // sin(0.391) * 4.6 ≈ 1.755 opening radius
    const geo = new THREE.SphereGeometry(
      sphereRadius,
      widthSegs,
      heightSegs,
      0,
      Math.PI * 2,
      0,
      thetaLength,
    );
    // Align dome axis (+Y of SphereGeometry) onto +Z and place base at z = 0
    geo.rotateX(Math.PI / 2);
    const baseZ = sphereRadius * Math.cos(thetaLength);
    geo.translate(0, 0, -baseZ);
    geo.scale(1, 1, 0.48);
    geo.computeVertexNormals();
    return geo;
  }, [detail]);

  useEffect(() => {
    return () => {
      domeGeo.dispose();
    };
  }, [domeGeo]);

  const crystalMat = applyLayerTransparency(true, MATERIAL_VALUES.crystal.opacity, opacity);

  useFrame(() => {
    const mat = matRef.current;
    if (!mat) return;
    const pulse = stage.crystalPulse;
    mat.opacity = crystalMat.opacity + pulse * 0.14;
    mat.envMapIntensity = MATERIAL_VALUES.crystal.envMapIntensity + pulse * 1.1;
    mat.specularIntensity = MATERIAL_VALUES.crystal.specularIntensity + pulse * 0.4;
  });

  return (
    <group>
      <mesh geometry={domeGeo} renderOrder={10}>
        <meshPhysicalMaterial
          ref={matRef}
          color="#edf3ff"
          metalness={0}
          roughness={MATERIAL_VALUES.crystal.roughness}
          clearcoat={MATERIAL_VALUES.crystal.clearcoat}
          clearcoatRoughness={MATERIAL_VALUES.crystal.clearcoatRoughness}
          ior={MATERIAL_VALUES.crystal.ior}
          specularIntensity={MATERIAL_VALUES.crystal.specularIntensity}
          envMapIntensity={MATERIAL_VALUES.crystal.envMapIntensity}
          side={THREE.FrontSide}
          clippingPlanes={clippingPlanes}
          transparent={crystalMat.transparent}
          opacity={crystalMat.opacity}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
