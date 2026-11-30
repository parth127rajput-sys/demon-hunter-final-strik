import * as THREE from 'three';
import { ARENA_RADIUS, CharacterDef, EnemyType } from './types';

export interface ArticulatedPlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  scarf: THREE.Mesh;
  swordBlade: THREE.Mesh;
  swordMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
}

export interface ArticulatedEnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  weaponPivot: THREE.Group;
  telegraphRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: number[];
}

export interface ForestEnvRefs {
  group: THREE.Group;
  moonMesh: THREE.Mesh;
  moonMat: THREE.MeshBasicMaterial;
  lanternLights: THREE.PointLight[];
  lanternEmissives: THREE.MeshStandardMaterial[];
}

// Shared radial contact shadow texture
let cachedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedShadowTex = tex;
  return tex;
}

function createGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dark mossy midnight earth base
  ctx.fillStyle = '#0f1722';
  ctx.fillRect(0, 0, 512, 512);

  // Organic moss & soil variation
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 4 + Math.random() * 18;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(20, 44, 42, 0.28)'
        : i % 3 === 1
          ? 'rgba(30, 41, 59, 0.32)'
          : 'rgba(10, 14, 24, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flagstone radial tile hints
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx < 512; gx += 64) {
    for (let gy = 0; gy < 512; gy += 64) {
      ctx.strokeRect(gx + 3, gy + 3, 58, 58);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createContactShadow(radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2.2, radius * 2.2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

export function buildPlayableCharacter3D(def: CharacterDef): ArticulatedPlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const contactShadow = createContactShadow(0.7);
  root.add(contactShadow);

  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.05,
  });
  const haoriMat = new THREE.MeshStandardMaterial({
    color: def.haoriColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.haoriAccentColor,
    roughness: 0.65,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfde2d0,
    roughness: 0.65,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: def.hairColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: def.scarfColor,
    roughness: 0.7,
    metalness: 0.05,
  });
  const swordMat = new THREE.MeshStandardMaterial({
    color: def.bladeColor,
    roughness: 0.18,
    metalness: 0.92,
    emissive: new THREE.Color(def.bladeColor),
    emissiveIntensity: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.88,
  });

  // Legs (pivoted at hip y = 0.75)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.75, 0);
  const legGeo = new THREE.BoxGeometry(0.22, 0.75, 0.24);
  const leftLegMesh = new THREE.Mesh(legGeo, clothMat);
  leftLegMesh.position.y = -0.375;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.75, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, clothMat);
  rightLegMesh.position.y = -0.375;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  bodyPivot.add(rightLeg);

  // Torso + Haori Coat
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.34), clothMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const haori = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.76, 0.4), haoriMat);
  haori.position.set(0, 1.08, -0.02);
  haori.castShadow = true;
  bodyPivot.add(haori);

  // Sash Belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.42), accentMat);
  belt.position.y = 0.86;
  bodyPivot.add(belt);

  // Flowing Scarf
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.75), scarfMat);
  scarf.position.set(0, 1.44, -0.38);
  scarf.rotation.x = 0.35;
  scarf.castShadow = true;
  bodyPivot.add(scarf);

  // Head & Anime Hair Spikes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  head.position.y = 1.72;
  head.castShadow = true;
  bodyPivot.add(head);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), hairMat);
  hairCrown.position.set(0, 1.78, -0.04);
  hairCrown.scale.set(1.02, 0.95, 1.08);
  bodyPivot.add(hairCrown);

  // Headband
  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.07, 16), scarfMat);
  headband.position.y = 1.79;
  bodyPivot.add(headband);

  // Left Arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.4, 0);
  const armGeo = new THREE.BoxGeometry(0.18, 0.56, 0.2);
  const leftArmMesh = new THREE.Mesh(armGeo, haoriMat);
  leftArmMesh.position.y = -0.24;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  bodyPivot.add(leftArm);

  // Right Arm + Katana
  const rightArm = new THREE.Group();
  rightArm.position.set(0.39, 1.4, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, haoriMat);
  rightArmMesh.position.y = -0.24;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.48, 0.08);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 8), clothMat);
  hilt.rotation.x = Math.PI / 2;
  swordPivot.add(hilt);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), goldMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.z = 0.16;
  swordPivot.add(tsuba);

  const bladeLen = def.id === 'kaede' ? 1.55 : 1.32;
  const swordBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.085, bladeLen),
    swordMat
  );
  swordBlade.position.z = 0.16 + bladeLen / 2;
  swordBlade.castShadow = true;
  swordPivot.add(swordBlade);

  rightArm.add(swordPivot);
  bodyPivot.add(rightArm);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    rightArm,
    leftArm,
    scarf,
    swordBlade,
    swordMat,
    contactShadow,
  };
}

export function buildEnemy3D(type: EnemyType): ArticulatedEnemyRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const weaponPivot = new THREE.Group();
  root.add(bodyPivot);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const trackMat = (color: number, roughness: number, metalness = 0.1, emissive = 0x000000) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity: emissive ? 0.45 : 0,
    });
    flashMaterials.push(mat);
    baseColors.push(color);
    return mat;
  };

  const shadowRadius =
    type === 'boss'
      ? 1.55
      : type === 'spider_queen'
        ? 1.45
        : type === 'miniboss'
          ? 1.15
          : type === 'oni'
            ? 0.95
            : 0.65;
  const contactShadow = createContactShadow(shadowRadius);
  root.add(contactShadow);

  // Crimson windup telegraph ring on ground
  const ringRadius =
    type === 'boss' ? 2.1 : type === 'spider_queen' ? 1.9 : type === 'miniboss' ? 1.55 : 1.1;
  const telegraphGeo = new THREE.RingGeometry(ringRadius * 0.78, ringRadius, 32);
  telegraphGeo.rotateX(-Math.PI / 2);
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(telegraphGeo, telegraphMat);
  telegraphRing.position.y = 0.05;
  root.add(telegraphRing);

  const hornMat = trackMat(0xfef3c7, 0.38, 0.08);
  const eyeMat = new THREE.MeshBasicMaterial({ color: type === 'kitsune' ? 0x38bdf8 : 0xef4444 });

  if (type === 'imp') {
    const skin = trackMat(0x3b0764, 0.78);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), skin);
    body.position.y = 0.65;
    body.scale.set(1, 1.18, 0.95);
    body.castShadow = true;
    bodyPivot.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), skin);
    head.position.set(0, 1.22, 0.12);
    head.castShadow = true;
    bodyPivot.add(head);

    const hornGeo = new THREE.ConeGeometry(0.07, 0.34, 8);
    const hL = new THREE.Mesh(hornGeo, hornMat);
    hL.position.set(-0.14, 1.5, 0.1);
    hL.rotation.z = 0.3;
    const hR = new THREE.Mesh(hornGeo, hornMat);
    hR.position.set(0.14, 1.5, 0.1);
    hR.rotation.z = -0.3;
    bodyPivot.add(hL, hR);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), eyeMat);
    eyes.position.set(0, 1.25, 0.36);
    bodyPivot.add(eyes);

    weaponPivot.position.set(0.36, 0.85, 0.25);
    const claw = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.55),
      trackMat(0x94a3b8, 0.3, 0.8)
    );
    claw.position.z = 0.25;
    weaponPivot.add(claw);
    bodyPivot.add(weaponPivot);
  } else if (type === 'stalker') {
    const cloak = trackMat(0x1e1b4b, 0.82);
    const mask = trackMat(0xb91c1c, 0.45);
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.35, 10), cloak);
    body.position.y = 0.72;
    body.castShadow = true;
    bodyPivot.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), mask);
    head.position.y = 1.56;
    head.castShadow = true;
    bodyPivot.add(head);

    // Tengu Wings
    const wingGeo = new THREE.BoxGeometry(0.9, 0.45, 0.08);
    const wL = new THREE.Mesh(wingGeo, cloak);
    wL.position.set(-0.56, 1.22, -0.22);
    wL.rotation.z = 0.35;
    const wR = new THREE.Mesh(wingGeo, cloak);
    wR.position.set(0.56, 1.22, -0.22);
    wR.rotation.z = -0.35;
    bodyPivot.add(wL, wR);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), eyeMat);
    eyes.position.set(0, 1.58, 0.22);
    bodyPivot.add(eyes);

    weaponPivot.position.set(0.38, 1.15, 0.2);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.09, 1.15),
      trackMat(0xe2e8f0, 0.2, 0.9)
    );
    blade.position.z = 0.55;
    weaponPivot.add(blade);
    bodyPivot.add(weaponPivot);
  } else if (type === 'oni') {
    const skin = trackMat(0x991b1b, 0.72);
    const armor = trackMat(0x1e293b, 0.45, 0.55);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.65), skin);
    torso.position.y = 1.32;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.68, 0.68), armor);
    waist.position.y = 0.45;
    waist.castShadow = true;
    bodyPivot.add(waist);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), skin);
    head.position.y = 2.2;
    head.castShadow = true;
    bodyPivot.add(head);

    const hornGeo = new THREE.ConeGeometry(0.09, 0.52, 8);
    const hL = new THREE.Mesh(hornGeo, hornMat);
    hL.position.set(-0.2, 2.55, 0.08);
    hL.rotation.z = 0.28;
    const hR = new THREE.Mesh(hornGeo, hornMat);
    hR.position.set(0.2, 2.55, 0.08);
    hR.rotation.z = -0.28;
    bodyPivot.add(hL, hR);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.1), eyeMat);
    eyes.position.set(0, 2.22, 0.32);
    bodyPivot.add(eyes);

    // Kanabo War Club
    weaponPivot.position.set(0.65, 1.45, 0.25);
    const club = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.08, 1.65, 10),
      trackMat(0x334155, 0.4, 0.8)
    );
    club.rotation.x = Math.PI / 2;
    club.position.z = 0.7;
    club.castShadow = true;
    weaponPivot.add(club);
    bodyPivot.add(weaponPivot);
  } else if (type === 'spider') {
    // Venom Spider Demon
    const shell = trackMat(0x581c87, 0.48, 0.25);
    const legMat = trackMat(0x1e1b4b, 0.6, 0.2);

    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), shell);
    abdomen.position.set(0, 0.62, -0.45);
    abdomen.scale.set(1.1, 0.85, 1.3);
    abdomen.castShadow = true;
    bodyPivot.add(abdomen);

    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), shell);
    thorax.position.set(0, 0.68, 0.28);
    thorax.castShadow = true;
    bodyPivot.add(thorax);

    // 6 Arachnid Legs
    for (let side of [-1, 1]) {
      for (let idx = 0; idx < 3; idx++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.09), legMat);
        leg.position.set(side * 0.56, 0.44, -0.25 + idx * 0.32);
        leg.rotation.z = side * -0.55;
        leg.castShadow = true;
        bodyPivot.add(leg);
      }
    }

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), eyeMat);
    eyes.position.set(0, 0.74, 0.62);
    bodyPivot.add(eyes);

    weaponPivot.position.set(0, 0.65, 0.58);
    const fangs = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.32, 6),
      trackMat(0xa855f7, 0.3, 0.2, 0x7e22ce)
    );
    fangs.rotation.x = Math.PI / 2;
    weaponPivot.add(fangs);
    bodyPivot.add(weaponPivot);
  } else if (type === 'kitsune') {
    // Frost Kitsune Wraith
    const robe = trackMat(0xe2e8f0, 0.72, 0.05);
    const indigo = trackMat(0x1e3a8a, 0.6, 0.15);

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.48, 12), robe);
    body.position.y = 0.8;
    body.castShadow = true;
    bodyPivot.add(body);

    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.35, 12), indigo);
    sash.position.y = 1.05;
    bodyPivot.add(sash);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), robe);
    head.position.y = 1.72;
    head.castShadow = true;
    bodyPivot.add(head);

    // Fox Ears
    const earGeo = new THREE.ConeGeometry(0.09, 0.3, 6);
    const earL = new THREE.Mesh(earGeo, indigo);
    earL.position.set(-0.14, 2.02, 0);
    const earR = new THREE.Mesh(earGeo, indigo);
    earR.position.set(0.14, 2.02, 0);
    bodyPivot.add(earL, earR);

    // 5 Fanned Spirit Tails
    for (let t = -2; t <= 2; t++) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 8), indigo);
      tail.position.set(t * 0.18, 0.95, -0.45);
      tail.rotation.x = -0.95;
      tail.rotation.z = t * -0.25;
      bodyPivot.add(tail);
    }

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.08), eyeMat);
    eyes.position.set(0, 1.73, 0.22);
    bodyPivot.add(eyes);

    weaponPivot.position.set(0.36, 1.25, 0.22);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      trackMat(0x38bdf8, 0.2, 0.1, 0x0284c7)
    );
    weaponPivot.add(orb);
    bodyPivot.add(weaponPivot);
  } else if (type === 'miniboss') {
    // Gozu, Iron Juggernaut
    const armor = trackMat(0x1f2937, 0.35, 0.8);
    const trim = trackMat(0xd97706, 0.28, 0.85);
    const skin = trackMat(0x7f1d1d, 0.65);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.5, 0.82), armor);
    torso.position.y = 1.55;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.45, 0.88), trim);
    chestPlate.position.y = 1.85;
    bodyPivot.add(chestPlate);

    const legs = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.72), armor);
    legs.position.y = 0.45;
    legs.castShadow = true;
    bodyPivot.add(legs);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), skin);
    head.position.y = 2.55;
    head.castShadow = true;
    bodyPivot.add(head);

    const hornGeo = new THREE.ConeGeometry(0.12, 0.75, 8);
    const hL = new THREE.Mesh(hornGeo, trim);
    hL.position.set(-0.34, 2.86, 0.1);
    hL.rotation.z = 0.55;
    const hR = new THREE.Mesh(hornGeo, trim);
    hR.position.set(0.34, 2.86, 0.1);
    hR.rotation.z = -0.55;
    bodyPivot.add(hL, hR);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.12), eyeMat);
    eyes.position.set(0, 2.58, 0.36);
    bodyPivot.add(eyes);

    weaponPivot.position.set(0.85, 1.65, 0.25);
    const glaiveShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), armor);
    glaiveShaft.rotation.x = Math.PI / 2;
    glaiveShaft.position.z = 0.9;
    const glaiveBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.9), trim);
    glaiveBlade.position.z = 2.0;
    weaponPivot.add(glaiveShaft, glaiveBlade);
    bodyPivot.add(weaponPivot);
  } else if (type === 'spider_queen') {
    // Rui, Arachnid Matriarch (Level 2 Boss)
    const carapace = trackMat(0x4c1d95, 0.35, 0.45, 0x2e1065);
    const legMat = trackMat(0x1e1b4b, 0.55, 0.35);
    const crystal = trackMat(0xc084fc, 0.2, 0.2, 0x9333ea);

    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 14), carapace);
    abdomen.position.set(0, 1.15, -0.85);
    abdomen.scale.set(1.15, 0.9, 1.35);
    abdomen.castShadow = true;
    bodyPivot.add(abdomen);

    const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystal);
    crystalCore.position.set(0, 1.95, -0.85);
    bodyPivot.add(crystalCore);

    const thorax = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.15, 10), carapace);
    thorax.position.set(0, 1.4, 0.42);
    thorax.castShadow = true;
    bodyPivot.add(thorax);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), carapace);
    head.position.set(0, 2.18, 0.52);
    head.castShadow = true;
    bodyPivot.add(head);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 6), crystal);
    crown.position.set(0, 2.65, 0.52);
    bodyPivot.add(crown);

    for (const side of [-1, 1]) {
      for (let idx = 0; idx < 4; idx++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 0.14), legMat);
        leg.position.set(side * 1.1, 0.72, -0.55 + idx * 0.48);
        leg.rotation.z = side * -0.52;
        leg.castShadow = true;
        bodyPivot.add(leg);
      }
    }

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.12), eyeMat);
    eyes.position.set(0, 2.22, 0.85);
    bodyPivot.add(eyes);

    weaponPivot.position.set(0, 1.45, 0.85);
    const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8), crystal);
    stinger.rotation.x = Math.PI / 2;
    weaponPivot.add(stinger);
    bodyPivot.add(weaponPivot);
  } else {
    // Kurokaze, Crimson Moon Overlord (Final Boss)
    const crimsonArmor = trackMat(0x881337, 0.38, 0.65, 0x4c0519);
    const darkMantle = trackMat(0x180a1c, 0.85, 0.1);
    const goldCrown = trackMat(0xfbbf24, 0.22, 0.9);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.75, 0.95), crimsonArmor);
    torso.position.y = 1.85;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1.05, 10), darkMantle);
    skirt.position.y = 0.55;
    skirt.castShadow = true;
    bodyPivot.add(skirt);

    // Towering Demon Wings
    const wingGeo = new THREE.BoxGeometry(1.9, 1.1, 0.1);
    const wL = new THREE.Mesh(wingGeo, darkMantle);
    wL.position.set(-1.35, 2.25, -0.45);
    wL.rotation.z = 0.4;
    wL.rotation.y = -0.25;
    const wR = new THREE.Mesh(wingGeo, darkMantle);
    wR.position.set(1.35, 2.25, -0.45);
    wR.rotation.z = -0.4;
    wR.rotation.y = 0.25;
    bodyPivot.add(wL, wR);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), crimsonArmor);
    head.position.y = 3.05;
    head.castShadow = true;
    bodyPivot.add(head);

    // Golden Crown Horns
    const hornGeo = new THREE.ConeGeometry(0.14, 0.95, 8);
    const hL = new THREE.Mesh(hornGeo, goldCrown);
    hL.position.set(-0.34, 3.55, 0.08);
    hL.rotation.z = 0.42;
    const hR = new THREE.Mesh(hornGeo, goldCrown);
    hR.position.set(0.34, 3.55, 0.08);
    hR.rotation.z = -0.42;
    bodyPivot.add(hL, hR);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.12), eyeMat);
    eyes.position.set(0, 3.08, 0.42);
    bodyPivot.add(eyes);

    // Demon Odachi Blade
    weaponPivot.position.set(0.95, 1.95, 0.3);
    const odachi = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.18, 2.85),
      trackMat(0xfca5a5, 0.2, 0.85, 0xdc2626)
    );
    odachi.position.z = 1.4;
    odachi.castShadow = true;
    weaponPivot.add(odachi);
    bodyPivot.add(weaponPivot);
  }

  return {
    root,
    bodyPivot,
    weaponPivot,
    telegraphRing,
    contactShadow,
    flashMaterials,
    baseColors,
  };
}

export function buildForestEnvironment3D(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ForestEnvRefs {
  const group = new THREE.Group();

  // Expansive Forest Ground (radius 95 so there is never an abrupt edge or void)
  const groundTex = createGroundTexture(maxAnisotropy);
  const groundGeo = new THREE.CircleGeometry(95, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.92,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Shrine Clearing Inner Stone Ring (offset y=0.015 to avoid coplanar Z-fighting)
  const ringGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.5, ARENA_RADIUS + 0.35, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
    metalness: 0.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.015;
  ring.receiveShadow = true;
  group.add(ring);

  // Ancient Wooden Torii Gate on North Perimeter (z = -ARENA_RADIUS - 2)
  const torii = new THREE.Group();
  torii.position.set(0, 0, -ARENA_RADIUS - 2.5);
  const toriiRed = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 });
  const toriiDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  const pillarGeo = new THREE.CylinderGeometry(0.45, 0.52, 8.6, 12);
  const pL = new THREE.Mesh(pillarGeo, toriiRed);
  pL.position.set(-4.2, 4.3, 0);
  pL.castShadow = true;
  const pR = new THREE.Mesh(pillarGeo, toriiRed);
  pR.position.set(4.2, 4.3, 0);
  pR.castShadow = true;

  const baseGeo = new THREE.CylinderGeometry(0.65, 0.72, 1.1, 12);
  const bL = new THREE.Mesh(baseGeo, toriiDark);
  bL.position.set(-4.2, 0.55, 0);
  const bR = new THREE.Mesh(baseGeo, toriiDark);
  bR.position.set(4.2, 0.55, 0);

  const nuki = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.55, 0.6), toriiRed);
  nuki.position.set(0, 6.7, 0);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.85, 1.1), toriiDark);
  kasagi.position.set(0, 8.75, 0);
  kasagi.castShadow = true;

  torii.add(pL, pR, bL, bR, nuki, kasagi);
  group.add(torii);

  // Full Moon in the Midnight Sky
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(7.5, 24, 20), moonMat);
  moonMesh.position.set(16, 36, -68);
  group.add(moonMesh);

  // Glowing Stone Lanterns (Toro) around the Arena Perimeter
  const lanternLights: THREE.PointLight[] = [];
  const lanternEmissives: THREE.MeshStandardMaterial[] = [];
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 });
  const lanternPositions = [
    [-16, -16],
    [16, -16],
    [-21, 5],
    [21, 5],
    [-12, 19],
    [12, 19],
  ];

  lanternPositions.forEach(([lx, lz], idx) => {
    const lantern = new THREE.Group();
    lantern.position.set(lx, 0, lz);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.2, 8), stoneMat);
    post.position.y = 1.1;
    post.castShadow = true;

    const emissiveMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    lanternEmissives.push(emissiveMat);

    const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), emissiveMat);
    chamber.position.y = 2.5;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.65, 4), stoneMat);
    roof.position.y = 3.12;
    roof.rotation.y = Math.PI / 4;

    lantern.add(post, chamber, roof);
    group.add(lantern);

    // Add real PointLights on first 4 lanterns for warm-cool contrast
    if (idx < 4 && !isSoftwareGl) {
      const pl = new THREE.PointLight(0xf59e0b, 14, 22, 1.8);
      pl.position.set(lx, 2.7, lz);
      group.add(pl);
      lanternLights.push(pl);
    }
  });

  // Instanced Japanese Cedar Trunks & Foliage Canopies ringing the clearing
  const treeCount = 68;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.72, 12, 8);
  trunkGeo.translate(0, 6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1e1612, roughness: 0.95 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const crownGeo = new THREE.ConeGeometry(3.4, 9.5, 7);
  crownGeo.translate(0, 12.5, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x0f2922, roughness: 0.88 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.08;
    const dist = ARENA_RADIUS + 4.5 + (i % 5) * 3.8 + Math.random() * 2.5;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    const scale = 0.85 + Math.random() * 0.45;

    dummy.position.set(tx, 0, tz);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    dummy.scale.set(scale, scale * (0.9 + Math.random() * 0.35), scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.42 + Math.random() * 0.04, 0.38, 0.11 + Math.random() * 0.05);
    crowns.setColorAt(i, tint);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // Instanced Mossy Perimeter Boulders
  const rockCount = 26;
  const rockGeo = new THREE.DodecahedronGeometry(1.2, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + 0.15;
    const dist = ARENA_RADIUS + 1.8 + (i % 3) * 1.4;
    dummy.position.set(Math.cos(angle) * dist, 0.45, Math.sin(angle) * dist);
    dummy.rotation.set(Math.random(), Math.random(), Math.random());
    dummy.scale.set(0.8 + Math.random() * 0.9, 0.55 + Math.random() * 0.5, 0.8 + Math.random() * 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  scene.add(group);
  return { group, moonMesh, moonMat, lanternLights, lanternEmissives };
}
