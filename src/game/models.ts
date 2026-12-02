import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { PlatformDef } from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftFin: THREE.Mesh;
  rightFin: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export interface SentinelRig {
  root: THREE.Group;
  gearCrown: THREE.Mesh;
  wheelL: THREE.Mesh;
  wheelR: THREE.Mesh;
  eyeMat: THREE.MeshStandardMaterial;
  shellMat: THREE.MeshStandardMaterial;
}

export interface DroneRig {
  root: THREE.Group;
  ring: THREE.Mesh;
  eyeMat: THREE.MeshStandardMaterial;
}

export interface GoalRig {
  root: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  vortexMat: THREE.MeshStandardMaterial;
}

export function createPlayerModel(textures: ProceduralTextures): PlayerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.72;
  root.add(bodyGroup);

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece1,
    roughness: 0.34,
    metalness: 0.12,
  });
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.58,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xe3b460,
    roughness: 0.26,
    metalness: 0.88,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.8,
    roughness: 0.18,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.0,
    roughness: 0.15,
    metalness: 0.2,
  });

  // 1. Primary Torso Silhouette (Extruded beveled chest plate)
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-0.24, -0.26);
  torsoShape.lineTo(0.24, -0.26);
  torsoShape.lineTo(0.3, 0.24);
  torsoShape.lineTo(0.18, 0.34);
  torsoShape.lineTo(-0.18, 0.34);
  torsoShape.lineTo(-0.3, 0.24);
  torsoShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  torsoGeo.center();
  const torso = new THREE.Mesh(torsoGeo, ceramicMat);
  torso.position.y = 0.16;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // 2. Brass Waist Collar & Belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.12, 12), brassMat);
  belt.position.y = -0.14;
  belt.castShadow = true;
  bodyGroup.add(belt);

  // 3. Chest Reactor Core
  const coreHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 16), brassMat);
  coreHousing.rotation.x = Math.PI / 2;
  coreHousing.position.set(0, 0.2, 0.03);
  bodyGroup.add(coreHousing);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), coreMat);
  coreGem.position.set(0, 0.2, 0.22);
  bodyGroup.add(coreGem);

  // 4. Head & Helmet Dome (LatheGeometry + Visor)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0);
  bodyGroup.add(headGroup);

  const helmetPoints = [
    new THREE.Vector2(0, -0.16),
    new THREE.Vector2(0.22, -0.16),
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.2, 0.2),
    new THREE.Vector2(0.08, 0.27),
    new THREE.Vector2(0, 0.28),
  ];
  const helmetGeo = new THREE.LatheGeometry(helmetPoints, 18);
  const helmet = new THREE.Mesh(helmetGeo, ceramicMat);
  helmet.castShadow = true;
  headGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.24), visorMat);
  visor.position.set(0.08, 0.04, 0.14);
  headGroup.add(visor);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.34), brassMat);
  crest.position.set(0, 0.24, -0.02);
  crest.castShadow = true;
  headGroup.add(crest);

  // 5. Twin Dorsal Thruster Fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-0.34, 0.22);
  finShape.lineTo(-0.26, 0.02);
  finShape.lineTo(-0.1, -0.16);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  finGeo.center();

  const leftFin = new THREE.Mesh(finGeo, brassMat);
  leftFin.position.set(-0.24, 0.28, -0.16);
  leftFin.rotation.y = 0.28;
  bodyGroup.add(leftFin);

  const rightFin = new THREE.Mesh(finGeo, brassMat);
  rightFin.position.set(-0.24, 0.28, 0.16);
  rightFin.rotation.y = -0.28;
  bodyGroup.add(rightFin);

  // 6 & 7. Articulated Legs (pivot at hip, bottom foot sits at y = 0 in root space)
  const buildLeg = (zOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(0, -0.18, zOffset);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 4, 10), slateMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    legGroup.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.18), brassMat);
    boot.position.set(0.04, -0.46, 0);
    boot.castShadow = true;
    legGroup.add(boot);

    bodyGroup.add(legGroup);
    return legGroup;
  };

  const leftLeg = buildLeg(0.13);
  const rightLeg = buildLeg(-0.13);

  // 8 & 9. Articulated Arms
  const buildArm = (zOffset: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(0, 0.34, zOffset);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), brassMat);
    pauldron.castShadow = true;
    armGroup.add(pauldron);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 4, 10), slateMat);
    forearm.position.y = -0.22;
    forearm.castShadow = true;
    armGroup.add(forearm);

    bodyGroup.add(armGroup);
    return armGroup;
  };

  const leftArm = buildArm(0.28);
  const rightArm = buildArm(-0.28);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    leftFin,
    rightFin,
    coreMat,
    visorMat,
    flashMaterials: [ceramicMat, slateMat, brassMat],
  };
}

export function createPlatformModel(
  def: PlatformDef,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  const depth = def.d ?? 3.2;

  const isMoving = def.kind === 'moving';
  const isCrumble = def.kind === 'crumble';
  const isWall = def.kind === 'wall';

  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    color: isMoving ? 0x3b4859 : isCrumble ? 0xb58d6d : isWall ? 0x9b9284 : 0xbcb09c,
    roughness: isMoving ? 0.45 : 0.85,
    metalness: isMoving ? 0.45 : 0.06,
  });

  const capColor = isMoving ? 0x2dd4bf : isCrumble ? 0xd97706 : isWall ? 0x768576 : 0x5d8266;
  const capMat = new THREE.MeshStandardMaterial({
    color: capColor,
    roughness: isMoving ? 0.3 : 0.78,
    metalness: isMoving ? 0.55 : 0.05,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xd4a04d,
    roughness: 0.3,
    metalness: 0.85,
  });

  // Main structural block
  const capHeight = Math.min(0.22, def.h * 0.28);
  const baseHeight = Math.max(0.1, def.h - capHeight);

  const baseMesh = new THREE.Mesh(
    new THREE.BoxGeometry(def.w, baseHeight, depth),
    bodyMat,
  );
  baseMesh.position.y = -capHeight * 0.5;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Top terraced cap (slightly wider for crisp platform ledge readability)
  const capMesh = new THREE.Mesh(
    new THREE.BoxGeometry(def.w + 0.14, capHeight, depth + 0.16),
    capMat,
  );
  capMesh.position.y = def.h * 0.5 - capHeight * 0.5;
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  group.add(capMesh);

  // Brass corner brackets on front edge
  const bracketGeo = new THREE.BoxGeometry(0.24, 0.2, depth + 0.24);
  const leftBracket = new THREE.Mesh(bracketGeo, brassMat);
  leftBracket.position.set(-def.w * 0.5 + 0.14, def.h * 0.5 - capHeight, 0);
  group.add(leftBracket);

  const rightBracket = new THREE.Mesh(bracketGeo, brassMat);
  rightBracket.position.set(def.w * 0.5 - 0.14, def.h * 0.5 - capHeight, 0);
  group.add(rightBracket);

  // Moving platform thruster undercarriage
  if (isMoving) {
    const podGeo = new THREE.CylinderGeometry(0.28, 0.18, 0.32, 12);
    const podL = new THREE.Mesh(podGeo, brassMat);
    podL.position.set(-def.w * 0.32, -def.h * 0.5 - 0.14, 0);
    group.add(podL);

    const podR = new THREE.Mesh(podGeo, brassMat);
    podR.position.set(def.w * 0.32, -def.h * 0.5 - 0.14, 0);
    group.add(podR);
  }

  // Grounding stone pillar descending into the cloud mist
  if (def.hasPillar) {
    const pillarW = Math.min(def.w * 0.55, 2.4);
    const pillarH = 18;
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(pillarW, pillarH, depth * 0.72),
      bodyMat,
    );
    pillar.position.y = -def.h * 0.5 - pillarH * 0.5;
    pillar.receiveShadow = true;
    group.add(pillar);
  }

  return group;
}

export function createSentinelModel(textures: ProceduralTextures): SentinelRig {
  const root = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x3b4254,
    roughness: 0.42,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xd9a24c,
    roughness: 0.28,
    metalness: 0.85,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // 1. Armored Carapace (Extruded bevel dome)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.56, 12), shellMat);
  body.position.y = 0.48;
  body.castShadow = true;
  root.add(body);

  // 2. Top Dome Cap
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    brassMat,
  );
  dome.position.y = 0.74;
  dome.castShadow = true;
  root.add(dome);

  // 3. Rotating Gear Crown
  const gearShape = new THREE.Shape();
  const teeth = 8;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.34 : 0.24;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) gearShape.moveTo(x, y);
    else gearShape.lineTo(x, y);
  }
  gearShape.closePath();
  const gearGeo = new THREE.ExtrudeGeometry(gearShape, { depth: 0.08, bevelEnabled: false });
  gearGeo.rotateX(Math.PI / 2);
  const gearCrown = new THREE.Mesh(gearGeo, brassMat);
  gearCrown.position.y = 1.05;
  root.add(gearCrown);

  // 4. Crimson Optic Eye
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), eyeMat);
  eye.position.set(0.42, 0.52, 0);
  root.add(eye);

  // 5 & 6. Twin Side Wheel Treads (sit flush on y=0)
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelL = new THREE.Mesh(wheelGeo, brassMat);
  wheelL.position.set(0, 0.22, 0.48);
  wheelL.castShadow = true;
  root.add(wheelL);

  const wheelR = new THREE.Mesh(wheelGeo, brassMat);
  wheelR.position.set(0, 0.22, -0.48);
  wheelR.castShadow = true;
  root.add(wheelR);

  return { root, gearCrown, wheelL, wheelR, eyeMat, shellMat };
}

export function createDroneModel(textures: ProceduralTextures): DroneRig {
  const root = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x262f3f,
    roughness: 0.35,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xe3b156,
    roughness: 0.25,
    metalness: 0.88,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // 1. Core Sphere
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), hullMat);
  core.castShadow = true;
  root.add(core);

  // 2. Orbiting Gyro Ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.065, 10, 24), brassMat);
  ring.rotation.x = Math.PI * 0.38;
  ring.castShadow = true;
  root.add(ring);

  // 3 & 4. Side Thruster Fins
  const podGeo = new THREE.ConeGeometry(0.16, 0.38, 10);
  const podL = new THREE.Mesh(podGeo, brassMat);
  podL.position.set(0, 0.08, 0.52);
  podL.rotation.z = Math.PI;
  root.add(podL);

  const podR = new THREE.Mesh(podGeo, brassMat);
  podR.position.set(0, 0.08, -0.52);
  podR.rotation.z = Math.PI;
  root.add(podR);

  // 5. Glowing Optic Lens
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), eyeMat);
  eye.position.set(0.36, 0, 0);
  root.add(eye);

  return { root, ring, eyeMat };
}

export function createSawModel(radius: number, textures: ProceduralTextures): THREE.Group {
  const root = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.92,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xd9a24c,
    roughness: 0.28,
    metalness: 0.85,
  });

  // 1. Toothed Saw Disc
  const shape = new THREE.Shape();
  const teeth = 12;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius * 0.76;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  root.add(blade);

  // 2. Ember Warning Ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.56, 0.06, 8, 20), emberMat);
  root.add(ring);

  // 3. Brass Axle Hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, 0.28, 14), hubMat);
  hub.rotation.x = Math.PI / 2;
  root.add(hub);

  return root;
}

export function createSpikesModel(width: number): THREE.Group {
  const root = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x262c38,
    roughness: 0.65,
    metalness: 0.5,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 1.1,
    roughness: 0.25,
    metalness: 0.75,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 1.4), baseMat);
  base.position.y = 0.07;
  root.add(base);

  const count = Math.max(2, Math.floor(width / 0.55));
  const spikeGeo = new THREE.ConeGeometry(0.2, 0.62, 6);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * (width - 0.45);
    const s1 = new THREE.Mesh(spikeGeo, spikeMat);
    s1.position.set(t, 0.42, 0.3);
    s1.castShadow = true;
    root.add(s1);

    const s2 = new THREE.Mesh(spikeGeo, spikeMat);
    s2.position.set(t, 0.42, -0.3);
    s2.castShadow = true;
    root.add(s2);
  }

  return root;
}

export function createSpringModel(textures: ProceduralTextures): {
  root: THREE.Group;
  cap: THREE.Mesh;
} {
  const root = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xd9a24c,
    roughness: 0.28,
    metalness: 0.85,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 1.3,
    roughness: 0.25,
    metalness: 0.2,
  });
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.6,
    metalness: 0.3,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.3), slateMat);
  base.position.y = 0.08;
  base.receiveShadow = true;
  root.add(base);

  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.34, 12), brassMat);
  piston.position.y = 0.25;
  root.add(piston);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 0.16, 16), padMat);
  cap.position.y = 0.44;
  cap.castShadow = true;
  root.add(cap);

  return { root, cap };
}

export function createShardModel(textures: ProceduralTextures): THREE.Group {
  const root = new THREE.Group();
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.12,
    metalness: 0.15,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.9,
  });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMat);
  crystal.scale.set(0.8, 1.3, 0.8);
  root.add(crystal);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 8, 20), ringMat);
  ring.rotation.x = Math.PI * 0.25;
  root.add(ring);

  return root;
}

export function createCheckpointModel(textures: ProceduralTextures): {
  root: THREE.Group;
  crystalMat: THREE.MeshStandardMaterial;
  crystal: THREE.Mesh;
} {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    color: 0xbcb09c,
    roughness: 0.82,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xd9a24c,
    roughness: 0.28,
    metalness: 0.85,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.15,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 1.1), stoneMat);
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  root.add(plinth);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.5, 6), stoneMat);
  column.position.y = 0.99;
  column.castShadow = true;
  root.add(column);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.14, 6), brassMat);
  collar.position.y = 1.76;
  root.add(collar);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), crystalMat);
  crystal.position.y = 2.25;
  crystal.scale.set(0.85, 1.35, 0.85);
  root.add(crystal);

  return { root, crystalMat, crystal };
}

export function createGoalPortalModel(textures: ProceduralTextures): GoalRig {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    color: 0xc8bca6,
    roughness: 0.8,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xe3b156,
    roughness: 0.24,
    metalness: 0.88,
  });
  const vortexMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x0d9488,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });

  // Base dais
  const dais = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 2.8), stoneMat);
  dais.position.y = 0.16;
  dais.receiveShadow = true;
  root.add(dais);

  // Twin fluted pillars
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.4, 3.4, 8);
  const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
  leftPillar.position.set(-1.35, 1.9, 0);
  leftPillar.castShadow = true;
  root.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, stoneMat);
  rightPillar.position.set(1.35, 1.9, 0);
  rightPillar.castShadow = true;
  root.add(rightPillar);

  // Carved Stone Arch Lintel
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.3, 10, 24, Math.PI),
    stoneMat,
  );
  arch.position.set(0, 3.55, 0);
  arch.castShadow = true;
  root.add(arch);

  // Spinning Concentric Astrolabe Rings
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.07, 10, 32), brassMat);
  outerRing.position.set(0, 2.35, 0);
  root.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.055, 10, 28), brassMat);
  innerRing.position.set(0, 2.35, 0);
  root.add(innerRing);

  // Portal Vortex Disc
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(0.84, 28), vortexMat);
  vortex.position.set(0, 2.35, 0);
  root.add(vortex);

  return { root, outerRing, innerRing, vortexMat };
}

export function createBackgroundCitadel(textures: ProceduralTextures): {
  group: THREE.Group;
  gears: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const gears: THREE.Mesh[] = [];

  const farStoneMat = new THREE.MeshStandardMaterial({
    color: 0x6f7f8c,
    roughness: 0.9,
    metalness: 0.05,
  });
  const farBrassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xb98d4b,
    roughness: 0.4,
    metalness: 0.78,
  });

  // Distant terraced monoliths & sky-arches along the horizon
  for (let i = -3; i <= 14; i++) {
    const x = i * 16 + (i % 2) * 5;
    const z = -18 - (Math.abs(i * 7) % 16);
    const h = 18 + (Math.abs(i * 11) % 18);
    const w = 4.5 + (Math.abs(i * 3) % 4);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), farStoneMat);
    tower.position.set(x, h * 0.5 - 14, z);
    group.add(tower);

    // Crown arch or spire on alternating towers
    if (i % 2 === 0) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.65, 3.8, 4), farBrassMat);
      cap.position.set(x, h - 14 + 1.9, z);
      cap.rotation.y = Math.PI / 4;
      group.add(cap);
    }
  }

  // Colossal background clockwork gears
  const gearShape = new THREE.Shape();
  const teeth = 16;
  const rOuter = 6.2;
  const rInner = 5.3;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) gearShape.moveTo(x, y);
    else gearShape.lineTo(x, y);
  }
  gearShape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 3.6, 0, Math.PI * 2, true);
  gearShape.holes.push(hole);

  const gearGeo = new THREE.ExtrudeGeometry(gearShape, { depth: 0.5, bevelEnabled: false });
  gearGeo.center();

  const gearPositions = [
    { x: 14, y: 4, z: -15, scale: 1.0 },
    { x: 48, y: 9, z: -20, scale: 1.45 },
    { x: 86, y: 5, z: -17, scale: 1.15 },
    { x: 124, y: 11, z: -22, scale: 1.6 },
    { x: 162, y: 7, z: -18, scale: 1.2 },
  ];

  gearPositions.forEach((gp, idx) => {
    const gear = new THREE.Mesh(gearGeo, farBrassMat);
    gear.position.set(gp.x, gp.y, gp.z);
    gear.scale.setScalar(gp.scale);
    gear.userData.speed = (idx % 2 === 0 ? 1 : -1) * (0.14 + idx * 0.03);
    group.add(gear);
    gears.push(gear);
  });

  return { group, gears };
}

export interface BossRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  haloRing: THREE.Mesh;
  leftFist: THREE.Group;
  rightFist: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
}

export function createBossModel(textures: ProceduralTextures): BossRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x242c3b,
    roughness: 0.36,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.brassAlbedo,
    color: 0xe3b156,
    roughness: 0.25,
    metalness: 0.9,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 2.2,
    roughness: 0.16,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  // 1. Heavy Hexagonal Lower Pedestal & Chassis
  const chassis = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.28, 1.45, 6), armorMat);
  chassis.position.y = 1.05;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Brass Collar & Chest Frame
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.12, 0.24, 8), brassMat);
  collar.position.y = 1.82;
  collar.castShadow = true;
  bodyGroup.add(collar);

  // 3. Chest Reactor Core
  const reactor = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
  reactor.position.set(0, 1.25, 0.92);
  bodyGroup.add(reactor);

  // 4. Head Crown & Visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.75, 0.95), armorMat);
  head.position.y = 2.3;
  head.castShadow = true;
  bodyGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.2, 0.22), visorMat);
  visor.position.set(0, 2.32, 0.45);
  bodyGroup.add(visor);

  // 5. Spinning Astrolabe Halo Crown (Stomp Target)
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.1, 10, 32), brassMat);
  haloRing.position.set(0, 2.55, -0.35);
  haloRing.castShadow = true;
  bodyGroup.add(haloRing);

  // 6 & 7. Twin Shoulder Turbines
  const shoulderGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.65, 8);
  const shL = new THREE.Mesh(shoulderGeo, brassMat);
  shL.position.set(-1.35, 1.95, 0);
  shL.rotation.z = 0.35;
  shL.castShadow = true;
  bodyGroup.add(shL);

  const shR = new THREE.Mesh(shoulderGeo, brassMat);
  shR.position.set(1.35, 1.95, 0);
  shR.rotation.z = -0.35;
  shR.castShadow = true;
  bodyGroup.add(shR);

  // 8 & 9. Twin Floating Armored Gauntlets
  const buildFist = (xOffset: number) => {
    const fistGroup = new THREE.Group();
    fistGroup.position.set(xOffset, 1.1, 0.3);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.68), armorMat);
    palm.castShadow = true;
    fistGroup.add(palm);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.76), brassMat);
    knuckle.position.y = -0.26;
    fistGroup.add(knuckle);
    bodyGroup.add(fistGroup);
    return fistGroup;
  };
  const leftFist = buildFist(-1.65);
  const rightFist = buildFist(1.65);

  // 10. Base Thruster Skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.75, 0.35, 8), brassMat);
  skirt.position.y = 0.22;
  bodyGroup.add(skirt);

  return {
    root,
    bodyGroup,
    haloRing,
    leftFist,
    rightFist,
    coreMat,
    visorMat,
    armorMat,
  };
}

export function createBossProjectileModel(kind: 'ember' | 'shockwave'): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: kind === 'shockwave' ? 0xf43f5e : 0xf97316,
    emissive: kind === 'shockwave' ? 0xe11d48 : 0xea580c,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });

  if (kind === 'shockwave') {
    const wave = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 6), mat);
    wave.position.y = 0.58;
    group.add(wave);
  } else {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), mat);
    group.add(orb);
  }
  return group;
}

