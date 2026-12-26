import * as T from '../../shared/three.module.js';

const mats = {
  earth: new T.MeshStandardMaterial({ color: 0x55463a, roughness: 0.96, vertexColors: true }),
  mud: new T.MeshStandardMaterial({ color: 0x392c25, roughness: 0.34, metalness: 0.02 }),
  grass: new T.MeshStandardMaterial({ color: 0x526047, roughness: 1 }),
  water: new T.MeshStandardMaterial({ color: 0x344c50, roughness: 0.19, metalness: 0.23, transparent: true, opacity: 0.85 }),
  ice: new T.MeshStandardMaterial({ color: 0xa6c3c6, roughness: 0.18, metalness: 0.12, transparent: true, opacity: 0.82 }),
  stone: new T.MeshStandardMaterial({ color: 0x69665d, roughness: 0.91 }),
};
for (const material of Object.values(mats)) material.userData.sharedWorld = true;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o;
}
function box(parent, mat, x, y, z, sx, sy, sz) { return mesh(new T.BoxGeometry(sx, sy, sz), mat, parent, x, y, z); }
function makeGround() {
  const geo = new T.PlaneGeometry(110, 110, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const colors = [];
  const base = new T.Color(0x625441), wet = new T.Color(0x39322a), green = new T.Color(0x4c5840);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const wave = Math.sin(x * 0.115) * Math.cos(z * 0.082) * 0.13 + Math.sin((x + z) * 0.23) * 0.035;
    p.setY(i, wave);
    const damp = clamp((Math.sin(x * 0.22 + z * 0.13) + 1) * 0.22, 0, 0.5);
    const grass = clamp((Math.sin(z * 0.34) + Math.cos(x * 0.27)) * 0.13, 0, 0.24);
    const c = base.clone().lerp(wet, damp).lerp(green, grass);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return mesh(geo, mats.earth, new T.Group());
}
function makeWater(parent, frozen = false) {
  const g = new T.Group(); parent.add(g);
  const material = frozen ? mats.ice : mats.water;
  const plane = mesh(new T.PlaneGeometry(44, 13, 20, 6), material, g, 0, 0.055, -11);
  plane.rotation.x = -Math.PI / 2;
  const rippleMat = new T.MeshBasicMaterial({ color: frozen ? 0xd5e7e5 : 0x91aaa6, transparent: true, opacity: frozen ? 0.24 : 0.32 });
  const ripples = new T.Group(); g.add(ripples);
  for (let i = 0; i < 16; i++) {
    const r = mesh(new T.TorusGeometry(0.35 + (i % 4) * 0.17, 0.018, 5, 22), rippleMat, ripples,
      -16 + (i * 13 % 32), 0.075 + (i % 3) * 0.012, -16 + (i * 7 % 10));
    r.rotation.x = Math.PI / 2; r.scale.set(1.7, 0.42, 1);
    r.userData.phase = i * 0.7;
  }
  return { tick(t) { for (const r of ripples.children) { const s = 0.85 + ((Math.sin(t * 0.8 + r.userData.phase) + 1) * 0.22); r.scale.x = 1.35 * s; r.material.opacity = 0.16 + s * 0.09; } } };
}
function trench(parent, frozen = false) {
  const g = new T.Group(); parent.add(g);
  box(g, mats.mud, 0, 0.025, -2.6, 2.3, 0.05, 12);
  for (let side of [-1, 1]) {
    const berm = mesh(new T.CapsuleGeometry(0.48, 10.4, 4, 8), mats.earth, g, side * 1.55, 0.27, -2.6);
    berm.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const stake = mesh(new T.ConeGeometry(0.1, 0.75, 5), mats.stone, g, side * (1.3 + ((i * 7 % 5) * 0.055)), 0.52, -7.3 + i * 0.86);
      stake.rotation.z = side * 0.15;
    }
  }
  if (frozen) box(g, mats.ice, 0, 0.11, -2.6, 3.6, 0.08, 10.5);
  return g;
}
export function makeTerrain(shot) {
  const root = new T.Group();
  const ground = makeGround(); root.add(ground);
  const place = `${shot.place} ${shot.action}`.toLowerCase();
  const river = /river|ister|ford|crossing|skiff|shallows|bank|marsh|causeway/.test(place);
  const frozen = /frozen|ice|snow|blizzard/.test(place);
  const mud = /trench|rain|wet|marsh|mud|ditch/.test(place) || shot.weather === 'rain';
  const moving = river ? makeWater(root, frozen) : null;
  if (/trench|rampart|ditch/.test(place)) trench(root);
  if (/ford|gravel bank|shallows/.test(place)) {
    for (let i = 0; i < 28; i++) {
      const rock = mesh(new T.DodecahedronGeometry(0.12 + (i % 4) * 0.055, 0), mats.stone, root,
        -7 + (i * 17 % 14), 0.1, -3 + (i * 11 % 6));
      rock.scale.set(1.2, 0.62, 0.85); rock.rotation.y = i * 0.8;
    }
  }
  if (/marsh|causeway/.test(place)) {
    box(root, mats.mud, 0, 0.11, -3, 5.3, 0.2, 13);
    for (let i = 0; i < 32; i++) {
      const reed = mesh(new T.CylinderGeometry(0.018, 0.036, 1.1 + (i % 5) * 0.13, 4), mats.grass, root,
        -6 + (i * 19 % 12), 0.55, -9 + (i * 13 % 12));
      reed.rotation.z = Math.sin(i * 5) * 0.13; reed.userData.reed = i;
    }
  }
  if (frozen) {
    for (let i = 0; i < 13; i++) {
      const crack = mesh(new T.BoxGeometry(0.06, 0.012, 1.3 + (i % 3) * 0.5), mats.water, root,
        -9 + i * 1.45, 0.105, -11 + (i * 7 % 13));
      crack.rotation.y = (i % 2 ? 0.35 : -0.5);
    }
  }
  // Low relief beyond the playable ground gives the camera a horizon without blocking the central sightline.
  const ridgeMat = new T.MeshStandardMaterial({ color: frozen ? 0x59666a : 0x514b3e, roughness: 1 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const hill = mesh(new T.SphereGeometry(1, 10, 7), ridgeMat, root, side * (11 + i * 3.4), -0.1, -16 - (i % 2) * 4);
      hill.scale.set(4.5, 1.2 + i % 3 * 0.38, 4.8);
    }
  }
  return { root, tick(t, dt) { moving?.tick(t, dt); for (const o of root.children) if (o.userData.reed !== undefined) o.rotation.z = Math.sin(t * 1.8 + o.userData.reed) * 0.12; } };
}
