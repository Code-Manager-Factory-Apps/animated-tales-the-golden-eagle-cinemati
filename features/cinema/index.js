import * as T from '../../shared/three.module.js';
import { SHOTS } from '../../shared/constants.js';
import { emit } from '../../shared/events.js';
import {
  createLightingRig,
  applyLighting,
  setShadowQuality,
  directCamera,
} from './direction.js';

function disposeMaterial(mat) {
  if (!mat || mat.userData?.sharedWorld) return;
  const texProps = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'alphaMap',
    'bumpMap',
    'displacementMap',
    'envMap',
    'lightMap',
    'specularMap',
  ];
  for (const prop of texProps) {
    if (mat[prop] && typeof mat[prop].dispose === 'function') {
      mat[prop].dispose();
    }
  }
  if (typeof mat.dispose === 'function') {
    mat.dispose();
  }
}

function disposeObject(root) {
  if (!root || typeof root.traverse !== 'function') return;
  root.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) disposeMaterial(m);
      } else {
        disposeMaterial(obj.material);
      }
    }
  });
}

function disposeEntry(entry) {
  if (!entry) return;
  if (typeof entry.dispose === 'function') {
    entry.dispose();
  }
  if (entry.root) {
    disposeObject(entry.root);
  }
}

function yieldFrame() {
  return new Promise((resolve) => {
    if (typeof document !== 'undefined' && document.hidden) {
      setTimeout(resolve, 0);
      return;
    }
    requestAnimationFrame(() => resolve());
  });
}

/**
 * Create the adaptive WebGL cinema renderer accepting injected cast and world factories.
 */
export function createCinema(canvas, makeCast, makeWorld) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });

  function configureRenderer() {
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
  }
  configureRenderer();

  const camera = new T.PerspectiveCamera(36, 16 / 9, 0.04, 140);
  const rig = createLightingRig();

  let qualityTier = 2; // 2: high (DPR<=1.5, 2048), 1: medium (DPR<=1.15, 1024), 0: low (DPR=1, no shadow)
  let emaFps = 60;
  let lowFpsDuration = 0;
  let highFpsDuration = 0;

  let viewWidth = 1;
  let viewHeight = 1;
  let destroyed = false;
  let contextLost = false;
  let loadToken = 0;
  let rafId = 0;
  let lastNow = 0;
  let sceneTime = 0;

  let activeScene = null;
  let activeCast = null;
  let activeWorld = null;
  let activeShot = null;
  let activeHero = false;

  let requestedIndex = null;
  let requestedHero = false;

  function getTargetDpr(tier) {
    const deviceDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (tier >= 2) return deviceDpr;
    if (tier === 1) return Math.min(deviceDpr, 1.15);
    return 1;
  }

  function resize() {
    if (destroyed) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || canvas.clientWidth || canvas.parentElement?.clientWidth || window.innerWidth || 1));
    const h = Math.max(1, Math.round(rect.height || canvas.clientHeight || canvas.parentElement?.clientHeight || window.innerHeight || 1));
    viewWidth = w;
    viewHeight = h;

    renderer.setPixelRatio(getTargetDpr(qualityTier));
    renderer.setSize(w, h, false);

    if (activeScene && activeShot) {
      directCamera(camera, activeShot, activeHero, sceneTime, viewWidth, viewHeight);
      if (!contextLost) {
        renderer.render(activeScene, camera);
      }
    } else {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function applyQualityTier(nextTier) {
    if (nextTier === qualityTier) return;
    qualityTier = nextTier;
    setShadowQuality(rig, qualityTier);
    renderer.setPixelRatio(getTargetDpr(qualityTier));
    renderer.setSize(viewWidth, viewHeight, false);
  }

  function updateAdaptiveQuality(rawDt) {
    if (rawDt <= 0.001 || rawDt > 0.25) return;
    const instFps = 1 / rawDt;
    emaFps = emaFps * 0.92 + instFps * 0.08;

    if (emaFps < 27) {
      lowFpsDuration += rawDt;
      highFpsDuration = 0;
      if (lowFpsDuration > 1.5 && qualityTier > 0) {
        applyQualityTier(qualityTier - 1);
        lowFpsDuration = 0;
      }
    } else if (emaFps > 48) {
      highFpsDuration += rawDt;
      lowFpsDuration = 0;
      if (highFpsDuration > 4.0 && qualityTier < 2) {
        applyQualityTier(qualityTier + 1);
        highFpsDuration = 0;
      }
    } else {
      lowFpsDuration = Math.max(0, lowFpsDuration - rawDt * 0.5);
      highFpsDuration = Math.max(0, highFpsDuration - rawDt * 0.5);
    }
  }

  function tickLoop(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(tickLoop);
    if (contextLost || !activeScene) {
      lastNow = now;
      return;
    }

    const rawDt = lastNow ? (now - lastNow) / 1000 : 1 / 60;
    lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    updateAdaptiveQuality(rawDt);
    sceneTime += dt;

    if (activeWorld && typeof activeWorld.tick === 'function') {
      activeWorld.tick(sceneTime, dt);
    }
    if (activeCast && typeof activeCast.tick === 'function') {
      activeCast.tick(sceneTime, dt);
    }

    directCamera(camera, activeShot, activeHero, sceneTime, viewWidth, viewHeight);
    renderer.render(activeScene, camera);
  }

  async function show(i, hero = false) {
    if (destroyed) return;
    const token = ++loadToken;
    requestedIndex = i;
    requestedHero = Boolean(hero);

    const baseShot = SHOTS[i] || SHOTS[0];
    const shot = requestedHero
      ? { ...baseShot, weather: 'rain', hour: 'dusk', camera: 'oath', hero: true }
      : baseShot;

    emit('progress', { i, value: 0.04 });
    await yieldFrame();
    if (token !== loadToken || destroyed) return;

    emit('progress', { i, value: 0.14 });
    const nextWorld = typeof makeWorld === 'function' ? makeWorld(shot) : null;
    await yieldFrame();
    if (token !== loadToken || destroyed) {
      disposeEntry(nextWorld);
      return;
    }

    emit('progress', { i, value: 0.54 });
    const nextCast = typeof makeCast === 'function' ? makeCast(shot) : null;
    await yieldFrame();
    if (token !== loadToken || destroyed) {
      disposeEntry(nextWorld);
      disposeEntry(nextCast);
      return;
    }

    emit('progress', { i, value: 0.84 });

    const nextScene = new T.Scene();
    if (nextWorld && nextWorld.root) nextScene.add(nextWorld.root);
    if (nextCast && nextCast.root) nextScene.add(nextCast.root);

    const prevScene = activeScene;
    const prevCast = activeCast;
    const prevWorld = activeWorld;

    if (rig.group.parent) {
      rig.group.parent.remove(rig.group);
    }
    nextScene.add(rig.group);
    applyLighting(rig, shot, requestedHero, renderer);
    nextScene.background = rig.hemi.color.clone();
    nextScene.fog = new T.FogExp2(nextScene.background, shot.weather === 'mist' ? 0.085 : 0.043);
    setShadowQuality(rig, qualityTier);

    sceneTime = 0;
    activeScene = nextScene;
    activeCast = nextCast;
    activeWorld = nextWorld;
    activeShot = shot;
    activeHero = requestedHero;

    directCamera(camera, activeShot, activeHero, 0, viewWidth, viewHeight);
    if (!contextLost) {
      renderer.compile(nextScene, camera);
      renderer.render(nextScene, camera);
    }

    if (prevCast) disposeEntry(prevCast);
    if (prevWorld) disposeEntry(prevWorld);
    if (prevScene) disposeObject(prevScene);

    emit('progress', { i, value: 1 });
  }

  function onContextLost(e) {
    e.preventDefault();
    contextLost = true;
  }

  function onContextRestored() {
    contextLost = false;
    configureRenderer();
    resize();
    if (requestedIndex !== null && !destroyed) {
      show(requestedIndex, requestedHero);
    }
  }

  const ro = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => resize())
    : null;
  if (ro) {
    ro.observe(canvas);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
  }
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  resize();
  rafId = requestAnimationFrame(tickLoop);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    loadToken++;
    if (rafId) cancelAnimationFrame(rafId);
    if (ro) ro.disconnect();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);

    if (activeCast) disposeEntry(activeCast);
    if (activeWorld) disposeEntry(activeWorld);
    if (activeScene) disposeObject(activeScene);
    if (rig.key?.shadow?.map) rig.key.shadow.map.dispose();

    activeScene = null;
    activeCast = null;
    activeWorld = null;
    renderer.dispose();
  }

  return { show, destroy };
}
