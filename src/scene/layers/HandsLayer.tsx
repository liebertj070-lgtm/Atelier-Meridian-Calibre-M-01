import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MATERIAL_VALUES, WATCH_FINISHES } from '../../config/movement';
import { stage } from '../../state/stage';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

function createCathedralHandGeometry(
  length: number,
  baseWidth: number,
  tailLength: number,
  thickness: number,
  cutout: boolean,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-baseWidth * 0.45, -tailLength);
  shape.lineTo(baseWidth * 0.45, -tailLength);
  shape.lineTo(baseWidth * 0.65, 0);
  shape.lineTo(baseWidth * 0.42, length * 0.72);
  shape.lineTo(0, length);
  shape.lineTo(-baseWidth * 0.42, length * 0.72);
  shape.lineTo(-baseWidth * 0.65, 0);
  shape.closePath();

  if (cutout) {
    const hole = new THREE.Path();
    const y0 = length * 0.28;
    const y1 = length * 0.72;
    const hw = baseWidth * 0.24;
    hole.moveTo(0, y0);
    hole.lineTo(-hw, (y0 + y1) * 0.5);
    hole.lineTo(0, y1);
    hole.lineTo(hw, (y0 + y1) * 0.5);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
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

export function HandsLayer({
  castShadow,
  opacity = 1,
  clippingPlanes = null,
  finish = WATCH_FINISHES[0],
}: LayerComponentProps) {
  const hourRef = useRef<THREE.Mesh>(null);
  const minuteRef = useRef<THREE.Mesh>(null);
  const secondsRef = useRef<THREE.Mesh>(null);

  const hourGeo = useMemo(
    () => createCathedralHandGeometry(0.95, 0.095, 0.22, 0.022, true),
    [],
  );
  const minuteGeo = useMemo(
    () => createCathedralHandGeometry(1.42, 0.072, 0.26, 0.02, true),
    [],
  );
  const secondsGeo = useMemo(
    () => createCathedralHandGeometry(1.54, 0.024, 0.38, 0.014, false),
    [],
  );

  useEffect(() => {
    return () => {
      hourGeo.dispose();
      minuteGeo.dispose();
      secondsGeo.dispose();
    };
  }, [hourGeo, minuteGeo, secondsGeo]);

  useFrame(() => {
    if (stage.oscillatorPaused) return;

    const now = new Date();
    const ms = now.getMilliseconds();
    const sec = now.getSeconds() + ms / 1000;
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;

    if (hourRef.current) hourRef.current.rotation.z = -(hr / 12) * Math.PI * 2;
    if (minuteRef.current) minuteRef.current.rotation.z = -(min / 60) * Math.PI * 2;
    if (secondsRef.current) secondsRef.current.rotation.z = -(sec / 60) * Math.PI * 2;
  });

  const solidMat = applyLayerTransparency(false, 1, opacity);

  return (
    <group>
      {/* Cathedral Hour Hand (--bone) */}
      <mesh ref={hourRef} geometry={hourGeo} position={[0, 0, -0.025]} castShadow={castShadow}>
        <meshStandardMaterial
          color={MATERIAL_VALUES.hands.color}
          metalness={MATERIAL_VALUES.hands.metalness}
          roughness={MATERIAL_VALUES.hands.roughness}
          envMapIntensity={0.85}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Cathedral Minute Hand (--bone) */}
      <mesh ref={minuteRef} geometry={minuteGeo} position={[0, 0, 0.008]} castShadow={castShadow}>
        <meshStandardMaterial
          color={MATERIAL_VALUES.hands.color}
          metalness={MATERIAL_VALUES.hands.metalness}
          roughness={MATERIAL_VALUES.hands.roughness}
          envMapIntensity={0.85}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Stepped Seconds Hand (--champagne) */}
      <mesh ref={secondsRef} geometry={secondsGeo} position={[0, 0, 0.038]} castShadow={castShadow}>
        <meshStandardMaterial
          color={finish.accentColor}
          metalness={0.92}
          roughness={0.24}
          envMapIntensity={0.85}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Center pinion steel sleeve + ruby jewel cap */}
      <mesh position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.08, 24]} />
        <meshStandardMaterial
          color={MATERIAL_VALUES.steel.color}
          metalness={MATERIAL_VALUES.steel.metalness}
          roughness={MATERIAL_VALUES.steel.roughness}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>
      <mesh position={[0, 0, 0.054]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.036, 0.036, 0.016, 20]} />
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
  );
}
