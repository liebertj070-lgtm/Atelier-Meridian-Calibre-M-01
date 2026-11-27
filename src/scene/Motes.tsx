import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../config/movement';
import { stage } from '../state/stage';
import { createSoftParticleTexture } from '../utils/proceduralTextures';
import { prefersReducedMotion } from '../utils/scrollEngine';

interface MotesProps {
  count: number;
}

export function Motes({ count }: MotesProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const swirlRef = useRef({ x: 0, y: 0 });

  const spriteTex = useMemo(() => createSoftParticleTexture(128), []);

  const { geometry, basePositions, phases } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const base = new Float32Array(count * 3);
    const ph = new Float32Array(count);

    // Deterministic LCG so mote field is reproducible across mounts
    let seed = 7919;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const x = (rand() - 0.5) * 16.5;
      const y = (rand() - 0.5) * 9.5;
      const z = -8.5 + rand() * 12.0;

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;

      base[i3] = x;
      base[i3 + 1] = y;
      base[i3 + 2] = z;

      ph[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geometry: geo, basePositions: base, phases: ph };
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(({ clock }, delta) => {
    const pts = pointsRef.current;
    if (!pts || prefersReducedMotion()) return;

    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    swirlRef.current.x = THREE.MathUtils.damp(
      swirlRef.current.x,
      stage.pointerNdcX * 0.45,
      3.5,
      dt,
    );
    swirlRef.current.y = THREE.MathUtils.damp(
      swirlRef.current.y,
      stage.pointerNdcY * 0.32,
      3.5,
      dt,
    );

    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const sx = swirlRef.current.x;
    const sy = swirlRef.current.y;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const phase = phases[i];
      const bx = basePositions[i3];
      const by = basePositions[i3 + 1];
      const bz = basePositions[i3 + 2];

      const depthFactor = 0.5 + ((bz + 8.5) / 12.0) * 0.7;
      arr[i3] = bx + Math.sin(t * 0.24 + phase) * 0.22 + sx * depthFactor;
      arr[i3 + 1] =
        by + Math.cos(t * 0.2 + phase * 1.3) * 0.26 + sy * depthFactor;
      arr[i3 + 2] = bz + Math.sin(t * 0.16 + phase * 0.7) * 0.18;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        map={spriteTex}
        color={PALETTE.champagne}
        size={0.12}
        sizeAttenuation
        transparent
        opacity={0.44}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
