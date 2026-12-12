import * as THREE from 'three';

const HEXAGON = 'KayKit_Medieval_Hexagon_Pack_1.0_FREE/Assets/gltf/';
const MEDIEVAL_BUILDINGS = [
  'buildings/blue/building_castle_blue.gltf',
  'buildings/blue/building_tavern_blue.gltf',
  'buildings/blue/building_blacksmith_blue.gltf',
  'buildings/blue/building_market_blue.gltf',
  'buildings/blue/building_barracks_blue.gltf',
  'buildings/blue/building_archeryrange_blue.gltf',
  'buildings/blue/building_home_A_blue.gltf',
  'buildings/blue/building_home_B_blue.gltf',
  'buildings/blue/building_tower_A_blue.gltf',
  'buildings/blue/building_windmill_blue.gltf',
  'buildings/blue/building_well_blue.gltf',
  'buildings/neutral/wall_straight.gltf',
  'buildings/neutral/fence_stone_straight_gate.gltf',
];
const MEDIEVAL_PROPS = [
  'decoration/props/barrel.gltf',
  'decoration/props/crate_A_big.gltf',
  'decoration/props/crate_A_small.gltf',
  'decoration/props/sack.gltf',
  'decoration/props/weaponrack.gltf',
  'decoration/props/flag_green.gltf',
  'decoration/props/tent.gltf',
  'decoration/props/wheelbarrow.gltf',
];
const FOREST = 'KayKit_Forest_Nature_Pack_1.0_FREE/Assets/gltf/';
const TREE_PATHS = [
  'Tree_1_A_Color1.gltf', 'Tree_2_A_Color1.gltf', 'Tree_3_B_Color1.gltf',
  'Tree_4_A_Color1.gltf', 'Tree_Bare_1_A_Color1.gltf', 'Tree_Bare_2_B_Color1.gltf',
];
const PROP_PATHS = [
  'Bush_1_A_Color1.gltf', 'Bush_2_C_Color1.gltf', 'Bush_4_B_Color1.gltf',
  'Rock_1_A_Color1.gltf', 'Rock_2_C_Color1.gltf', 'Rock_3_B_Color1.gltf',
  'Grass_1_A_Color1.gltf', 'Grass_2_B_Color1.gltf',
];

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function distanceToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const lengthSq = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function fitStaticModel(model, targetHeight) {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (size.y > 0.001) model.scale.multiplyScalar(targetHeight / size.y);
  model.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(model);
  const center = fitted.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.y -= fitted.min.y;
  model.position.z -= center.z;
  model.updateMatrixWorld(true);
  model.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material) {
        node.material = Array.isArray(node.material)
          ? node.material.map((material) => material.clone())
          : node.material.clone();
      }
    }
  });
  return model;
}

export class WorldBuilder {
  constructor(engine, assets) {
    this.engine = engine;
    this.assets = assets;
    this.scene = engine.scene;
    this.rifts = [];
    this.finalRift = new THREE.Group();
    this.finalRift.visible = false;
    this.colliders = [];
    this.animated = [];
    this.shared = {};
  }

  async build() {
    this.scene.background = new THREE.Color(0x758278);
    this.scene.fog = new THREE.FogExp2(0x758278, 0.0042);
    this.createTerrain();
    this.createRoads();
    this.createPlaza();
    this.createRuins();
    this.createRifts();
    this.scene.add(this.finalRift);
    this.createLighting();
    await this.populateForest();
    await this.populateMedieval();
    return this;
  }

  createTerrain() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 190, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x596b4d, roughness: 1, metalness: 0 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const underlay = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: 0x303b32, roughness: 1 }),
    );
    underlay.rotation.x = -Math.PI / 2;
    underlay.position.y = -0.24;
    this.scene.add(underlay);

    const moundMat = new THREE.MeshStandardMaterial({ color: 0x465740, roughness: 1 });
    const rng = seeded(81);
    for (let i = 0; i < 24; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 91 + rng() * 9;
      const mound = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), moundMat);
      mound.position.set(Math.cos(angle) * radius, -1.3, Math.sin(angle) * radius);
      mound.scale.set(8 + rng() * 8, 3 + rng() * 4, 8 + rng() * 8);
      mound.receiveShadow = true;
      this.scene.add(mound);
    }
  }

  createRoads() {
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x827e6b, roughness: 0.96 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x4b5146, roughness: 1 });
    const addPath = (ax, az, bx, bz, width = 7) => {
      const dx = bx - ax, dz = bz - az;
      const length = Math.hypot(dx, dz);
      const path = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, length), roadMat);
      path.position.set((ax + bx) / 2, 0.015, (az + bz) / 2);
      path.rotation.y = -Math.atan2(dx, dz);
      path.receiveShadow = true;
      this.scene.add(path);
      for (const side of [-1, 1]) {
        const verge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, length), edgeMat);
        verge.position.set((ax + bx) / 2 + Math.cos(path.rotation.y) * side * (width / 2 + 0.16), 0.04, (az + bz) / 2 - Math.sin(path.rotation.y) * side * (width / 2 + 0.16));
        verge.rotation.y = path.rotation.y;
        this.scene.add(verge);
      }
    };
    addPath(0, 76, 0, 0, 8);
    addPath(0, 0, -50, -50, 7);
    addPath(0, 0, 50, -50, 7);
    addPath(0, 0, 0, 56, 7);
    addPath(-50, -50, 50, -50, 5);
    addPath(-50, -50, 0, 56, 5);
    addPath(50, -50, 0, 56, 5);
  }

  createPlaza() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x777668, roughness: 0.94 });
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x4e514a, roughness: 1 });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.3, 12), stone);
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    this.scene.add(plaza);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 0.16, 12), darkStone);
    inner.position.y = 0.24;
    inner.receiveShadow = true;
    this.scene.add(inner);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.7), stone);
      slab.position.set(Math.cos(angle) * 14.2, 0.23, Math.sin(angle) * 14.2);
      slab.rotation.y = -angle;
      slab.receiveShadow = true;
      this.scene.add(slab);
    }
    this.addObelisk(0, -14.5, 0.62, 5.8, 0x8c7557);
  }

  addObelisk(x, z, scale = 1, height = 6, color = 0x77776c) {
    const group = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5 * scale, 0.6 * scale, 2.5 * scale), stone);
    base.position.y = 0.3 * scale;
    group.add(base);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.25 * scale, height * scale, 1.25 * scale), stone);
    shaft.position.y = height * scale / 2 + 0.6 * scale;
    group.add(shaft);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9 * scale, 1.4 * scale, 4), stone);
    cap.position.y = height * scale + 1.25 * scale;
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
    group.position.set(x, 0, z);
    group.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
    this.scene.add(group);
    this.colliders.push({ x, z, radius: 1.2 * scale });
    return group;
  }

  createRuins() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x77786e, roughness: 0.95 });
    const mossStone = new THREE.MeshStandardMaterial({ color: 0x596451, roughness: 1 });
    const addWall = (x, z, length, height, rotation = 0, broken = false) => {
      const group = new THREE.Group();
      const segments = broken ? 3 : 1;
      for (let i = 0; i < segments; i++) {
        const width = length / segments - 0.18;
        const h = broken ? height * (0.52 + ((i * 17) % 3) * 0.18) : height;
        const block = new THREE.Mesh(new THREE.BoxGeometry(width, h, 0.9), i % 2 ? mossStone : stone);
        block.position.set((i - (segments - 1) / 2) * (length / segments), h / 2, 0);
        block.rotation.z = broken && i === 1 ? -0.06 : 0;
        block.castShadow = true;
        block.receiveShadow = true;
        group.add(block);
      }
      group.position.set(x, 0, z);
      group.rotation.y = rotation;
      this.scene.add(group);
      this.colliders.push({ x, z, radius: length * 0.36 + 0.8 });
    };
    const addGate = (x, z, rotation = 0) => {
      const group = new THREE.Group();
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7, 1.8), stone);
        pillar.position.set(side * 4.3, 3.5, 0);
        group.add(pillar);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 2.4), mossStone);
        cap.position.set(side * 4.3, 7.25, 0);
        group.add(cap);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.5, 2.1), stone);
      lintel.position.y = 7.2;
      group.add(lintel);
      group.position.set(x, 0, z);
      group.rotation.y = rotation;
      group.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
      this.scene.add(group);
      this.colliders.push({ x: x - 4.3 * Math.cos(rotation), z: z + 4.3 * Math.sin(rotation), radius: 1.35 });
      this.colliders.push({ x: x + 4.3 * Math.cos(rotation), z: z - 4.3 * Math.sin(rotation), radius: 1.35 });
    };

    addGate(0, 21, 0);
    addWall(-17, 7, 12, 4.4, 0.18, true);
    addWall(17, 8, 11, 5.2, -0.2, true);
    addWall(-15, -13, 10, 4.2, -0.4, true);
    addWall(15, -13, 13, 5.4, 0.3, true);

    const outposts = [
      [-63, -43, 0.2], [63, -43, -0.2], [-12, 69, 0.1],
      [-66, 7, 0.5], [67, 8, -0.5],
    ];
    outposts.forEach(([x, z, rotation], index) => {
      addWall(x, z, 10 + (index % 2) * 3, 3.4 + (index % 3) * 0.6, rotation, true);
      this.addObelisk(x + (index % 2 ? 4 : -4), z + 3, 0.55, 4.6, 0x6b6e60);
    });

    const torchMat = new THREE.MeshStandardMaterial({ color: 0x51483a, roughness: 0.9 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb65c });
    for (const [x, z] of [[-12, 0], [12, 0], [0, -12], [-8, 18], [8, 18], [-54, -50], [54, -50], [0, 60]]) {
      const torch = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 2.6, 6), torchMat);
      post.position.y = 1.3;
      const flame = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 0), flameMat);
      flame.position.y = 2.8;
      torch.add(post, flame);
      torch.position.set(x, 0, z);
      this.scene.add(torch);
      const light = new THREE.PointLight(0xffa94f, 1.15, 9, 2);
      light.position.set(x, 2.9, z);
      this.scene.add(light);
      this.animated.push({ flame, light, phase: x * 0.07 + z * 0.11 });
    }
  }

  makeRift(position, color, scale = 1) {
    const group = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x575b54, roughness: 0.86 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.3 * scale, 3.7 * scale, 0.55 * scale, 8), stone);
    base.position.y = 0.28 * scale;
    group.add(base);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.55 * scale, (2.2 + (i % 3) * 0.8) * scale, 5), stone);
      shard.position.set(Math.cos(angle) * 2.45 * scale, 1.1 * scale, Math.sin(angle) * 2.45 * scale);
      shard.rotation.z = (i % 2 ? -0.14 : 0.12);
      group.add(shard);
    }
    const ringMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.25, roughness: 0.35, metalness: 0.18 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65 * scale, 0.17 * scale, 8, 20), ringMat);
    ring.position.y = 2.9 * scale;
    group.add(ring);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x1b1025, emissive: color, emissiveIntensity: 1.7, roughness: 0.2, metalness: 0.1 });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 * scale, 1), coreMat);
    core.position.y = 2.9 * scale;
    group.add(core);
    const halo = new THREE.PointLight(color, 2.1, 15 * scale, 2);
    halo.position.y = 3.2 * scale;
    group.add(halo);
    group.position.set(position[0], 0, position[1]);
    group.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
    this.scene.add(group);
    this.animated.push({ ring, core, halo, phase: position[0] * 0.04 + position[1] * 0.03 });
    return { group, core, ring, color, guards: [], guardsSpawned: false, guardCount: 0, sealed: false };
  }

  createRifts() {
    this.rifts = [
      this.makeRift([-50, -50], 0x9b63e8, 1),
      this.makeRift([50, -50], 0x48a9df, 1),
      this.makeRift([0, 56], 0xd46c58, 1),
    ];
    const final = this.makeRift([0, 0], 0xc16bf2, 1.45);
    this.finalRift.add(final.group);
    this.finalRift.visible = false;
  }

  createLighting() {
    const ambient = new THREE.HemisphereLight(0xd8e3d3, 0x293528, 0.45);
    this.scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffe4bd, 1.35);
    sun.position.set(-32, 48, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -100;
    sun.shadow.camera.right = 100;
    sun.shadow.camera.top = 100;
    sun.shadow.camera.bottom = -100;
    sun.shadow.bias = -0.00025;
    this.scene.add(sun);
  }

  async populateForest() {
    const paths = [...TREE_PATHS, ...PROP_PATHS];
    const loaded = await Promise.all(paths.map(async (name) => {
      try {
        const model = await this.assets.model(`${FOREST}${name}`);
        return [name, model];
      } catch (error) {
        console.warn(`Forest asset unavailable: ${name}`, error);
        return [name, null];
      }
    }));
    const templates = new Map(loaded);
    const trees = TREE_PATHS.map((path) => templates.get(path)).filter(Boolean);
    const bushes = PROP_PATHS.slice(0, 3).map((path) => templates.get(path)).filter(Boolean);
    const rocks = PROP_PATHS.slice(3, 6).map((path) => templates.get(path)).filter(Boolean);
    const grass = PROP_PATHS.slice(6).map((path) => templates.get(path)).filter(Boolean);
    const rng = seeded(2407);
    const clearings = [[0, 0, 22], [-50, -50, 13], [50, -50, 13], [0, 56, 13], [0, 76, 12]];
    const nearRoad = (x, z) => {
      const segments = [[0, 76, 0, 0], [0, 0, -50, -50], [0, 0, 50, -50], [0, 0, 0, 56], [-50, -50, 50, -50], [-50, -50, 0, 56], [50, -50, 0, 56]];
      return segments.some(([ax, az, bx, bz]) => distanceToSegment(x, z, ax, az, bx, bz) < 7.5);
    };
    const inClearing = (x, z) => clearings.some(([cx, cz, radius]) => Math.hypot(x - cx, z - cz) < radius);
    const place = (template, x, z, height, yaw = 0) => {
      if (!template) return;
      const model = template.clone(true);
      fitStaticModel(model, height);
      model.position.x += x;
      model.position.z += z;
      model.rotation.y = yaw;
      this.scene.add(model);
    };

    for (let i = 0; i < 64 && trees.length; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 36 + rng() * 49;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (inClearing(x, z) || nearRoad(x, z)) continue;
      const template = trees[Math.floor(rng() * trees.length)];
      place(template, x, z, 7.5 + rng() * 4.8, rng() * Math.PI * 2);
    }
    for (let i = 0; i < 36 && (bushes.length || rocks.length); i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 20 + rng() * 63;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (inClearing(x, z) || nearRoad(x, z)) continue;
      const source = rng() > 0.42 ? bushes : rocks;
      if (!source.length) continue;
      place(source[Math.floor(rng() * source.length)], x, z, 0.9 + rng() * 1.7, rng() * Math.PI * 2);
    }
    for (let i = 0; i < 36 && grass.length; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 18 + rng() * 65;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (inClearing(x, z) || nearRoad(x, z)) continue;
      place(grass[Math.floor(rng() * grass.length)], x, z, 0.7 + rng() * 0.65, rng() * Math.PI * 2);
    }
    for (let i = 0; i < 24 && rocks.length; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 16 + rng() * 68;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (inClearing(x, z) || nearRoad(x, z)) continue;
      place(rocks[Math.floor(rng() * rocks.length)], x, z, 0.8 + rng() * 1.9, rng() * Math.PI * 2);
    }
  }

  async populateMedieval() {
    const paths = [...MEDIEVAL_BUILDINGS, ...MEDIEVAL_PROPS];
    const entries = await Promise.all(paths.map(async (path) => {
      try {
        return [path, await this.assets.model(`${HEXAGON}${path}`)];
      } catch (error) {
        console.warn(`Medieval asset unavailable: ${path}`, error);
        return [path, null];
      }
    }));
    const models = new Map(entries);
    const place = (path, x, z, height, yaw = 0) => {
      const template = models.get(path);
      if (!template) return;
      const model = template.clone(true);
      fitStaticModel(model, height);
      model.position.x += x;
      model.position.z += z;
      model.rotation.y = yaw;
      this.scene.add(model);
      return model;
    };

    // Central frontier settlement: distinct functions, sensible spacing and open streets.
    const buildings = [
      ['buildings/blue/building_castle_blue.gltf', -2, -40, 17, 0],
      ['buildings/blue/building_tavern_blue.gltf', -30, -17, 11, Math.PI / 2],
      ['buildings/blue/building_blacksmith_blue.gltf', 30, -17, 10, -Math.PI / 2],
      ['buildings/blue/building_market_blue.gltf', -31, 16, 10, Math.PI / 2],
      ['buildings/blue/building_barracks_blue.gltf', 31, 16, 12, -Math.PI / 2],
      ['buildings/blue/building_archeryrange_blue.gltf', -25, 39, 10, Math.PI],
      ['buildings/blue/building_home_A_blue.gltf', 23, 39, 8, 0],
      ['buildings/blue/building_home_B_blue.gltf', 38, 38, 8, 0],
      ['buildings/blue/building_tower_A_blue.gltf', -44, -4, 14, 0],
      ['buildings/blue/building_windmill_blue.gltf', 45, -42, 13, 0],
      ['buildings/blue/building_well_blue.gltf', 0, -24, 2.4, 0],
    ];
    for (const [path, x, z, height, yaw] of buildings) {
      place(path, x, z, height, yaw);
      this.colliders.push({ x, z, radius: path.includes('castle') ? 6.8 : 4.1 });
    }

    const wall = 'buildings/neutral/wall_straight.gltf';
    const gate = 'buildings/neutral/fence_stone_straight_gate.gltf';
    for (let i = 0; i < 7; i++) {
      if (i !== 3) place(wall, -27 + i * 9, -49, 3.1, 0);
    }
    place(gate, 0, -49, 5.2, 0);
    for (let i = 0; i < 6; i++) {
      const z = -38 + i * 10;
      place(wall, -49, z, 3, Math.PI / 2);
      place(wall, 49, z, 3, Math.PI / 2);
    }

    const props = [
      ['decoration/props/barrel.gltf', -24, -13, 1.1],
      ['decoration/props/crate_A_big.gltf', -27, -12, 1.4],
      ['decoration/props/crate_A_small.gltf', -25, -10, 0.9],
      ['decoration/props/sack.gltf', -31, -15, 0.9],
      ['decoration/props/weaponrack.gltf', 27, -12, 2],
      ['decoration/props/wheelbarrow.gltf', 33, -12, 1.1],
      ['decoration/props/tent.gltf', 39, 27, 4.3],
      ['decoration/props/flag_green.gltf', -3, -30, 4.2],
    ];
    for (const [path, x, z, height] of props) place(path, x, z, height, 0);
  }

  resolveCollision(position, radius = 0.55) {
    position.x = Math.max(-86, Math.min(86, position.x));
    position.z = Math.max(-86, Math.min(86, position.z));
    for (const collider of this.colliders) {
      const dx = position.x - collider.x;
      const dz = position.z - collider.z;
      const distance = Math.hypot(dx, dz);
      const minimum = collider.radius + radius;
      if (distance < minimum) {
        const safe = distance || 1;
        const nx = distance > 0.001 ? dx / safe : 1;
        const nz = distance > 0.001 ? dz / safe : 0;
        position.x = collider.x + nx * minimum;
        position.z = collider.z + nz * minimum;
      }
    }
  }

  update(dt, time) {
    for (const item of this.animated) {
      if (item.ring) item.ring.rotation.z += dt * 0.24;
      if (item.core) {
        const pulse = 1 + Math.sin(time * 2.1 + item.phase) * 0.075;
        item.core.scale.setScalar(pulse);
        item.core.rotation.y += dt * 0.55;
      }
      if (item.halo) item.halo.intensity = 1.65 + Math.sin(time * 3.2 + item.phase) * 0.4;
      if (item.flame) {
        item.flame.scale.y = 0.82 + Math.sin(time * 9 + item.phase) * 0.16;
        item.light.intensity = 0.95 + Math.sin(time * 13 + item.phase) * 0.22;
      }
    }
  }
}
