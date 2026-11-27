import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { PALETTE } from '../config/movement';
import { stage } from '../state/stage';
import { createGoldAuraTexture } from '../utils/proceduralTextures';
import type { TierConfig } from '../utils/quality';
import { prefersReducedMotion } from '../utils/scrollEngine';

interface StudioProps {
  tierConfig: TierConfig;
}

const GRADIENT_STOPS = [
  {
    bg: new THREE.Color('#100c08'),
    aura1: new THREE.Color('#cfa56b'),
    aura2: new THREE.Color('#8a622e'),
    light: new THREE.Color('#cfa56b'),
  },
  {
    bg: new THREE.Color('#090a0e'),
    aura1: new THREE.Color('#5c6478'),
    aura2: new THREE.Color('#2d3240'),
    light: new THREE.Color('#9ca6bf'),
  },
  {
    bg: new THREE.Color('#120a0f'),
    aura1: new THREE.Color('#d98ea4'),
    aura2: new THREE.Color('#8c4d65'),
    light: new THREE.Color('#e09aad'),
  },
  {
    bg: new THREE.Color('#09090b'),
    aura1: new THREE.Color('#b98a4a'),
    aura2: new THREE.Color('#4a4e5c'),
    light: new THREE.Color('#cfa56b'),
  },
] as const;

const CYCLE_SECONDS = 28;
const _tmpBg = new THREE.Color();
const _tmpAura1 = new THREE.Color();
const _tmpAura2 = new THREE.Color();
const _tmpLight = new THREE.Color();

export function Studio({ tierConfig }: StudioProps) {
  const pulseLightRef = useRef<THREE.PointLight>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);
  const aura1MeshRef = useRef<THREE.Mesh>(null);
  const aura2MeshRef = useRef<THREE.Mesh>(null);
  const aura1MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const aura2MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const auraTex = useMemo(() => createGoldAuraTexture(256), []);

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    const reduced = prefersReducedMotion();

    // Smooth metallic background gradient cycle: Gold -> Black Metallic -> Metallic Pink -> Obsidian
    const norm = reduced ? 0 : ((elapsed % CYCLE_SECONDS) / CYCLE_SECONDS) * GRADIENT_STOPS.length;
    const i0 = Math.floor(norm) % GRADIENT_STOPS.length;
    const i1 = (i0 + 1) % GRADIENT_STOPS.length;
    const rawT = norm - Math.floor(norm);
    // Smooth cosine easing so each metallic hue lingers calmly before transitioning
    const blend = 0.5 - 0.5 * Math.cos(rawT * Math.PI);

    const s0 = GRADIENT_STOPS[i0];
    const s1 = GRADIENT_STOPS[i1];

    _tmpBg.lerpColors(s0.bg, s1.bg, blend);
    _tmpAura1.lerpColors(s0.aura1, s1.aura1, blend);
    _tmpAura2.lerpColors(s0.aura2, s1.aura2, blend);
    _tmpLight.lerpColors(s0.light, s1.light, blend);

    if (bgColorRef.current) {
      bgColorRef.current.copy(_tmpBg);
    }
    if (fogRef.current) {
      fogRef.current.color.copy(_tmpBg);
    }
    if (aura1MatRef.current) {
      aura1MatRef.current.color.copy(_tmpAura1);
    }
    if (aura2MatRef.current) {
      aura2MatRef.current.color.copy(_tmpAura2);
    }

    if (!reduced) {
      if (aura1MeshRef.current) {
        aura1MeshRef.current.position.x = Math.sin(elapsed * 0.14) * 0.75;
        aura1MeshRef.current.position.y = 0.35 + Math.cos(elapsed * 0.11) * 0.45;
      }
      if (aura2MeshRef.current) {
        aura2MeshRef.current.position.x = -2.4 + Math.cos(elapsed * 0.12) * 0.85;
        aura2MeshRef.current.position.y = -0.9 + Math.sin(elapsed * 0.15) * 0.5;
      }
    }

    if (pulseLightRef.current) {
      // Harmonic sine modulation: ±12% intensity, period ≈ 7 s (§5.7) + crystal glint pulse
      const omega = (Math.PI * 2) / 7;
      const mod = 1 + 0.12 * Math.sin(elapsed * omega);
      pulseLightRef.current.intensity = 3.6 * mod + stage.crystalPulse * 2.4;
      pulseLightRef.current.color.copy(_tmpLight);
    }
  });

  const shadowMapSize = tierConfig.shadowMapSize || 512;

  return (
    <>
      <color ref={bgColorRef} attach="background" args={[PALETTE.obsidian]} />
      <fog ref={fogRef} attach="fog" args={[PALETTE.obsidian, 12, 30]} />

      {/* Studio environment capped at 0.9 intensity so gold and titanium keep tonal range */}
      <Environment
        resolution={tierConfig.envResolution}
        frames={1}
        environmentIntensity={0.9}
      >
        {/* Overhead warm softbox */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#fff2dc"
          scale={[8, 4, 1]}
          position={[0, 5.5, 1.5]}
          rotation={[Math.PI / 2.2, 0, 0]}
        />
        {/* Cool left rim strip */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#a8c9f0"
          scale={[1.4, 7, 1]}
          position={[-5.2, 1.2, -2.5]}
          rotation={[0, Math.PI / 2.6, 0]}
        />
        {/* Champagne circle fill */}
        <Lightformer
          form="circle"
          intensity={1.6}
          color="#cfa56b"
          scale={[3.2, 3.2, 1]}
          position={[4.2, -0.4, 3.5]}
          rotation={[0, -Math.PI / 3, 0]}
        />
        {/* Warm floor ring */}
        <Lightformer
          form="ring"
          intensity={0.95}
          color="#6e5231"
          scale={[7, 7, 1]}
          position={[0, -4.5, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Warm/cool hemisphere fill */}
      <hemisphereLight args={['#a9c2e2', '#2d2217', 0.25]} />

      {/* Key directional light with tight frustum around the 41 mm case */}
      <directionalLight
        position={[3.6, 4.6, 4.4]}
        intensity={2.2}
        color="#fff1dc"
        castShadow={tierConfig.shadows}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-3.2}
        shadow-camera-right={3.2}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-3.2}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
      />

      {/* Cool rear-left rim spotlight */}
      <spotLight
        position={[-4.5, 2.8, -4.0]}
        intensity={20}
        color="#9dc0eb"
        angle={0.55}
        penumbra={0.85}
        decay={2}
      />

      {/* Dynamic metallic accent point light */}
      <pointLight
        ref={pulseLightRef}
        position={[1.8, -0.6, 2.6]}
        intensity={3.6}
        color="#cfa56b"
        decay={2}
      />

      {/* Two subtle cycling metallic radial aura backdrop planes */}
      <mesh ref={aura1MeshRef} position={[0, 0.35, -8.8]} renderOrder={-2}>
        <planeGeometry args={[18, 18]} />
        <meshBasicMaterial
          ref={aura1MatRef}
          map={auraTex}
          color="#cfa56b"
          transparent
          opacity={0.44}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>
      <mesh ref={aura2MeshRef} position={[-2.4, -0.9, -10.8]} renderOrder={-3}>
        <planeGeometry args={[15, 15]} />
        <meshBasicMaterial
          ref={aura2MatRef}
          map={auraTex}
          color="#8a622e"
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>

      {/* Contact grounding on plinth plane (Studio and Balanced only) */}
      {tierConfig.contactShadows && (
        <ContactShadows
          position={[0, -2.3, 0]}
          opacity={0.45}
          scale={9}
          blur={2.2}
          far={4}
          resolution={tierConfig.tier === 'studio' ? 512 : 256}
          frames={1}
        />
      )}
    </>
  );
}
