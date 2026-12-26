import * as T from '../../shared/three.module.js';
import { MAT } from '../../shared/constants.js';

/**
 * Creates shared PBR materials for Roman & frontier kit using MAT constants.
 */
export function createKitMaterials() {
  return {
    iron: new T.MeshStandardMaterial({
      color: MAT.iron,
      metalness: 0.84,
      roughness: 0.34,
    }),
    darkIron: new T.MeshStandardMaterial({
      color: 0x45484b,
      metalness: 0.80,
      roughness: 0.44,
    }),
    brass: new T.MeshStandardMaterial({
      color: MAT.brass,
      metalness: 0.90,
      roughness: 0.24,
    }),
    wool: new T.MeshStandardMaterial({
      color: MAT.wool,
      metalness: 0.02,
      roughness: 0.88,
      side: T.DoubleSide,
    }),
    offWhiteWool: new T.MeshStandardMaterial({
      color: 0xd2c7b4,
      metalness: 0.02,
      roughness: 0.90,
      side: T.DoubleSide,
    }),
    enemyWool: new T.MeshStandardMaterial({
      color: 0x4d4638,
      metalness: 0.02,
      roughness: 0.92,
      side: T.DoubleSide,
    }),
    hide: new T.MeshStandardMaterial({
      color: MAT.hide,
      metalness: 0.05,
      roughness: 0.78,
    }),
    ashWood: new T.MeshStandardMaterial({
      color: 0x6b4b32,
      metalness: 0.03,
      roughness: 0.76,
    }),
    crestRed: new T.MeshStandardMaterial({
      color: 0x9b1f1a,
      metalness: 0.02,
      roughness: 0.85,
    }),
    crestWhite: new T.MeshStandardMaterial({
      color: 0xe3dccf,
      metalness: 0.02,
      roughness: 0.85,
    }),
  };
}

/**
 * Generates painted crimson & gold thunderbolt/wing scutum texture.
 */
function createScutumTexture() {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep Roman crimson leather/linen base
  ctx.fillStyle = '#7e241c';
  ctx.fillRect(0, 0, w, h);

  // Subtle weathered grain
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % w;
    const y = (i * 137) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30,10,8,0.08)' : 'rgba(220,160,120,0.04)';
    ctx.fillRect(x, y, 2, 4);
  }

  // Gold/ochre border inside brass rim
  ctx.strokeStyle = '#c89b44';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  const cx = w / 2;
  const cy = h / 2;

  // Winged thunderbolts (fulmina) radiating from boss
  ctx.strokeStyle = '#d4a64a';
  ctx.fillStyle = '#d4a64a';
  ctx.lineWidth = 5;

  // Vertical lightning shafts
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dir * 28);
    ctx.lineTo(cx - 10, cy + dir * 72);
    ctx.lineTo(cx + 8, cy + dir * 102);
    ctx.lineTo(cx, cy + dir * 148);
    ctx.stroke();

    // Arrowhead tip
    ctx.beginPath();
    ctx.moveTo(cx, cy + dir * 160);
    ctx.lineTo(cx - 9, cy + dir * 140);
    ctx.lineTo(cx + 9, cy + dir * 140);
    ctx.closePath();
    ctx.fill();
  }

  // Spread golden wings flanking center
  for (const sx of [-1, 1]) {
    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 24, cy - 8 + f * 6);
      ctx.quadraticCurveTo(cx + sx * 68, cy - 44 + f * 18, cx + sx * 104, cy - 28 + f * 24);
      ctx.stroke();
    }
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Attaches a wool tunic, sleeves, cingulum belt, and leather apron straps.
 */
export function attachTunic(rig, mats, variant = 'legionary') {
  const tunicMat =
    variant === 'officer'
      ? mats.offWhiteWool
      : variant === 'enemy'
      ? mats.enemyWool
      : mats.wool;

  // Upper tunic torso
  const torsoCover = new T.Mesh(
    new T.CylinderGeometry(0.187, 0.155, 0.56, 32),
    tunicMat
  );
  torsoCover.scale.set(1.12, 1, 0.80);
  torsoCover.position.set(0, -0.02, 0);
  torsoCover.castShadow = true;
  rig.chest.add(torsoCover);

  // Tunic sleeves
  for (const arm of [rig.armL, rig.armR]) {
    const sleeve = new T.Mesh(
      new T.CylinderGeometry(0.066, 0.058, 0.17, 24),
      tunicMat
    );
    sleeve.position.set(0, -0.08, 0);
    arm.shoulder.add(sleeve);
  }

  // Pleated tunic skirt from pelvis to mid-thigh
  const skirt = new T.Mesh(
    new T.CylinderGeometry(0.162, 0.215, 0.34, 20, 1, true),
    tunicMat
  );
  skirt.scale.set(1.10, 1, 0.86);
  skirt.position.set(0, -0.14, 0);
  skirt.castShadow = true;
  rig.pelvis.add(skirt);

  // Cingulum militare (leather belt with brass plates)
  const belt = new T.Mesh(
    new T.CylinderGeometry(0.168, 0.168, 0.052, 20),
    mats.hide
  );
  belt.scale.set(1.10, 1, 0.85);
  belt.position.set(0, 0.03, 0);
  rig.pelvis.add(belt);

  if (variant !== 'enemy') {
    // Brass belt buckle & plates
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.28;
      const plate = new T.Mesh(new T.BoxGeometry(0.026, 0.038, 0.008), mats.brass);
      plate.position.set(Math.sin(a) * 0.175, 0.03, Math.cos(a) * 0.145);
      plate.rotation.y = a;
      rig.pelvis.add(plate);
    }

    // Studded leather apron straps (balteus)
    for (let s = -1.5; s <= 1.5; s += 1) {
      const strap = new T.Mesh(new T.BoxGeometry(0.022, 0.22, 0.006), mats.hide);
      strap.position.set(s * 0.032, -0.10, 0.148);
      strap.rotation.x = -0.06;
      rig.pelvis.add(strap);

      const tip = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), mats.brass);
      tip.position.set(s * 0.032, -0.21, 0.155);
      rig.pelvis.add(tip);
    }
  } else {
    // Enemy fur/hide shoulder mantle
    const fur = new T.Mesh(
      new T.TorusGeometry(0.19, 0.052, 10, 20, Math.PI * 1.45),
      mats.hide
    );
    fur.rotation.x = Math.PI * 0.5;
    fur.rotation.z = -Math.PI * 0.22;
    fur.position.set(0, 0.22, -0.01);
    rig.chest.add(fur);
  }
}

/**
 * Attaches riveted Lorica Segmentata (chest/back plates, waist hoops, shoulder guards).
 */
export function attachSegmentata(rig, mats) {
  const segGroup = new T.Group();
  rig.chest.add(segGroup);

  // Upper chest & back breastplate
  const upperPlate = new T.Mesh(
    new T.CylinderGeometry(0.194, 0.184, 0.16, 20),
    mats.iron
  );
  upperPlate.scale.set(1.13, 1, 0.82);
  upperPlate.position.set(0, 0.14, 0);
  upperPlate.castShadow = true;
  segGroup.add(upperPlate);

  // 4 overlapping waist girth hoops
  for (let i = 0; i < 4; i++) {
    const rTop = 0.186 - i * 0.003;
    const rBot = 0.190 - i * 0.003;
    const hoop = new T.Mesh(
      new T.CylinderGeometry(rTop, rBot, 0.054, 32),
      mats.iron
    );
    hoop.scale.set(1.12, 1, 0.82);
    hoop.position.set(0, 0.045 - i * 0.048, 0);
    hoop.castShadow = true;
    segGroup.add(hoop);

    // Brass hinge/buckle rivets down front center
    const rivetL = new T.Mesh(new T.BoxGeometry(0.014, 0.022, 0.010), mats.brass);
    rivetL.position.set(0.025, 0.045 - i * 0.048, rTop * 0.82);
    segGroup.add(rivetL);

    const rivetR = rivetL.clone();
    rivetR.position.x = -0.025;
    segGroup.add(rivetR);
  }

  // Brass chest hinges
  for (const sx of [-1, 1]) {
    const hinge = new T.Mesh(new T.BoxGeometry(0.022, 0.055, 0.014), mats.brass);
    hinge.position.set(sx * 0.075, 0.15, 0.155);
    segGroup.add(hinge);
  }

  // Articulated overlapping shoulder plates (humeral guards)
  for (const [side, arm] of [[1, rig.armL], [-1, rig.armR]]) {
    for (let p = 0; p < 3; p++) {
      const shPlate = new T.Mesh(
        new T.CylinderGeometry(0.078 - p * 0.004, 0.082 - p * 0.004, 0.052, 14, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
        mats.iron
      );
      shPlate.position.set(side * 0.008, 0.01 - p * 0.036, 0);
      shPlate.rotation.y = side * Math.PI * 0.5;
      shPlate.rotation.x = side * 0.12;
      arm.shoulder.add(shPlate);

      const brassTrim = new T.Mesh(new T.SphereGeometry(0.006, 6, 6), mats.brass);
      brassTrim.position.set(side * 0.068, 0.01 - p * 0.036, 0.03);
      arm.shoulder.add(brassTrim);
    }
  }
}

/**
 * Attaches an officer's muscled cuirass, crimson sash, and draped paludamentum cloak.
 */
export function attachOfficerCuirass(rig, mats) {
  const cuirass = new T.Mesh(
    new T.CylinderGeometry(0.196, 0.173, 0.44, 32),
    mats.brass
  );
  cuirass.scale.set(1.13, 1, 0.82);
  cuirass.position.set(0, 0.014, 0);
  cuirass.castShadow = true;
  rig.chest.add(cuirass);

  // Crimson officer sash (cinctorium)
  const sash = new T.Mesh(
    new T.TorusGeometry(0.168, 0.024, 10, 22),
    mats.crestRed
  );
  sash.rotation.x = Math.PI * 0.5;
  sash.scale.set(1.12, 0.84, 1);
  sash.position.set(0, -0.02, 0);
  rig.chest.add(sash);

  // Draped crimson paludamentum cloak over left shoulder
  const cloak = new T.Mesh(
    new T.CylinderGeometry(0.14, 0.28, 0.96, 16, 1, true, Math.PI * 0.65, Math.PI * 0.95),
    mats.wool
  );
  cloak.position.set(0.04, -0.24, -0.04);
  cloak.rotation.x = 0.08;
  cloak.castShadow = true;
  rig.chest.add(cloak);

  // Gold fibula (cloak brooch) on left shoulder
  const fibula = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.012, 12), mats.brass);
  fibula.rotation.x = Math.PI * 0.5;
  fibula.position.set(0.14, 0.22, 0.11);
  rig.chest.add(fibula);
}

/**
 * Attaches an Imperial Gallic/Italic Galea helmet with cheek guards, neck flange, and optional crest.
 */
export function attachGalea(rig, mats, { crest = false, crestColor = 'red' } = {}) {
  const galea = new T.Group();
  galea.position.set(0, 0.068, -0.004);
  rig.head.add(galea);

  // Iron dome bowl
  const bowl = new T.Mesh(
    new T.SphereGeometry(0.114, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.iron
  );
  bowl.scale.set(0.95, 1.05, 1.08);
  bowl.rotation.x = -0.14;
  bowl.castShadow = true;
  galea.add(bowl);

  // Brass brow reinforcement peak
  const browPeak = new T.Mesh(
    new T.TorusGeometry(0.106, 0.008, 8, 18, Math.PI * 0.72),
    mats.brass
  );
  browPeak.rotation.x = Math.PI * 0.44;
  browPeak.rotation.z = Math.PI * 0.14;
  browPeak.position.set(0, 0.022, 0.016);
  galea.add(browPeak);

  // Ribbed rear neck guard (neck flange)
  const neckGuard = new T.Mesh(
    new T.CylinderGeometry(0.118, 0.142, 0.065, 16, 1, true, Math.PI * 0.65, Math.PI * 0.70),
    mats.iron
  );
  neckGuard.position.set(0, -0.028, -0.036);
  neckGuard.rotation.x = 0.38;
  galea.add(neckGuard);

  // Hinged cheek guards (bucculae) framing face without hiding eyes/nose/lips
  for (const sx of [-1, 1]) {
    const cheek = new T.Mesh(new T.BoxGeometry(0.012, 0.095, 0.062), mats.iron);
    cheek.position.set(sx * 0.092, -0.042, 0.028);
    cheek.rotation.y = sx * -0.34;
    cheek.rotation.z = sx * 0.12;
    galea.add(cheek);

    const cheekBoss = new T.Mesh(new T.SphereGeometry(0.008, 8, 6), mats.brass);
    cheekBoss.position.set(sx * 0.097, -0.048, 0.032);
    galea.add(cheekBoss);
  }

  // Optional officer horsehair crest (crista)
  if (crest) {
    const holder = new T.Mesh(new T.CylinderGeometry(0.010, 0.012, 0.042, 8), mats.brass);
    holder.position.set(0, 0.126, 0);
    galea.add(holder);

    const cMat = crestColor === 'white' ? mats.crestWhite : mats.crestRed;
    const plume = new T.Mesh(
      new T.TorusGeometry(0.088, 0.028, 10, 18, Math.PI * 1.15),
      cMat
    );
    plume.position.set(0, 0.132, -0.01);
    plume.rotation.y = crestColor === 'transverse' ? 0 : Math.PI * 0.5;
    plume.rotation.z = -Math.PI * 0.08;
    galea.add(plume);
  }

  return galea;
}

/**
 * Attaches Roman Caligae (hobnailed leather sandals) to both ankles.
 */
export function attachCaligae(rig, mats) {
  for (const leg of [rig.legL, rig.legR]) {
    const sole = new T.Mesh(new T.BoxGeometry(0.094, 0.016, 0.232), mats.hide);
    sole.position.set(0, -0.056, 0.052);
    leg.ankle.add(sole);

    for (let s = 0; s < 3; s++) {
      const strap = new T.Mesh(new T.TorusGeometry(0.046, 0.007, 6, 12), mats.hide);
      strap.rotation.x = Math.PI * 0.5;
      strap.position.set(0, -0.02 + s * 0.028, 0.008);
      leg.ankle.add(strap);
    }
  }
}

/**
 * Creates a true semi-cylindrical curved Roman Scutum with brass rim, umbo, and inner grip.
 */
export function createScutum(mats) {
  const scutum = new T.Group();
  const tex = createScutumTexture();
  const faceMat = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.68,
    metalness: 0.05,
    side: T.DoubleSide,
  });

  // Curved cylindrical shield body (height 1.04m, arc ~72 deg)
  const radius = 0.44;
  const arc = 1.24;
  const body = new T.Mesh(
    new T.CylinderGeometry(radius, radius, 1.04, 18, 1, true, -arc / 2, arc),
    faceMat
  );
  body.position.z = -radius;
  body.castShadow = true;
  scutum.add(body);

  // Brass top & bottom curved rim strips
  for (const y of [-0.52, 0.52]) {
    const rim = new T.Mesh(
      new T.TorusGeometry(radius, 0.011, 6, 18, arc),
      mats.brass
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.rotation.z = Math.PI * 0.5 - arc / 2;
    rim.position.set(0, y, -radius);
    scutum.add(rim);
  }

  // Central iron/brass domed umbo (shield boss)
  const umboPlate = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.012), mats.brass);
  umboPlate.position.set(0, 0, 0.004);
  scutum.add(umboPlate);

  const umboDome = new T.Mesh(
    new T.SphereGeometry(0.068, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.iron
  );
  umboDome.rotation.x = Math.PI * 0.5;
  umboDome.position.set(0, 0, 0.008);
  scutum.add(umboDome);

  // Inner horizontal handgrip
  const grip = new T.Mesh(new T.CylinderGeometry(0.013, 0.013, 0.16, 8), mats.hide);
  grip.rotation.z = Math.PI * 0.5;
  grip.position.set(0, 0, -0.055);
  scutum.add(grip);

  return scutum;
}

/**
 * Creates a northern/Carpi round wooden & hide shield with iron boss.
 */
export function createRoundShield(mats) {
  const shield = new T.Group();
  const disc = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.018, 22), mats.hide);
  disc.rotation.x = Math.PI * 0.5;
  disc.castShadow = true;
  shield.add(disc);

  const rim = new T.Mesh(new T.TorusGeometry(0.36, 0.012, 8, 22), mats.darkIron);
  shield.add(rim);

  const boss = new T.Mesh(
    new T.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.darkIron
  );
  boss.rotation.x = Math.PI * 0.5;
  boss.position.z = 0.008;
  shield.add(boss);

  return shield;
}

/**
 * Creates an authentic Roman Pilum (heavy javelin with long iron shank).
 */
export function createPilum(mats) {
  const pilum = new T.Group();

  const shaft = new T.Mesh(new T.CylinderGeometry(0.014, 0.013, 1.32, 10), mats.ashWood);
  shaft.position.y = 0.12;
  shaft.castShadow = true;
  pilum.add(shaft);

  const buttSpike = new T.Mesh(new T.ConeGeometry(0.014, 0.07, 8), mats.iron);
  buttSpike.rotation.x = Math.PI;
  buttSpike.position.y = -0.57;
  pilum.add(buttSpike);

  const bolster = new T.Mesh(new T.BoxGeometry(0.036, 0.065, 0.036), mats.iron);
  bolster.position.y = 0.80;
  pilum.add(bolster);

  const shank = new T.Mesh(new T.CylinderGeometry(0.0055, 0.0065, 0.56, 8), mats.iron);
  shank.position.y = 1.11;
  pilum.add(shank);

  const tip = new T.Mesh(new T.ConeGeometry(0.014, 0.065, 4), mats.iron);
  tip.position.y = 1.42;
  pilum.add(tip);

  return pilum;
}

/**
 * Creates a Roman Gladius short sword.
 */
export function createGladius(mats) {
  const gladius = new T.Group();

  const pommel = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), mats.ashWood);
  pommel.position.y = -0.08;
  gladius.add(pommel);

  const grip = new T.Mesh(new T.CylinderGeometry(0.014, 0.015, 0.11, 8), mats.ashWood);
  grip.position.y = -0.01;
  gladius.add(grip);

  const guard = new T.Mesh(new T.BoxGeometry(0.075, 0.022, 0.028), mats.brass);
  guard.position.y = 0.055;
  gladius.add(guard);

  const blade = new T.Mesh(new T.BoxGeometry(0.044, 0.48, 0.007), mats.iron);
  blade.position.y = 0.305;
  blade.castShadow = true;
  gladius.add(blade);

  const point = new T.Mesh(new T.ConeGeometry(0.023, 0.09, 4), mats.iron);
  point.rotation.y = Math.PI * 0.25;
  point.position.y = 0.59;
  gladius.add(point);

  return gladius;
}

/**
 * Creates a Centurion/Optio knotted Vine-Staff (Vitis).
 */
export function createVitis(mats) {
  const vitis = new T.Group();
  const staff = new T.Mesh(new T.CylinderGeometry(0.011, 0.014, 0.92, 8), mats.ashWood);
  staff.position.y = 0.32;
  staff.castShadow = true;
  vitis.add(staff);

  const knob = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), mats.brass);
  knob.position.y = 0.78;
  vitis.add(knob);
  return vitis;
}

/**
 * Creates the Legionary Gilt Aquila (Eagle Standard) with spread layered feathered wings.
 */
export function createAquila(mats) {
  const aquila = new T.Group();

  // Tall brass-shod wooden shaft
  const pole = new T.Mesh(new T.CylinderGeometry(0.017, 0.019, 2.25, 10), mats.ashWood);
  pole.position.y = 0.88;
  pole.castShadow = true;
  aquila.add(pole);

  // Honor discs (phalerae) along shaft
  for (let i = 0; i < 3; i++) {
    const disc = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.014, 16), mats.brass);
    disc.rotation.x = Math.PI * 0.5;
    disc.position.set(0, 1.48 + i * 0.14, 0.018);
    aquila.add(disc);
  }

  // Crimson vexillum bannerette
  const crossbar = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.28, 8), mats.brass);
  crossbar.rotation.z = Math.PI * 0.5;
  crossbar.position.y = 1.92;
  aquila.add(crossbar);

  const banner = new T.Mesh(new T.PlaneGeometry(0.24, 0.30), mats.wool);
  banner.position.set(0, 1.76, -0.022);
  aquila.add(banner);

  // Perch & Thunderbolt pedestal
  const perch = new T.Mesh(new T.CylinderGeometry(0.032, 0.022, 0.06, 12), mats.brass);
  perch.position.y = 2.02;
  aquila.add(perch);

  // Sculpted Gilt Eagle Body
  const eagle = new T.Group();
  eagle.position.set(0, 2.13, 0);
  aquila.add(eagle);

  const body = new T.Mesh(new T.SphereGeometry(0.056, 14, 12), mats.brass);
  body.scale.set(0.88, 1.45, 0.92);
  eagle.add(body);

  const head = new T.Mesh(new T.SphereGeometry(0.032, 12, 10), mats.brass);
  head.position.set(0, 0.095, 0.022);
  eagle.add(head);

  const beak = new T.Mesh(new T.ConeGeometry(0.013, 0.036, 6), mats.brass);
  beak.rotation.x = Math.PI * 0.58;
  beak.position.set(0, 0.092, 0.056);
  eagle.add(beak);

  const tail = new T.Mesh(new T.ConeGeometry(0.045, 0.11, 6), mats.brass);
  tail.rotation.x = -0.35;
  tail.position.set(0, -0.09, -0.035);
  eagle.add(tail);

  // Spread layered feathered wings (left and right)
  for (const sx of [-1, 1]) {
    const wing = new T.Group();
    wing.position.set(sx * 0.045, 0.045, -0.01);
    wing.rotation.z = sx * -0.42;
    wing.rotation.y = sx * -0.18;

    // Wing shoulder & primary/secondary feather tiers
    for (let f = 0; f < 6; f++) {
      const len = 0.19 - f * 0.016;
      const feather = new T.Mesh(new T.BoxGeometry(len, 0.032, 0.012), mats.brass);
      feather.position.set(sx * (0.07 + f * 0.018), 0.02 - f * 0.022, -f * 0.004);
      feather.rotation.z = sx * (0.36 - f * 0.11);
      wing.add(feather);
    }
    eagle.add(wing);
  }

  return aquila;
}

/**
 * Creates a sealed imperial dispatch scroll or wax muster tablet.
 */
export function createScroll(mats) {
  const scroll = new T.Group();
  const paper = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.22, 12), mats.offWhiteWool);
  paper.rotation.z = Math.PI * 0.5;
  scroll.add(paper);

  const seal = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.008, 10), mats.crestRed);
  seal.position.set(0, 0.016, 0.01);
  scroll.add(seal);
  return scroll;
}

/**
 * Creates a frontier torch with burning pitch head.
 */
export function createTorch(mats) {
  const torch = new T.Group();
  const handle = new T.Mesh(new T.CylinderGeometry(0.016, 0.013, 0.52, 8), mats.ashWood);
  handle.position.y = 0.22;
  torch.add(handle);

  const pitch = new T.Mesh(
    new T.SphereGeometry(0.036, 10, 8),
    new T.MeshStandardMaterial({
      color: 0x3b2214,
      emissive: 0xff6a1a,
      emissiveIntensity: 1.4,
      roughness: 0.7,
    })
  );
  pitch.scale.set(1, 1.35, 1);
  pitch.position.y = 0.50;
  torch.add(pitch);
  return torch;
}
