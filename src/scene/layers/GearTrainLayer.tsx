import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GEAR_KINEMATICS, MATERIAL_VALUES, WATCH_FINISHES } from '../../config/movement';
import { stage } from '../../state/stage';
import { createBrushedMetalTexture } from '../../utils/proceduralTextures';
import { createGearGeometry } from '../parts/gear';
import { applyLayerTransparency, type LayerComponentProps } from './layerProps';

const BASE_PINION_OMEGA = 0.42;

export function GearTrainLayer({
  detail,
  castShadow,
  opacity = 1,
  clippingPlanes = null,
  finish = WATCH_FINISHES[0],
}: LayerComponentProps) {
  const pinionRef = useRef<THREE.Mesh>(null);
  const barrelRef = useRef<THREE.Mesh>(null);
  const planetary1Ref = useRef<THREE.Mesh>(null);
  const planetary2Ref = useRef<THREE.Mesh>(null);
  const clockRef = useRef(0);

  const brushed = useMemo(() => createBrushedMetalTexture(512), []);

  const { module: mod, teeth, positions } = GEAR_KINEMATICS;

  // Derived meshing angular velocities (omega2 = -omega1 * N1 / N2)
  const omegaPinion = BASE_PINION_OMEGA;
  const omegaBarrel = GEAR_KINEMATICS.drivenOmega(omegaPinion, teeth.pinion, teeth.barrel);
  const omegaPlan1 = GEAR_KINEMATICS.drivenOmega(omegaPinion, teeth.pinion, teeth.planetary);
  const omegaPlan2 = GEAR_KINEMATICS.drivenOmega(omegaBarrel, teeth.barrel, teeth.planetary);

  // Exact initial meshing phases so neighbor teeth sit inside valleys with zero interpenetration
  const phasePinion = 0;
  const phaseBarrel = useMemo(
    () =>
      GEAR_KINEMATICS.meshingPhase(
        positions.pinion,
        positions.barrel,
        teeth.pinion,
        teeth.barrel,
        phasePinion,
      ),
    [positions.pinion, positions.barrel, teeth.pinion, teeth.barrel],
  );
  const phasePlan1 = useMemo(
    () =>
      GEAR_KINEMATICS.meshingPhase(
        positions.pinion,
        positions.planetary1,
        teeth.pinion,
        teeth.planetary,
        phasePinion,
      ),
    [positions.pinion, positions.planetary1, teeth.pinion, teeth.planetary],
  );
  const phasePlan2 = useMemo(
    () =>
      GEAR_KINEMATICS.meshingPhase(
        positions.barrel,
        positions.planetary2,
        teeth.barrel,
        teeth.planetary,
        phaseBarrel,
      ),
    [positions.barrel, positions.planetary2, teeth.barrel, teeth.planetary, phaseBarrel],
  );

  const geometries = useMemo(() => {
    const barrelGeo = createGearGeometry({
      toothCount: teeth.barrel,
      module: mod,
      thickness: 0.085,
      spokes: 6,
      boreRadius: 0.075,
      hubRadius: 0.16,
      rimThickness: 0.095,
      bevel: true,
      detail,
    });
    const pinionGeo = createGearGeometry({
      toothCount: teeth.pinion,
      module: mod,
      thickness: 0.085,
      spokes: 5,
      boreRadius: 0.06,
      hubRadius: 0.115,
      rimThickness: 0.075,
      bevel: true,
      detail,
    });
    const planetaryGeo = createGearGeometry({
      toothCount: teeth.planetary,
      module: mod,
      thickness: 0.085,
      spokes: 4,
      boreRadius: 0.05,
      hubRadius: 0.095,
      rimThickness: 0.06,
      bevel: true,
      detail,
    });
    return { barrelGeo, pinionGeo, planetaryGeo };
  }, [detail, mod, teeth.barrel, teeth.pinion, teeth.planetary]);

  useEffect(() => {
    return () => {
      geometries.barrelGeo.dispose();
      geometries.pinionGeo.dispose();
      geometries.planetaryGeo.dispose();
    };
  }, [geometries]);

  useFrame((_, delta) => {
    if (!stage.oscillatorPaused && stage.frequencyHz !== 0) {
      const rateScale = stage.slowMotion ? 0.35 : 1.0;
      const freqFactor = stage.frequencyHz / 4;
      clockRef.current += Math.min(delta, 0.05) * rateScale * freqFactor;
    }
    const t = clockRef.current;

    if (pinionRef.current) pinionRef.current.rotation.z = phasePinion + omegaPinion * t;
    if (barrelRef.current) barrelRef.current.rotation.z = phaseBarrel + omegaBarrel * t;
    if (planetary1Ref.current) planetary1Ref.current.rotation.z = phasePlan1 + omegaPlan1 * t;
    if (planetary2Ref.current) planetary2Ref.current.rotation.z = phasePlan2 + omegaPlan2 * t;
  });

  const solidMat = applyLayerTransparency(false, 1, opacity);

  const pivots: { pos: readonly [number, number]; arborR: number; rubyR: number }[] = [
    { pos: positions.pinion, arborR: 0.058, rubyR: 0.036 },
    { pos: positions.barrel, arborR: 0.072, rubyR: 0.045 },
    { pos: positions.planetary1, arborR: 0.048, rubyR: 0.03 },
    { pos: positions.planetary2, arborR: 0.048, rubyR: 0.03 },
  ];

  return (
    <group>
      {/* Center 28T Pinion */}
      <mesh
        ref={pinionRef}
        geometry={geometries.pinionGeo}
        position={[positions.pinion[0], positions.pinion[1], 0]}
        rotation={[0, 0, phasePinion]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={finish.movementColor}
          metalness={MATERIAL_VALUES.gold.metalness}
          roughness={MATERIAL_VALUES.gold.roughness}
          envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
          roughnessMap={brushed.roughnessMap}
          bumpMap={brushed.bumpMap}
          bumpScale={0.012}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* 48T Mainspring Barrel Wheel */}
      <mesh
        ref={barrelRef}
        geometry={geometries.barrelGeo}
        position={[positions.barrel[0], positions.barrel[1], 0]}
        rotation={[0, 0, phaseBarrel]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={finish.movementColor}
          metalness={MATERIAL_VALUES.gold.metalness}
          roughness={MATERIAL_VALUES.gold.roughness}
          envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
          roughnessMap={brushed.roughnessMap}
          bumpMap={brushed.bumpMap}
          bumpScale={0.012}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Barrel ratchet drum seated behind teeth */}
      <mesh
        position={[positions.barrel[0], positions.barrel[1], -0.065]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow={castShadow}
      >
        <cylinderGeometry args={[0.42, 0.42, 0.05, 36]} />
        <meshStandardMaterial
          color={finish.bridgeColor}
          metalness={0.92}
          roughness={0.36}
          envMapIntensity={0.85}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* 20T Planetary Wheel 1 (driven by center pinion) */}
      <mesh
        ref={planetary1Ref}
        geometry={geometries.planetaryGeo}
        position={[positions.planetary1[0], positions.planetary1[1], 0]}
        rotation={[0, 0, phasePlan1]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={finish.movementColor}
          metalness={MATERIAL_VALUES.gold.metalness}
          roughness={MATERIAL_VALUES.gold.roughness}
          envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
          roughnessMap={brushed.roughnessMap}
          bumpMap={brushed.bumpMap}
          bumpScale={0.012}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* 20T Planetary Wheel 2 (driven by barrel) */}
      <mesh
        ref={planetary2Ref}
        geometry={geometries.planetaryGeo}
        position={[positions.planetary2[0], positions.planetary2[1], 0]}
        rotation={[0, 0, phasePlan2]}
        castShadow={castShadow}
        receiveShadow={castShadow}
      >
        <meshStandardMaterial
          color={finish.movementColor}
          metalness={MATERIAL_VALUES.gold.metalness}
          roughness={MATERIAL_VALUES.gold.roughness}
          envMapIntensity={MATERIAL_VALUES.gold.envMapIntensity}
          roughnessMap={brushed.roughnessMap}
          bumpMap={brushed.bumpMap}
          bumpScale={0.012}
          clippingPlanes={clippingPlanes}
          {...solidMat}
        />
      </mesh>

      {/* Steel arbors and synthetic ruby jewel bearings at every wheel axle */}
      {pivots.map((pivot, idx) => (
        <group key={idx} position={[pivot.pos[0], pivot.pos[1], 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={castShadow}>
            <cylinderGeometry args={[pivot.arborR, pivot.arborR, 0.13, 20]} />
            <meshStandardMaterial
              color={MATERIAL_VALUES.steel.color}
              metalness={MATERIAL_VALUES.steel.metalness}
              roughness={MATERIAL_VALUES.steel.roughness}
              envMapIntensity={MATERIAL_VALUES.steel.envMapIntensity}
              clippingPlanes={clippingPlanes}
              {...solidMat}
            />
          </mesh>
          <mesh position={[0, 0, 0.068]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[pivot.rubyR, pivot.rubyR, 0.02, 20]} />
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
      ))}
    </group>
  );
}
