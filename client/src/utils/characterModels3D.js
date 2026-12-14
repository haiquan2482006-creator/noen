import * as THREE from 'three';

export const CHARACTER_LIST = [
  { id: 'santa', name: 'Ông Già Noel', desc: 'Áo nhung đỏ, râu trắng và túi quà ấm áp' },
  { id: 'reindeer', name: 'Tuần Lộc Rudolph', desc: 'Gạc gỗ 3D và chiếc mũi đỏ phát sáng' },
  { id: 'snowman', name: 'Người Tuyết', desc: 'Mũ chóp đen, mũi cà rốt và khăn choàng đỏ' },
  { id: 'elf', name: 'Yêu Tinh Noel', desc: 'Mũ chuông vàng, tai nhọn và áo xanh lễ hội' },
  { id: 'angel', name: 'Thiên Thần Tuyết', desc: 'Đôi cánh trắng vỗ nhẹ, vòng hào quang & đũa sao' },
  { id: 'bear', name: 'Gấu Bông Mùa Đông', desc: 'Gấu bông ấm áp đội mũ Noel và khăn quàng đỏ' },
];

export function normalizeCharacterId(raw) {
  const id = String(raw || 'santa').trim().toLowerCase();
  const valid = ['santa', 'reindeer', 'snowman', 'elf', 'angel', 'bear'];
  return valid.includes(id) ? id : 'santa';
}

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.48,
    metalness: opts.metalness ?? 0.08,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

function addCuteEyes(headGroup, y = 0.04, z = 0.43, spacing = 0.16) {
  const eyeMat = makeMat(0x141a24, { roughness: 0.15, metalness: 0.2 });
  const shineMat = makeMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.1 });
  const blushMat = makeMat(0xfb7185, { roughness: 0.7 });

  const eyeGeo = new THREE.SphereGeometry(0.056, 16, 16);
  const shineGeo = new THREE.SphereGeometry(0.02, 10, 10);
  const blushGeo = new THREE.SphereGeometry(0.068, 12, 12);
  blushGeo.scale(1.25, 0.7, 0.45);

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * spacing, y, z);
    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(side * spacing + 0.018, y + 0.02, z + 0.044);
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * (spacing + 0.11), y - 0.1, z - 0.03);
    headGroup.add(eye, shine, blush);
  });
}

function createStarMesh(colorHex = 0xffdf73, scale = 1) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 0.18 * scale : 0.075 * scale;
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04 * scale,
    bevelEnabled: true,
    bevelThickness: 0.015 * scale,
    bevelSize: 0.012 * scale,
    bevelSegments: 2,
  });
  geo.center();
  const mat = makeMat(colorHex, {
    emissive: colorHex,
    emissiveIntensity: 0.65,
    metalness: 0.78,
    roughness: 0.18,
  });
  return new THREE.Mesh(geo, mat);
}

// 1. SANTA CLAUS 3D
function buildSanta() {
  const root = new THREE.Group();
  const redMat = makeMat(0xd62839, { roughness: 0.46 });
  const whiteMat = makeMat(0xf8fafc, { roughness: 0.65 });
  const skinMat = makeMat(0xfbd3b4, { roughness: 0.5 });
  const beltMat = makeMat(0x1e293b, { roughness: 0.35, metalness: 0.25 });
  const goldMat = makeMat(0xf6c453, { roughness: 0.2, metalness: 0.85, emissive: 0xd99b26, emissiveIntensity: 0.18 });
  const bootMat = makeMat(0x1f2937, { roughness: 0.4 });

  // Boots
  [-0.24, 0.24].forEach((x) => {
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), bootMat);
    boot.scale.set(1, 0.72, 1.3);
    boot.position.set(x, -1.06, 0.06);
    root.add(boot);
  });

  // Plump Crimson Coat Body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 24), redMat);
  body.scale.set(1.04, 1.05, 0.96);
  body.position.y = -0.34;
  root.add(body);

  // White fur coat trim (bottom + vertical strip)
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.11, 14, 32), whiteMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -0.84;
  root.add(hem);

  const centerFur = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.8, 8, 14), whiteMat);
  centerFur.position.set(0, -0.38, 0.62);
  root.add(centerFur);

  // Black Belt + Gold Buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.08, 12, 32), beltMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = -0.42;
  root.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.08), goldMat);
  buckle.position.set(0, -0.42, 0.69);
  root.add(buckle);

  // Left Arm (holding mini gift)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.62, -0.14, 0.05);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 10, 14), redMat);
  lSleeve.rotation.z = 0.55;
  const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 10, 20), whiteMat);
  lCuff.position.set(-0.18, -0.18, 0.05);
  lCuff.rotation.y = Math.PI / 2;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), whiteMat);
  lHand.position.set(-0.26, -0.22, 0.08);
  const miniGift = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), makeMat(0x1f8a5b, { roughness: 0.35 }));
  miniGift.position.set(-0.34, -0.08, 0.2);
  const miniRib = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.06), goldMat);
  miniRib.position.copy(miniGift.position);
  leftArm.add(lSleeve, lCuff, lHand, miniGift, miniRib);
  root.add(leftArm);

  // Right Waving Arm
  const rightArm = new THREE.Group();
  rightArm.position.set(0.62, -0.1, 0.05);
  const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.38, 10, 14), redMat);
  rSleeve.position.set(0.14, 0.12, 0.05);
  rSleeve.rotation.z = -0.82;
  const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 10, 20), whiteMat);
  rCuff.position.set(0.28, 0.25, 0.08);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), whiteMat);
  rHand.position.set(0.35, 0.32, 0.1);
  rightArm.add(rSleeve, rCuff, rHand);
  root.add(rightArm);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.56;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.48, 28, 24), skinMat);
  head.add(face);
  addCuteEyes(head, 0.08, 0.43, 0.15);

  // Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), makeMat(0xf87171, { roughness: 0.4 }));
  nose.position.set(0, -0.02, 0.48);
  head.add(nose);

  // Fluffy Sculpted 3D Beard & Mustache
  const beardSpheres = [
    [0, -0.34, 0.34, 0.28],
    [-0.22, -0.24, 0.33, 0.22],
    [0.22, -0.24, 0.33, 0.22],
    [-0.34, -0.1, 0.25, 0.18],
    [0.34, -0.1, 0.25, 0.18],
    [0, -0.52, 0.28, 0.2],
  ];
  beardSpheres.forEach(([x, y, z, r]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), whiteMat);
    puff.position.set(x, y, z);
    head.add(puff);
  });

  // Mustache
  [-1, 1].forEach((s) => {
    const stache = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), whiteMat);
    stache.scale.set(1.5, 0.72, 0.8);
    stache.position.set(s * 0.14, -0.12, 0.45);
    stache.rotation.z = -s * 0.25;
    head.add(stache);
  });

  // Santa Hat + Curved Tip + Fluffy Pom-Pom
  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 14, 30), whiteMat);
  hatRim.rotation.x = Math.PI / 2 - 0.12;
  hatRim.position.set(0, 0.34, 0.02);
  head.add(hatRim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.43, 0.85, 24), redMat);
  hatCone.position.set(0.08, 0.74, -0.04);
  hatCone.rotation.z = -0.22;
  head.add(hatCone);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), whiteMat);
  pom.position.set(0.24, 1.12, -0.08);
  head.add(pom);

  root.add(head);

  return {
    group: root,
    animate(t) {
      root.position.y = Math.sin(t * 2.3) * 0.09;
      root.rotation.y = Math.sin(t * 1.1) * 0.26;
      rightArm.rotation.z = Math.sin(t * 5.2) * 0.28;
      head.rotation.z = Math.sin(t * 1.8) * 0.05;
    },
  };
}

// 2. REINDEER RUDOLPH 3D
function buildReindeer() {
  const root = new THREE.Group();
  const furMat = makeMat(0x9a5828, { roughness: 0.6 });
  const darkFur = makeMat(0x5c3012, { roughness: 0.72 });
  const creamMat = makeMat(0xfde6be, { roughness: 0.58 });
  const redScarfMat = makeMat(0xd62839, { roughness: 0.48 });
  const goldMat = makeMat(0xf6c453, { roughness: 0.22, metalness: 0.85 });
  const noseMat = makeMat(0xff2a44, {
    emissive: 0xff2244,
    emissiveIntensity: 1.35,
    roughness: 0.14,
    metalness: 0.15,
  });

  // Hooves
  [-0.24, 0.24].forEach((x) => {
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.26, 14), darkFur);
    hoof.position.set(x, -1.0, 0.06);
    root.add(hoof);
  });

  // Body + Cream Belly
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 26, 22), furMat);
  body.scale.set(0.96, 1.08, 0.94);
  body.position.y = -0.34;
  root.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 18), creamMat);
  belly.scale.set(0.95, 1.05, 0.55);
  belly.position.set(0, -0.38, 0.39);
  root.add(belly);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 10, 14), furMat);
  leftArm.position.set(-0.56, -0.22, 0.12);
  leftArm.rotation.z = 0.55;
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, -0.14, 0.12);
  const rLimb = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 10, 14), furMat);
  rLimb.position.set(0.12, 0.14, 0.04);
  rLimb.rotation.z = -0.75;
  rightArm.add(rLimb);
  root.add(rightArm);

  // Red Christmas Scarf + Golden Bell
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.12, 14, 30), redScarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.14;
  root.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.08), redScarfMat);
  scarfTail.position.set(0.24, -0.12, 0.48);
  scarfTail.rotation.z = -0.18;
  root.add(scarfTail);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), goldMat);
  bell.position.set(0, 0.06, 0.56);
  root.add(bell);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.62;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.48, 28, 24), furMat);
  head.add(cranium);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 18), creamMat);
  snout.scale.set(1.18, 0.86, 0.9);
  snout.position.set(0, -0.12, 0.36);
  head.add(snout);

  addCuteEyes(head, 0.1, 0.42, 0.16);

  // Glowing Rudolph Nose
  const redNose = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 20), noseMat);
  redNose.position.set(0, -0.05, 0.6);
  head.add(redNose);

  // Ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), furMat);
    ear.scale.set(1.4, 0.65, 0.5);
    ear.position.set(s * 0.48, 0.2, 0);
    ear.rotation.z = s * 0.35;
    head.add(ear);

    // Sculpted Branched Antlers
    const antlerGroup = new THREE.Group();
    antlerGroup.position.set(s * 0.24, 0.44, -0.02);
    antlerGroup.rotation.z = -s * 0.28;
    const mainStem = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.54, 8, 10), darkFur);
    mainStem.position.y = 0.26;
    const branch1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.24, 8, 10), darkFur);
    branch1.position.set(s * 0.12, 0.28, 0.04);
    branch1.rotation.z = -s * 0.72;
    const branch2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.22, 8, 10), darkFur);
    branch2.position.set(-s * 0.1, 0.4, 0.04);
    branch2.rotation.z = s * 0.62;
    antlerGroup.add(mainStem, branch1, branch2);
    head.add(antlerGroup);
  });

  root.add(head);

  return {
    group: root,
    animate(t) {
      root.position.y = Math.sin(t * 2.6) * 0.1;
      root.rotation.y = Math.sin(t * 1.15) * 0.28;
      rightArm.rotation.z = Math.sin(t * 4.8) * 0.24;
      noseMat.emissiveIntensity = 1.05 + Math.sin(t * 5) * 0.45;
      head.rotation.z = Math.sin(t * 2) * 0.06;
    },
  };
}

// 3. SNOWMAN 3D
function buildSnowman() {
  const root = new THREE.Group();
  const snowMat = makeMat(0xf0f9ff, { roughness: 0.45, metalness: 0.05 });
  const coalMat = makeMat(0x111827, { roughness: 0.25, metalness: 0.2 });
  const hatMat = makeMat(0x1e293b, { roughness: 0.35, metalness: 0.2 });
  const redMat = makeMat(0xe11d48, { roughness: 0.45 });
  const carrotMat = makeMat(0xf97316, { roughness: 0.38 });
  const woodMat = makeMat(0x6b3e26, { roughness: 0.85 });

  // Bottom + Middle Snowballs
  const baseBall = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 24), snowMat);
  baseBall.scale.set(1.06, 0.9, 1.06);
  baseBall.position.y = -0.62;
  root.add(baseBall);

  const midBall = new THREE.Mesh(new THREE.SphereGeometry(0.52, 26, 22), snowMat);
  midBall.position.y = 0.06;
  root.add(midBall);

  // Coal Buttons
  [-0.08, -0.34, -0.58].forEach((y, i) => {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), coalMat);
    btn.position.set(0, y, i === 0 ? 0.51 : i === 1 ? 0.62 : 0.69);
    root.add(btn);
  });

  // Cozy Red Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 14, 30), redMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.42;
  root.add(scarf);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.08), redMat);
  tail.position.set(0.24, 0.16, 0.44);
  tail.rotation.z = -0.2;
  root.add(tail);

  // Twig Arms + Red Mittens
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.56, 8, 10), woodMat);
  leftArm.position.set(-0.62, 0.14, 0.04);
  leftArm.rotation.z = 0.92;
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.48, 0.14, 0.04);
  const rTwig = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.58, 8, 10), woodMat);
  rTwig.position.set(0.22, 0.16, 0);
  rTwig.rotation.z = -0.95;
  const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), redMat);
  mitten.position.set(0.46, 0.32, 0.02);
  rightArm.add(rTwig, mitten);
  root.add(rightArm);

  // Head + Carrot Nose + Top Hat
  const head = new THREE.Group();
  head.position.y = 0.78;
  const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 22), snowMat);
  head.add(headBall);
  addCuteEyes(head, 0.07, 0.37, 0.14);

  // Carrot Nose
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 16), carrotMat);
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, -0.02, 0.52);
  head.add(carrot);

  // Top Hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.07, 28), hatMat);
  brim.position.set(0, 0.34, 0);
  brim.rotation.z = -0.08;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.52, 26), hatMat);
  crown.position.set(0.02, 0.62, 0);
  crown.rotation.z = -0.08;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.31, 0.11, 26), redMat);
  band.position.set(0.01, 0.43, 0);
  band.rotation.z = -0.08;
  head.add(brim, crown, band);

  root.add(head);

  return {
    group: root,
    animate(t) {
      root.position.y = Math.sin(t * 2.4) * 0.09;
      root.rotation.y = Math.sin(t * 1.1) * 0.25;
      rightArm.rotation.z = Math.sin(t * 5.2) * 0.26;
      head.rotation.z = Math.sin(t * 1.9) * 0.05;
    },
  };
}

// 4. CHRISTMAS ELF 3D
function buildElf() {
  const root = new THREE.Group();
  const greenMat = makeMat(0x16a34a, { roughness: 0.46 });
  const redMat = makeMat(0xd62839, { roughness: 0.45 });
  const skinMat = makeMat(0xfbd3b4, { roughness: 0.5 });
  const goldMat = makeMat(0xf6c453, { roughness: 0.2, metalness: 0.85, emissive: 0xd99b26, emissiveIntensity: 0.2 });

  // Elf Shoes
  [-0.22, 0.22].forEach((x) => {
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), redMat);
    shoe.scale.set(0.95, 0.72, 1.45);
    shoe.position.set(x, -1.04, 0.08);
    root.add(shoe);
  });

  // Emerald Tunic Cone Body
  const tunic = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.32, 26), greenMat);
  tunic.position.y = -0.34;
  root.add(tunic);

  // Scalloped Red Collar
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 10), redMat);
    petal.position.set(Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36);
    petal.rotation.x = Math.PI;
    root.add(petal);
  }

  // Gold Belt + Buttons
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.065, 10, 28), makeMat(0x1e293b));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = -0.46;
  root.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.07), goldMat);
  buckle.position.set(0, -0.46, 0.52);
  root.add(buckle);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 10, 14), greenMat);
  leftArm.position.set(-0.5, -0.14, 0.08);
  leftArm.rotation.z = 0.5;
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, -0.08, 0.08);
  const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.4, 10, 14), greenMat);
  rArmMesh.position.set(0.14, 0.14, 0.04);
  rArmMesh.rotation.z = -0.82;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), skinMat);
  rHand.position.set(0.3, 0.3, 0.06);
  rightArm.add(rArmMesh, rHand);
  root.add(rightArm);

  // Head + Pointy Elf Ears + Bell Hat
  const head = new THREE.Group();
  head.position.y = 0.58;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.44, 28, 24), skinMat);
  head.add(face);
  addCuteEyes(head, 0.05, 0.39, 0.14);

  // Pointy Ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 12), skinMat);
    ear.position.set(s * 0.48, 0.04, 0);
    ear.rotation.z = -s * 1.25;
    head.add(ear);
  });

  // Tall Curved Elf Hat + Golden Bell
  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.095, 12, 28), redMat);
  hatRim.rotation.x = Math.PI / 2 - 0.1;
  hatRim.position.set(0, 0.3, 0);
  head.add(hatRim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.92, 24), greenMat);
  hatCone.position.set(0.1, 0.74, -0.04);
  hatCone.rotation.z = -0.26;
  head.add(hatCone);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), goldMat);
  bell.position.set(0.28, 1.18, -0.08);
  head.add(bell);

  root.add(head);

  return {
    group: root,
    animate(t) {
      root.position.y = Math.sin(t * 2.8) * 0.1;
      root.rotation.y = Math.sin(t * 1.25) * 0.28;
      rightArm.rotation.z = Math.sin(t * 5.6) * 0.28;
      head.rotation.z = Math.sin(t * 2.2) * 0.06;
    },
  };
}

// 5. SNOW ANGEL 3D
function buildAngel() {
  const root = new THREE.Group();
  const robeMat = makeMat(0xf0f9ff, { roughness: 0.36, metalness: 0.08 });
  const wingMat = makeMat(0xffffff, {
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  const skinMat = makeMat(0xfde0c5, { roughness: 0.48 });
  const hairMat = makeMat(0xf59e0b, { roughness: 0.42, metalness: 0.15 });
  const goldMat = makeMat(0xffdf73, {
    emissive: 0xf6c453,
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.18,
  });

  // Flowing White & Gold Gown
  const gown = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.38, 30), robeMat);
  gown.position.y = -0.34;
  root.add(gown);

  const goldHem = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.045, 10, 32), goldMat);
  goldHem.rotation.x = Math.PI / 2;
  goldHem.position.y = -0.99;
  root.add(goldHem);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 10, 28), goldMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = -0.06;
  root.add(sash);

  // Layered 3D Feathery Wings
  function makeWing(side) {
    const wg = new THREE.Group();
    wg.position.set(side * 0.24, 0.04, -0.22);
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), wingMat);
    upper.scale.set(1.35, 0.72, 0.22);
    upper.position.set(side * 0.46, 0.2, -0.05);
    upper.rotation.z = side * 0.35;
    const lower = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), wingMat);
    lower.scale.set(1.2, 0.62, 0.2);
    lower.position.set(side * 0.36, -0.1, -0.06);
    lower.rotation.z = -side * 0.18;
    wg.add(upper, lower);
    return wg;
  }

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  root.add(leftWing, rightWing);

  // Arms + Glowing Star Wand
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 10, 14), robeMat);
  leftArm.position.set(-0.46, -0.1, 0.12);
  leftArm.rotation.z = 0.5;
  root.add(leftArm);

  const wandGroup = new THREE.Group();
  wandGroup.position.set(0.46, -0.06, 0.14);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 10, 14), robeMat);
  rArm.position.set(0.12, 0.12, 0.04);
  rArm.rotation.z = -0.78;
  const wandStick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 10), goldMat);
  wandStick.position.set(0.34, 0.42, 0.1);
  wandStick.rotation.z = -0.35;
  const wandStar = createStarMesh(0xffdf73, 1.05);
  wandStar.position.set(0.44, 0.68, 0.12);
  wandGroup.add(rArm, wandStick, wandStar);
  root.add(wandGroup);

  // Head + Golden Hair + Floating Halo
  const head = new THREE.Group();
  head.position.y = 0.6;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.5, 26, 22), hairMat);
  hairBack.position.set(0, 0.04, -0.07);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.44, 28, 24), skinMat);
  head.add(hairBack, face);
  addCuteEyes(head, 0.04, 0.4, 0.14);

  // Hair bangs
  const bang = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), hairMat);
  bang.scale.set(1.3, 0.55, 0.72);
  bang.position.set(0, 0.32, 0.14);
  head.add(bang);

  // Floating Golden Halo
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 14, 34), goldMat);
  halo.rotation.x = Math.PI / 2 - 0.12;
  halo.position.set(0, 0.68, 0);
  head.add(halo);

  root.add(head);

  return {
    group: root,
    animate(t) {
      root.position.y = Math.sin(t * 2.2) * 0.11;
      root.rotation.y = Math.sin(t * 1.0) * 0.24;
      const flap = Math.sin(t * 6.2) * 0.28;
      leftWing.rotation.y = flap;
      rightWing.rotation.y = -flap;
      halo.position.y = 0.68 + Math.sin(t * 3.1) * 0.04;
      wandStar.rotation.y = t * 2.2;
      wandGroup.rotation.z = Math.sin(t * 3.2) * 0.14;
    },
  };
}

// 6. WINTER TEDDY BEAR 3D
function buildBear() {
  const root = new THREE.Group();
  const furMat = makeMat(0xa46234, { roughness: 0.72 });
  const creamMat = makeMat(0xfde2be, { roughness: 0.64 });
  const redMat = makeMat(0xd62839, { roughness: 0.48 });
  const whiteMat = makeMat(0xf8fafc, { roughness: 0.65 });
  const darkMat = makeMat(0x1e1b18, { roughness: 0.2, metalness: 0.2 });

  // Cute Bear Feet
  [-0.28, 0.28].forEach((x) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), furMat);
    foot.scale.set(1, 0.76, 1.2);
    foot.position.set(x, -0.96, 0.16);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), creamMat);
    pad.position.set(x, -0.97, 0.34);
    root.add(foot, pad);
  });

  // Plump Bear Body + Cream Tummy
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.66, 28, 24), furMat);
  body.scale.set(1.02, 1.02, 0.94);
  body.position.y = -0.34;
  root.add(body);

  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), creamMat);
  tummy.scale.set(0.95, 1.02, 0.55);
  tummy.position.set(0, -0.38, 0.44);
  root.add(tummy);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 12, 14), furMat);
  leftArm.position.set(-0.58, -0.18, 0.14);
  leftArm.rotation.z = 0.56;
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, -0.1, 0.14);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 12, 14), furMat);
  rArm.position.set(0.14, 0.12, 0.06);
  rArm.rotation.z = -0.82;
  rightArm.add(rArm);
  root.add(rightArm);

  // Cozy Red Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.115, 14, 30), redMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.14;
  root.add(scarf);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.08), redMat);
  tail.position.set(0.26, -0.12, 0.5);
  tail.rotation.z = -0.16;
  root.add(tail);

  // Bear Head + Ears + Muzzle + Tilted Mini Santa Hat
  const head = new THREE.Group();
  head.position.y = 0.62;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.49, 28, 24), furMat);
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 18), creamMat);
  muzzle.scale.set(1.18, 0.9, 0.85);
  muzzle.position.set(0, -0.1, 0.42);
  head.add(muzzle);

  const bearNose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), darkMat);
  bearNose.scale.set(1.25, 0.85, 0.9);
  bearNose.position.set(0, -0.04, 0.58);
  head.add(bearNose);

  addCuteEyes(head, 0.09, 0.43, 0.17);

  // Round Ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 16), furMat);
    ear.position.set(s * 0.38, 0.38, 0);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), creamMat);
    inner.position.set(s * 0.38, 0.38, 0.11);
    head.add(ear, inner);
  });

  // Cute Tilted Santa Hat
  const hatGroup = new THREE.Group();
  hatGroup.position.set(-0.08, 0.44, 0);
  hatGroup.rotation.z = 0.24;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 10, 24), whiteMat);
  rim.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.58, 20), redMat);
  cone.position.y = 0.3;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), whiteMat);
  pom.position.y = 0.62;
  hatGroup.add(rim, cone, pom);
  head.add(hatGroup);

  root.add(head);

  return {
    group: root,
    animate(t) {
      root.position.y = Math.sin(t * 2.2) * 0.09;
      root.rotation.y = Math.sin(t * 1.1) * 0.25;
      rightArm.rotation.z = Math.sin(t * 5.0) * 0.28;
      head.rotation.z = Math.sin(t * 1.7) * 0.05;
    },
  };
}

export function createCharacter3DModel(characterId) {
  const id = normalizeCharacterId(characterId);
  switch (id) {
    case 'reindeer':
      return buildReindeer();
    case 'snowman':
      return buildSnowman();
    case 'elf':
      return buildElf();
    case 'angel':
      return buildAngel();
    case 'bear':
      return buildBear();
    case 'santa':
    default:
      return buildSanta();
  }
}

export function disposeThreeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    }
  });
}

// Render crisp transparent PNG snapshots of all 6 real 3D models using ONE temporary WebGL context
let cachedThumbnails = null;

export function getCharacter3DThumbnails() {
  if (cachedThumbnails) return cachedThumbnails;

  const result = {};
  try {
    const size = 220;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0.2, 5.4);
    camera.lookAt(0, 0.1, 0);

    for (const item of CHARACTER_LIST) {
      const scene = new THREE.Scene();
      scene.add(new THREE.AmbientLight(0xeef6ff, 0.95));
      scene.add(new THREE.HemisphereLight(0xfff6e0, 0x162936, 0.75));
      const key = new THREE.DirectionalLight(0xfff1d0, 1.5);
      key.position.set(3.5, 4.5, 4.5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x7dd3fc, 0.85);
      rim.position.set(-4, 2.5, -3);
      scene.add(rim);

      const { group } = createCharacter3DModel(item.id);
      group.rotation.y = -0.18;
      scene.add(group);
      renderer.render(scene, camera);
      result[item.id] = renderer.domElement.toDataURL('image/png');
      disposeThreeObject(group);
    }

    renderer.dispose();
    cachedThumbnails = result;
  } catch {
    return {};
  }
  return result;
}
