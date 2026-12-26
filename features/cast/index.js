import * as T from '../../shared/three.module.js';
import { createHuman } from './anatomy.js';
import {
  createKitMaterials,
  attachTunic,
  attachSegmentata,
  attachOfficerCuirass,
  attachGalea,
  attachCaligae,
  createScutum,
  createRoundShield,
  createPilum,
  createGladius,
  createVitis,
  createAquila,
  createScroll,
  createTorch,
} from './kit.js';

/**
 * Per-chapter cast definitions (0..17).
 * Lead sits at (0,0,0) facing +Z; extras at x=+-1.45, z=-1.6; instanced ranks at z=-4..-9.
 */
const CAST_PLAN = [
  // 0: The Oath of Bronze
  {
    lead: { role: 'recruit', action: 'salute', expr: 'stern', helmet: false, propR: null, propL: 'scutum' },
    left: { role: 'officer', action: 'guard', expr: 'stern', helmet: true, crest: 'red', propR: 'aquila', propL: null },
    right: { role: 'veteran', action: 'guard', expr: 'neutral', helmet: true, propR: 'pilum', propL: 'scutum' },
    ranks: { mode: 'stand', count: 24, enemy: false },
  },
  // 1: The Wet Trench
  {
    lead: { role: 'veteran', action: 'dig', expr: 'strain', helmet: true, propR: 'pilum', propL: null },
    left: { role: 'recruit', action: 'dig', expr: 'strain', helmet: false, propR: 'pilum', propL: null },
    right: { role: 'veteran', action: 'watch', expr: 'stern', helmet: true, propR: 'pilum', propL: 'scutum' },
    ranks: { mode: 'stand', count: 16, enemy: false },
  },
  // 2: The First Watch
  {
    lead: { role: 'recruit', action: 'watch', expr: 'alert', helmet: true, propR: 'pilum', propL: 'scutum' },
    left: { role: 'veteran', action: 'watch', expr: 'alert', helmet: true, propR: 'torch', propL: 'scutum' },
    right: { role: 'recruit', action: 'guard', expr: 'neutral', helmet: true, propR: 'pilum', propL: null },
    ranks: { mode: 'stand', count: 14, enemy: false },
  },
  // 3: Iron at the Ford
  {
    lead: { role: 'veteran', action: 'fight', expr: 'shout', helmet: true, propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'recruit', action: 'fight', expr: 'strain', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'enemy', action: 'fight', expr: 'shout', helmet: false, propR: 'pilum', propL: 'round' },
    ranks: { mode: 'fight', count: 24, enemy: true },
  },
  // 4: The Quartermaster's Scales
  {
    lead: { role: 'veteran', action: 'confront', expr: 'stern', helmet: false, propR: null, propL: null },
    left: { role: 'recruit', action: 'guard', expr: 'neutral', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'officer', action: 'inspect', expr: 'stern', helmet: false, propR: 'scroll', propL: null },
    ranks: { mode: 'stand', count: 10, enemy: false },
  },
  // 5: The Broken Shield-Wall
  {
    lead: { role: 'veteran', action: 'fight', expr: 'strain', helmet: true, propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'veteran', action: 'fight', expr: 'strain', helmet: true, propR: 'gladius', propL: 'scutum' },
    right: { role: 'recruit', action: 'fight', expr: 'alert', helmet: true, propR: 'pilum', propL: 'scutum' },
    ranks: { mode: 'fight', count: 24, enemy: true },
  },
  // 6: The Vine-Staff (close face camera)
  {
    lead: { role: 'veteran', action: 'inspect', expr: 'stern', helmet: false, propR: 'vitis', propL: null, scar: true },
    left: { role: 'recruit', action: 'salute', expr: 'alert', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'veteran', action: 'guard', expr: 'neutral', helmet: true, propR: 'pilum', propL: 'scutum' },
    ranks: { mode: 'stand', count: 18, enemy: false },
  },
  // 7: The Tribune's Supper
  {
    lead: { role: 'veteran', action: 'report', expr: 'stern', helmet: false, propR: 'vitis', propL: null, scar: true },
    left: { role: 'recruit', action: 'guard', expr: 'neutral', helmet: true, propR: 'pilum', propL: null },
    right: { role: 'officer', action: 'inspect', expr: 'stern', helmet: false, propR: 'scroll', propL: null },
    ranks: { mode: 'stand', count: 8, enemy: false },
  },
  // 8: The Salt-Marsh Ambush
  {
    lead: { role: 'veteran', action: 'fight', expr: 'strain', helmet: true, crest: 'white', propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'recruit', action: 'fight', expr: 'alert', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'enemy', action: 'fight', expr: 'shout', helmet: false, propR: 'pilum', propL: 'round' },
    ranks: { mode: 'fight', count: 22, enemy: true },
  },
  // 9: The Mutiny of the Ninth Cohort
  {
    lead: { role: 'veteran', action: 'confront', expr: 'shout', helmet: true, crest: 'white', propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'recruit', action: 'confront', expr: 'shout', helmet: false, propR: 'torch', propL: null },
    right: { role: 'officer', action: 'guard', expr: 'stern', helmet: true, crest: 'red', propR: 'aquila', propL: null },
    ranks: { mode: 'stand', count: 22, enemy: false },
  },
  // 10: Before the Eagle
  {
    lead: { role: 'veteran', action: 'salute', expr: 'stern', helmet: true, crest: 'white', propR: null, propL: 'scutum', scar: true },
    left: { role: 'officer', action: 'guard', expr: 'stern', helmet: true, crest: 'red', propR: 'aquila', propL: null },
    right: { role: 'officer', action: 'inspect', expr: 'stern', helmet: false, propR: 'vitis', propL: null },
    ranks: { mode: 'stand', count: 26, enemy: false },
  },
  // 11: The Siege of Drubeta
  {
    lead: { role: 'veteran', action: 'march', expr: 'shout', helmet: true, crest: 'white', propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'recruit', action: 'march', expr: 'strain', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'enemy', action: 'fight', expr: 'shout', helmet: false, propR: 'pilum', propL: 'round' },
    ranks: { mode: 'march', count: 26, enemy: false },
  },
  // 12: The Envoy from Rome
  {
    lead: { role: 'veteran', action: 'salute', expr: 'stern', helmet: false, propR: 'vitis', propL: null, scar: true },
    left: { role: 'recruit', action: 'guard', expr: 'neutral', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'officer', action: 'inspect', expr: 'stern', helmet: false, propR: 'scroll', propL: null },
    ranks: { mode: 'stand', count: 10, enemy: false },
  },
  // 13: The Night of the Red Snow
  {
    lead: { role: 'veteran', action: 'watch', expr: 'alert', helmet: true, crest: 'white', propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'recruit', action: 'watch', expr: 'alert', helmet: true, propR: 'torch', propL: 'scutum' },
    right: { role: 'veteran', action: 'watch', expr: 'stern', helmet: true, propR: 'pilum', propL: 'scutum' },
    ranks: { mode: 'stand', count: 18, enemy: false },
  },
  // 14: The Crossing of the Frozen Ister
  {
    lead: { role: 'veteran', action: 'march', expr: 'strain', helmet: true, crest: 'white', propR: 'pilum', propL: 'scutum', scar: true },
    left: { role: 'recruit', action: 'march', expr: 'strain', helmet: true, propR: 'pilum', propL: 'scutum' },
    right: { role: 'veteran', action: 'march', expr: 'stern', helmet: true, propR: 'pilum', propL: 'scutum' },
    ranks: { mode: 'march', count: 26, enemy: false },
  },
  // 15: The Field of Eagles
  {
    lead: { role: 'veteran', action: 'fight', expr: 'shout', helmet: true, crest: 'white', propR: 'gladius', propL: 'scutum', scar: true },
    left: { role: 'officer', action: 'guard', expr: 'stern', helmet: true, crest: 'red', propR: 'aquila', propL: 'scutum' },
    right: { role: 'enemy', action: 'fight', expr: 'shout', helmet: false, propR: 'pilum', propL: 'round' },
    ranks: { mode: 'fight', count: 28, enemy: true },
  },
  // 16: The General's Tent
  {
    lead: { role: 'veteran', action: 'report', expr: 'stern', helmet: false, propR: 'vitis', propL: null, scar: true },
    left: { role: 'officer', action: 'guard', expr: 'neutral', helmet: true, crest: 'red', propR: 'pilum', propL: 'scutum' },
    right: { role: 'officer', action: 'inspect', expr: 'stern', helmet: false, propR: 'scroll', propL: null },
    ranks: { mode: 'stand', count: 8, enemy: false },
  },
  // 17: The Final Standard
  {
    lead: { role: 'veteran', action: 'salute', expr: 'triumph', helmet: false, propR: 'gladius', propL: null, scar: true },
    left: { role: 'officer', action: 'salute', expr: 'triumph', helmet: true, crest: 'red', propR: 'aquila', propL: null },
    right: { role: 'officer', action: 'salute', expr: 'stern', helmet: true, crest: 'white', propR: 'vitis', propL: 'scutum' },
    ranks: { mode: 'stand', count: 28, enemy: false },
  },
];

/**
 * Instantiates one fully dressed & equipped character rig.
 */
function buildCharacter(spec, mats, seed) {
  const isEnemy = spec.role === 'enemy';
  const isOfficer = spec.role === 'officer';
  const isVeteran = spec.role === 'veteran';

  const skinHex = isEnemy ? 0xc8967c : isOfficer ? 0xbd825e : isVeteran ? 0xb0724d : 0xc08562;
  const hairHex = isEnemy ? 0x6b4b2a : isVeteran ? 0x2a201b : 0x211814;

  const rig = createHuman({
    skinHex,
    hairHex,
    stubble: isEnemy ? 0.5 : isVeteran ? 0.42 : isOfficer ? 0.15 : 0.08,
    weathering: isVeteran || isEnemy ? 0.55 : 0.25,
    scar: Boolean(spec.scar),
    hairStyle: isEnemy ? 'barbarian' : 'roman',
    seed,
  });

  attachTunic(rig, mats, isEnemy ? 'enemy' : isOfficer ? 'officer' : 'legionary');
  if (isOfficer) {
    attachOfficerCuirass(rig, mats);
  } else if (!isEnemy) {
    attachSegmentata(rig, mats);
  }
  attachCaligae(rig, mats);

  if (spec.helmet) {
    rig.hair.visible = false;
    attachGalea(rig, mats, {
      crest: Boolean(spec.crest),
      crestColor: spec.crest || 'red',
    });
  }

  // Attach left-hand prop
  if (spec.propL === 'scutum') {
    const scutum = createScutum(mats);
    scutum.rotation.y = Math.PI * 0.5;
    scutum.position.set(0.05, 0, 0.06);
    rig.armL.propMount.add(scutum);
    rig.setGrip('L', 1.0);
  } else if (spec.propL === 'round') {
    const shield = createRoundShield(mats);
    shield.rotation.y = Math.PI * 0.5;
    shield.position.set(0.05, 0, 0.04);
    rig.armL.propMount.add(shield);
    rig.setGrip('L', 1.0);
  }

  // Attach right-hand prop
  if (spec.propR === 'pilum') {
    const pilum = createPilum(mats);
    pilum.rotation.x = Math.PI * 0.5;
    rig.armR.propMount.add(pilum);
    rig.setGrip('R', 1.0);
  } else if (spec.propR === 'gladius') {
    const gladius = createGladius(mats);
    gladius.rotation.x = Math.PI * 0.5;
    rig.armR.propMount.add(gladius);
    rig.setGrip('R', 1.0);
  } else if (spec.propR === 'vitis') {
    const vitis = createVitis(mats);
    vitis.rotation.x = Math.PI * 0.5;
    rig.armR.propMount.add(vitis);
    rig.setGrip('R', 1.0);
  } else if (spec.propR === 'aquila') {
    const aquila = createAquila(mats);
    aquila.rotation.x = Math.PI / 2;
    aquila.position.set(0, 0, -0.58);
    rig.armR.propMount.add(aquila);
    rig.setGrip('R', 1.0);
  } else if (spec.propR === 'scroll') {
    const scroll = createScroll(mats);
    rig.armR.propMount.add(scroll);
    rig.setGrip('R', 0.85);
  } else if (spec.propR === 'torch') {
    const torch = createTorch(mats);
    rig.armR.propMount.add(torch);
    rig.setGrip('R', 1.0);
  }

  rig.setExpression(spec.expr || 'neutral', 1.0);
  return { rig, spec };
}

/**
 * Builds instanced distant ranks (z = -4 .. -9) with shared geometry per body part.
 */
function buildInstancedRanks(mats, count, hasEnemy) {
  const group = new T.Group();

  const torsoGeo = new T.CylinderGeometry(0.18, 0.16, 0.72, 10);
  const helmetGeo = new T.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const shieldGeo = new T.CylinderGeometry(0.42, 0.42, 0.92, 16, 1, true, -0.68, 1.36);
  shieldGeo.translate(0, 0, -0.34);
  const spearGeo = new T.CylinderGeometry(0.012, 0.012, 1.95, 6);

  const torsoInst = new T.InstancedMesh(torsoGeo, mats.wool, count);
  const helmetInst = new T.InstancedMesh(helmetGeo, mats.iron, count);
  const shieldInst = new T.InstancedMesh(shieldGeo, hasEnemy ? mats.hide : mats.wool, count);
  const spearInst = new T.InstancedMesh(spearGeo, mats.ashWood, count);

  torsoInst.castShadow = true;
  helmetInst.castShadow = true;

  group.add(torsoInst, helmetInst, shieldInst, spearInst);

  const parts = [];
  function detail(geometry, material, anchor, x, y, z) {
    geometry.translate(x, y, z);
    const inst = new T.InstancedMesh(geometry, material, count);
    group.add(inst);
    parts.push({ inst, anchor });
  }
  const skin = new T.MeshStandardMaterial({ color: 0xad7657 });
  detail(new T.SphereGeometry(0.101, 16, 12).scale(1, 1.32, 1), skin, helmetInst, 0, -0.07, 0);
  detail(new T.CylinderGeometry(0.066, 0.08, 0.16), skin, helmetInst, 0, -0.2, 0);
  detail(new T.CylinderGeometry(0.21, 0.17, 0.44, 18), hasEnemy ? mats.hide : mats.iron, torsoInst, 0, 0.16, 0);
  detail(new T.SphereGeometry(0.091, 16, 10).scale(1, 1, 0.6), mats.brass, shieldInst, 0, 0, 0.08);
  for (const side of [-1, 1]) {
    detail(new T.CapsuleGeometry(0.069, 0.64), mats.hide, torsoInst, side * 0.103, -0.65, 0);
    detail(new T.CapsuleGeometry(0.057, 0.32), skin, torsoInst, side * 0.218, 0.14, 0.046);
    detail(new T.BoxGeometry(0.021, 0.93, 0.025), mats.brass, shieldInst, side * 0.262, 0, -0.013);
  }

  const slots = [];
  for (let idx = 0; idx < count; idx++) {
    const row = Math.floor(idx / 7);
    const col = (idx % 7) - 3;
    // Keep central sightline clear around x=0 for row 0
    const xOffset = col * 1.15 + (row % 2 === 0 ? 0.35 : -0.35);
    const x = Math.abs(xOffset) < 0.55 && row === 0 ? (xOffset >= 0 ? 0.85 : -0.85) : xOffset;
    const z = -4.2 - row * 1.35 - ((idx * 37) % 10) * 0.04;
    const phase = idx * 0.73;
    slots.push({ x, z, phase });
  }

  const dummy = new T.Object3D();

  const update = (t, mode) => {
    for (let idx = 0; idx < count; idx++) {
      const s = slots[idx];
      const bob =
        mode === 'march'
          ? Math.abs(Math.sin(t * 3.8 + s.phase)) * 0.035
          : mode === 'fight'
          ? Math.sin(t * 4.5 + s.phase) * 0.025
          : Math.sin(t * 1.7 + s.phase) * 0.010;
      const sway = Math.sin(t * 1.2 + s.phase) * 0.02;

      // Torso
      dummy.position.set(s.x, 1.05 + bob, s.z);
      dummy.rotation.set(mode === 'march' ? 0.06 : 0, sway, 0);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(idx, dummy.matrix);

      // Helmet
      dummy.position.set(s.x, 1.63 + bob, s.z);
      dummy.rotation.set(0, sway * 1.4, 0);
      dummy.updateMatrix();
      helmetInst.setMatrixAt(idx, dummy.matrix);

      // Shield
      dummy.position.set(s.x + 0.26, 1.06 + bob, s.z + 0.22);
      dummy.rotation.set(mode === 'fight' ? -0.15 : 0, -0.25 + sway, 0);
      dummy.updateMatrix();
      shieldInst.setMatrixAt(idx, dummy.matrix);

      // Spear/Pilum
      dummy.position.set(s.x - 0.26, 1.38 + bob, s.z + 0.14);
      dummy.rotation.set(mode === 'fight' ? 0.65 + Math.sin(t * 5 + s.phase) * 0.18 : 0.06, 0, 0);
      dummy.updateMatrix();
      spearInst.setMatrixAt(idx, dummy.matrix);
    }

    for (const { inst, anchor } of parts) {
      inst.instanceMatrix.array.set(anchor.instanceMatrix.array);
      inst.instanceMatrix.needsUpdate = true;
    }
    torsoInst.instanceMatrix.needsUpdate = true;
    helmetInst.instanceMatrix.needsUpdate = true;
    shieldInst.instanceMatrix.needsUpdate = true;
    spearInst.instanceMatrix.needsUpdate = true;
  };

  update(0, 'stand');
  return { group, update };
}

/**
 * Applies per-frame articulated animation (blink, breathe, eye-track, salute, march, fight, etc.)
 * while keeping standing feet planted cleanly at y = 0.
 */
function animateCharacter(entry, t, phaseOffset, lookTargetYaw) {
  const { rig, spec } = entry;
  const action = spec.action || 'guard';

  // 1. Natural breathing
  const breath = Math.sin(t * 1.85 + phaseOffset);
  rig.chest.scale.set(1 + breath * 0.012, 1, 1 + breath * 0.018);
  rig.spine.rotation.x = breath * 0.014;

  // 2. Natural periodic blinking (every ~3.8s)
  const blinkCycle = (t + phaseOffset * 1.7) % 3.9;
  const blinkAmt =
    blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;
  rig.setBlink(blinkAmt);

  // 3. Subtle head & eye tracking
  const headSway = Math.sin(t * 0.75 + phaseOffset) * 0.06;
  rig.head.rotation.y = lookTargetYaw * 0.45 + headSway;
  rig.head.rotation.x = breath * 0.015;
  rig.setEyeLook(lookTargetYaw * 0.55 - headSway * 0.5, 0.02);

  // Reset limb defaults (planted feet at y = 0, pelvis at y = 0.93)
  rig.pelvis.position.y = 0.93;
  rig.pelvis.rotation.set(0, 0, 0);
  rig.legL.hip.rotation.set(0, 0, 0);
  rig.legR.hip.rotation.set(0, 0, 0);
  rig.legL.knee.rotation.set(0, 0, 0);
  rig.legR.knee.rotation.set(0, 0, 0);
  rig.legL.ankle.rotation.set(0, 0, 0);
  rig.legR.ankle.rotation.set(0, 0, 0);

  // Left arm default (holding scutum or relaxed at side)
  if (spec.propL) {
    rig.armL.shoulder.rotation.set(-0.55, 0.15, 0.12);
    rig.armL.elbow.rotation.set(-0.95, 0, 0);
  } else {
    rig.armL.shoulder.rotation.set(0.05, 0, 0.08);
    rig.armL.elbow.rotation.set(-0.22, 0, 0);
  }

  // Right arm default
  rig.armR.shoulder.rotation.set(0.05, 0, -0.08);
  rig.armR.elbow.rotation.set(-0.35, 0, 0);

  // 4. Action choreography
  if (action === 'salute') {
    // Roman salute: right forearm raised across chest or forward-upward
    const pulse = Math.sin(t * 1.6 + phaseOffset) * 0.04;
    if (spec.propR) {
      rig.armR.shoulder.rotation.set(-0.75 + pulse, -0.1, -0.12);
      rig.armR.elbow.rotation.set(-0.85, 0, 0);
    } else {
      rig.armR.shoulder.rotation.set(-1.35 + pulse, -0.15, -0.15);
      rig.armR.elbow.rotation.set(-0.35, 0, 0);
    }
  } else if (action === 'march') {
    const stride = Math.sin(t * 3.8 + phaseOffset);
    const liftL = Math.max(0, stride);
    const liftR = Math.max(0, -stride);
    rig.pelvis.position.y = 0.93 - Math.abs(stride) * 0.028;
    rig.legL.hip.rotation.x = -stride * 0.42;
    rig.legR.hip.rotation.x = stride * 0.42;
    rig.legL.knee.rotation.x = liftL * 0.55;
    rig.legR.knee.rotation.x = liftR * 0.55;
    rig.legL.ankle.rotation.x = -liftL * 0.25;
    rig.legR.ankle.rotation.x = -liftR * 0.25;

    // Counter-swing arms
    rig.armR.shoulder.rotation.x = -0.35 - stride * 0.25;
    rig.armR.elbow.rotation.x = -0.75;
    if (spec.propL) {
      rig.armL.shoulder.rotation.x = -0.62 + stride * 0.10;
    }
  } else if (action === 'fight') {
    // Braced combat stance with planted feet
    rig.pelvis.position.y = 0.89;
    rig.pelvis.rotation.y = -0.25;
    rig.legL.hip.rotation.set(-0.26, 0, 0.08);
    rig.legL.knee.rotation.set(0.32, 0, 0);
    rig.legL.ankle.rotation.set(-0.06, 0, 0);
    rig.legR.hip.rotation.set(0.24, 0, -0.08);
    rig.legR.knee.rotation.set(0.18, 0, 0);
    rig.legR.ankle.rotation.set(-0.42, 0, 0);

    const thrust = Math.max(0, Math.sin(t * 3.4 + phaseOffset));
    rig.armL.shoulder.rotation.set(-0.85, 0.35, 0.12);
    rig.armL.elbow.rotation.set(-1.10, 0, 0);
    rig.armR.shoulder.rotation.set(-0.65 - thrust * 0.48, -0.15, -0.18);
    rig.armR.elbow.rotation.set(-1.05 + thrust * 0.65, 0, 0);
  } else if (action === 'dig') {
    const digCycle = Math.sin(t * 2.4 + phaseOffset);
    rig.pelvis.position.y = 0.90;
    rig.spine.rotation.x = 0.22 + digCycle * 0.12;
    rig.legL.hip.rotation.x = -0.18;
    rig.legL.knee.rotation.x = 0.22;
    rig.legR.hip.rotation.x = 0.15;
    rig.legR.knee.rotation.x = 0.14;
    rig.armR.shoulder.rotation.set(-0.85 + digCycle * 0.35, 0, -0.15);
    rig.armR.elbow.rotation.set(-0.65, 0, 0);
  } else if (action === 'watch') {
    rig.head.rotation.y = Math.sin(t * 0.6 + phaseOffset) * 0.32;
    rig.armR.shoulder.rotation.set(-0.62, 0, -0.10);
    rig.armR.elbow.rotation.set(-0.92, 0, 0);
  } else if (action === 'inspect' || action === 'report' || action === 'confront') {
    const gesture = Math.sin(t * 2.0 + phaseOffset) * 0.12;
    rig.armR.shoulder.rotation.set(-0.52 + gesture, -0.1, -0.12);
    rig.armR.elbow.rotation.set(-0.88 + gesture * 0.5, 0, 0);
  } else {
    // 'guard'
    if (spec.propR) {
      rig.armR.shoulder.rotation.set(-0.58, 0, -0.08);
      rig.armR.elbow.rotation.set(-0.95, 0, 0);
    }
  }
}

/**
 * Contract entry point: builds the Roman ensemble for a given shot.
 * Returns { root: T.Group, tick(t, dt) }.
 */
export function makeCast(shot = {}) {
  const index = typeof shot.i === 'number' ? shot.i : 0;
  const plan = CAST_PLAN[index % CAST_PLAN.length];

  const root = new T.Group();
  const mats = createKitMaterials();

  // Lead character at origin (0,0,0) facing +Z
  const lead = buildCharacter(plan.lead, mats, index * 13 + 1);
  root.add(lead.rig.root);

  // Extras at x = +-1.45, z = -1.6 keeping central sightline clear
  const leftExtra = buildCharacter(plan.left, mats, index * 13 + 2);
  leftExtra.rig.root.position.set(-1.45, 0, -1.6);
  leftExtra.rig.root.rotation.y = 0.22;
  root.add(leftExtra.rig.root);

  const rightExtra = buildCharacter(plan.right, mats, index * 13 + 3);
  rightExtra.rig.root.position.set(1.45, 0, -1.6);
  rightExtra.rig.root.rotation.y = plan.right.role === 'enemy' ? -0.45 : -0.22;
  root.add(rightExtra.rig.root);

  // Instanced distant ranks at z = -4 .. -9
  const ranks = buildInstancedRanks(mats, plan.ranks.count, plan.ranks.enemy);
  root.add(ranks.group);

  const tick = (t, _dt) => {
    animateCharacter(lead, t, 0.0, 0.04);
    animateCharacter(leftExtra, t, 1.3, 0.16);
    animateCharacter(rightExtra, t, 2.6, -0.16);
    ranks.update(t, plan.ranks.mode);
  };

  // Initialize pose at t = 0
  tick(0, 0);

  return { root, tick };
}
