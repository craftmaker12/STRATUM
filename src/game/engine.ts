import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { LEVELS } from './levels';
import {
  BossRig,
  createBackgroundCitadel,
  createBossModel,
  createBossProjectileModel,
  createCheckpointModel,
  createDroneModel,
  createGoalPortalModel,
  createPlatformModel,
  createPlayerModel,
  createSawModel,
  createSentinelModel,
  createShardModel,
  createSpikesModel,
  createSpringModel,
  DroneRig,
  GoalRig,
  PlayerRig,
  SentinelRig,
} from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { BossDef, GamePhase, HudSnapshot, LevelDef, PlatformDef } from './types';

// Reusable module-scope math helpers (Zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

interface RuntimePlatform {
  def: PlatformDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  dx: number;
  dy: number;
  crumbleState: 'idle' | 'shaking' | 'fallen';
  crumbleTimer: number;
}

interface RuntimeSpring {
  x: number;
  y: number;
  power: number;
  root: THREE.Group;
  cap: THREE.Mesh;
  compress: number;
}

interface RuntimeHazard {
  kind: 'spikes' | 'saw';
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  w: number;
  radius: number;
  moveAxis?: 'x' | 'y';
  moveRange: number;
  moveSpeed: number;
  mesh: THREE.Group;
}

interface RuntimeEnemy {
  id: string;
  kind: 'sentinel' | 'drone';
  x: number;
  y: number;
  patrolMin: number;
  patrolMax: number;
  speed: number;
  dir: number;
  alive: boolean;
  telegraphTimer: number;
  surgeTimer: number;
  sentinelRig?: SentinelRig;
  droneRig?: DroneRig;
}

interface RuntimeShard {
  x: number;
  y: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface RuntimeCheckpoint {
  x: number;
  y: number;
  activated: boolean;
  root: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
}

interface Particle {
  active: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

type BossAiState =
  | 'patrol'
  | 'windup_charge'
  | 'charging'
  | 'windup_slam'
  | 'slamming'
  | 'windup_volley';

interface RuntimeBoss {
  def: BossDef;
  rig: BossRig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  hp: number;
  maxHp: number;
  damage: number;
  active: boolean;
  defeated: boolean;
  aiState: BossAiState;
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  dashHitCooldown: number;
  cycleIndex: number;
}

interface BossProjectile {
  kind: 'ember' | 'shockwave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  damage: number;
  mesh: THREE.Group;
}

function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class StratumEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private sound = new SoundEngine();

  private isSoftwareGl = detectSoftwareWebGL();
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextures;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private sunLight!: THREE.DirectionalLight;
  private skyBackdrop!: THREE.Mesh;
  private bgGears: THREE.Mesh[] = [];
  private dustInstanced!: THREE.InstancedMesh;
  private dustSeeds: { x: number; y: number; z: number; speed: number; phase: number }[] = [];

  private levelGroup = new THREE.Group();
  private playerRig!: PlayerRig;
  private contactShadow!: THREE.Mesh;

  private particles: Particle[] = [];
  private particleGeo!: THREE.OctahedronGeometry;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private resizeObserver: ResizeObserver | null = null;

  // Game state
  private phase: GamePhase = 'title';
  private stageIndex = 0;
  private currentLevel: LevelDef = LEVELS[0];
  private contextLost = false;

  // Player physics state
  private px = 0;
  private py = 1.5;
  private vx = 0;
  private vy = 0;
  private facing = 1;
  private grounded = false;
  private wallTouchDir = 0; // -1 left wall, 1 right wall
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private doubleJumpReady = true;
  private dashTimer = 0;
  private dashCooldown = 0;
  private invulnTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private runCycle = 0;
  private checkpointPos = { x: 0, y: 1.5 };

  // Score & progression
  private hp = 20;
  private readonly maxHp = 20;
  private readonly maxHearts = 5;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private shardsCollected = 0;
  private elapsedSeconds = 0;
  private worldTime = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Camera tracking
  private camX = 6;
  private camY = 4;
  private camZ = 16.5;

  // Runtime level objects
  private platforms: RuntimePlatform[] = [];
  private springs: RuntimeSpring[] = [];
  private hazards: RuntimeHazard[] = [];
  private enemies: RuntimeEnemy[] = [];
  private shards: RuntimeShard[] = [];
  private checkpoints: RuntimeCheckpoint[] = [];
  private goalRig: GoalRig | null = null;
  private goalPos = { x: 0, y: 0 };
  private boss: RuntimeBoss | null = null;
  private bossProjectiles: BossProjectile[] = [];

  // Inputs
  private keysDown = new Set<string>();
  private jumpJustPressed = false;
  private jumpHeld = false;
  private dashJustPressed = false;
  private touchAxisX = 0;

  private hudSyncAccum = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.initScene();
    this.loadLevel(0, false);
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private initScene(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#cfa982');
    this.scene.fog = new THREE.FogExp2('#cfa982', 0.0155);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 160);
    this.camera.position.set(6, 4.5, 17);

    // Mandatory Studio Environment Reflection
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmremGenerator.dispose();

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    // 3-Point Warm/Cool Studio Rig
    const hemi = new THREE.HemisphereLight(0x9bd2f2, 0xc79468, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d4, 1.9);
    this.sunLight.position.set(16, 26, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x63b3ed, 0.65);
    rimLight.position.set(-12, 10, -14);
    this.scene.add(rimLight);

    // Sky Backdrop Plane (follows camera X in far Z)
    this.skyBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 120),
      new THREE.MeshBasicMaterial({
        map: this.textures.skyGradient,
        depthWrite: false,
        fog: false,
      }),
    );
    this.skyBackdrop.position.set(40, 14, -55);
    this.scene.add(this.skyBackdrop);

    // Parallax Background Citadel
    const citadel = createBackgroundCitadel(this.textures);
    this.bgGears = citadel.gears;
    this.scene.add(citadel.group);

    // Instanced Floating Golden Dust Motes
    const moteCount = 72;
    const moteGeo = new THREE.OctahedronGeometry(0.08, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.65,
    });
    this.dustInstanced = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    this.dustInstanced.frustumCulled = false;
    for (let i = 0; i < moteCount; i++) {
      this.dustSeeds.push({
        x: (Math.random() - 0.5) * 44,
        y: (Math.random() - 0.3) * 26,
        z: -4 + Math.random() * 8,
        speed: 0.4 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.updateDustMotes(0);
    this.dustInstanced.computeBoundingSphere();
    this.scene.add(this.dustInstanced);

    // Level geometry root
    this.scene.add(this.levelGroup);

    // Player Rig + Contact Shadow
    this.playerRig = createPlayerModel(this.textures);
    this.scene.add(this.playerRig.root);

    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 1.35),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.contactShadow);

    // Particle Pool
    this.particleGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        active: false,
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        baseScale: 1,
      });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private clearLevelObjects(): void {
    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children[0];
      this.levelGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    this.platforms = [];
    this.springs = [];
    this.hazards = [];
    this.enemies = [];
    this.shards = [];
    this.checkpoints = [];
    this.goalRig = null;
    this.boss = null;
    this.bossProjectiles = [];
  }

  public loadLevel(index: number, resetScore = false): void {
    this.clearLevelObjects();
    this.stageIndex = THREE.MathUtils.clamp(index, 0, LEVELS.length - 1);
    const level = LEVELS[this.stageIndex];
    this.currentLevel = level;

    // Update atmosphere colors
    this.scene.background = new THREE.Color(level.fogColor);
    (this.scene.fog as THREE.FogExp2).color.set(level.fogColor);

    // Build Platforms
    for (const pDef of level.platforms) {
      const mesh = createPlatformModel(pDef, this.textures);
      mesh.position.set(pDef.x, pDef.y, 0);
      this.levelGroup.add(mesh);
      this.platforms.push({
        def: pDef,
        mesh,
        x: pDef.x,
        y: pDef.y,
        dx: 0,
        dy: 0,
        crumbleState: 'idle',
        crumbleTimer: 0,
      });
    }

    // Build Springs
    for (const spDef of level.springs) {
      const { root, cap } = createSpringModel(this.textures);
      root.position.set(spDef.x, spDef.y, 0);
      this.levelGroup.add(root);
      this.springs.push({
        x: spDef.x,
        y: spDef.y,
        power: spDef.power ?? 20.5,
        root,
        cap,
        compress: 0,
      });
    }

    // Build Hazards
    for (const hzDef of level.hazards) {
      if (hzDef.kind === 'spikes') {
        const w = hzDef.w ?? 2;
        const mesh = createSpikesModel(w);
        mesh.position.set(hzDef.x, hzDef.y, 0);
        this.levelGroup.add(mesh);
        this.hazards.push({
          kind: 'spikes',
          baseX: hzDef.x,
          baseY: hzDef.y,
          x: hzDef.x,
          y: hzDef.y,
          w,
          radius: 0,
          moveRange: 0,
          moveSpeed: 0,
          mesh,
        });
      } else {
        const radius = hzDef.radius ?? 0.95;
        const mesh = createSawModel(radius, this.textures);
        mesh.position.set(hzDef.x, hzDef.y, 0);
        this.levelGroup.add(mesh);
        this.hazards.push({
          kind: 'saw',
          baseX: hzDef.x,
          baseY: hzDef.y,
          x: hzDef.x,
          y: hzDef.y,
          w: 0,
          radius,
          moveAxis: hzDef.moveAxis,
          moveRange: hzDef.moveRange ?? 0,
          moveSpeed: hzDef.moveSpeed ?? 2,
          mesh,
        });
      }
    }

    // Build Enemies
    for (const enDef of level.enemies) {
      if (enDef.kind === 'sentinel') {
        const sentinelRig = createSentinelModel(this.textures);
        sentinelRig.root.position.set(enDef.x, enDef.y, 0);
        this.levelGroup.add(sentinelRig.root);
        this.enemies.push({
          id: enDef.id,
          kind: 'sentinel',
          x: enDef.x,
          y: enDef.y,
          patrolMin: enDef.patrolMin,
          patrolMax: enDef.patrolMax,
          speed: enDef.speed ?? 2.6,
          dir: 1,
          alive: true,
          telegraphTimer: 0,
          surgeTimer: 0,
          sentinelRig,
        });
      } else {
        const droneRig = createDroneModel(this.textures);
        droneRig.root.position.set(enDef.x, enDef.y, 0);
        this.levelGroup.add(droneRig.root);
        this.enemies.push({
          id: enDef.id,
          kind: 'drone',
          x: enDef.x,
          y: enDef.y,
          patrolMin: enDef.patrolMin,
          patrolMax: enDef.patrolMax,
          speed: enDef.speed ?? 1.9,
          dir: 1,
          alive: true,
          telegraphTimer: 0,
          surgeTimer: 0,
          droneRig,
        });
      }
    }

    // Build Shards
    for (const shDef of level.shards) {
      const mesh = createShardModel(this.textures);
      mesh.position.set(shDef.x, shDef.y, 0);
      this.levelGroup.add(mesh);
      this.shards.push({
        x: shDef.x,
        y: shDef.y,
        collected: false,
        mesh,
      });
    }

    // Build Checkpoints
    for (const cpDef of level.checkpoints) {
      const { root, crystal, crystalMat } = createCheckpointModel(this.textures);
      root.position.set(cpDef.x, cpDef.y, 0);
      this.levelGroup.add(root);
      this.checkpoints.push({
        x: cpDef.x,
        y: cpDef.y,
        activated: false,
        root,
        crystal,
        crystalMat,
      });
    }

    // Build Goal Portal (hidden until boss defeated if level has a boss)
    this.goalRig = createGoalPortalModel(this.textures);
    this.goalRig.root.position.set(level.goal.x, level.goal.y, 0);
    this.goalRig.root.visible = !level.boss;
    this.levelGroup.add(this.goalRig.root);
    this.goalPos = { x: level.goal.x, y: level.goal.y };

    // Build Level 8 Boss if present
    if (level.boss) {
      const rig = createBossModel(this.textures);
      rig.root.position.set(level.boss.x, level.boss.y, 0);
      this.levelGroup.add(rig.root);
      this.boss = {
        def: level.boss,
        rig,
        x: level.boss.x,
        y: level.boss.y,
        vx: 0,
        vy: 0,
        dir: -1,
        hp: level.boss.maxHp,
        maxHp: level.boss.maxHp,
        damage: level.boss.damage,
        active: false,
        defeated: false,
        aiState: 'patrol',
        stateTimer: 0,
        attackCooldown: 1.2,
        hitFlashTimer: 0,
        dashHitCooldown: 0,
        cycleIndex: 0,
      };
    }

    // Reset player & level counters
    this.checkpointPos = { x: level.spawn.x, y: level.spawn.y };
    this.px = level.spawn.x;
    this.py = level.spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.grounded = false;
    this.doubleJumpReady = true;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0;
    this.hp = this.maxHp;
    this.shardsCollected = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.elapsedSeconds = 0;
    if (resetScore) this.score = 0;

    this.camX = this.px + 4;
    this.camY = this.py + 2.5;

    this.playerRig.root.position.set(this.px, this.py, 0);
    this.emitHud();
  }

  public startGame(stageIdx = 0): void {
    this.sound.unlock();
    this.loadLevel(stageIdx, true);
    this.phase = 'playing';
    this.emitHud();
  }

  public nextStage(): void {
    this.sound.unlock();
    if (this.stageIndex + 1 < LEVELS.length) {
      this.loadLevel(this.stageIndex + 1, false);
      this.phase = 'playing';
    } else {
      this.phase = 'victory';
    }
    this.emitHud();
  }

  public restartStage(): void {
    this.sound.unlock();
    this.loadLevel(this.stageIndex, false);
    this.phase = 'playing';
    this.emitHud();
  }

  public returnToTitle(): void {
    this.loadLevel(0, true);
    this.phase = 'title';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keysDown.clear();
      this.jumpHeld = false;
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.emitHud();
    return muted;
  }

  public setTouchInput(axisX: number, jump: boolean, dash: boolean): void {
    this.sound.unlock();
    this.touchAxisX = axisX;
    if (jump && !this.jumpHeld) {
      this.jumpJustPressed = true;
    }
    this.jumpHeld = jump;
    if (dash) {
      this.dashJustPressed = true;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  public resize(): void {
    this.handleResize();
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
    ) {
      e.preventDefault();
    }

    this.sound.unlock();

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
        return;
      }
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'gameover')) {
      this.restartStage();
      return;
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame(0);
      return;
    }

    if (this.phase === 'stage_clear' && (code === 'Enter' || code === 'Space')) {
      this.nextStage();
      return;
    }

    if (this.phase === 'gameover' && (code === 'Enter' || code === 'Space')) {
      this.restartStage();
      return;
    }

    if (this.phase === 'victory' && (code === 'Enter' || code === 'Space')) {
      this.startGame(0);
      return;
    }

    const wasDown = this.keysDown.has(code);
    this.keysDown.add(code);

    if (!wasDown) {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        this.jumpJustPressed = true;
        this.jumpHeld = true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyX') {
        this.dashJustPressed = true;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysDown.delete(code);
    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      const stillHoldingJump =
        this.keysDown.has('Space') ||
        this.keysDown.has('KeyW') ||
        this.keysDown.has('ArrowUp');
      this.jumpHeld = stillHoldingJump;
    }
  };

  private handleBlur = (): void => {
    this.keysDown.clear();
    this.jumpHeld = false;
    this.touchAxisX = 0;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.emitHud();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.emitHud();
  };

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    colorHex: number,
    speed = 5,
    scale = 1,
  ): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.25;
      p.baseScale = scale * (0.7 + Math.random() * 0.7);
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd + 1.8;
      p.vz = (Math.random() - 0.5) * 2.4;
      p.mesh.position.set(x, y, (Math.random() - 0.5) * 0.4);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * t);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }
  }

  private updateDustMotes(time: number): void {
    const centerX = this.camX;
    const centerY = this.camY;
    for (let i = 0; i < this.dustSeeds.length; i++) {
      const s = this.dustSeeds[i];
      const x = centerX + (((s.x + time * s.speed) % 44 + 44) % 44) - 22;
      const y = centerY + s.y * 0.55 + Math.sin(time * 0.8 + s.phase) * 0.8;
      _vec3.set(x, y, s.z);
      _euler.set(time * 0.6 + s.phase, time * 0.8, 0);
      _quat.setFromEuler(_euler);
      const sc = 0.7 + 0.4 * Math.sin(time * 1.5 + s.phase);
      _scale.setScalar(sc);
      _mat4.compose(_vec3, _quat, _scale);
      this.dustInstanced.setMatrixAt(i, _mat4);
    }
    this.dustInstanced.instanceMatrix.needsUpdate = true;
  }

  private updateEnvironment(dt: number): void {
    // Rotate background clockwork gears
    for (const g of this.bgGears) {
      const spd = (g.userData.speed as number) ?? 0.15;
      g.rotation.z += spd * dt;
    }

    // Rotate Goal Portal Rings
    if (this.goalRig) {
      this.goalRig.outerRing.rotation.z += 0.75 * dt;
      this.goalRig.innerRing.rotation.z -= 1.25 * dt;
      this.goalRig.outerRing.rotation.y = Math.sin(this.worldTime * 0.7) * 0.2;
      this.goalRig.vortexMat.emissiveIntensity = 1.6 + Math.sin(this.worldTime * 4) * 0.35;
    }

    // Rotate Shards
    for (const sh of this.shards) {
      if (sh.collected) continue;
      sh.mesh.rotation.y += 2.1 * dt;
      sh.mesh.position.y = sh.y + Math.sin(this.worldTime * 3.2 + sh.x) * 0.14;
    }

    // Rotate Checkpoints
    for (const cp of this.checkpoints) {
      cp.crystal.rotation.y += (cp.activated ? 2.6 : 0.9) * dt;
      cp.crystal.position.y = 2.25 + Math.sin(this.worldTime * 2.5 + cp.x) * 0.08;
    }

    // Moving Platforms & Crumble Platforms
    for (const plat of this.platforms) {
      plat.dx = 0;
      plat.dy = 0;
      if (plat.def.kind === 'moving') {
        const range = plat.def.moveRange ?? 3;
        const speed = plat.def.moveSpeed ?? 1.5;
        const phase = plat.def.movePhase ?? 0;
        const offset = Math.sin(this.worldTime * speed + phase) * range;
        const prevX = plat.x;
        const prevY = plat.y;
        if (plat.def.moveAxis === 'y') {
          plat.y = plat.def.y + offset;
        } else {
          plat.x = plat.def.x + offset;
        }
        plat.dx = plat.x - prevX;
        plat.dy = plat.y - prevY;
        plat.mesh.position.set(plat.x, plat.y, 0);
      } else if (plat.def.kind === 'crumble') {
        if (plat.crumbleState === 'shaking') {
          plat.crumbleTimer += dt;
          plat.mesh.position.x = plat.def.x + Math.sin(plat.crumbleTimer * 55) * 0.09;
          plat.mesh.position.y = plat.def.y - plat.crumbleTimer * 0.15;
          if (plat.crumbleTimer >= 0.55) {
            plat.crumbleState = 'fallen';
            plat.crumbleTimer = 0;
            plat.mesh.visible = false;
            this.spawnParticles(plat.x, plat.y, 8, 0xd97706, 4, 1.2);
          }
        } else if (plat.crumbleState === 'fallen') {
          plat.crumbleTimer += dt;
          if (plat.crumbleTimer >= 3.0) {
            plat.crumbleState = 'idle';
            plat.crumbleTimer = 0;
            plat.mesh.position.set(plat.def.x, plat.def.y, 0);
            plat.mesh.visible = true;
          }
        }
      }
    }

    // Springs recovery
    for (const sp of this.springs) {
      if (sp.compress > 0) {
        sp.compress = Math.max(0, sp.compress - dt * 5);
        sp.cap.position.y = 0.44 - sp.compress * 0.18;
      }
    }

    // Hazards motion & spin
    for (const hz of this.hazards) {
      if (hz.kind === 'saw') {
        hz.mesh.rotation.z -= 7.5 * dt;
        if (hz.moveRange > 0) {
          const offset = Math.sin(this.worldTime * hz.moveSpeed) * hz.moveRange;
          if (hz.moveAxis === 'y') {
            hz.y = hz.baseY + offset;
          } else {
            hz.x = hz.baseX + offset;
          }
          hz.mesh.position.set(hz.x, hz.y, 0);
        }
      }
    }
  }

  private updatePlayerPhysics(dt: number): void {
    const keyLeft = this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft');
    const keyRight = this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight');
    const keyAxis = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0);
    const inputX = keyAxis !== 0 ? keyAxis : THREE.MathUtils.clamp(this.touchAxisX, -1, 1);

    if (Math.abs(inputX) > 0.05 && this.dashTimer <= 0) {
      this.facing = inputX > 0 ? 1 : -1;
    }

    // Timers
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.jumpJustPressed) {
      this.jumpBufferTimer = 0.13;
      this.jumpJustPressed = false;
    }

    // Dash Trigger
    if (this.dashJustPressed) {
      this.dashJustPressed = false;
      if (this.dashCooldown <= 0 && this.dashTimer <= 0) {
        this.dashTimer = 0.16;
        this.dashCooldown = 0.48;
        this.vx = this.facing * 23;
        this.vy = 0;
        this.squashX = 1.38;
        this.squashY = 0.72;
        this.sound.playDash();
        this.spawnParticles(this.px, this.py + 0.7, 10, 0x38bdf8, 5, 1.0);
      }
    }

    // Horizontal & Vertical Velocity
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.facing * 23;
      this.vy = 0;
    } else {
      const maxSpeed = 10.5;
      const accel = this.grounded ? 68 : 42;
      const friction = this.grounded ? 58 : 16;

      if (inputX !== 0) {
        const targetVx = inputX * maxSpeed;
        if (this.vx < targetVx) {
          this.vx = Math.min(targetVx, this.vx + accel * dt);
        } else if (this.vx > targetVx) {
          this.vx = Math.max(targetVx, this.vx - accel * dt);
        }
      } else {
        if (this.vx > 0) this.vx = Math.max(0, this.vx - friction * dt);
        else if (this.vx < 0) this.vx = Math.min(0, this.vx + friction * dt);
      }

      // Gravity + Wall Slide clamp
      let gravity = -34;
      const inputDir = Math.abs(inputX) > 0.15 ? (inputX > 0 ? 1 : -1) : 0;
      if (this.vy < 0 && this.wallTouchDir !== 0 && inputDir === this.wallTouchDir) {
        gravity = -16;
        if (this.vy < -4.2) this.vy = -4.2;
      } else {
        this.vy = Math.max(-24, this.vy + gravity * dt);
      }

      // Variable jump height cut
      if (!this.jumpHeld && this.vy > 5.5) {
        this.vy *= Math.pow(0.45, dt * 12);
      }
    }

    // Jump Execution (Ground / Coyote / Wall Jump / Double Jump)
    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.vy = 14.3;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.dashTimer = 0;
        this.squashX = 0.76;
        this.squashY = 1.28;
        this.sound.playJump(false);
        this.spawnParticles(this.px, this.py + 0.08, 6, 0xe7e0d3, 3.5, 0.9);
      } else if (this.wallTouchDir !== 0 && !this.grounded) {
        this.vy = 13.8;
        this.vx = -this.wallTouchDir * 10.2;
        this.facing = -this.wallTouchDir;
        this.wallTouchDir = 0;
        this.jumpBufferTimer = 0;
        this.doubleJumpReady = true;
        this.dashTimer = 0;
        this.squashX = 0.78;
        this.squashY = 1.25;
        this.sound.playWallJump();
        this.spawnParticles(this.px, this.py + 0.7, 7, 0x94a3b8, 3.5, 0.9);
      } else if (this.doubleJumpReady) {
        this.vy = 12.8;
        this.doubleJumpReady = false;
        this.jumpBufferTimer = 0;
        this.dashTimer = 0;
        this.squashX = 0.78;
        this.squashY = 1.26;
        this.sound.playJump(true);
        this.spawnParticles(this.px, this.py + 0.1, 10, 0x2dd4bf, 4.5, 1.1);
      }
    }

    const halfW = 0.38;
    const height = 1.56;
    const prevGrounded = this.grounded;
    const prevVy = this.vy;

    // Move Horizontally & Resolve X Collisions
    this.px += this.vx * dt;
    this.wallTouchDir = 0;

    for (const plat of this.platforms) {
      if (plat.crumbleState === 'fallen') continue;
      const pLeft = plat.x - plat.def.w * 0.5;
      const pRight = plat.x + plat.def.w * 0.5;
      const pBottom = plat.y - plat.def.h * 0.5;
      const pTop = plat.y + plat.def.h * 0.5;

      if (this.py + height > pBottom + 0.08 && this.py < pTop - 0.08) {
        if (this.px + halfW > pLeft && this.px - halfW < pRight) {
          if (this.vx > 0) {
            this.px = pLeft - halfW;
            this.vx = 0;
            this.wallTouchDir = 1;
          } else if (this.vx < 0) {
            this.px = pRight + halfW;
            this.vx = 0;
            this.wallTouchDir = -1;
          }
        }
      }
    }

    // Move Vertically & Resolve Y Collisions
    this.py += this.vy * dt;
    this.grounded = false;
    let standingPlatform: RuntimePlatform | null = null;

    for (const plat of this.platforms) {
      if (plat.crumbleState === 'fallen') continue;
      const pLeft = plat.x - plat.def.w * 0.5;
      const pRight = plat.x + plat.def.w * 0.5;
      const pBottom = plat.y - plat.def.h * 0.5;
      const pTop = plat.y + plat.def.h * 0.5;

      if (this.px + halfW > pLeft + 0.04 && this.px - halfW < pRight - 0.04) {
        // Landing on top
        if (this.vy <= 0 && this.py <= pTop && this.py >= pTop - 0.55 - Math.abs(plat.dy)) {
          this.py = pTop;
          this.vy = 0;
          this.grounded = true;
          standingPlatform = plat;
          if (plat.def.kind === 'crumble' && plat.crumbleState === 'idle') {
            plat.crumbleState = 'shaking';
            plat.crumbleTimer = 0;
          }
        }
        // Head bonk
        else if (this.vy > 0 && this.py + height >= pBottom && this.py + height <= pBottom + 0.45) {
          this.py = pBottom - height;
          this.vy = 0;
        }
      }
    }

    // Carry player with moving platform
    if (standingPlatform && standingPlatform.def.kind === 'moving') {
      this.px += standingPlatform.dx;
      this.py += standingPlatform.dy;
    }

    if (this.grounded) {
      this.coyoteTimer = 0.12;
      this.doubleJumpReady = true;
      if (!prevGrounded && prevVy < -6) {
        const impact = Math.min(1.5, Math.abs(prevVy) / 14);
        this.squashX = 1 + 0.24 * impact;
        this.squashY = 1 - 0.22 * impact;
        this.sound.playLand(impact);
        this.spawnParticles(this.px, this.py + 0.05, 6, 0xd6cfc2, 3, 0.85);
      }
    }

    // Check Springs
    for (const sp of this.springs) {
      if (
        Math.abs(this.px - sp.x) < 0.9 &&
        this.py >= sp.y - 0.2 &&
        this.py <= sp.y + 0.85 &&
        this.vy <= 2
      ) {
        this.vy = sp.power;
        this.grounded = false;
        this.doubleJumpReady = true;
        this.coyoteTimer = 0;
        sp.compress = 1;
        this.squashX = 0.7;
        this.squashY = 1.38;
        this.sound.playSpring();
        this.spawnParticles(sp.x, sp.y + 0.5, 12, 0x10b981, 5.5, 1.1);
      }
    }

    // Check Checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.activated && Math.abs(this.px - cp.x) < 1.2 && Math.abs(this.py - cp.y) < 2.4) {
        cp.activated = true;
        this.checkpointPos = { x: cp.x, y: cp.y + 0.3 };
        cp.crystalMat.color.setHex(0x2dd4bf);
        cp.crystalMat.emissive.setHex(0x14b8a6);
        cp.crystalMat.emissiveIntensity = 2.0;
        this.sound.playCheckpoint();
        this.spawnParticles(cp.x, cp.y + 2.1, 14, 0x2dd4bf, 5, 1.2);
      }
    }

    // Check Shards
    for (const sh of this.shards) {
      if (sh.collected) continue;
      const distSq = (this.px - sh.x) ** 2 + (this.py + 0.78 - sh.y) ** 2;
      if (distSq < 1.05 * 1.05) {
        sh.collected = true;
        sh.mesh.visible = false;
        this.shardsCollected++;
        this.combo++;
        this.comboTimer = 2.8;
        this.score += 100 * Math.min(this.combo, 5);
        this.sound.playShard(this.combo);
        this.spawnParticles(sh.x, sh.y, 10, 0x38bdf8, 4.8, 1.0);
      }
    }

    // Check Hazards
    for (const hz of this.hazards) {
      if (hz.kind === 'spikes') {
        if (
          Math.abs(this.px - hz.x) < hz.w * 0.48 + 0.25 &&
          this.py < hz.y + 0.65 &&
          this.py + height > hz.y + 0.1
        ) {
          this.damagePlayer(hz.x);
        }
      } else {
        const dx = this.px - hz.x;
        const dy = this.py + 0.78 - hz.y;
        if (dx * dx + dy * dy < (hz.radius + 0.35) ** 2) {
          this.damagePlayer(hz.x);
        }
      }
    }

    // Check Fall Abyss
    if (this.py < this.currentLevel.killY) {
      this.handleAbyssFall();
    }

    // Check Goal Portal (only active when no boss or boss defeated)
    if (!this.boss || this.boss.defeated) {
      const gdx = this.px - this.goalPos.x;
      const gdy = this.py + 0.78 - (this.goalPos.y + 1.5);
      if (gdx * gdx + gdy * gdy < 2.2 * 2.2) {
        const heartsLeft = Math.ceil(this.hp / 4);
        this.score += 500 + heartsLeft * 150;
        this.sound.playStageClear();
        this.spawnParticles(this.goalPos.x, this.goalPos.y + 2.2, 22, 0xfbbf24, 7, 1.3);
        if (this.stageIndex + 1 >= LEVELS.length) {
          this.phase = 'victory';
        } else {
          this.phase = 'stage_clear';
        }
        this.emitHud();
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const en of this.enemies) {
      if (!en.alive) continue;

      if (en.kind === 'sentinel' && en.sentinelRig) {
        // Patrol logic + telegraph lunge when player is near
        const dxToPlayer = this.px - en.x;
        const dyToPlayer = Math.abs(this.py - en.y);
        const playerNear = Math.abs(dxToPlayer) < 4.5 && dyToPlayer < 1.6;

        if (en.telegraphTimer > 0) {
          en.telegraphTimer -= dt;
          en.sentinelRig.eyeMat.emissive.setHex(0xfbbf24);
          en.sentinelRig.eyeMat.emissiveIntensity = 3.5;
          if (en.telegraphTimer <= 0) {
            en.surgeTimer = 0.45;
            en.sentinelRig.eyeMat.emissive.setHex(0xe11d48);
            en.sentinelRig.eyeMat.emissiveIntensity = 2.2;
          }
        } else {
          if (playerNear && en.surgeTimer <= 0 && Math.random() < 0.03) {
            en.dir = dxToPlayer >= 0 ? 1 : -1;
            en.telegraphTimer = 0.24;
          }

          const mult = en.surgeTimer > 0 ? 2.1 : 1.0;
          if (en.surgeTimer > 0) en.surgeTimer -= dt;

          en.x += en.dir * en.speed * mult * dt;
          if (en.x >= en.patrolMax) {
            en.x = en.patrolMax;
            en.dir = -1;
          } else if (en.x <= en.patrolMin) {
            en.x = en.patrolMin;
            en.dir = 1;
          }
        }

        en.sentinelRig.root.position.set(en.x, en.y, 0);
        en.sentinelRig.root.rotation.y = en.dir > 0 ? 0 : Math.PI;
        en.sentinelRig.gearCrown.rotation.y += 3.2 * dt;
        en.sentinelRig.wheelL.rotation.z -= en.dir * 5 * dt;
        en.sentinelRig.wheelR.rotation.z -= en.dir * 5 * dt;

        // Player collision check
        const dx = Math.abs(this.px - en.x);
        if (dx < 0.78 && this.py < en.y + 1.1 && this.py + 1.56 > en.y) {
          if (this.vy < -1.0 && this.py > en.y + 0.48) {
            // Stomp!
            en.alive = false;
            en.sentinelRig.root.visible = false;
            this.vy = 13.8;
            this.doubleJumpReady = true;
            this.hitstopTimer = 0.048;
            this.shakeIntensity = 0.32;
            this.score += 150;
            this.squashX = 1.28;
            this.squashY = 0.72;
            this.sound.playStomp();
            this.spawnParticles(en.x, en.y + 0.6, 16, 0xfbbf24, 6, 1.25);
          } else if (this.dashTimer <= 0) {
            this.damagePlayer(en.x);
          }
        }
      } else if (en.kind === 'drone' && en.droneRig) {
        en.y += en.dir * en.speed * dt;
        if (en.y >= en.patrolMax) {
          en.y = en.patrolMax;
          en.dir = -1;
        } else if (en.y <= en.patrolMin) {
          en.y = en.patrolMin;
          en.dir = 1;
        }
        en.droneRig.root.position.set(en.x, en.y, 0);
        en.droneRig.ring.rotation.z += 2.6 * dt;
        en.droneRig.ring.rotation.x = Math.PI * 0.38 + Math.sin(this.worldTime * 2) * 0.2;

        const dx = Math.abs(this.px - en.x);
        const dy = this.py + 0.78 - en.y;
        if (dx < 0.82 && Math.abs(dy) < 0.92) {
          if (this.vy < -0.5 && this.py > en.y - 0.1) {
            en.alive = false;
            en.droneRig.root.visible = false;
            this.vy = 15.2;
            this.doubleJumpReady = true;
            this.hitstopTimer = 0.052;
            this.shakeIntensity = 0.36;
            this.score += 200;
            this.sound.playStomp();
            this.spawnParticles(en.x, en.y, 18, 0xf97316, 6.5, 1.3);
          } else if (this.dashTimer <= 0) {
            this.damagePlayer(en.x);
          }
        }
      }
    }
  }

  private spawnBossProjectile(
    kind: 'ember' | 'shockwave',
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
  ): void {
    const mesh = createBossProjectileModel(kind);
    mesh.position.set(x, y, 0);
    this.levelGroup.add(mesh);
    this.bossProjectiles.push({
      kind,
      x,
      y,
      vx,
      vy,
      life: 4.0,
      damage,
      mesh,
    });
  }

  private damageBoss(amount: number): void {
    const b = this.boss;
    if (!b || b.defeated) return;
    b.hp = Math.max(0, b.hp - amount);
    b.hitFlashTimer = 0.14;
    this.score += amount * 4;
    this.hitstopTimer = 0.055;
    this.shakeIntensity = 0.42;

    if (b.hp <= 0) {
      b.defeated = true;
      b.rig.root.visible = false;
      this.score += 2000;
      this.hitstopTimer = 0.085;
      this.shakeIntensity = 0.65;
      this.sound.playBossDefeat();
      this.spawnParticles(b.x, b.y + 1.5, 28, 0xfbbf24, 8, 1.5);
      this.spawnParticles(b.x, b.y + 2.0, 22, 0x2dd4bf, 7, 1.4);

      // Clear active boss projectiles
      for (const proj of this.bossProjectiles) {
        this.levelGroup.remove(proj.mesh);
      }
      this.bossProjectiles = [];

      // Reveal Sovereign Sanctum Goal Portal
      if (this.goalRig) {
        this.goalRig.root.visible = true;
        this.spawnParticles(this.goalPos.x, this.goalPos.y + 2.0, 20, 0x38bdf8, 6, 1.3);
      }
      this.emitHud();
    } else {
      this.sound.playBossHit();
      this.spawnParticles(b.x, b.y + 2.2, 16, 0xfbbf24, 6.2, 1.25);
      this.emitHud();
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || b.defeated) return;

    // Wake boss once player enters Sanctum arena
    if (!b.active) {
      if (this.px >= 1.5) {
        b.active = true;
        this.emitHud();
      } else {
        b.rig.haloRing.rotation.z += 1.0 * dt;
        return;
      }
    }

    if (b.dashHitCooldown > 0) b.dashHitCooldown -= dt;
    if (b.hitFlashTimer > 0) {
      b.hitFlashTimer -= dt;
      b.rig.armorMat.emissive.setHex(0xffffff);
      b.rig.armorMat.emissiveIntensity = 0.85;
    } else {
      b.rig.armorMat.emissive.setHex(0x000000);
      b.rig.armorMat.emissiveIntensity = 0;
    }

    const enraged = b.hp <= b.maxHp * 0.45;
    const speedScale = enraged ? 1.3 : 1.0;

    // Spin crown & animate visor color based on telegraph/enrage
    b.rig.haloRing.rotation.z += (enraged ? 3.4 : 2.0) * dt;

    const dxToPlayer = this.px - b.x;
    const faceDir = dxToPlayer >= 0 ? 1 : -1;

    switch (b.aiState) {
      case 'patrol': {
        b.dir = faceDir;
        const patrolSpeed = 4.0 * speedScale;
        if (Math.abs(dxToPlayer) > 2.4) {
          b.x += b.dir * patrolSpeed * dt;
        }
        b.y = b.def.arenaFloorY + Math.abs(Math.sin(this.worldTime * 3.5)) * 0.14;
        b.rig.leftFist.position.y = 1.1 + Math.sin(this.worldTime * 5) * 0.15;
        b.rig.rightFist.position.y = 1.1 - Math.sin(this.worldTime * 5) * 0.15;
        b.rig.coreMat.emissive.setHex(enraged ? 0xe11d48 : 0xea580c);
        b.rig.coreMat.emissiveIntensity = 2.0;

        b.attackCooldown -= dt * speedScale;
        if (b.attackCooldown <= 0) {
          const pattern = b.cycleIndex % 3;
          b.cycleIndex++;
          if (pattern === 0) {
            b.aiState = 'windup_charge';
            b.stateTimer = enraged ? 0.48 : 0.62;
            b.dir = faceDir;
          } else if (pattern === 1) {
            b.aiState = 'windup_slam';
            b.stateTimer = enraged ? 0.5 : 0.65;
          } else {
            b.aiState = 'windup_volley';
            b.stateTimer = 0.55;
          }
        }
        break;
      }

      case 'windup_charge': {
        b.stateTimer -= dt;
        b.rig.coreMat.emissive.setHex(0xfbbf24);
        b.rig.coreMat.emissiveIntensity = 3.8;
        b.rig.leftFist.position.y = 1.85;
        b.rig.rightFist.position.y = 1.85;
        if (b.stateTimer <= 0) {
          b.aiState = 'charging';
          b.stateTimer = 0.95;
          b.vx = b.dir * (14.5 * speedScale);
        }
        break;
      }

      case 'charging': {
        b.stateTimer -= dt;
        b.x += b.vx * dt;
        b.rig.leftFist.position.y = 0.95;
        b.rig.rightFist.position.y = 0.95;
        if (b.x <= b.def.arenaMinX || b.x >= b.def.arenaMaxX || b.stateTimer <= 0) {
          b.x = THREE.MathUtils.clamp(b.x, b.def.arenaMinX, b.def.arenaMaxX);
          b.vx = 0;
          b.aiState = 'patrol';
          b.attackCooldown = enraged ? 1.1 : 1.5;
        }
        break;
      }

      case 'windup_slam': {
        b.stateTimer -= dt;
        b.y = THREE.MathUtils.damp(b.y, b.def.arenaFloorY + 2.6, 8, dt);
        b.rig.leftFist.position.y = 2.1;
        b.rig.rightFist.position.y = 2.1;
        b.rig.coreMat.emissive.setHex(0xf43f5e);
        b.rig.coreMat.emissiveIntensity = 3.8;
        if (b.stateTimer <= 0) {
          b.aiState = 'slamming';
          b.vy = -24;
        }
        break;
      }

      case 'slamming': {
        b.y += b.vy * dt;
        if (b.y <= b.def.arenaFloorY) {
          b.y = b.def.arenaFloorY;
          b.vy = 0;
          b.aiState = 'patrol';
          b.attackCooldown = enraged ? 1.2 : 1.65;
          this.shakeIntensity = 0.55;
          this.sound.playBossSlam();
          this.spawnParticles(b.x, b.y + 0.2, 18, 0xf43f5e, 6.5, 1.3);
          const waveSpeed = enraged ? 11.2 : 9.0;
          this.spawnBossProjectile('shockwave', b.x - 1.2, b.def.arenaFloorY, -waveSpeed, 0, b.damage);
          this.spawnBossProjectile('shockwave', b.x + 1.2, b.def.arenaFloorY, waveSpeed, 0, b.damage);
        }
        break;
      }

      case 'windup_volley': {
        b.stateTimer -= dt;
        b.rig.coreMat.emissive.setHex(0xf97316);
        b.rig.coreMat.emissiveIntensity = 3.6;
        if (b.stateTimer <= 0) {
          const speed = enraged ? 10.5 : 8.5;
          const aimX = this.px >= b.x ? 1 : -1;
          this.spawnBossProjectile('ember', b.x + aimX * 1.1, b.y + 1.8, aimX * speed * 0.85, 6.5, b.damage);
          this.spawnBossProjectile('ember', b.x + aimX * 1.1, b.y + 1.8, aimX * speed * 1.1, 3.8, b.damage);
          this.spawnBossProjectile('ember', b.x - aimX * 0.9, b.y + 1.8, -aimX * speed * 0.65, 7.2, b.damage);
          this.sound.playBossSlam();
          b.aiState = 'patrol';
          b.attackCooldown = enraged ? 1.2 : 1.6;
        }
        break;
      }
    }

    b.x = THREE.MathUtils.clamp(b.x, b.def.arenaMinX, b.def.arenaMaxX);
    b.rig.root.position.set(b.x, b.y, 0);
    b.rig.root.rotation.y = THREE.MathUtils.damp(
      b.rig.root.rotation.y,
      b.dir > 0 ? Math.PI * 0.35 : -Math.PI * 0.35,
      10,
      dt,
    );

    // Update Boss Projectiles
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const proj = this.bossProjectiles[i];
      proj.life -= dt;
      if (proj.kind === 'ember') {
        proj.vy -= 14 * dt;
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;
        proj.mesh.rotation.x += 5 * dt;
        proj.mesh.rotation.y += 6 * dt;
      } else {
        proj.x += proj.vx * dt;
      }
      proj.mesh.position.set(proj.x, proj.y, 0);

      // Hit player check (invulnerable while dashing)
      const pdx = this.px - proj.x;
      const pdy = this.py + 0.75 - (proj.kind === 'shockwave' ? proj.y + 0.5 : proj.y);
      if (this.dashTimer <= 0 && pdx * pdx + pdy * pdy < 0.78 * 0.78) {
        this.damagePlayer(proj.x, proj.damage);
        proj.life = 0;
      }

      if (proj.life <= 0 || proj.y < this.currentLevel.killY) {
        this.levelGroup.remove(proj.mesh);
        this.bossProjectiles.splice(i, 1);
      }
    }

    // Player vs Boss Collision (Crown Stomp OR Dash Strike vs Body Contact Damage 4)
    const dx = Math.abs(this.px - b.x);
    const bossTop = b.y + 2.85;
    if (dx < 1.55 && this.py < bossTop + 0.35 && this.py + 1.56 > b.y) {
      if (this.vy < -0.5 && this.py >= b.y + 1.75) {
        // Crown Stomp = 35 DMG (7 stomps = 245 HP)
        this.vy = 15.8;
        this.doubleJumpReady = true;
        this.dashCooldown = 0;
        this.squashX = 1.25;
        this.squashY = 0.75;
        this.damageBoss(35);
      } else if (this.dashTimer > 0 && b.dashHitCooldown <= 0) {
        // Dash Strike = 25 DMG
        b.dashHitCooldown = 0.42;
        this.dashTimer = 0;
        this.invulnTimer = Math.max(this.invulnTimer, 0.35);
        this.vx = (this.px >= b.x ? 1 : -1) * 7.5;
        this.vy = 8.2;
        this.damageBoss(25);
      } else if (this.dashTimer <= 0 && b.dashHitCooldown <= 0) {
        // Boss deals configured damage (4)
        this.damagePlayer(b.x, b.damage);
      }
    }
  }

  private damagePlayer(sourceX: number, amount = 4): void {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 1.25;
    this.hitstopTimer = 0.06;
    this.shakeIntensity = 0.45;
    this.vy = 10.5;
    this.vx = (this.px >= sourceX ? 1 : -1) * 7.5;
    this.dashTimer = 0;
    this.sound.playDamage();
    this.spawnParticles(this.px, this.py + 0.8, 14, 0xf43f5e, 5.5, 1.1);

    if (this.hp <= 0) {
      this.phase = 'gameover';
    }
    this.emitHud();
  }

  private handleAbyssFall(): void {
    this.hp = Math.max(0, this.hp - 4);
    this.sound.playDamage();
    this.shakeIntensity = 0.4;
    if (this.hp <= 0) {
      this.phase = 'gameover';
      this.emitHud();
      return;
    }
    this.px = this.checkpointPos.x;
    this.py = this.checkpointPos.y + 0.5;
    this.vx = 0;
    this.vy = 0;
    this.invulnTimer = 1.25;
    this.emitHud();
  }

  private updatePlayerVisuals(dt: number): void {
    // Recover squash & stretch smoothly
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    this.playerRig.root.position.set(this.px, this.py, 0);
    const targetRotY = this.facing > 0 ? 0 : Math.PI;
    this.playerRig.root.rotation.y = THREE.MathUtils.damp(
      this.playerRig.root.rotation.y,
      targetRotY,
      18,
      dt,
    );
    this.playerRig.root.scale.set(this.squashX, this.squashY, this.squashX);

    // Invulnerability blink & hit flash
    if (this.invulnTimer > 0) {
      const visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
      this.playerRig.bodyGroup.visible = visible;
    } else {
      this.playerRig.bodyGroup.visible = true;
    }

    // Core & Visor glow reflects dash/double-jump state
    this.playerRig.coreMat.emissiveIntensity = this.dashCooldown <= 0 ? 2.0 : 0.7;
    this.playerRig.visorMat.emissiveIntensity = this.doubleJumpReady ? 2.1 : 1.0;

    // Articulated Limb Procedural Animation
    const speedRatio = Math.min(1, Math.abs(this.vx) / 10.5);
    if (this.grounded && speedRatio > 0.08) {
      this.runCycle += dt * (9 + speedRatio * 7);
      const swing = Math.sin(this.runCycle) * 0.78 * speedRatio;
      this.playerRig.leftLeg.rotation.z = swing;
      this.playerRig.rightLeg.rotation.z = -swing;
      this.playerRig.leftArm.rotation.z = -swing * 0.85;
      this.playerRig.rightArm.rotation.z = swing * 0.85;
      this.playerRig.bodyGroup.position.y = 0.72 + Math.abs(Math.cos(this.runCycle)) * 0.06 * speedRatio;
      this.playerRig.bodyGroup.rotation.z = -0.1 * speedRatio;
    } else if (!this.grounded) {
      // Airborne pose
      const airTilt = THREE.MathUtils.clamp(this.vy * 0.025, -0.35, 0.35);
      this.playerRig.leftLeg.rotation.z = 0.45;
      this.playerRig.rightLeg.rotation.z = -0.35;
      this.playerRig.leftArm.rotation.z = 0.85 + airTilt;
      this.playerRig.rightArm.rotation.z = 0.65 + airTilt;
      this.playerRig.bodyGroup.position.y = 0.72;
      this.playerRig.bodyGroup.rotation.z = -airTilt * 0.45;
    } else {
      // Idle breath
      const breath = Math.sin(this.worldTime * 3.2) * 0.03;
      this.playerRig.leftLeg.rotation.z = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.z, 0, 14, dt);
      this.playerRig.rightLeg.rotation.z = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.z, 0, 14, dt);
      this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, breath, 12, dt);
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, -breath, 12, dt);
      this.playerRig.bodyGroup.position.y = 0.72 + breath * 0.5;
      this.playerRig.bodyGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.bodyGroup.rotation.z, 0, 14, dt);
    }

    // Fin flare during dash or air
    const finAngle = this.dashTimer > 0 ? 0.85 : !this.grounded ? 0.45 : 0.22;
    this.playerRig.leftFin.rotation.y = THREE.MathUtils.damp(this.playerRig.leftFin.rotation.y, finAngle, 14, dt);
    this.playerRig.rightFin.rotation.y = THREE.MathUtils.damp(this.playerRig.rightFin.rotation.y, -finAngle, 14, dt);

    // Contact Shadow Grounding (find highest surface directly under player)
    let shadowY = -999;
    for (const plat of this.platforms) {
      if (plat.crumbleState === 'fallen') continue;
      const pLeft = plat.x - plat.def.w * 0.5;
      const pRight = plat.x + plat.def.w * 0.5;
      const pTop = plat.y + plat.def.h * 0.5;
      if (this.px >= pLeft - 0.3 && this.px <= pRight + 0.3 && pTop <= this.py + 0.15) {
        if (pTop > shadowY) shadowY = pTop;
      }
    }

    if (shadowY > -500) {
      const dist = Math.max(0, this.py - shadowY);
      const fade = Math.max(0, 1 - dist / 6.5);
      this.contactShadow.visible = fade > 0.03;
      this.contactShadow.position.set(this.px, shadowY + 0.025, 0);
      const sc = 1 - dist * 0.07;
      this.contactShadow.scale.setScalar(Math.max(0.35, sc));
      (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.58 * fade;
    } else {
      this.contactShadow.visible = false;
    }
  }

  private updateCameraAndLights(dt: number): void {
    if (this.phase === 'title') {
      // Atmospheric live-world camera pan across the Sunlit Causeway
      const panX = 14 + Math.sin(this.worldTime * 0.18) * 11;
      const panY = 5.2 + Math.cos(this.worldTime * 0.22) * 1.1;
      this.camX = THREE.MathUtils.damp(this.camX, panX, 3, dt);
      this.camY = THREE.MathUtils.damp(this.camY, panY, 3, dt);
      this.camera.position.set(this.camX, this.camY, 18.5);
      this.camera.lookAt(this.camX + 2.5, this.camY - 1.0, 0);
    } else {
      const leadX = this.facing * 2.2 + this.vx * 0.16;
      const targetX = this.px + leadX;
      const targetY = this.py + 2.4;

      this.camX = THREE.MathUtils.damp(this.camX, targetX, 6.5, dt);
      this.camY = THREE.MathUtils.damp(this.camY, targetY, 5.2, dt);

      let shakeX = 0;
      let shakeY = 0;
      if (this.shakeIntensity > 0.005) {
        shakeX = (Math.random() - 0.5) * this.shakeIntensity;
        shakeY = (Math.random() - 0.5) * this.shakeIntensity;
        this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
      } else {
        this.shakeIntensity = 0;
      }

      this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
      this.camera.lookAt(this.camX + 0.6, this.camY - 0.6, 0);
    }

    // Keep directional sun shadow frustum centered near camera X
    this.sunLight.position.set(this.camX + 14, this.camY + 22, 18);
    this.sunLight.target.position.set(this.camX, this.camY - 2, 0);
    this.sunLight.target.updateMatrixWorld();

    // Keep sky backdrop centered behind camera
    this.skyBackdrop.position.x = this.camX;
    this.skyBackdrop.position.y = this.camY + 4;
  }

  private emitHud(): void {
    const hearts = Math.ceil(this.hp / 4);
    this.onHudUpdate({
      phase: this.phase,
      stageIndex: this.stageIndex,
      stageCount: LEVELS.length,
      stageName: this.currentLevel.name,
      hp: this.hp,
      maxHp: this.maxHp,
      hearts,
      maxHearts: this.maxHearts,
      shardsCollected: this.shardsCollected,
      totalShards: this.shards.length,
      score: this.score,
      combo: this.combo,
      elapsedSeconds: this.elapsedSeconds,
      dashReady: this.dashCooldown <= 0,
      doubleJumpReady: this.doubleJumpReady,
      muted: this.sound.isMuted(),
      contextLost: this.contextLost,
      boss: this.boss
        ? {
            active: this.boss.active,
            defeated: this.boss.defeated,
            name: this.boss.def.name,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            damage: this.boss.damage,
          }
        : null,
    });
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (this.phase !== 'paused') {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.worldTime += dt;
          this.updateEnvironment(dt);
          this.updateParticles(dt);
          this.updateDustMotes(this.worldTime);

          if (this.phase === 'playing') {
            this.elapsedSeconds += dt;
            this.updatePlayerPhysics(dt);
            this.updateEnemies(dt);
            this.updateBoss(dt);
          }

          this.updatePlayerVisuals(dt);
        }
        this.updateCameraAndLights(dt);
      }

      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.08) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }

      if (!this.contextLost) {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearLevelObjects();
    this.textures.dispose();
    this.envRT?.dispose();
    this.particleGeo.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
