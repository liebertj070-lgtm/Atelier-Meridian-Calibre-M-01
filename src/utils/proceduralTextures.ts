import * as THREE from 'three';

let cachedSoftwareWebGL: boolean | null = null;
let cachedBrushedTextures: {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null = null;
let cachedPerlageTexture: THREE.CanvasTexture | null = null;
let cachedSoftParticleTexture: THREE.CanvasTexture | null = null;
let cachedGoldAuraTexture: THREE.CanvasTexture | null = null;

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, softpipe, Basic Render)
 * via WebGL2 debug renderer string and immediately releases the probe context.
 */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareWebGL !== null) {
    return cachedSoftwareWebGL;
  }
  if (typeof document === 'undefined') {
    cachedSoftwareWebGL = false;
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      cachedSoftwareWebGL = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareWebGL = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareWebGL;
  } catch {
    cachedSoftwareWebGL = false;
    return false;
  }
}

/**
 * Generates paired linear brushed-metal roughness and bump maps (NoColorSpace).
 * Capped at 512px to stay well inside §10 texture budgets.
 */
export function createBrushedMetalTexture(size = 512): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedBrushedTextures) {
    return cachedBrushedTextures;
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base neutral midtones
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random streaks for reproducible brushing
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const cx = size / 2;
  const cy = size / 2;

  // Circular satin brush grooves
  for (let i = 0; i < 650; i++) {
    const radius = 10 + rand() * (size * 0.49);
    const startAngle = rand() * Math.PI * 2;
    const span = 0.25 + rand() * 1.4;
    const vRough = Math.floor(110 + rand() * 85);
    const vBump = Math.floor(96 + rand() * 64);

    rCtx.strokeStyle = `rgba(${vRough},${vRough},${vRough},${0.16 + rand() * 0.22})`;
    rCtx.lineWidth = 0.6 + rand() * 1.1;
    rCtx.beginPath();
    rCtx.arc(cx, cy, radius, startAngle, startAngle + span);
    rCtx.stroke();

    bCtx.strokeStyle = `rgba(${vBump},${vBump},${vBump},${0.18 + rand() * 0.24})`;
    bCtx.lineWidth = 0.6 + rand() * 1.0;
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius, startAngle, startAngle + span);
    bCtx.stroke();
  }

  // Fine linear micro-grain overlay
  for (let y = 0; y < size; y += 2) {
    const lum = Math.floor(124 + rand() * 26);
    bCtx.fillStyle = `rgba(${lum},${lum},${lum},0.12)`;
    bCtx.fillRect(0, y, size, 1);
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  cachedBrushedTextures = { roughnessMap, bumpMap };
  return cachedBrushedTextures;
}

/**
 * Generates subtle horological perlage (engine-turning) bump map for bridges & mainplate.
 */
export function createPerlageTexture(size = 512): THREE.CanvasTexture {
  if (cachedPerlageTexture) {
    return cachedPerlageTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const step = 28;
  const r = 18;
  for (let row = -1; row <= size / step + 1; row++) {
    for (let col = -1; col <= size / step + 1; col++) {
      const x = col * step + (row % 2 === 0 ? 0 : step * 0.5);
      const y = row * (step * 0.72);
      for (let ring = 2; ring <= r; ring += 4) {
        ctx.strokeStyle = ring % 8 === 2 ? 'rgba(175,175,175,0.22)' : 'rgba(90,90,90,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, ring, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  cachedPerlageTexture = tex;
  return tex;
}

/**
 * Generates soft radial particle sprite texture for gold dust motes.
 */
export function createSoftParticleTexture(size = 128): THREE.CanvasTexture {
  if (cachedSoftParticleTexture) {
    return cachedSoftParticleTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 248, 232, 1.0)');
  grad.addColorStop(0.28, 'rgba(235, 198, 138, 0.72)');
  grad.addColorStop(0.65, 'rgba(207, 165, 107, 0.18)');
  grad.addColorStop(1.0, 'rgba(207, 165, 107, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSoftParticleTexture = tex;
  return tex;
}

/**
 * Generates neutral radial aura texture tinted dynamically by Studio across metallic hues.
 */
export function createGoldAuraTexture(size = 256): THREE.CanvasTexture {
  if (cachedGoldAuraTexture) {
    return cachedGoldAuraTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.36)');
  grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.76, 'rgba(255, 255, 255, 0.03)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedGoldAuraTexture = tex;
  return tex;
}

let cachedLeatherBumpTexture: THREE.CanvasTexture | null = null;

/**
 * Generates fine procedural leather/weave grain bump texture (NoColorSpace) for the strap.
 */
export function createLeatherGrainBumpTexture(size = 256): THREE.CanvasTexture {
  if (cachedLeatherBumpTexture) {
    return cachedLeatherBumpTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 9173;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 2.6;
    const lum = Math.floor(96 + rand() * 68);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.35)`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.needsUpdate = true;
  cachedLeatherBumpTexture = tex;
  return tex;
}
