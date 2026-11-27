import * as THREE from 'three';
import type { GearDetailLevel } from '../../utils/quality';

export interface GearGeometryOptions {
  toothCount: number;
  module: number;
  thickness: number;
  spokes?: number;
  boreRadius?: number;
  hubRadius?: number;
  rimThickness?: number;
  phaseOffset?: number;
  bevel?: boolean;
  detail?: GearDetailLevel;
}

/**
 * Builds an involute-profiled horological gear wheel with spoke cutouts.
 * Centered on Z = 0. All meshing gears share a common module so pitch radii
 * equal (module * toothCount) / 2 and center distances equal module * (N1 + N2) / 2.
 */
export function createGearGeometry({
  toothCount,
  module,
  thickness,
  spokes = 5,
  boreRadius = 0.08,
  hubRadius = 0.22,
  rimThickness = 0.14,
  phaseOffset = 0,
  bevel = true,
  detail = 'medium',
}: GearGeometryOptions): THREE.BufferGeometry {
  const pitchRadius = (module * toothCount) / 2;
  const addendum = 0.85 * module;
  const dedendum = 1.05 * module;
  const outerRadius = pitchRadius + addendum;
  const rootRadius = Math.max(0.08, pitchRadius - dedendum);

  const pitchAngle = (Math.PI * 2) / toothCount;
  const halfRoot = pitchAngle * 0.29;
  const halfPitch = pitchAngle * 0.235;
  const halfTip = pitchAngle * 0.145;

  const shape = new THREE.Shape();

  for (let i = 0; i < toothCount; i++) {
    const center = i * pitchAngle + phaseOffset;

    const a0 = center - halfRoot;
    const a1 = center - halfPitch;
    const a2 = center - halfTip;
    const a3 = center + halfTip;
    const a4 = center + halfPitch;
    const a5 = center + halfRoot;
    const aNextRoot = (i + 1) * pitchAngle + phaseOffset - halfRoot;

    const p0x = Math.cos(a0) * rootRadius;
    const p0y = Math.sin(a0) * rootRadius;

    if (i === 0) {
      shape.moveTo(p0x, p0y);
    } else {
      shape.lineTo(p0x, p0y);
    }

    // Left involute flank
    shape.lineTo(Math.cos(a1) * pitchRadius, Math.sin(a1) * pitchRadius);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    // Tooth tip land
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    // Right involute flank
    shape.lineTo(Math.cos(a4) * pitchRadius, Math.sin(a4) * pitchRadius);
    shape.lineTo(Math.cos(a5) * rootRadius, Math.sin(a5) * rootRadius);
    // Root valley arc segment
    shape.lineTo(Math.cos(aNextRoot) * rootRadius, Math.sin(aNextRoot) * rootRadius);
  }
  shape.closePath();

  // Center arbor bore hole
  if (boreRadius > 0.01) {
    const bore = new THREE.Path();
    bore.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(bore);
  }

  // Skeletonized spoke cutouts when wheel is large enough
  const innerRimRadius = rootRadius - rimThickness;
  if (spokes >= 3 && innerRimRadius > hubRadius + 0.08) {
    const spokeSpan = (Math.PI * 2) / spokes;
    const armHalfAngle = Math.min(0.16, Math.max(0.08, 0.14 / Math.sqrt(rootRadius)));
    const arcSegments = detail === 'high' ? 12 : detail === 'medium' ? 8 : 5;

    for (let s = 0; s < spokes; s++) {
      const startA = s * spokeSpan + armHalfAngle;
      const endA = (s + 1) * spokeSpan - armHalfAngle;
      if (endA <= startA + 0.08) continue;

      const hole = new THREE.Path();
      // Trace clockwise (opposite of CCW outer shape)
      hole.moveTo(Math.cos(startA) * hubRadius, Math.sin(startA) * hubRadius);
      hole.lineTo(Math.cos(startA) * innerRimRadius, Math.sin(startA) * innerRimRadius);
      for (let k = 1; k <= arcSegments; k++) {
        const t = k / arcSegments;
        const a = startA + (endA - startA) * t;
        hole.lineTo(Math.cos(a) * innerRimRadius, Math.sin(a) * innerRimRadius);
      }
      hole.lineTo(Math.cos(endA) * hubRadius, Math.sin(endA) * hubRadius);
      for (let k = 1; k <= arcSegments; k++) {
        const t = k / arcSegments;
        const a = endA - (endA - startA) * t;
        hole.lineTo(Math.cos(a) * hubRadius, Math.sin(a) * hubRadius);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const bevelThickness = bevel ? Math.min(0.014, thickness * 0.18) : 0;
  const bevelSize = bevel ? Math.min(0.01, module * 0.22) : 0;
  const bevelSegments = detail === 'high' ? 3 : detail === 'medium' ? 2 : 1;
  const curveSegments = detail === 'high' ? 16 : detail === 'medium' ? 10 : 6;

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, thickness - bevelThickness * 2),
    bevelEnabled: bevel,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });

  // Center extrusion along Z = 0
  geometry.computeBoundingBox();
  if (geometry.boundingBox) {
    const centerZ = (geometry.boundingBox.min.z + geometry.boundingBox.max.z) / 2;
    geometry.translate(0, 0, -centerZ);
  }
  geometry.computeVertexNormals();

  return geometry;
}
