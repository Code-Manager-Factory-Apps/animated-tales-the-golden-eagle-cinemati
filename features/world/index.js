import * as T from '../../shared/three.module.js';
import { makeTerrain } from './terrain.js';
import { makeSet } from './sets.js';
import { makeWeather } from './weather.js';

/** Build a complete frontier location for one canonical story shot. */
export function makeWorld(shot) {
  const root = new T.Group();
  root.name = `frontier-${shot.id}`;
  const terrain = makeTerrain(shot);
  root.add(terrain.root);
  const set = makeSet(shot);
  root.add(set.root);
  const weather = makeWeather(shot);
  root.add(weather.root);
  const lights = new T.Group();
  root.add(lights);
  const warm = shot.hour?.includes('night') || shot.hour?.includes('midnight') || shot.hour?.includes('dusk') || shot.hour?.includes('evening');
  const key = new T.DirectionalLight(warm ? 0xffc28a : 0xe6e5d8, warm ? 1.65 : 2.15);
  key.position.set(-5, 9, 6);
  lights.add(key);
  const fill = new T.HemisphereLight(0x9bb7c8, 0x332a23, 1.15);
  lights.add(fill);
  if (shot.sound === 'battle' || shot.sound === 'triumph') {
    const ember = new T.PointLight(0xff642c, 2.1, 15, 2);
    ember.position.set(-3.2, 2.8, -3.4);
    lights.add(ember);
    set.flashLight = ember;
  }
  return {
    root,
    tick(t, dt) {
      terrain.tick(t, dt);
      set.tick(t, dt);
      weather.tick(t, dt);
      if (set.flashLight) set.flashLight.intensity = 1.55 + Math.sin(t * 5.2) * 0.45 + Math.sin(t * 8.1) * 0.2;
    },
  };
}
