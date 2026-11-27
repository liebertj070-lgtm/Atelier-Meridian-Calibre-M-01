import * as THREE from 'three';
import type { GearDetailLevel } from '../../utils/quality';

export interface HairspringOptions {
  turns?: number;
  innerRadius?: number;
  outerRadius?: number;
  wireRadius?: number;
  detail?: GearDetailLevel;
}

/**
 * Generates an Archimedean spiral hairspring via TubeGeometry.
 * r(theta) = innerRadius + ((outerRadius - innerRadius) / maxTheta) * theta
 */
export function createHairspringGeometry({
  turns = 6,
  innerRadius = 0.036,
  outerRadius = 0.21,
  wireRadius = 0.0045,
  detail = 'medium',
}: HairspringOptions = {}): THREE.TubeGeometry {
  const maxTheta = turns * Math.PI * 2;
  const sampleCount = detail === 'high' ? 180 : detail === 'medium' ? 120 : 72;
  const tubularSegments = sampleCount;
  const radialSegments = detail === 'high' ? 6 : 4;

  const points: THREE.Vector3[] = [];
  const span = outerRadius - innerRadius;

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const theta = t * maxTheta;
    const r = innerRadius + span * t;
    points.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, 0));
  }

  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, wireRadius, radialSegments, false);
  geometry.computeVertexNormals();
  return geometry;
}
