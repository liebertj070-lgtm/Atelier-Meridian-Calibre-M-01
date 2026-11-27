import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GEAR_KINEMATICS, MATERIAL_VALUES, WATCH_FINISHES } from '../../config/movement';
import { stage } from '../../state/stage';
import { createBrushedMetalTexture } from '../../utils/proceduralTextures';
import { createGearGeometry } from '../parts/gear';
import { createHairspringGeometry } from '../parts/hairspring';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

function createCageRingGeometry(
  outerR: number,
  innerR: number,
  thickness: number,
  segs: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const spokeCount = 3;
  const hubR = 0.075;
  const armHalf = 0.14;

  for (let s = 0; s < spokeCount; s++) {
    const startA = (s * Math.PI * 2) / spokeCount + armHalf;
    const endA = ((s + 1) * Math.PI * 2) / spokeCount - armHalf;
    const hole = new THREE.Path();
    hole.moveTo(Math.cos(startA) * hubR, Math.sin(startA) * hubR);
    hole.lineTo(Math.cos(startA) * innerR, Math.sin(startA) * innerR);
    const arcSteps = 12;
    for (let k = 1; k <= arcSteps; k++) {
      const a = startA + ((endA - startA) * k) / arcSteps;
      hole.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
    hole.lineTo(Math.cos(endA) * hubR, Math.sin(endA) * hubR);
    for (let k = 1; k <= arcSteps; k++) {
      const a = endA - ((endA - startA) * k) / arcSteps;
      hole.lineTo(Math.cos(a) * hubR, Math.sin(a) * hubR);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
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
}

export function TourbillonLayer({
  detail,
  castShadow,
  opacity = 1,
  clippingPlanes = null,
  finish = WATCH_FINISHES[0],
}: LayerComponentProps) {
  const cageRef = useRef<THREE.Group>(null);
  const balanceRef = useRef<THREE.Group>(null);
  const hairspringRef = useRef<THREE.Mesh>(null);
  const escapeRef = useRef<THREE.Mesh>(null);
  const simTimeRef = useRef(0);

  const brushed = useMemo(() => createBrushedMetalTexture(512), []);
  const segs = detail === 'high' ? 48 : detail === 'medium' ? 32 : 20;

  const cageGeo = useMemo(() => createCageRingGeometry(0.45, 0.39, 0.032, segs), [segs]);

  const escapeGeo = useMemo(
    () =>
      createGearGeometry({
        toothCount: GEAR_KINEMATICS.teeth.escape,
        module: GEAR_KINEMATICS.escapeModule,
        thickness: 0.036,
        spokes: 3,
        boreRadius: 0.025,
        hubRadius: 0.05,
        rimThickness: 0.035,
        bevel: true,
        detail,
      }),
    [detail],
  );

  const hairspringGeo = useMemo(
    () =>
      createHairspringGeometry({
        turns: 6,
        innerRadius: 0.034,
        outerRadius: 0.19,
        wireRadius: 0.0045,
        detail,
      }),
    [detail],
  );

  useEffect(() => {
    return () => {
      cageGeo.dispose();
      escapeGeo.dispose();
      hairspringGeo.dispose();
    };
  }, [cageGeo, escapeGeo, hairspringGeo]);

  useFrame((_, delta) => {
    if (stage.oscillatorPaused || stage.frequencyHz === 0) return;

    const dt = Math.min(delta, 0.05);
    const timeScale = stage.slowMotion ? 1 / 8 : 1;
    simTimeRef.current += dt * timeScale;

    // Flying tourbillon cage rotates at exactly 6°/s (1 rev/min in real time, scaled in slow-mo)
    if (cageRef.current) {
      cageRef.current.rotation.z -= dt * timeScale * GEAR_KINEMATICS.tourbillonRadPerSec;
    }

    // Balance wheel harmonic oscillation at stage.frequencyHz (4 Hz or 5 Hz)
    const omegaOsc = Math.PI * 2 * stage.frequencyHz;
    const phase = simTimeRef.current * omegaOsc;
    const oscAngle = Math.sin(phase) * 1.45;

    if (balanceRef.current) {
      balanceRef.current.rotation.z = oscAngle;
    }

    // Archimedean hairspring breathes radially & twists in sync with balance wheel
    if (hairspringRef.current) {
      const breath = 1 + Math.sin(phase) * 0.065;
      hairspringRef.current.scale.set(breath, breath, 1);
      hairspringRef.current.rotation.z = oscAngle * 0.25;
    }

    // 15T escape wheel advances in sync with escapement cadence
    if (escapeRef.current) {
      const stepPerSec = stage.frequencyHz * 2;
      const stepAngle = (Math.PI * 2) / GEAR_KINEMATICS.teeth.escape;
      escapeRef.current.rotation.z = -simTimeRef.current * stepPerSec * (stepAngle * 0.5);
    }
  });

  const [tx, ty] = GEAR_KINEMATICS.positions.tourbillon;
  const solidMat = applyLayerTransparency(false, 1, opacity);

  const pillarAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

  return (
    <group position={[tx, ty, 0]}>
      <group ref={cageRef}>
        {/* Lower titanium flying cage ring */}
        <mesh geometry={cageGeo} position={[0, 0, -0.06]} castShadow={castShadow}>
          <meshStandardMaterial
            color={finish.caseColor}
            metalness={finish.caseMetalness}
            roughness={finish.bezelRoughness}
            envMapIntensity={finish.caseEnvIntensity}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>

        {/* Upper steel cage ring */}
        <mesh geometry={cageGeo} position={[0, 0, 0.07]} castShadow={castShadow}>
          <meshStandardMaterial
            color={MATERIAL_VALUES.steel.color}
            metalness={MATERIAL_VALUES.steel.metalness}
            roughness={MATERIAL_VALUES.steel.roughness}
            envMapIntensity={MATERIAL_VALUES.steel.envMapIntensity}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>

        {/* Three steel cage pillars */}
        {pillarAngles.map((angle, i) => (
          <mesh
            key={i}
            position={[Math.cos(angle) * 0.415, Math.sin(angle) * 0.415, 0.005]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow={castShadow}
          >
            <cylinderGeometry args={[0.018, 0.018, 0.13, 12]} />
            <meshStandardMaterial
              color={MATERIAL_VALUES.steel.color}
              metalness={MATERIAL_VALUES.steel.metalness}
              roughness={MATERIAL_VALUES.steel.roughness}
              envMapIntensity={MATERIAL_VALUES.steel.envMapIntensity}
              clippingPlanes={clippingPlanes}
              {...solidMat}
            />
          </mesh>
        ))}

        {/* Balance wheel assembly */}
        <group ref={balanceRef} position={[0, 0, 0.01]}>
          <mesh castShadow={castShadow}>
            <torusGeometry args={[0.31, 0.018, 12, segs]} />
            <meshStandardMaterial
              color={finish.movementColor}
              metalness={MATERIAL_VALUES.gold.metalness}
              roughness={MATERIAL_VALUES.gold.roughness}
              envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
              roughnessMap={brushed.roughnessMap}
              clippingPlanes={clippingPlanes}
              {...solidMat}
            />
          </mesh>
          {/* Twin balance spokes */}
          <mesh castShadow={castShadow}>
            <boxGeometry args={[0.6, 0.022, 0.016]} />
            <meshStandardMaterial
              color={finish.movementColor}
              metalness={MATERIAL_VALUES.gold.metalness}
              roughness={MATERIAL_VALUES.gold.roughness}
              envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
              clippingPlanes={clippingPlanes}
              {...solidMat}
            />
          </mesh>
          {/* 4 micro inertia timing weights */}
          {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((a, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0]}
              rotation={[0, 0, a]}
            >
              <boxGeometry args={[0.04, 0.024, 0.026]} />
              <meshStandardMaterial
                color={MATERIAL_VALUES.steel.color}
                metalness={MATERIAL_VALUES.steel.metalness}
                roughness={MATERIAL_VALUES.steel.roughness}
                clippingPlanes={clippingPlanes}
                {...solidMat}
              />
            </mesh>
          ))}
        </group>

        {/* 6-turn Archimedean hairspring */}
        <mesh ref={hairspringRef} geometry={hairspringGeo} position={[0, 0, 0.036]}>
          <meshStandardMaterial
            color={MATERIAL_VALUES.steel.color}
            metalness={0.95}
            roughness={0.2}
            envMapIntensity={0.9}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>

        {/* 15T Escape wheel inside the cage */}
        <mesh
          ref={escapeRef}
          geometry={escapeGeo}
          position={[0.17, 0.14, -0.022]}
          castShadow={castShadow}
        >
          <meshStandardMaterial
            color={finish.movementColor}
            metalness={MATERIAL_VALUES.gold.metalness}
            roughness={MATERIAL_VALUES.gold.roughness}
            envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
            clippingPlanes={clippingPlanes}
            {...solidMat}
          />
        </mesh>

        {/* Central tourbillon ruby shock jewel */}
        <mesh position={[0, 0, 0.088]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.044, 0.044, 0.024, 24]} />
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
