import * as T from '../../shared/three.module.js';
import { MAT } from '../../shared/constants.js';

/**
 * Procedural weathered skin texture generator.
 * Produces subtle pore/weathering variation, stubble, and optional battle scar.
 */
export function createSkinTexture({
  baseHex = MAT.skin,
  shadowHex = MAT.shadow,
  stubble = 0.25,
  weathering = 0.35,
  scar = false,
  seed = 1,
} = {}) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const base = new T.Color(baseHex);
  const shad = new T.Color(shadowHex);
  const warm = base.clone().lerp(new T.Color(0xc96f53), 0.22);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical warmth gradient (cheeks/brow warmer, lower jaw slightly cooler/shaded)
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, `rgba(${Math.round(warm.r * 255)},${Math.round(warm.g * 255)},${Math.round(warm.b * 255)},0.25)`);
  grad.addColorStop(0.55, `rgba(${Math.round(base.r * 255)},${Math.round(base.g * 255)},${Math.round(base.b * 255)},0.0)`);
  grad.addColorStop(1.0, `rgba(${Math.round(shad.r * 255)},${Math.round(shad.g * 255)},${Math.round(shad.b * 255)},${0.18 + stubble * 0.22})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Deterministic PRNG for pore & weathering speckles
  let s = (seed * 9301 + 49297) % 233280;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  const count = Math.floor(900 * (0.4 + weathering));
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const dark = rand() > 0.42;
    ctx.fillStyle = dark
      ? `rgba(60, 28, 18, ${0.04 + weathering * 0.06})`
      : `rgba(235, 188, 154, ${0.03 + weathering * 0.05})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beard stubble on lower third
  if (stubble > 0.05) {
    const stubbleCount = Math.floor(1100 * stubble);
    ctx.fillStyle = `rgba(38, 26, 20, ${0.12 + stubble * 0.16})`;
    for (let i = 0; i < stubbleCount; i++) {
      const x = rand() * size;
      const y = size * (0.62 + rand() * 0.36);
      ctx.fillRect(x, y, 1.1, 1.4);
    }
  }

  // Optional healed frontier scar
  if (scar) {
    ctx.strokeStyle = 'rgba(135, 68, 56, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(size * 0.62, size * 0.34);
    ctx.quadraticCurveTo(size * 0.67, size * 0.46, size * 0.63, size * 0.58);
    ctx.stroke();
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  return tex;
}

/**
 * Creates a smoothly tapered anatomical limb geometry along -Y from y=0 to y=-length.
 */
function createLimbGeometry(length, rTop, rMid, rBot, radialSegs = 14) {
  const pts = [
    new T.Vector2(rTop * 0.9, 0),
    new T.Vector2(rTop * 0.85, -length * 0.03),
    new T.Vector2(rTop, -length * 0.16),
    new T.Vector2(rMid, -length * 0.48),
    new T.Vector2(rBot * 1.06, -length * 0.82),
    new T.Vector2(rBot, -length * 0.96),
    new T.Vector2(rBot, -length),
  ];
  const geo = new T.LatheGeometry(pts.reverse(), Math.max(20, radialSegs));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts an anatomical cranium + face base mesh (height ~0.23m, centered near eye level).
 * Local origin at head pivot (base of skull / upper neck); eyes sit at y=+0.06, z=+0.088.
 */
function createSculptedHeadGeometry() {
  const geo = new T.SphereGeometry(0.102, 32, 26);
  const pos = geo.attributes.position;
  const v = new T.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Normalize coordinates for sculpting
    const nx = v.x / 0.102;
    const ny = v.y / 0.102;
    const nz = v.z / 0.102;

    // Elongate vertically into cranium + jaw proportions
    v.y *= 1.18;
    // Narrow temples and jaw width relative to cranium
    if (ny < 0.1) {
      const jawT = Math.min(1, (-ny + 0.1) / 1.1);
      v.x *= 1.0 - jawT * 0.24;
      // Bring chin slightly forward, taper back of jaw
      if (nz > 0) {
        v.z *= 0.96 - jawT * 0.08;
      } else {
        v.z *= 0.95 - jawT * 0.28;
      }
    } else {
      // Cranium slightly wider at parietal, deeper front-to-back
      v.x *= 0.92;
      v.z *= 1.06;
    }

    // Flatten face plane slightly and sculpt eye sockets + cheekbones
    if (nz > 0.35) {
      // Cheekbone prominence
      const cheek = Math.exp(-Math.pow((ny + 0.06) / 0.22, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.45) / 0.25, 2));
      v.z += cheek * 0.011;

      // Inset orbital eye sockets
      const eyeSocket = Math.exp(-Math.pow((ny - 0.12) / 0.16, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.33) / 0.19, 2));
      v.z -= eyeSocket * 0.016;

      // Subtle brow ridge above sockets
      const brow = Math.exp(-Math.pow((ny - 0.28) / 0.11, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.28) / 0.30, 2));
      v.z += brow * 0.008;

      // Chin prominence
      const chin = Math.exp(-Math.pow((ny + 0.72) / 0.18, 2)) * Math.exp(-Math.pow(nx / 0.26, 2));
      v.z += chin * 0.014;
    }

    // Shift head so pivot (0,0,0) is at atlas/neck top, eyes at y=+0.062
    v.y += 0.055;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts an anatomical nose (bridge, tip, alae/nostrils) in local space.
 */
function createNoseGeometry() {
  const geo = new T.BoxGeometry(0.026, 0.044, 0.028, 6, 8, 4);
  const pos = geo.attributes.position;
  const v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ty = (v.y + 0.022) / 0.044; // 0 bottom, 1 top
    const tz = (v.z + 0.014) / 0.028; // 0 back, 1 front

    // Narrow bridge at top, wider nostrils at base
    const widthScale = ty < 0.28 ? 1.15 - ty * 0.5 : 0.62 - (ty - 0.28) * 0.18;
    v.x *= widthScale;
    // Project tip forward near bottom-middle
    if (tz > 0.4) {
      const tip = Math.exp(-Math.pow((ty - 0.24) / 0.26, 2));
      v.z += tip * 0.011;
      v.z *= 0.65 + (1 - ty) * 0.55;
    }
    // Round edges
    v.x *= 1 - Math.pow(tz - 0.5, 2) * 0.55;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts an ear (helix + lobe) for side of head.
 */
function createEarGeometry() {
  const geo = new T.SphereGeometry(0.018, 12, 10);
  geo.scale(0.38, 1.35, 0.72);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a Roman short-cropped hair cap or longer frontier hair.
 */
function createHairMesh(hairMat, style = 'roman') {
  const group = new T.Group();
  const capGeo = new T.SphereGeometry(0.109, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const pos = capGeo.attributes.position;
  const v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.x *= 0.98;
    v.y *= 1.14;
    v.z *= 1.08;
    // Slight tousled ridge texture
    const wave = Math.sin(v.x * 75 + v.z * 60) * 0.0025;
    v.addScaledVector(v.clone().normalize(), wave);
    // Raise the hairline over the forehead while retaining temple coverage.
    const front = Math.max(0, v.z / 0.11);
    v.y += 0.059 + front ** 1.4 * 0.091 * Math.max(0, 0.8 - v.y * 7);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  capGeo.computeVertexNormals();
  const cap = new T.Mesh(capGeo, hairMat);
  cap.position.z = -0.004;
  group.add(cap);

  if (style === 'barbarian') {
    // Longer back locks & beard
    const backGeo = new T.CylinderGeometry(0.088, 0.102, 0.11, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    const back = new T.Mesh(backGeo, hairMat);
    back.position.set(0, 0.01, -0.025);
    group.add(back);

    const beardGeo = new T.SphereGeometry(0.068, 14, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65);
    beardGeo.scale(0.82, 1.08, 0.78);
    const beard = new T.Mesh(beardGeo, hairMat);
    beard.position.set(0, -0.028, 0.038);
    group.add(beard);
  }

  return group;
}

/**
 * Builds an articulated hand with palm, thumb, and finger curls for gripping props.
 */
function createHand(skinMat, side = 1) {
  const hand = new T.Group();

  const palmGeo = new T.BoxGeometry(0.042, 0.068, 0.022, 2, 2, 2);
  const palm = new T.Mesh(palmGeo, skinMat);
  palm.position.set(0, -0.034, 0);
  hand.add(palm);

  // Thumb pivot
  const thumb = new T.Mesh(new T.CapsuleGeometry(0.0085, 0.026, 4, 8), skinMat);
  thumb.position.set(side * -0.022, -0.026, 0.012);
  thumb.rotation.z = side * 0.48;
  thumb.rotation.x = 0.35;
  hand.add(thumb);

  // Fingers group (curls inward on grip)
  const fingers = new T.Group();
  fingers.position.set(0, -0.066, 0.002);
  for (let f = 0; f < 4; f++) {
    const r = 0.0068 - f * 0.0005;
    const len = 0.036 - Math.abs(f - 1.2) * 0.004;
    const finger = new T.Mesh(new T.CapsuleGeometry(r, len, 4, 8), skinMat);
    finger.position.set((f - 1.5) * 0.0105 * side, -len * 0.55, 0);
    fingers.add(finger);
  }
  hand.add(fingers);

  // Prop mount inside palm
  const propMount = new T.Group();
  propMount.position.set(0, -0.052, 0.018);
  hand.add(propMount);

  return { hand, fingers, thumb, propMount };
}

/**
 * Builds an eye unit with dark orbital recess, glossy wet sclera/iris/pupil,
 * and articulated upper & lower eyelids.
 */
function createEye(skinMat, irisColor = 0x3b2c20) {
  const eyeGroup = new T.Group();

  // Dark socket backing
  const socket = new T.Mesh(
    new T.SphereGeometry(0.0145, 14, 12),
    new T.MeshStandardMaterial({ color: 0x3a2018, roughness: 0.9 })
  );
  socket.scale.set(1.05, 0.85, 0.55);
  socket.position.z = -0.003;
  eyeGroup.add(socket);

  // Eyeball (rotates for eye tracking)
  const ball = new T.Group();
  const scleraMat = new T.MeshPhysicalMaterial({
    color: 0xf2ece4,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const sclera = new T.Mesh(new T.SphereGeometry(0.012, 16, 14), scleraMat);
  ball.add(sclera);

  const irisMat = new T.MeshPhysicalMaterial({
    color: irisColor,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const iris = new T.Mesh(new T.SphereGeometry(0.0068, 14, 10), irisMat);
  iris.scale.set(1, 1, 0.45);
  iris.position.z = 0.0098;
  ball.add(iris);

  const pupil = new T.Mesh(
    new T.SphereGeometry(0.0034, 10, 8),
    new T.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.05, clearcoat: 1.0 })
  );
  pupil.scale.set(1, 1, 0.4);
  pupil.position.z = 0.0114;
  ball.add(pupil);

  eyeGroup.add(ball);

  // Upper eyelid (rotates around X to blink)
  const upperLid = new T.Group();
  const uLidMesh = new T.Mesh(
    new T.SphereGeometry(0.0134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    skinMat
  );
  uLidMesh.rotation.x = -0.35;
  upperLid.add(uLidMesh);
  eyeGroup.add(upperLid);

  // Lower eyelid
  const lowerLid = new T.Group();
  const lLidMesh = new T.Mesh(
    new T.SphereGeometry(0.0132, 14, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42),
    skinMat
  );
  lLidMesh.rotation.x = 0.25;
  lowerLid.add(lLidMesh);
  eyeGroup.add(lowerLid);

  return { eyeGroup, ball, upperLid, lowerLid };
}

/**
 * Creates a complete, anatomically proportioned, articulated Roman human figure.
 * Total standing height: 1.77m, eyes at y = 1.65m, facing +Z.
 */
export function createHuman(options = {}) {
  const {
    skinHex = MAT.skin,
    shadowHex = MAT.shadow,
    hairHex = 0x261c16,
    irisHex = 0x3b2c20,
    stubble = 0.25,
    weathering = 0.35,
    scar = false,
    hairStyle = 'roman',
    seed = 1,
    scale = 1.0,
  } = options;

  const skinTex = createSkinTexture({ baseHex: skinHex, shadowHex, stubble, weathering, scar, seed });
  const skinMat = new T.MeshStandardMaterial({
    map: skinTex,
    roughness: 0.62,
    metalness: 0.02,
  });
  const lipMat = new T.MeshStandardMaterial({
    color: new T.Color(skinHex).lerp(new T.Color(0x8e3b34), 0.45),
    roughness: 0.44,
    metalness: 0.02,
  });
  const hairMat = new T.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.86,
    metalness: 0.04,
  });

  const root = new T.Group();
  root.scale.setScalar(scale);

  // Pelvis at y = 0.93m (legs = 0.43 + 0.42 + 0.08 ankle = 0.93)
  const pelvis = new T.Group();
  pelvis.position.set(0, 0.93, 0);
  root.add(pelvis);

  const pelvisMesh = new T.Mesh(new T.SphereGeometry(0.135, 16, 12), skinMat);
  pelvisMesh.scale.set(1.12, 0.72, 0.82);
  pelvis.add(pelvisMesh);

  // Spine & Chest
  const spine = new T.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const abdomen = new T.Mesh(createLimbGeometry(0.22, 0.145, 0.128, 0.132, 16), skinMat);
  abdomen.position.set(0, 0.22, 0);
  abdomen.scale.set(1.05, 1, 0.78);
  spine.add(abdomen);

  const chest = new T.Group();
  chest.position.set(0, 0.22, 0); // y = 1.23m world
  spine.add(chest);

  const ribcage = new T.Mesh(createLimbGeometry(0.26, 0.175, 0.165, 0.142, 18), skinMat);
  ribcage.position.set(0, 0.24, 0);
  ribcage.scale.set(1.12, 1, 0.76);
  chest.add(ribcage);

  // Neck (y = 1.46m -> 1.59m)
  const neck = new T.Group();
  neck.position.set(0, 0.24, 0); // y = 1.47m world
  chest.add(neck);

  const neckMesh = new T.Mesh(createLimbGeometry(0.14, 0.056, 0.052, 0.062, 14), skinMat);
  neckMesh.position.set(0, 0.13, 0);
  neck.add(neckMesh);

  // Head (pivot at y = 1.59m, eyes at +0.06 = 1.65m, crown at +0.18 = 1.77m)
  const head = new T.Group();
  head.position.set(0, 0.12, 0.005);
  neck.add(head);

  const cranium = new T.Mesh(createSculptedHeadGeometry(), skinMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Nose
  const nose = new T.Mesh(createNoseGeometry(), skinMat);
  nose.position.set(0, 0.042, 0.098);
  nose.rotation.x = -0.14;
  head.add(nose);

  // Ears
  const earGeo = createEarGeometry();
  const earL = new T.Mesh(earGeo, skinMat);
  earL.position.set(0.091, 0.046, -0.004);
  earL.rotation.y = 0.22;
  head.add(earL);

  const earR = new T.Mesh(earGeo, skinMat);
  earR.position.set(-0.091, 0.046, -0.004);
  earR.rotation.y = -0.22;
  head.add(earR);

  // Wet inset eyes + articulated eyelids
  const eyeL = createEye(skinMat, irisHex);
  eyeL.eyeGroup.position.set(0.032, 0.060, 0.086);
  head.add(eyeL.eyeGroup);

  const eyeR = createEye(skinMat, irisHex);
  eyeR.eyeGroup.position.set(-0.032, 0.060, 0.086);
  head.add(eyeR.eyeGroup);

  // Articulated Brows
  const browGeo = new T.CapsuleGeometry(0.0048, 0.024, 4, 8);
  browGeo.rotateZ(Math.PI * 0.5);
  const browL = new T.Mesh(browGeo, hairMat);
  browL.position.set(0.032, 0.078, 0.094);
  browL.rotation.y = 0.16;
  head.add(browL);

  const browR = new T.Mesh(browGeo, hairMat);
  browR.position.set(-0.032, 0.078, 0.094);
  browR.rotation.y = -0.16;
  head.add(browR);

  // Sculpted Upper & Lower Lips + Jaw pivot
  const upperLip = new T.Mesh(new T.CapsuleGeometry(0.0035, 0.028, 4, 10), lipMat);
  upperLip.rotation.z = Math.PI * 0.5;
  upperLip.scale.set(1, 1, 0.72);
  upperLip.position.set(0, 0.005, 0.090);
  head.add(upperLip);

  const jaw = new T.Group();
  jaw.position.set(0, 0.012, 0.02);
  head.add(jaw);

  const lowerLip = new T.Mesh(new T.CapsuleGeometry(0.0037, 0.025, 4, 10), lipMat);
  lowerLip.rotation.z = Math.PI * 0.5;
  lowerLip.scale.set(1, 1, 0.76);
  lowerLip.position.set(0, -0.014, 0.066);
  jaw.add(lowerLip);

  // Hair
  const hair = createHairMesh(hairMat, hairStyle);
  head.add(hair);

  // Arms (shoulders at y = 1.43m)
  const buildArm = (side) => {
    const shoulder = new T.Group();
    shoulder.position.set(side * 0.198, 0.20, 0);
    chest.add(shoulder);

    const deltoid = new T.Mesh(new T.SphereGeometry(0.058, 12, 10), skinMat);
    shoulder.add(deltoid);

    const upperArm = new T.Mesh(createLimbGeometry(0.30, 0.050, 0.044, 0.038, 12), skinMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new T.Group();
    elbow.position.set(0, -0.30, 0);
    shoulder.add(elbow);
    elbow.add(new T.Mesh(new T.SphereGeometry(0.041, 20, 14), skinMat));

    const forearm = new T.Mesh(createLimbGeometry(0.27, 0.042, 0.037, 0.028, 12), skinMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const wrist = new T.Group();
    wrist.position.set(0, -0.27, 0);
    elbow.add(wrist);
    wrist.add(new T.Mesh(new T.SphereGeometry(0.029, 20, 14), skinMat));

    const handObj = createHand(skinMat, side);
    wrist.add(handObj.hand);

    return { shoulder, elbow, wrist, ...handObj };
  };

  const armL = buildArm(1);
  const armR = buildArm(-1);

  // Legs (hips at y = 0.93m, thigh 0.43m, shin 0.42m, ankle at 0.08m -> sole at y = 0)
  const buildLeg = (side) => {
    const hip = new T.Group();
    hip.position.set(side * 0.095, -0.02, 0);
    pelvis.add(hip);

    const thigh = new T.Mesh(createLimbGeometry(0.43, 0.080, 0.068, 0.054, 14), skinMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new T.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);
    knee.add(new T.Mesh(new T.SphereGeometry(0.055, 20, 14), skinMat));

    const shin = new T.Mesh(createLimbGeometry(0.42, 0.053, 0.056, 0.037, 14), skinMat);
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new T.Group();
    ankle.position.set(0, -0.42, 0);
    knee.add(ankle);
    ankle.add(new T.Mesh(new T.SphereGeometry(0.038, 20, 14), skinMat));

    // Foot rests cleanly from ankle (y=0.06) down to ground (y=0)
    const footMesh = new T.Mesh(new T.BoxGeometry(0.088, 0.058, 0.22), skinMat);
    footMesh.position.set(0, -0.031, 0.052);
    footMesh.castShadow = true;
    ankle.add(footMesh);

    return { hip, knee, ankle, footMesh };
  };

  const legL = buildLeg(1);
  const legR = buildLeg(-1);

  // Rig state helpers
  const rig = {
    root,
    pelvis,
    spine,
    chest,
    neck,
    head,
    jaw,
    browL,
    browR,
    eyeL,
    eyeR,
    hair,
    armL,
    armR,
    legL,
    legR,
    skinMat,
    hairMat,
    lipMat,
    skinTex,
  };

  /**
   * Sets facial expression: 'neutral' | 'stern' | 'strain' | 'shout' | 'triumph' | 'alert'
   */
  rig.setExpression = (expr = 'neutral', intensity = 1.0) => {
    const k = intensity;
    browL.position.y = 0.078;
    browR.position.y = 0.078;
    browL.rotation.z = 0;
    browR.rotation.z = 0;
    jaw.rotation.x = 0;
    eyeL.lowerLid.rotation.x = 0;
    eyeR.lowerLid.rotation.x = 0;

    if (expr === 'stern') {
      browL.position.y -= 0.004 * k;
      browR.position.y -= 0.004 * k;
      browL.rotation.z = 0.16 * k;
      browR.rotation.z = -0.16 * k;
      eyeL.lowerLid.rotation.x = -0.12 * k;
      eyeR.lowerLid.rotation.x = -0.12 * k;
    } else if (expr === 'strain') {
      browL.position.y -= 0.005 * k;
      browR.position.y -= 0.005 * k;
      browL.rotation.z = 0.22 * k;
      browR.rotation.z = -0.22 * k;
      jaw.rotation.x = 0.12 * k;
      eyeL.lowerLid.rotation.x = -0.18 * k;
      eyeR.lowerLid.rotation.x = -0.18 * k;
    } else if (expr === 'shout') {
      browL.position.y += 0.004 * k;
      browR.position.y += 0.004 * k;
      browL.rotation.z = 0.12 * k;
      browR.rotation.z = -0.12 * k;
      jaw.rotation.x = 0.26 * k;
    } else if (expr === 'alert') {
      browL.position.y += 0.004 * k;
      browR.position.y += 0.004 * k;
    } else if (expr === 'triumph') {
      browL.position.y += 0.002 * k;
      browR.position.y += 0.002 * k;
      jaw.rotation.x = 0.04 * k;
    }
  };

  /**
   * Sets eyelid blink closure 0 (open) .. 1 (closed).
   */
  rig.setBlink = (amount) => {
    const a = Math.max(0, Math.min(1, amount));
    eyeL.upperLid.rotation.x = a * 0.72;
    eyeR.upperLid.rotation.x = a * 0.72;
  };

  /**
   * Rotates eyes smoothly toward a relative yaw/pitch target.
   */
  rig.setEyeLook = (yaw = 0, pitch = 0) => {
    const y = Math.max(-0.28, Math.min(0.28, yaw));
    const p = Math.max(-0.18, Math.min(0.18, pitch));
    eyeL.ball.rotation.set(p, y, 0);
    eyeR.ball.rotation.set(p, y, 0);
  };

  /**
   * Curls fingers on left or right hand for gripping props (0=open, 1=tight grip).
   */
  rig.setGrip = (side, amount = 1.0) => {
    const arm = side === 'L' ? armL : armR;
    arm.fingers.rotation.x = amount * 1.15;
  };

  return rig;
}
