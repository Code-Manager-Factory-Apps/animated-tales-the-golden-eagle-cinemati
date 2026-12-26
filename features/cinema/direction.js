import * as T from '../../shared/three.module.js';
import { CAM } from '../../shared/constants.js';

const HOUR_PRESETS = {
  dusk: {
    keyColor: 0xffb17a,
    keyIntensity: 2.1,
    keyPos: [-8, 7, 6],
    rimColor: 0xff934f,
    rimIntensity: 1.9,
    rimPos: [4.5, 4.2, -5.5],
    skyColor: 0x4f6484,
    groundColor: 0x222630,
    hemiIntensity: 0.72,
    bounceColor: 0x6280a8,
    bounceIntensity: 0.52,
    exposure: 1.06,
  },
  sundown: {
    keyColor: 0xff965a,
    keyIntensity: 2.25,
    keyPos: [-10, 5.5, 5],
    rimColor: 0xffb066,
    rimIntensity: 1.85,
    rimPos: [5, 3.6, -5],
    skyColor: 0x5c6882,
    groundColor: 0x2b2320,
    hemiIntensity: 0.68,
    bounceColor: 0x647a9c,
    bounceIntensity: 0.45,
    exposure: 1.05,
  },
  midnight: {
    keyColor: 0x8fb4e8,
    keyIntensity: 1.25,
    keyPos: [6, 9, 5],
    rimColor: 0xff9a44,
    rimIntensity: 1.65,
    rimPos: [-4, 3.4, -5],
    skyColor: 0x23344d,
    groundColor: 0x10151d,
    hemiIntensity: 0.55,
    bounceColor: 0x4e74a6,
    bounceIntensity: 0.55,
    exposure: 1.0,
  },
  daybreak: {
    keyColor: 0xffd2a6,
    keyIntensity: 2.35,
    keyPos: [10, 6.5, 5],
    rimColor: 0xffe0b2,
    rimIntensity: 1.45,
    rimPos: [-5, 4, -5.5],
    skyColor: 0x7b93b0,
    groundColor: 0x35322e,
    hemiIntensity: 0.8,
    bounceColor: 0x7a96bd,
    bounceIntensity: 0.5,
    exposure: 1.08,
  },
  'high summer': {
    keyColor: 0xfff1d6,
    keyIntensity: 2.8,
    keyPos: [7, 13, 6],
    rimColor: 0xffd089,
    rimIntensity: 1.35,
    rimPos: [-5, 5, -6],
    skyColor: 0x9bb8d9,
    groundColor: 0x4a3d2f,
    hemiIntensity: 0.92,
    bounceColor: 0x84a3c7,
    bounceIntensity: 0.48,
    exposure: 1.1,
  },
  'autumn noon': {
    keyColor: 0xffe4bd,
    keyIntensity: 2.5,
    keyPos: [8, 11, 6],
    rimColor: 0xffb870,
    rimIntensity: 1.5,
    rimPos: [-4.5, 4.5, -5.5],
    skyColor: 0x8ca2ba,
    groundColor: 0x3d332b,
    hemiIntensity: 0.84,
    bounceColor: 0x7c95b3,
    bounceIntensity: 0.5,
    exposure: 1.08,
  },
  morning: {
    keyColor: 0xffe6c4,
    keyIntensity: 2.45,
    keyPos: [9, 8.5, 6],
    rimColor: 0xffc684,
    rimIntensity: 1.45,
    rimPos: [-5, 4.2, -5.5],
    skyColor: 0x8ea7c4,
    groundColor: 0x3a342e,
    hemiIntensity: 0.85,
    bounceColor: 0x7b98ba,
    bounceIntensity: 0.48,
    exposure: 1.08,
  },
  'winter night': {
    keyColor: 0x9ec0eb,
    keyIntensity: 1.3,
    keyPos: [5, 8.5, 5],
    rimColor: 0xffa04d,
    rimIntensity: 1.7,
    rimPos: [-4, 3.2, -5],
    skyColor: 0x2a3b54,
    groundColor: 0x161b24,
    hemiIntensity: 0.58,
    bounceColor: 0x5c80ad,
    bounceIntensity: 0.56,
    exposure: 1.02,
  },
  'spring morning': {
    keyColor: 0xffebd0,
    keyIntensity: 2.5,
    keyPos: [9, 9.5, 6],
    rimColor: 0xffcc88,
    rimIntensity: 1.4,
    rimPos: [-5, 4.5, -5.5],
    skyColor: 0x92adc9,
    groundColor: 0x3b3830,
    hemiIntensity: 0.86,
    bounceColor: 0x7f9ec2,
    bounceIntensity: 0.48,
    exposure: 1.08,
  },
  'winter dusk': {
    keyColor: 0xe6a88a,
    keyIntensity: 1.75,
    keyPos: [-9, 5.5, 5],
    rimColor: 0xff9852,
    rimIntensity: 1.85,
    rimPos: [4.5, 3.8, -5.5],
    skyColor: 0x455873,
    groundColor: 0x20242c,
    hemiIntensity: 0.66,
    bounceColor: 0x617ea6,
    bounceIntensity: 0.55,
    exposure: 1.04,
  },
  'overcast morning': {
    keyColor: 0xd9e4f0,
    keyIntensity: 1.85,
    keyPos: [6, 11, 5],
    rimColor: 0xffcfa0,
    rimIntensity: 1.35,
    rimPos: [-4.5, 4.5, -5],
    skyColor: 0x7f92a8,
    groundColor: 0x333538,
    hemiIntensity: 0.9,
    bounceColor: 0x7b92ad,
    bounceIntensity: 0.58,
    exposure: 1.05,
  },
  'smoke-grey noon': {
    keyColor: 0xd4c6b8,
    keyIntensity: 1.9,
    keyPos: [7, 10, 5],
    rimColor: 0xff944d,
    rimIntensity: 1.8,
    rimPos: [-4.5, 4.2, -5.5],
    skyColor: 0x6a727d,
    groundColor: 0x2e2925,
    hemiIntensity: 0.78,
    bounceColor: 0x6f8299,
    bounceIntensity: 0.52,
    exposure: 1.04,
  },
  'late afternoon': {
    keyColor: 0xffbe80,
    keyIntensity: 2.4,
    keyPos: [-9, 6.5, 5.5],
    rimColor: 0xffd28e,
    rimIntensity: 1.65,
    rimPos: [5, 4.2, -5.5],
    skyColor: 0x7385a3,
    groundColor: 0x362c24,
    hemiIntensity: 0.78,
    bounceColor: 0x718bb0,
    bounceIntensity: 0.5,
    exposure: 1.08,
  },
  'pre-dawn': {
    keyColor: 0x9ab8e0,
    keyIntensity: 1.45,
    keyPos: [7, 7, 5],
    rimColor: 0xffaa66,
    rimIntensity: 1.65,
    rimPos: [-4.5, 3.8, -5.5],
    skyColor: 0x334766,
    groundColor: 0x1a2029,
    hemiIntensity: 0.65,
    bounceColor: 0x5c7ca6,
    bounceIntensity: 0.58,
    exposure: 1.03,
  },
  'grey dawn': {
    keyColor: 0xc9d7e6,
    keyIntensity: 1.8,
    keyPos: [8, 8, 5],
    rimColor: 0xffbe85,
    rimIntensity: 1.5,
    rimPos: [-4.5, 4, -5.5],
    skyColor: 0x6b7f96,
    groundColor: 0x2a2d33,
    hemiIntensity: 0.82,
    bounceColor: 0x738aa8,
    bounceIntensity: 0.54,
    exposure: 1.05,
  },
  evening: {
    keyColor: 0xffad70,
    keyIntensity: 2.0,
    keyPos: [-8, 6, 6],
    rimColor: 0xff9b54,
    rimIntensity: 1.75,
    rimPos: [4.5, 4, -5],
    skyColor: 0x4c5f7d,
    groundColor: 0x26211e,
    hemiIntensity: 0.7,
    bounceColor: 0x6680a6,
    bounceIntensity: 0.5,
    exposure: 1.05,
  },
  'golden hour': {
    keyColor: 0xffc67d,
    keyIntensity: 2.65,
    keyPos: [-10, 5.8, 5.5],
    rimColor: 0xffe099,
    rimIntensity: 1.9,
    rimPos: [5, 4.4, -5.5],
    skyColor: 0x7d8ba8,
    groundColor: 0x3d3024,
    hemiIntensity: 0.84,
    bounceColor: 0x7692b8,
    bounceIntensity: 0.48,
    exposure: 1.12,
  },
};

const HERO_LIGHTING = {
  keyColor: 0xc2d5ed,
  keyIntensity: 1.75,
  keyPos: [-4.8, 5.4, 4.6],
  rimColor: 0xff9c4a,
  rimIntensity: 2.6,
  rimPos: [3.2, 3.4, -4.2],
  skyColor: 0x3f5675,
  groundColor: 0x1a2029,
  hemiIntensity: 0.72,
  bounceColor: 0x5c80ad,
  bounceIntensity: 0.68,
  exposure: 1.08,
};

/**
 * Create the reusable cinematic lighting rig (sun key with shadows, warm rim,
 * hemisphere ambient, and cool atmospheric bounce).
 */
export function createLightingRig() {
  const group = new T.Group();
  group.name = 'cinema-lighting-rig';

  const key = new T.DirectionalLight(0xffe6c4, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 42;
  key.shadow.camera.left = -13;
  key.shadow.camera.right = 13;
  key.shadow.camera.top = 13;
  key.shadow.camera.bottom = -6;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.target.position.set(0, 1.0, -1.5);

  const rim = new T.DirectionalLight(0xff9c4a, 1.8);
  rim.target.position.set(0, 1.4, 0);

  const hemi = new T.HemisphereLight(0x6b82a3, 0x262930, 0.75);

  const bounce = new T.DirectionalLight(0x6280a8, 0.5);
  bounce.position.set(5, -1.5, 4);
  bounce.target.position.set(0, 1.4, 0);

  group.add(key, key.target, rim, rim.target, hemi, bounce, bounce.target);

  return { group, key, rim, hemi, bounce };
}

/**
 * Configure lighting rig and tone-mapping exposure for a chapter shot or hero portrait.
 */
export function applyLighting(rig, shot, hero, renderer) {
  const base = hero
    ? HERO_LIGHTING
    : HOUR_PRESETS[shot?.hour] || HOUR_PRESETS.dusk;

  const isRainOrStorm = hero || shot?.weather === 'rain' || shot?.weather === 'battle';
  const keyMult = !hero && shot?.weather === 'rain' ? 0.85 : 1.0;
  const rimMult = !hero && shot?.weather === 'battle' ? 1.18 : 1.0;

  rig.key.color.setHex(base.keyColor);
  rig.key.intensity = base.keyIntensity * keyMult;
  rig.key.position.set(base.keyPos[0], base.keyPos[1], base.keyPos[2]);

  rig.rim.color.setHex(base.rimColor);
  rig.rim.intensity = base.rimIntensity * rimMult;
  rig.rim.position.set(base.rimPos[0], base.rimPos[1], base.rimPos[2]);

  rig.hemi.color.setHex(base.skyColor);
  rig.hemi.groundColor.setHex(base.groundColor);
  rig.hemi.intensity = base.hemiIntensity;

  rig.bounce.color.setHex(base.bounceColor);
  rig.bounce.intensity = base.bounceIntensity * (isRainOrStorm ? 1.12 : 1.0);

  if (renderer) {
    renderer.toneMappingExposure = base.exposure;
  }
}

/**
 * Update shadow map quality on the key light.
 */
export function setShadowQuality(rig, tier) {
  if (tier <= 0) {
    rig.key.castShadow = false;
    return;
  }
  rig.key.castShadow = true;
  const size = tier >= 2 ? 2048 : 1024;
  if (rig.key.shadow.mapSize.x !== size) {
    rig.key.shadow.mapSize.set(size, size);
    if (rig.key.shadow.map) {
      rig.key.shadow.map.dispose();
      rig.key.shadow.map = null;
    }
  }
}

function smoothstep01(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

/**
 * Compute per-chapter deterministic camera choreography + continuous subtle drift,
 * or bespoke rain-lit eagle & officer hub portrait framing.
 */
export function directCamera(camera, shot, hero, t, width, height) {
  const aspect = width > 0 && height > 0 ? width / height : 16 / 9;
  const isDesktop = width >= 960;

  if (hero) {
    // Bespoke rain-lit eagle and officer hub portrait
    const basePos = [0.46, 1.62, 2.15];
    const baseTarget = [0.05, 1.48, 0.0];

    const intro = smoothstep01(t / 7.5);
    const orbit = Math.sin(t * 0.22) * 0.09;
    const breatheY = Math.sin(t * 0.55) * 0.014;
    const breatheX = Math.cos(t * 0.37) * 0.018;
    const pushZ = -0.14 * intro + Math.sin(t * 0.28) * 0.025;

    camera.position.set(
      basePos[0] + orbit + breatheX,
      basePos[1] + breatheY,
      basePos[2] + pushZ
    );
    camera.lookAt(
      baseTarget[0] + breatheX * 0.35,
      baseTarget[1] + breatheY * 0.4,
      baseTarget[2]
    );

    const targetFov = 34.5 + Math.sin(t * 0.21) * 0.3;
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
    }

    if (width > 0 && height > 0) {
      if (isDesktop) {
        // Shift subject right so left side remains clear for hub title & card
        camera.setViewOffset(width, height, -Math.round(width * 0.21), 0, width, height);
      } else {
        // Portrait mobile: keep centered horizontally, nudge subject slightly up for text below face
        camera.setViewOffset(width, height, 0, Math.round(height * 0.06), width, height);
      }
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    return;
  }

  // In-game chapter shot: clear any hub view offset
  camera.clearViewOffset();

  const preset = CAM[shot?.camera] || CAM.oath;
  const idx = shot?.i ?? 0;
  const sign = idx % 2 === 0 ? 1 : -1;
  const phase = (idx * 1.37) % (Math.PI * 2);

  // Timed chapter-specific tracking move over first ~12s, settling into continuous drift
  const trackDuration = 12.0;
  const u = smoothstep01(t / trackDuration);

  let dx = 0;
  let dy = 0;
  let dz = 0;
  let tx = 0;
  let ty = 0;
  let tz = 0;
  let fovOffset = 0;

  switch (shot?.camera) {
    case 'oath': {
      // Dignified push-in + slight pedestal rise toward officer & eagle
      dx = sign * (0.28 * (1 - u) - 0.14 * u);
      dy = -0.06 * (1 - u) + 0.05 * u;
      dz = 0.65 * (1 - u) - 0.35 * u;
      ty = 0.04 * u;
      fovOffset = -0.8 * u;
      break;
    }
    case 'face': {
      // Intimate slow arc across the officer's face
      const arc = sign * (u - 0.5) * 0.24;
      dx = arc;
      dy = 0.02 * Math.sin(u * Math.PI);
      dz = 0.16 * (1 - u) - 0.1 * u;
      tx = sign * 0.02 * u;
      fovOffset = -1.2 * u;
      break;
    }
    case 'field': {
      // Sweeping wide tactical track & crane descent
      dx = sign * (-1.1 * (1 - u) + 0.9 * u);
      dy = 0.55 * (1 - u) - 0.18 * u;
      dz = 0.8 * (1 - u) - 0.55 * u;
      tx = sign * 0.35 * u;
      tz = -0.3 * u;
      break;
    }
    case 'river': {
      // Low gliding lateral track along the water & mist
      dx = sign * (0.95 * (1 - u) - 0.75 * u);
      dy = -0.15 * (1 - u) + 0.1 * u;
      dz = 0.5 * (1 - u) - 0.3 * u;
      tx = sign * -0.25 * u;
      break;
    }
    case 'tent': {
      // Slow intimate arc around the command space
      dx = sign * (-0.42 * (1 - u) + 0.36 * u);
      dy = 0.08 * (1 - u) - 0.04 * u;
      dz = 0.35 * (1 - u) - 0.22 * u;
      ty = -0.02 * u;
      fovOffset = -0.6 * u;
      break;
    }
    default:
      break;
  }

  // Continuous subtle drift that sustains motion past narration
  const driftScale = shot?.camera === 'face' ? 0.38 : 1.0;
  const driftX = Math.sin(t * 0.27 + phase) * 0.09 * driftScale;
  const driftY = Math.sin(t * 0.41 + phase * 0.7) * 0.032 * driftScale;
  const driftZ = Math.cos(t * 0.23 + phase * 1.3) * 0.07 * driftScale;

  // Subtle battle/wind camera micro-energy when applicable
  const energy = shot?.weather === 'battle' ? 0.012 : 0.004;
  const microX = Math.sin(t * 2.1 + phase) * energy;
  const microY = Math.cos(t * 1.7 + phase) * energy * 0.7;

  camera.position.set(
    preset.pos[0] + dx + driftX + microX,
    preset.pos[1] + dy + driftY + microY,
    preset.pos[2] + dz + driftZ
  );
  camera.lookAt(
    preset.target[0] + tx + driftX * 0.28,
    preset.target[1] + ty + driftY * 0.28,
    preset.target[2] + tz
  );

  const targetFov = 36 + fovOffset + Math.sin(t * 0.19 + phase) * 0.25;
  if (Math.abs(camera.fov - targetFov) > 0.01 || Math.abs(camera.aspect - aspect) > 0.0001) {
    camera.fov = targetFov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
}
