import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { BREATHING_TECHNIQUES, PLAYABLE_CHARACTERS, TECHNIQUE_ORDER } from './characters';
import { getLevelDef } from './levels';
import {
  ArticulatedEnemyRig,
  ArticulatedPlayerRig,
  ForestEnvRefs,
  buildEnemy3D,
  buildForestEnvironment3D,
  buildPlayableCharacter3D,
} from './models3d';
import {
  SKILL_TREES,
  canUpgradeSkill,
  createInitialProgression,
  getSkillRank,
  loadProgression,
  saveProgression,
} from './skillTrees';
import {
  ARENA_RADIUS,
  BreathingStyle,
  CharacterId,
  EnemyType,
  GameScreenState,
  HudSnapshot,
  InputState3D,
  PlayerAnimState,
  ProjectedEnemyBar,
  ProjectedFloatingText,
  SPECIAL_COST,
  SkillProgressionState,
  TOTAL_LEVELS,
  TOTAL_WAVES_PER_LEVEL,
} from './types';

// Pre-allocated math helpers (zero per-frame GC allocations)
const _projVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();

interface EnemyEntity {
  id: number;
  type: EnemyType;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  scoreValue: number;
  spReward: number;
  state: 'approach' | 'windup' | 'attack' | 'recover' | 'hurt' | 'leap';
  stateTimer: number;
  attackCooldown: number;
  grounded: boolean;
  hitFlashTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  slowTimer: number;
  shockTimer: number;
  hasDealtDamage: boolean;
  bossPatternIndex: number;
  bossAttackKind: 'dash_claw' | 'shockwave' | 'leap_slam' | 'moon_ring';
  animPhase: number;
  rig: ArticulatedEnemyRig;
}

interface SlashVfx3D {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  growSpeed: number;
  spinSpeed: number;
}

interface Projectile3D {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  owner: 'player' | 'enemy';
  kind: 'water_wave' | 'flame_orb' | 'wind_blade' | 'venom_orb' | 'frost_orb' | 'dark_crescent';
  life: number;
  maxLife: number;
  hitIds: Set<number>;
  mesh: THREE.Mesh;
}

interface Particle3D {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingTextData {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export class GameEngine3D {
  public screen: GameScreenState = 'TITLE_MENU';
  public characterId: CharacterId = 'renji';
  public levelId = 1;
  public progression: SkillProgressionState;

  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private envRefs: ForestEnvRefs;
  private moonLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private playerRig: ArticulatedPlayerRig;
  private player = {
    x: 0,
    y: 0,
    z: 6,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI,
    hp: 140,
    maxHp: 140,
    spirit: 100,
    maxSpirit: 100,
    grounded: true,
    animState: 'idle' as PlayerAnimState,
    animTimer: 0,
    animDuration: 0.4,
    comboStep: 0,
    comboWindowTimer: 0,
    attackBuffer: false,
    attackHitIds: new Set<number>(),
    dashCooldown: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    breathingStyle: 'water' as BreathingStyle,
    holdAttackTime: 0,
    heavyTriggeredFromHold: false,
  };

  private enemies: EnemyEntity[] = [];
  private slashes: SlashVfx3D[] = [];
  private projectiles: Projectile3D[] = [];
  private particles: Particle3D[] = [];
  private floatingTexts: FloatingTextData[] = [];

  private score = 0;
  private wave = 1;
  private isBossWave = false;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private enemiesKilled = 0;
  private elapsedSeconds = 0;
  private worldTime = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private waveClearDelay = 0;
  private pendingSpawnQueue: { type: EnemyType; delay: number }[] = [];

  private bannerText = '';
  private bannerSubtext = '';
  private bannerTimer = 0;
  private bannerMaxTimer = 2.4;

  private nextId = 1;
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private hudSyncAccum = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onProgressionUpdate: (prog: SkillProgressionState) => void;
  private getInput: () => InputState3D;

  private fireflies: THREE.Points;
  private fireflyPositions: Float32Array;

  private sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
  private ringSlashGeo = new THREE.TorusGeometry(1.6, 0.14, 8, 28, Math.PI * 1.15);
  private fullRingGeo = new THREE.TorusGeometry(2.2, 0.16, 8, 36);

  constructor(
    container: HTMLElement,
    getInput: () => InputState3D,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onProgressionUpdate: (prog: SkillProgressionState) => void
  ) {
    this.container = container;
    this.getInput = getInput;
    this.onHudUpdate = onHudUpdate;
    this.onProgressionUpdate = onProgressionUpdate;
    this.progression = loadProgression();

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080d18);
    this.fog = new THREE.FogExp2(0x080d18, 0.018);
    this.scene.fog = this.fog;

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.2, 160);
    this.camera.position.set(0, 9.5, 19);
    this.camera.lookAt(0, 1.4, 0);

    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.72);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0xdbeafe, 1.85);
    this.moonLight.position.set(14, 26, -18);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.moonLight.shadow.mapSize.width = 1024;
    this.moonLight.shadow.mapSize.height = 1024;
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 70;
    const d = 26;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.02;
    this.scene.add(this.moonLight);

    const rimLight = new THREE.DirectionalLight(0xf43f5e, 0.45);
    rimLight.position.set(-15, 10, 18);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.envRefs = buildForestEnvironment3D(this.scene, maxAniso, this.isSoftwareGl);

    const ffCount = 90;
    this.fireflyPositions = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * (ARENA_RADIUS + 4);
      this.fireflyPositions[i * 3] = Math.cos(ang) * rad;
      this.fireflyPositions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      this.fireflyPositions[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(this.fireflyPositions, 3));
    const ffMat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.18,
      transparent: true,
      opacity: 0.75,
    });
    this.fireflies = new THREE.Points(ffGeo, ffMat);
    this.scene.add(this.fireflies);

    this.playerRig = buildPlayableCharacter3D(PLAYABLE_CHARACTERS[this.characterId]);
    this.scene.add(this.playerRig.root);
    this.playerRig.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.root.rotation.y = this.player.yaw;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.onProgressionUpdate({ ...this.progression });
    this.scheduleNextTick();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    const input = this.getInput();
    this.update(dt, input);
    this.renderer.render(this.scene, this.camera);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.05 || this.screen !== 'PLAYING') {
      this.hudSyncAccum = 0;
      this.onHudUpdate(this.getHudSnapshot());
    }

    this.scheduleNextTick();
  };

  // --- Skill Tree Progression Helpers ---
  private getRank(nodeId: string): number {
    return getSkillRank(this.progression, this.characterId, nodeId);
  }

  private computeMaxHp(): number {
    const base = PLAYABLE_CHARACTERS[this.characterId].maxHp;
    if (this.characterId === 'renji') return base + this.getRank('renji_flow') * 15;
    if (this.characterId === 'kaede') return base + this.getRank('kaede_ember') * 20;
    return base;
  }

  private computeMoveSpeed(): number {
    const base = PLAYABLE_CHARACTERS[this.characterId].moveSpeed;
    if (this.characterId === 'sora') return base + this.getRank('sora_spark') * 0.8;
    return base;
  }

  private computeDashCooldown(): number {
    const base = PLAYABLE_CHARACTERS[this.characterId].dashCooldown;
    if (this.characterId === 'sora') {
      return base * Math.max(0.55, 1 - this.getRank('sora_spark') * 0.1);
    }
    return base;
  }

  private computeSpecialCost(): number {
    if (this.characterId === 'sora' && this.getRank('sora_ult_godspeed') > 0) {
      return SPECIAL_COST - 10;
    }
    return SPECIAL_COST;
  }

  private computeSpiritRegen(): number {
    const base = 11.5;
    if (this.characterId === 'renji') return base * (1 + this.getRank('renji_flow') * 0.12);
    return base;
  }

  public upgradeSkill(nodeId: string): boolean {
    const tree = SKILL_TREES[this.characterId];
    const node = tree.find((n) => n.id === nodeId);
    if (!node || !canUpgradeSkill(this.progression, node)) return false;

    const prevMaxHp = this.player.maxHp;
    const prevRank = getSkillRank(this.progression, this.characterId, nodeId);
    this.progression = {
      ...this.progression,
      skillPoints: this.progression.skillPoints - node.costPerRank,
      unlockedRanks: {
        ...this.progression.unlockedRanks,
        [this.characterId]: {
          ...this.progression.unlockedRanks[this.characterId],
          [nodeId]: prevRank + 1,
        },
      },
    };
    saveProgression(this.progression);

    // Apply immediate HP gain if playing
    const newMaxHp = this.computeMaxHp();
    if (newMaxHp > prevMaxHp) {
      this.player.maxHp = newMaxHp;
      this.player.hp += newMaxHp - prevMaxHp;
    }

    this.onProgressionUpdate({ ...this.progression });
    this.onHudUpdate(this.getHudSnapshot());
    return true;
  }

  public resetCharacterSkills(charId: CharacterId) {
    const tree = SKILL_TREES[charId];
    const ranks = this.progression.unlockedRanks[charId] || {};
    let refunded = 0;
    for (const node of tree) {
      const r = ranks[node.id] || 0;
      refunded += r * node.costPerRank;
    }
    if (refunded === 0) return;

    this.progression = {
      ...this.progression,
      skillPoints: this.progression.skillPoints + refunded,
      unlockedRanks: {
        ...this.progression.unlockedRanks,
        [charId]: {},
      },
    };
    saveProgression(this.progression);

    if (charId === this.characterId) {
      this.player.maxHp = this.computeMaxHp();
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    }

    this.onProgressionUpdate({ ...this.progression });
    this.onHudUpdate(this.getHudSnapshot());
  }

  public resetAllProgress() {
    this.progression = createInitialProgression();
    saveProgression(this.progression);
    this.onProgressionUpdate({ ...this.progression });
    this.onHudUpdate(this.getHudSnapshot());
  }

  private awardSkillPoints(amount: number) {
    if (amount <= 0) return;
    this.progression = {
      ...this.progression,
      skillPoints: this.progression.skillPoints + amount,
      totalSpEarned: this.progression.totalSpEarned + amount,
    };
    saveProgression(this.progression);
    this.onProgressionUpdate({ ...this.progression });
  }

  public selectCharacter(id: CharacterId) {
    if (this.characterId === id) return;
    this.characterId = id;
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildPlayableCharacter3D(PLAYABLE_CHARACTERS[id]);
    this.scene.add(this.playerRig.root);
    this.player.breathingStyle = PLAYABLE_CHARACTERS[id].defaultStyle;
    this.player.maxHp = this.computeMaxHp();
    this.player.hp = this.player.maxHp;
    this.playerRig.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.root.rotation.y = this.player.yaw;
    this.onHudUpdate(this.getHudSnapshot());
  }

  public selectLevel(lvlId: number) {
    this.levelId = Math.max(1, Math.min(TOTAL_LEVELS, lvlId));
    this.applyLevelAtmosphere(this.levelId);
    this.onHudUpdate(this.getHudSnapshot());
  }

  private applyLevelAtmosphere(lvlId: number) {
    const level = getLevelDef(lvlId);
    this.envRefs.moonMat.color.setHex(level.moonColor);
    this.moonLight.color.setHex(level.moonLightColor);
    this.fog.color.setHex(level.fogColor);
    this.scene.background = new THREE.Color(level.skyColor);

    for (const pl of this.envRefs.lanternLights) {
      pl.color.setHex(level.lanternColor);
    }
    for (const em of this.envRefs.lanternEmissives) {
      em.emissive.setHex(level.lanternColor);
    }
  }

  public startNewGame(charId?: CharacterId, lvlId?: number) {
    if (charId && charId !== this.characterId) {
      this.selectCharacter(charId);
    }
    if (typeof lvlId === 'number') {
      this.levelId = Math.max(1, Math.min(TOTAL_LEVELS, lvlId));
    }

    const charDef = PLAYABLE_CHARACTERS[this.characterId];
    const maxHp = this.computeMaxHp();
    this.clearDynamicEntities();
    this.applyLevelAtmosphere(this.levelId);

    this.screen = 'PLAYING';
    this.player = {
      x: 0,
      y: 0,
      z: 7,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      hp: maxHp,
      maxHp,
      spirit: 100,
      maxSpirit: 100,
      grounded: true,
      animState: 'idle',
      animTimer: 0,
      animDuration: 0.4,
      comboStep: 0,
      comboWindowTimer: 0,
      attackBuffer: false,
      attackHitIds: new Set<number>(),
      dashCooldown: 0,
      invulnTimer: 0,
      hitFlashTimer: 0,
      breathingStyle: charDef.defaultStyle,
      holdAttackTime: 0,
      heavyTriggeredFromHold: false,
    };

    if (this.levelId === 1) {
      this.score = 0;
      this.enemiesKilled = 0;
      this.maxCombo = 0;
      this.elapsedSeconds = 0;
    }
    this.wave = 1;
    this.isBossWave = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.shakeTimer = 0;
    this.hitstopTimer = 0;
    this.waveClearDelay = 0;

    this.startWave(1);
    this.onHudUpdate(this.getHudSnapshot());
  }

  public startNextLevel() {
    const nextLvl = Math.min(TOTAL_LEVELS, this.levelId + 1);
    this.startNewGame(this.characterId, nextLvl);
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
    }
    this.onHudUpdate(this.getHudSnapshot());
  }

  public returnToMenu() {
    this.clearDynamicEntities();
    this.screen = 'TITLE_MENU';
    this.isBossWave = false;
    this.applyLevelAtmosphere(this.levelId);
    this.player.x = 0;
    this.player.y = 0;
    this.player.z = 5;
    this.player.yaw = Math.PI;
    this.onHudUpdate(this.getHudSnapshot());
  }

  public setBreathingStyle(style: BreathingStyle) {
    this.player.breathingStyle = style;
    this.onHudUpdate(this.getHudSnapshot());
  }

  public cycleBreathingStyle() {
    const idx = TECHNIQUE_ORDER.indexOf(this.player.breathingStyle);
    this.player.breathingStyle = TECHNIQUE_ORDER[(idx + 1) % TECHNIQUE_ORDER.length];
    this.onHudUpdate(this.getHudSnapshot());
  }

  private clearDynamicEntities() {
    for (const e of this.enemies) this.scene.remove(e.rig.root);
    this.enemies = [];
    for (const s of this.slashes) this.scene.remove(s.mesh);
    this.slashes = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    this.floatingTexts = [];
    this.pendingSpawnQueue = [];
  }

  private showBanner(text: string, subtext: string, duration = 2.3) {
    this.bannerText = text;
    this.bannerSubtext = subtext;
    this.bannerTimer = duration;
    this.bannerMaxTimer = duration;
  }

  private startWave(waveNum: number) {
    this.wave = waveNum;
    this.pendingSpawnQueue = [];
    const level = getLevelDef(this.levelId);

    if (waveNum <= TOTAL_WAVES_PER_LEVEL) {
      this.isBossWave = false;
      const waveCfg = level.waves[waveNum - 1] || level.waves[0];
      this.showBanner(
        `Level ${level.id} · Wave ${waveNum}/${TOTAL_WAVES_PER_LEVEL}`,
        waveCfg.subtitle,
        2.3
      );
      waveCfg.enemies.forEach((type, idx) => {
        this.pendingSpawnQueue.push({ type, delay: 0.35 + idx * 0.58 });
      });
    } else {
      this.isBossWave = true;
      this.showBanner(`Boss: ${level.bossName}`, level.bossSubtitle, 2.9);
      soundEngine.playBossWarning();
      this.pendingSpawnQueue.push({ type: level.bossType, delay: 0.85 });
    }
  }

  private spawnEnemy(type: EnemyType) {
    const level = getLevelDef(this.levelId);
    const angle = Math.random() * Math.PI * 2;
    const isLevelBoss = type === level.bossType && this.isBossWave;
    const spawnDist = isLevelBoss ? 14 : ARENA_RADIUS - 2;
    const sx = isLevelBoss ? 0 : Math.cos(angle) * spawnDist;
    const sz = isLevelBoss ? -13 : Math.sin(angle) * spawnDist;
    const rig = buildEnemy3D(type);
    rig.root.position.set(sx, 0, sz);
    this.scene.add(rig.root);

    // Slight level difficulty scaling
    const hpScale = 1 + (this.levelId - 1) * 0.16;

    const stats: Record<
      EnemyType,
      {
        name: string;
        hp: number;
        speed: number;
        dmg: number;
        score: number;
        sp: number;
        radius: number;
        height: number;
      }
    > = {
      imp: { name: 'Shadow Imp', hp: 52, speed: 5.8, dmg: 11, score: 110, sp: 1, radius: 0.65, height: 1.7 },
      stalker: { name: 'Tengu Stalker', hp: 82, speed: 7.4, dmg: 16, score: 190, sp: 1, radius: 0.72, height: 2.0 },
      oni: { name: 'Blood Oni', hp: 155, speed: 4.3, dmg: 24, score: 320, sp: 2, radius: 0.95, height: 2.7 },
      spider: { name: 'Venom Spider', hp: 92, speed: 6.2, dmg: 15, score: 240, sp: 2, radius: 0.85, height: 1.3 },
      kitsune: { name: 'Frost Kitsune', hp: 105, speed: 6.8, dmg: 18, score: 280, sp: 2, radius: 0.75, height: 2.2 },
      miniboss: {
        name: 'Gozu, Iron Juggernaut',
        hp: isLevelBoss ? level.bossMaxHp : 320,
        speed: 5.1,
        dmg: 26,
        score: 900,
        sp: isLevelBoss ? 5 : 3,
        radius: 1.15,
        height: 3.1,
      },
      spider_queen: {
        name: 'Rui, Arachnid Matriarch',
        hp: level.bossMaxHp,
        speed: 6.0,
        dmg: 27,
        score: 1800,
        sp: 6,
        radius: 1.35,
        height: 3.1,
      },
      boss: {
        name: 'Kurokaze, Crimson Moon',
        hp: level.bossMaxHp,
        speed: 5.9,
        dmg: 31,
        score: 3500,
        sp: 8,
        radius: 1.4,
        height: 3.8,
      },
    };

    const st = stats[type];
    const finalHp = isLevelBoss ? st.hp : Math.round(st.hp * hpScale);
    this.enemies.push({
      id: this.nextId++,
      type,
      name: st.name,
      x: sx,
      y: type === 'boss' ? 4 : 0,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(this.player.x - sx, this.player.z - sz),
      radius: st.radius,
      height: st.height,
      hp: finalHp,
      maxHp: finalHp,
      speed: st.speed,
      damage: st.dmg,
      scoreValue: st.score,
      spReward: st.sp,
      state: 'approach',
      stateTimer: 0,
      attackCooldown: 0.6,
      grounded: type !== 'boss',
      hitFlashTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      slowTimer: 0,
      shockTimer: 0,
      hasDealtDamage: false,
      bossPatternIndex: 0,
      bossAttackKind: 'dash_claw',
      animPhase: Math.random() * 6,
      rig,
    });
  }

  private update(dt: number, input: InputState3D) {
    this.worldTime += dt;

    for (let i = 0; i < this.fireflyPositions.length; i += 3) {
      this.fireflyPositions[i + 1] += Math.sin(this.worldTime * 1.5 + i) * 0.35 * dt;
    }
    this.fireflies.geometry.attributes.position.needsUpdate = true;

    if (this.screen === 'TITLE_MENU') {
      const orbitAngle = this.worldTime * 0.16;
      this.camera.position.set(
        Math.sin(orbitAngle) * 14,
        6.8,
        Math.cos(orbitAngle) * 14 + 2
      );
      this.camera.lookAt(0, 1.8, 0);
      this.animatePlayerRig(dt);
      return;
    }

    if (this.screen !== 'PLAYING') {
      return;
    }

    this.elapsedSeconds += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticlesAndSlashes(dt * 0.3);
      return;
    }

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    for (let i = this.pendingSpawnQueue.length - 1; i >= 0; i--) {
      this.pendingSpawnQueue[i].delay -= dt;
      if (this.pendingSpawnQueue[i].delay <= 0) {
        const item = this.pendingSpawnQueue.splice(i, 1)[0];
        this.spawnEnemy(item.type);
      }
    }

    // Wave / Level completion check
    if (this.pendingSpawnQueue.length === 0 && this.enemies.length === 0 && this.waveClearDelay <= 0) {
      const level = getLevelDef(this.levelId);
      if (this.isBossWave) {
        // Level Cleared!
        this.awardSkillPoints(level.clearBonusSp);
        if (!this.progression.clearedLevels.includes(this.levelId)) {
          this.progression = {
            ...this.progression,
            clearedLevels: [...this.progression.clearedLevels, this.levelId],
          };
          saveProgression(this.progression);
          this.onProgressionUpdate({ ...this.progression });
        }

        soundEngine.playVictory();
        if (this.levelId >= TOTAL_LEVELS) {
          this.screen = 'VICTORY';
          this.showBanner('Demon Lord Vanquished', 'All 3 Realms Cleansed', 4);
        } else {
          this.screen = 'LEVEL_CLEAR';
          this.showBanner(`Level ${this.levelId} Cleared`, `+${level.clearBonusSp} Skill Points Earned`, 4);
        }
        return;
      } else {
        this.waveClearDelay = 1.65;
        const heal = 24;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
        this.awardSkillPoints(1);
        this.spawnFloatingText(this.player.x, 2.5, this.player.z, `+${heal} HP · +1 SP`, '#34d399', 1.1);
      }
    }

    if (this.waveClearDelay > 0) {
      this.waveClearDelay -= dt;
      if (this.waveClearDelay <= 0) {
        this.startWave(this.wave + 1);
      }
    }

    this.updatePlayer(dt, input);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateParticlesAndSlashes(dt);
    this.updateFloatingTexts(dt);
    this.updateCamera(dt);
  }

  private updatePlayer(dt: number, input: InputState3D) {
    const p = this.player;

    p.spirit = Math.min(p.maxSpirit, p.spirit + this.computeSpiritRegen() * dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    p.comboWindowTimer = Math.max(0, p.comboWindowTimer - dt);

    if (
      input.selectStyleIndex !== null &&
      input.selectStyleIndex >= 0 &&
      input.selectStyleIndex < TECHNIQUE_ORDER.length
    ) {
      const targetStyle = TECHNIQUE_ORDER[input.selectStyleIndex];
      if (targetStyle !== p.breathingStyle) {
        p.breathingStyle = targetStyle;
        const tech = BREATHING_TECHNIQUES[targetStyle];
        this.spawnFloatingText(p.x, 2.7, p.z, tech.name, tech.colorHex, 1.0);
      }
    } else if (input.switchStylePressed) {
      this.cycleBreathingStyle();
      const tech = BREATHING_TECHNIQUES[p.breathingStyle];
      this.spawnFloatingText(p.x, 2.7, p.z, tech.name, tech.colorHex, 1.0);
    }

    if (input.attackHeld) {
      p.holdAttackTime += dt;
      if (p.holdAttackTime >= 0.28 && !p.heavyTriggeredFromHold && p.animState !== 'hurt') {
        p.heavyTriggeredFromHold = true;
        this.triggerHeavyAttack();
      }
    } else {
      p.holdAttackTime = 0;
      p.heavyTriggeredFromHold = false;
    }

    const isAttacking =
      p.animState === 'slash1' ||
      p.animState === 'slash2' ||
      p.animState === 'slash3' ||
      p.animState === 'heavy' ||
      p.animState.endsWith('_special');

    const specialCost = this.computeSpecialCost();
    if (input.dodgePressed && p.dashCooldown <= 0 && p.animState !== 'dash') {
      this.triggerDash(input);
    } else if (input.specialPressed && p.spirit >= specialCost && p.animState !== 'hurt') {
      this.triggerSpecialAttack();
    } else if (input.heavyPressed && p.animState !== 'hurt' && p.animState !== 'dash') {
      this.triggerHeavyAttack();
    } else if (input.attackPressed && p.animState !== 'hurt' && p.animState !== 'dash') {
      if (isAttacking) {
        p.attackBuffer = true;
      } else {
        this.triggerNormalAttack();
      }
    }

    if (p.animState === 'dash') {
      p.animTimer += dt;
      if (Math.random() < 0.75) {
        const col = parseInt(BREATHING_TECHNIQUES[p.breathingStyle].colorHex.replace('#', ''), 16);
        this.spawnParticleBurst(p.x, p.y + 1.0, p.z, 2, col, 3.5);
      }
      if (p.animTimer >= p.animDuration) {
        p.animState = p.grounded ? 'idle' : 'jump';
        p.vx *= 0.4;
        p.vz *= 0.4;
      }
    } else if (p.animState === 'hurt') {
      p.animTimer += dt;
      p.vx *= 0.88;
      p.vz *= 0.88;
      if (p.animTimer >= p.animDuration) {
        p.animState = p.grounded ? 'idle' : 'jump';
      }
    } else if (isAttacking) {
      p.animTimer += dt;
      p.vx *= 0.85;
      p.vz *= 0.85;
      this.resolvePlayerMeleeHitbox();
      if (p.animTimer >= p.animDuration) {
        if (p.attackBuffer && (p.animState === 'slash1' || p.animState === 'slash2')) {
          p.attackBuffer = false;
          this.triggerNormalAttack();
        } else {
          p.attackBuffer = false;
          p.animState = p.grounded ? 'idle' : 'jump';
        }
      }
    } else {
      const mag = Math.hypot(input.moveX, input.moveZ);
      if (mag > 0.05) {
        const nx = input.moveX / mag;
        const nz = input.moveZ / mag;
        const moveSpd = this.computeMoveSpeed();
        p.vx = nx * moveSpd;
        p.vz = nz * moveSpd;
        const targetYaw = Math.atan2(nx, nz);
        p.yaw = this.lerpAngle(p.yaw, targetYaw, 1 - Math.exp(-16 * dt));
        if (p.grounded) p.animState = 'run';
      } else {
        p.vx *= 0.75;
        p.vz *= 0.75;
        if (p.grounded) p.animState = 'idle';
      }

      if (input.jumpPressed && p.grounded) {
        p.vy = 13.8;
        p.grounded = false;
        p.animState = 'jump';
        this.spawnParticleBurst(p.x, 0.2, p.z, 6, 0x94a3b8, 4);
      }
    }

    if (!p.grounded) {
      p.vy -= 34 * dt;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;

    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      if (!p.grounded) {
        p.grounded = true;
        if (p.animState === 'jump') p.animState = 'idle';
      }
    }

    const distFromCenter = Math.hypot(p.x, p.z);
    if (distFromCenter > ARENA_RADIUS - 0.8) {
      const scale = (ARENA_RADIUS - 0.8) / distFromCenter;
      p.x *= scale;
      p.z *= scale;
    }

    this.animatePlayerRig(dt);
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private animatePlayerRig(dt: number) {
    const p = this.player;
    const rig = this.playerRig;
    rig.root.position.set(p.x, p.y, p.z);
    rig.root.rotation.y = p.yaw;

    rig.contactShadow.position.y = -p.y + 0.02;
    const shadowScale = Math.max(0.45, 1 - p.y * 0.14);
    rig.contactShadow.scale.setScalar(shadowScale);

    const runPhase = this.worldTime * 15;
    if (p.animState === 'run') {
      rig.leftLeg.rotation.x = Math.sin(runPhase) * 0.7;
      rig.rightLeg.rotation.x = -Math.sin(runPhase) * 0.7;
      rig.bodyPivot.rotation.x = 0.14;
      rig.rightArm.rotation.set(-0.35 + Math.cos(runPhase) * 0.25, 0, 0.2);
    } else if (p.animState === 'dash') {
      rig.bodyPivot.rotation.x = 0.42;
      rig.leftLeg.rotation.x = 0.4;
      rig.rightLeg.rotation.x = -0.5;
      rig.rightArm.rotation.set(0.8, 0, 0.35);
    } else if (p.animState === 'slash1' || p.animState === 'slash3') {
      const prog = p.animTimer / p.animDuration;
      rig.bodyPivot.rotation.x = 0.2;
      rig.rightArm.rotation.set(-1.3 + prog * 2.5, -0.8 + prog * 1.9, 0.4);
    } else if (p.animState === 'slash2') {
      const prog = p.animTimer / p.animDuration;
      rig.bodyPivot.rotation.x = 0.16;
      rig.rightArm.rotation.set(0.8 - prog * 2.2, 1.1 - prog * 2.1, -0.4);
    } else if (p.animState === 'heavy' || p.animState.endsWith('_special')) {
      const prog = p.animTimer / p.animDuration;
      rig.bodyPivot.rotation.x = 0.26;
      rig.rightArm.rotation.set(-2.2 + prog * 3.2, 0, 0.15);
    } else {
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 14, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 14, dt);
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0.04, 14, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.35, 14, dt);
      rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, 0.15, 14, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.15, 14, dt);
    }

    rig.scarf.rotation.x = 0.35 + Math.sin(this.worldTime * 9) * 0.16 + Math.hypot(p.vx, p.vz) * 0.03;

    const bladeHex = parseInt(BREATHING_TECHNIQUES[p.breathingStyle].colorHex.replace('#', ''), 16);
    rig.swordMat.emissive.setHex(bladeHex);
    rig.swordMat.emissiveIntensity = p.animState.endsWith('_special') ? 1.6 : 0.35;
  }

  private autoAimTowardNearestEnemy() {
    let nearest: EnemyEntity | null = null;
    let bestDist = 7.5;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.player.x, e.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        nearest = e;
      }
    }
    if (nearest) {
      this.player.yaw = Math.atan2(nearest.x - this.player.x, nearest.z - this.player.z);
    }
  }

  private triggerDash(input: InputState3D) {
    const p = this.player;
    if (Math.hypot(input.moveX, input.moveZ) > 0.1) {
      p.yaw = Math.atan2(input.moveX, input.moveZ);
    }
    const dirX = Math.sin(p.yaw);
    const dirZ = Math.cos(p.yaw);

    const whirlpoolRank = this.characterId === 'renji' ? this.getRank('renji_whirlpool') : 0;
    if (whirlpoolRank > 0) {
      p.spirit = Math.min(p.maxSpirit, p.spirit + whirlpoolRank * 8);
    }

    const phantomRank = this.characterId === 'sora' ? this.getRank('sora_phantom') : 0;
    if (phantomRank > 0) {
      this.spawnProjectile3D(
        'wind_blade',
        'player',
        p.x,
        1.1,
        p.z,
        -dirX * 16,
        -dirZ * 16,
        24 * phantomRank,
        1.1
      );
    }

    p.animState = 'dash';
    p.animTimer = 0;
    p.animDuration = 0.19;
    p.dashCooldown = this.computeDashCooldown();
    p.invulnTimer = 0.34 + whirlpoolRank * 0.12;
    p.vx = dirX * 26;
    p.vz = dirZ * 26;
    p.attackBuffer = false;
    soundEngine.playDash();
    const col = parseInt(BREATHING_TECHNIQUES[p.breathingStyle].colorHex.replace('#', ''), 16);
    this.spawnParticleBurst(p.x, p.y + 1.0, p.z, 10, col, 6);
  }

  private triggerNormalAttack() {
    const p = this.player;
    this.autoAimTowardNearestEnemy();

    if (p.comboWindowTimer <= 0 || p.comboStep >= 3) p.comboStep = 1;
    else p.comboStep += 1;

    p.animState = p.comboStep === 1 ? 'slash1' : p.comboStep === 2 ? 'slash2' : 'slash3';
    p.animTimer = 0;
    p.animDuration = p.comboStep === 3 ? 0.28 : 0.21;
    p.comboWindowTimer = 0.55;
    p.attackHitIds.clear();

    const dirX = Math.sin(p.yaw);
    const dirZ = Math.cos(p.yaw);
    p.vx = dirX * (p.comboStep === 3 ? 8.5 : 5.5);
    p.vz = dirZ * (p.comboStep === 3 ? 8.5 : 5.5);

    this.spawnSlashArc(
      p.x + dirX * 1.4,
      p.y + 1.15,
      p.z + dirZ * 1.4,
      p.yaw,
      p.comboStep === 3 ? 0xf43f5e : 0x7dd3fc,
      p.comboStep === 3 ? 1.5 : 1.15,
      false
    );
    soundEngine.playSlash(p.comboStep);
  }

  private triggerHeavyAttack() {
    const p = this.player;
    this.autoAimTowardNearestEnemy();
    p.animState = 'heavy';
    p.animTimer = 0;
    p.animDuration = 0.36;
    p.comboStep = 0;
    p.attackBuffer = false;
    p.attackHitIds.clear();

    const dirX = Math.sin(p.yaw);
    const dirZ = Math.cos(p.yaw);
    p.vx = dirX * 9.5;
    p.vz = dirZ * 9.5;

    // Renji Tidal Cleave skill: Heavy Attack fires a piercing water wave!
    if (this.characterId === 'renji') {
      const twinRank = this.getRank('renji_twin_fang');
      if (twinRank > 0) {
        const waveDmg = twinRank >= 2 ? 52 : 38;
        this.spawnProjectile3D(
          'water_wave',
          'player',
          p.x + dirX * 1.4,
          1.1,
          p.z + dirZ * 1.4,
          dirX * 18,
          dirZ * 18,
          waveDmg,
          1.4
        );
      }
    }

    this.spawnSlashArc(p.x + dirX * 1.7, p.y + 1.2, p.z + dirZ * 1.7, p.yaw, 0xfacc15, 1.85, false);
    this.spawnSlashArc(p.x + dirX * 1.5, 0.15, p.z + dirZ * 1.5, p.yaw, 0xef4444, 1.5, true);
    soundEngine.playHeavySlash();
    this.triggerShake(0.15, 0.3);
  }

  private triggerSpecialAttack() {
    const p = this.player;
    this.autoAimTowardNearestEnemy();
    p.spirit = Math.max(0, p.spirit - this.computeSpecialCost());
    p.attackHitIds.clear();
    p.attackBuffer = false;
    p.invulnTimer = Math.max(p.invulnTimer, 0.42);

    const dirX = Math.sin(p.yaw);
    const dirZ = Math.cos(p.yaw);
    const style = p.breathingStyle;
    const tech = BREATHING_TECHNIQUES[style];

    const kaedeBaseMult =
      this.characterId === 'kaede' ? 1 + this.getRank('kaede_ember') * 0.08 : 1;
    const charMult = PLAYABLE_CHARACTERS[this.characterId].damageMult * kaedeBaseMult;

    if (style === 'water') {
      const tideRank = this.characterId === 'renji' ? this.getRank('renji_tide') : 0;
      const ultDragon = this.characterId === 'renji' && this.getRank('renji_ult_dragon') > 0;
      const waterMult = 1 + tideRank * 0.22;

      p.animState = 'water_special';
      p.animTimer = 0;
      p.animDuration = 0.38;
      p.vx = dirX * 10;
      p.vz = dirZ * 10;
      this.spawnSlashArc(
        p.x + dirX * 1.6,
        p.y + 1.1,
        p.z + dirZ * 1.6,
        p.yaw,
        0x38bdf8,
        2.4 + tideRank * 0.25,
        true
      );

      const waveAngles = ultDragon ? [-0.32, 0, 0.32] : [0];
      for (const ang of waveAngles) {
        const wx = Math.sin(p.yaw + ang);
        const wz = Math.cos(p.yaw + ang);
        this.spawnProjectile3D(
          'water_wave',
          'player',
          p.x + wx * 1.6,
          1.1,
          p.z + wz * 1.6,
          wx * 19,
          wz * 19,
          Math.round(48 * charMult * waterMult),
          2.0
        );
      }
      this.spawnParticleBurst(p.x + dirX * 1.5, 1.1, p.z + dirZ * 1.5, 22, 0x38bdf8, 9);
      soundEngine.playWaterBreathing();
    } else if (style === 'flame') {
      const infRank = this.characterId === 'kaede' ? this.getRank('kaede_inferno') : 0;
      const cinderRank = this.characterId === 'kaede' ? this.getRank('kaede_cinder') : 0;
      const ultSun = this.characterId === 'kaede' && this.getRank('kaede_ult_sun') > 0;
      const flameMult = 1 + infRank * 0.25;

      p.animState = 'flame_special';
      p.animTimer = 0;
      p.animDuration = 0.4;
      p.vx = dirX * 7;
      p.vz = dirZ * 7;
      this.spawnSlashArc(p.x, 0.35, p.z, p.yaw, 0xf97316, 2.8, true);
      this.spawnSlashArc(p.x + dirX * 1.4, 1.3, p.z + dirZ * 1.4, p.yaw, 0xfacc15, 2.2, false);

      const orbDirs = ultSun ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0];
      for (const ang of orbDirs) {
        const ox = Math.sin(p.yaw + ang);
        const oz = Math.cos(p.yaw + ang);
        this.spawnProjectile3D(
          'flame_orb',
          'player',
          p.x + ox * 1.5,
          1.2,
          p.z + oz * 1.5,
          ox * 16,
          oz * 16,
          Math.round(44 * charMult * flameMult),
          1.7
        );
      }

      if (cinderRank > 0) {
        this.spawnSlashArc(p.x, 0.7, p.z, 0, 0xef4444, 3.3, true);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.z - p.z) < 6.2 + e.radius) {
            this.damageEnemy(e, Math.round(30 * cinderRank * charMult), 0, 0, true, 'flame_special');
          }
        }
      }

      this.spawnParticleBurst(p.x, 1.1, p.z, 28, 0xf97316, 11);
      soundEngine.playFlameBreathing();
    } else if (style === 'thunder') {
      const thRank = this.characterId === 'sora' ? this.getRank('sora_thunder') : 0;
      const chainRank = this.characterId === 'sora' ? this.getRank('sora_chain') : 0;
      const thMult = 1 + thRank * 0.25;

      p.animState = 'thunder_special';
      p.animTimer = 0;
      p.animDuration = 0.32;
      const stepDist = 8.4;
      const startX = p.x;
      const startZ = p.z;
      p.x += dirX * stepDist;
      p.z += dirZ * stepDist;
      const distC = Math.hypot(p.x, p.z);
      if (distC > ARENA_RADIUS - 0.8) {
        p.x *= (ARENA_RADIUS - 0.8) / distC;
        p.z *= (ARENA_RADIUS - 0.8) / distC;
      }

      for (let t = 0; t <= 1; t += 0.25) {
        const lx = THREE.MathUtils.lerp(startX, p.x, t);
        const lz = THREE.MathUtils.lerp(startZ, p.z, t);
        this.spawnSlashArc(lx, 1.1, lz, p.yaw, 0xfacc15, 1.7, true);
        this.spawnParticleBurst(lx, 1.2, lz, 10, 0xfef08a, 8);
      }

      for (const e of [...this.enemies]) {
        const distToSeg = this.pointToSegmentDist2D(e.x, e.z, startX, startZ, p.x, p.z);
        if (distToSeg <= 3.2 + e.radius) {
          this.damageEnemy(
            e,
            Math.round(74 * charMult * thMult),
            dirX * 7,
            dirZ * 7,
            true,
            'thunder_special'
          );
        }
      }

      if (chainRank > 0) {
        this.spawnSlashArc(p.x, 0.4, p.z, 0, 0xfde047, 2.8, true);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.z - p.z) < 5.0 + e.radius) {
            this.damageEnemy(e, Math.round(28 * chainRank * charMult), 0, 0, true, 'thunder_special');
          }
        }
      }
      soundEngine.playThunderBreathing();
    } else {
      // Wind Breathing
      const windBonus =
        this.characterId === 'renji'
          ? 1 + this.getRank('renji_gale') * 0.15
          : this.characterId === 'sora'
            ? 1 + this.getRank('sora_tempest') * 0.22
            : 1;

      p.animState = 'wind_special';
      p.animTimer = 0;
      p.animDuration = 0.38;
      this.spawnSlashArc(p.x, 0.8, p.z, p.yaw, 0x34d399, 2.7, true);
      this.spawnSlashArc(p.x, 1.8, p.z, p.yaw + 1, 0x6ee7b7, 2.2, true);

      for (const spread of [-0.28, 0, 0.28]) {
        const wx = Math.sin(p.yaw + spread);
        const wz = Math.cos(p.yaw + spread);
        this.spawnProjectile3D(
          'wind_blade',
          'player',
          p.x + wx * 1.4,
          1.1,
          p.z + wz * 1.4,
          wx * 19.5,
          wz * 19.5,
          Math.round((spread === 0 ? 44 : 36) * charMult * windBonus),
          1.5
        );
      }
      this.spawnParticleBurst(p.x, 1.2, p.z, 26, 0x34d399, 10);
      soundEngine.playWindBreathing();
    }

    // Sora Ultimate: also triggers an extra wind shockwave blast on any technique!
    if (this.characterId === 'sora' && this.getRank('sora_ult_godspeed') > 0 && style !== 'wind') {
      this.spawnProjectile3D('wind_blade', 'player', p.x + dirX * 1.5, 1.1, p.z + dirZ * 1.5, dirX * 20, dirZ * 20, 42, 1.4);
    }

    this.spawnFloatingText(p.x, 2.8, p.z, `${tech.name}: ${tech.formName}!`, tech.colorHex, 1.15);
    this.triggerShake(0.24, 0.42);
  }

  private pointToSegmentDist2D(
    px: number,
    pz: number,
    ax: number,
    az: number,
    bx: number,
    bz: number
  ): number {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq === 0) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
  }

  private resolvePlayerMeleeHitbox() {
    const p = this.player;
    const progress = p.animTimer / p.animDuration;
    if (progress < 0.1 || progress > 0.82) return;

    const kaedeBaseMult =
      this.characterId === 'kaede' ? 1 + this.getRank('kaede_ember') * 0.08 : 1;
    const charMult = PLAYABLE_CHARACTERS[this.characterId].damageMult * kaedeBaseMult;

    const katanaBonus =
      this.characterId === 'renji'
        ? 1 + this.getRank('renji_gale') * 0.15
        : this.characterId === 'sora'
          ? 1 + this.getRank('sora_tempest') * 0.22
          : 1;

    let reach = 3.2;
    let damage = 22;
    let kb = 6;
    let isHeavy = false;
    let omni = false;

    if (p.animState === 'slash1') {
      reach = 3.2;
      damage = 22 * katanaBonus;
      kb = 4.5;
    } else if (p.animState === 'slash2') {
      reach = 3.4;
      damage = 26 * katanaBonus;
      kb = 5.5;
    } else if (p.animState === 'slash3') {
      reach = 3.8;
      damage = 36 * katanaBonus;
      kb = 9.5;
    } else if (p.animState === 'heavy') {
      const cleaveRank = this.characterId === 'kaede' ? this.getRank('kaede_cleave') : 0;
      reach = 4.3 + cleaveRank * 0.45;
      damage = 58 * (1 + cleaveRank * 0.22);
      kb = 12.5;
      isHeavy = true;
    } else if (p.animState === 'water_special') {
      const tideRank = this.characterId === 'renji' ? this.getRank('renji_tide') : 0;
      reach = 4.8 + tideRank * 0.35;
      damage = 46 * (1 + tideRank * 0.22);
      kb = 11;
      isHeavy = true;
      omni = true;
    } else if (p.animState === 'flame_special') {
      const infRank = this.characterId === 'kaede' ? this.getRank('kaede_inferno') : 0;
      reach = 5.4;
      damage = 74 * (1 + infRank * 0.25);
      kb = 11;
      isHeavy = true;
      omni = true;
    } else if (p.animState === 'wind_special') {
      reach = 5.6;
      damage = 58 * katanaBonus;
      kb = -6;
      isHeavy = true;
      omni = true;
    } else {
      return;
    }

    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);

    for (const e of [...this.enemies]) {
      if (p.attackHitIds.has(e.id)) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + e.radius) continue;

      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (!omni && dot < -0.15) continue;

      p.attackHitIds.add(e.id);
      const kx = dist > 0.01 ? (dx / dist) * kb : fwdX * kb;
      const kz = dist > 0.01 ? (dz / dist) * kb : fwdZ * kb;
      this.damageEnemy(e, Math.round(damage * charMult), kx, kz, isHeavy, p.animState);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDamage: number,
    kbX: number,
    kbZ: number,
    heavy: boolean,
    source: string
  ) {
    this.combo += 1;
    this.comboTimer = 2.8;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const finalDmg = Math.round(baseDamage * (1 + Math.min(this.combo, 20) * 0.03));
    e.hp -= finalDmg;
    e.hitFlashTimer = 0.14;
    this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 8.5);

    const resist =
      e.type === 'boss' || e.type === 'spider_queen'
        ? 0.22
        : e.type === 'miniboss'
          ? 0.45
          : e.type === 'oni'
            ? 0.55
            : 1;
    e.vx = kbX * resist;
    e.vz = kbZ * resist;

    const isHeavyEnemy =
      e.type === 'boss' || e.type === 'spider_queen' || e.type === 'miniboss' || e.type === 'oni';

    if (!isHeavyEnemy || heavy) {
      if (e.type !== 'boss' && e.type !== 'spider_queen' && e.type !== 'miniboss') {
        e.state = 'hurt';
        e.stateTimer = heavy ? 0.28 : 0.18;
      }
    }

    if (source.includes('water')) {
      e.slowTimer = 2.8;
      this.spawnParticleBurst(e.x, e.y + e.height * 0.5, e.z, 12, 0x38bdf8, 7);
    } else if (source.includes('flame')) {
      e.burnTimer = 3.4;
      e.burnTickTimer = 0.45;
      this.spawnParticleBurst(e.x, e.y + e.height * 0.5, e.z, 14, 0xf97316, 8);
    } else if (source.includes('thunder')) {
      const thRank = this.characterId === 'sora' ? this.getRank('sora_thunder') : 0;
      e.shockTimer = 1.4 + thRank * 0.4;
      if (e.type !== 'boss' && e.type !== 'spider_queen') {
        e.state = 'hurt';
        e.stateTimer = 0.55 + thRank * 0.2;
      }
      this.spawnParticleBurst(e.x, e.y + e.height * 0.5, e.z, 14, 0xfacc15, 9);
    } else if (source.includes('wind')) {
      this.spawnParticleBurst(e.x, e.y + e.height * 0.5, e.z, 12, 0x34d399, 8);
    } else {
      this.spawnParticleBurst(
        e.x,
        e.y + e.height * 0.5,
        e.z,
        heavy ? 12 : 7,
        heavy ? 0xfacc15 : 0xf8fafc,
        6
      );
    }

    const dmgColor = source.includes('water')
      ? '#38bdf8'
      : source.includes('flame')
        ? '#fb923c'
        : source.includes('thunder')
          ? '#facc15'
          : source.includes('wind')
            ? '#34d399'
            : heavy
              ? '#fde047'
              : '#f8fafc';

    this.spawnFloatingText(
      e.x,
      e.y + e.height + 0.4,
      e.z,
      `${finalDmg}`,
      dmgColor,
      heavy ? 1.25 : 0.95
    );
    soundEngine.playHit(heavy);
    this.hitstopTimer = heavy ? 0.04 : 0.018;
    this.triggerShake(heavy ? 0.16 : 0.08, heavy ? 0.28 : 0.12);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity) {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    this.scene.remove(e.rig.root);

    this.enemiesKilled += 1;
    const bonus = Math.round(e.scoreValue * (1 + Math.min(this.combo, 15) * 0.05));
    this.score += bonus;

    // Kaede Ashen Leech skill heals on kill
    if (this.characterId === 'kaede') {
      const vampRank = this.getRank('kaede_vampiric');
      if (vampRank > 0) {
        const heal = vampRank * 8;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      }
    }

    this.awardSkillPoints(e.spReward);

    this.spawnParticleBurst(e.x, e.y + e.height * 0.5, e.z, e.type === 'boss' ? 42 : 18, 0xef4444, 9);
    this.spawnFloatingText(
      e.x,
      e.y + e.height + 0.6,
      e.z,
      `+${bonus} · +${e.spReward} SP`,
      '#fde047',
      1.15
    );
    soundEngine.playEnemyDefeat();
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const infRank = this.characterId === 'kaede' ? this.getRank('kaede_inferno') : 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animPhase += dt * 7.5;
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.shockTimer = Math.max(0, e.shockTimer - dt);

      for (let m = 0; m < e.rig.flashMaterials.length; m++) {
        e.rig.flashMaterials[m].color.setHex(
          e.hitFlashTimer > 0 ? 0xffffff : e.rig.baseColors[m]
        );
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.5;
          const burnDmg = 8 + infRank * 3;
          e.hp -= burnDmg;
          this.spawnParticleBurst(e.x, e.y + e.height * 0.6, e.z, 3, 0xf97316, 4);
          this.spawnFloatingText(e.x, e.y + e.height + 0.3, e.z, `${burnDmg}`, '#fb923c', 0.85);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      const speedMult = e.shockTimer > 0 ? 0.3 : e.slowTimer > 0 ? 0.55 : 1;
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.hypot(dx, dz);

      if (e.state === 'hurt') {
        e.stateTimer -= dt;
        e.vx *= 0.85;
        e.vz *= 0.85;
        if (e.stateTimer <= 0) e.state = 'approach';
      } else if (e.type === 'boss') {
        this.updateBossAI(e, dt, dx, dz, dist, speedMult);
      } else if (e.type === 'spider_queen') {
        this.updateSpiderQueenAI(e, dt, dx, dz, dist, speedMult);
      } else if (e.type === 'spider' || e.type === 'kitsune') {
        this.updateRangedVillainAI(e, dt, dx, dz, dist, speedMult);
      } else {
        this.updateMeleeEnemyAI(e, dt, dx, dz, dist, speedMult);
      }

      if (!e.grounded) {
        e.vy -= 30 * dt;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;

      if (e.y <= 0) {
        if (!e.grounded && (e.type === 'boss' || e.type === 'spider_queen') && e.state === 'leap') {
          this.triggerShake(0.28, 0.45);
          this.spawnSlashArc(
            e.x,
            0.25,
            e.z,
            0,
            e.type === 'spider_queen' ? 0xa855f7 : 0xef4444,
            3.2,
            true
          );
          this.spawnParticleBurst(
            e.x,
            0.4,
            e.z,
            26,
            e.type === 'spider_queen' ? 0xa855f7 : 0xef4444,
            11
          );
          if (Math.hypot(p.x - e.x, p.z - e.z) < 4.5 && p.y < 2.2) {
            this.damagePlayer(e.damage, p.x - e.x, p.z - e.z);
          }
          e.state = 'recover';
          e.stateTimer = 0.55;
        }
        e.y = 0;
        e.vy = 0;
        e.grounded = true;
      }

      const dCenter = Math.hypot(e.x, e.z);
      if (dCenter > ARENA_RADIUS - 0.8) {
        const s = (ARENA_RADIUS - 0.8) / dCenter;
        e.x *= s;
        e.z *= s;
      }

      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;
      e.rig.contactShadow.position.y = -e.y + 0.02;
      const telMat = e.rig.telegraphRing.material as THREE.MeshBasicMaterial;
      telMat.opacity = e.state === 'windup' ? 0.78 : 0;

      if (e.state === 'windup') {
        e.rig.weaponPivot.rotation.x = -1.1;
      } else if (e.state === 'attack') {
        e.rig.weaponPivot.rotation.x = 1.15;
      } else {
        e.rig.weaponPivot.rotation.x = Math.sin(e.animPhase) * 0.2;
      }
      e.rig.bodyPivot.position.y =
        e.state === 'approach' ? Math.abs(Math.sin(e.animPhase)) * 0.12 : 0;
    }
  }

  private updateMeleeEnemyAI(
    e: EnemyEntity,
    dt: number,
    dx: number,
    dz: number,
    dist: number,
    speedMult: number
  ) {
    const p = this.player;
    const range =
      e.type === 'miniboss' ? 3.2 : e.type === 'oni' ? 2.8 : e.type === 'stalker' ? 3.4 : 2.1;

    if (e.state === 'approach') {
      if (dist > 0.05) e.yaw = Math.atan2(dx, dz);
      if (dist > range) {
        e.vx = (dx / dist) * e.speed * speedMult;
        e.vz = (dz / dist) * e.speed * speedMult;
      } else if (e.attackCooldown <= 0) {
        e.vx = 0;
        e.vz = 0;
        e.state = 'windup';
        e.stateTimer = e.type === 'oni' || e.type === 'miniboss' ? 0.56 : 0.38;
        e.hasDealtDamage = false;
      } else {
        e.vx *= 0.8;
        e.vz *= 0.8;
      }
    } else if (e.state === 'windup') {
      e.vx *= 0.8;
      e.vz *= 0.8;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateTimer = 0.24;
        const dirX = Math.sin(e.yaw);
        const dirZ = Math.cos(e.yaw);
        if (e.type === 'stalker' || e.type === 'miniboss') {
          e.vx = dirX * 13 * speedMult;
          e.vz = dirZ * 13 * speedMult;
        }
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      const hitReach = e.type === 'miniboss' ? 3.4 : e.type === 'oni' ? 3.0 : 2.3;
      if (
        !e.hasDealtDamage &&
        Math.hypot(p.x - e.x, p.z - e.z) < hitReach &&
        Math.abs(p.y - e.y) < 2.2
      ) {
        e.hasDealtDamage = true;
        this.damagePlayer(e.damage, p.x - e.x, p.z - e.z);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = e.type === 'oni' ? 0.65 : 0.45;
        e.attackCooldown = e.type === 'oni' ? 1.15 : 0.85;
      }
    } else if (e.state === 'recover') {
      e.vx *= 0.85;
      e.vz *= 0.85;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'approach';
    }
  }

  private updateRangedVillainAI(
    e: EnemyEntity,
    dt: number,
    dx: number,
    dz: number,
    dist: number,
    speedMult: number
  ) {
    if (dist > 0.05) e.yaw = Math.atan2(dx, dz);
    const preferredMin = 5.5;
    const preferredMax = 10.5;

    if (e.state === 'approach') {
      if (dist > preferredMax) {
        e.vx = (dx / dist) * e.speed * speedMult;
        e.vz = (dz / dist) * e.speed * speedMult;
      } else if (dist < preferredMin) {
        e.vx = (-dx / dist) * e.speed * 0.7 * speedMult;
        e.vz = (-dz / dist) * e.speed * 0.7 * speedMult;
      } else {
        e.vx = (-dz / dist) * e.speed * 0.55 * speedMult;
        e.vz = (dx / dist) * e.speed * 0.55 * speedMult;
      }

      if (e.attackCooldown <= 0 && dist <= 13) {
        e.vx = 0;
        e.vz = 0;
        e.state = 'windup';
        e.stateTimer = 0.52;
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        const dirX = Math.sin(e.yaw);
        const dirZ = Math.cos(e.yaw);
        const projKind = e.type === 'spider' ? 'venom_orb' : 'frost_orb';
        this.spawnProjectile3D(
          projKind,
          'enemy',
          e.x + dirX * 1.1,
          1.1,
          e.z + dirZ * 1.1,
          dirX * 12.5,
          dirZ * 12.5,
          e.damage,
          2.4
        );
        e.state = 'recover';
        e.stateTimer = 0.55;
        e.attackCooldown = e.type === 'kitsune' ? 1.45 : 1.7;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'approach';
    }
  }

  private updateSpiderQueenAI(
    e: EnemyEntity,
    dt: number,
    dx: number,
    dz: number,
    dist: number,
    speedMult: number
  ) {
    const p = this.player;
    const enraged = e.hp <= e.maxHp * 0.5;
    if (e.state === 'approach') {
      if (dist > 0.05) e.yaw = Math.atan2(dx, dz);
      e.vx = (dx / Math.max(0.1, dist)) * e.speed * speedMult;
      e.vz = (dz / Math.max(0.1, dist)) * e.speed * speedMult;

      if (e.attackCooldown <= 0) {
        const patterns: ('dash_claw' | 'shockwave' | 'leap_slam')[] = [
          'shockwave',
          'dash_claw',
          'leap_slam',
        ];
        e.bossAttackKind = patterns[e.bossPatternIndex % patterns.length];
        e.bossPatternIndex += 1;
        e.state = 'windup';
        e.stateTimer = enraged ? 0.42 : 0.54;
        e.hasDealtDamage = false;
        e.vx = 0;
        e.vz = 0;
      }
    } else if (e.state === 'windup') {
      if (dist > 0.05) e.yaw = Math.atan2(dx, dz);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        const dirX = Math.sin(e.yaw);
        const dirZ = Math.cos(e.yaw);
        if (e.bossAttackKind === 'leap_slam') {
          e.state = 'leap';
          e.vy = 15;
          e.vx = dirX * Math.min(13, dist * 1.1);
          e.vz = dirZ * Math.min(13, dist * 1.1);
          e.grounded = false;
        } else if (e.bossAttackKind === 'shockwave') {
          e.state = 'attack';
          e.stateTimer = 0.28;
          const spreads = enraged ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.26, 0, 0.26];
          for (const sp of spreads) {
            const sx = Math.sin(e.yaw + sp);
            const sz = Math.cos(e.yaw + sp);
            this.spawnProjectile3D('venom_orb', 'enemy', e.x + sx * 1.3, 1.1, e.z + sz * 1.3, sx * 13.5, sz * 13.5, 18, 2.3);
          }
        } else {
          e.state = 'attack';
          e.stateTimer = 0.3;
          e.vx = dirX * 18 * speedMult;
          e.vz = dirZ * 18 * speedMult;
        }
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (
        e.bossAttackKind === 'dash_claw' &&
        !e.hasDealtDamage &&
        Math.hypot(p.x - e.x, p.z - e.z) < 2.9 &&
        Math.abs(p.y - e.y) < 2.2
      ) {
        e.hasDealtDamage = true;
        this.damagePlayer(e.damage, p.x - e.x, p.z - e.z);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.52;
        e.attackCooldown = enraged ? 0.85 : 1.15;
      }
    } else if (e.state === 'recover') {
      e.vx *= 0.85;
      e.vz *= 0.85;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'approach';
    }
  }

  private updateBossAI(
    e: EnemyEntity,
    dt: number,
    dx: number,
    dz: number,
    dist: number,
    speedMult: number
  ) {
    const p = this.player;
    const enraged = e.hp <= e.maxHp * 0.5;
    const cadence = enraged ? 1.25 : 1;

    if (e.state === 'approach') {
      if (dist > 0.05) e.yaw = Math.atan2(dx, dz);
      e.vx = (dx / Math.max(0.1, dist)) * e.speed * speedMult * (enraged ? 1.2 : 1);
      e.vz = (dz / Math.max(0.1, dist)) * e.speed * speedMult * (enraged ? 1.2 : 1);

      if (e.attackCooldown <= 0 && (dist < 12 || Math.random() < 0.03)) {
        const patterns: ('dash_claw' | 'shockwave' | 'leap_slam' | 'moon_ring')[] = enraged
          ? ['dash_claw', 'shockwave', 'leap_slam', 'moon_ring']
          : ['dash_claw', 'shockwave', 'leap_slam'];
        e.bossAttackKind = patterns[e.bossPatternIndex % patterns.length];
        e.bossPatternIndex += 1;
        e.state = 'windup';
        e.stateTimer = 0.52 / cadence;
        e.hasDealtDamage = false;
        e.vx = 0;
        e.vz = 0;
      }
    } else if (e.state === 'windup') {
      if (dist > 0.05) e.yaw = Math.atan2(dx, dz);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        const dirX = Math.sin(e.yaw);
        const dirZ = Math.cos(e.yaw);
        if (e.bossAttackKind === 'leap_slam') {
          e.state = 'leap';
          e.vy = 16;
          e.vx = dirX * Math.min(13, dist * 1.1);
          e.vz = dirZ * Math.min(13, dist * 1.1);
          e.grounded = false;
        } else if (e.bossAttackKind === 'shockwave') {
          e.state = 'attack';
          e.stateTimer = 0.25;
          for (const spread of [-0.26, 0, 0.26]) {
            const sx = Math.sin(e.yaw + spread);
            const sz = Math.cos(e.yaw + spread);
            this.spawnProjectile3D(
              'dark_crescent',
              'enemy',
              e.x + sx * 1.5,
              1.1,
              e.z + sz * 1.5,
              sx * 14,
              sz * 14,
              20,
              2.2
            );
          }
        } else if (e.bossAttackKind === 'moon_ring') {
          e.state = 'attack';
          e.stateTimer = 0.3;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            this.spawnProjectile3D(
              'dark_crescent',
              'enemy',
              e.x + Math.sin(a) * 1.6,
              1.1,
              e.z + Math.cos(a) * 1.6,
              Math.sin(a) * 11,
              Math.cos(a) * 11,
              18,
              2.4
            );
          }
        } else {
          e.state = 'attack';
          e.stateTimer = 0.3;
          e.vx = dirX * (enraged ? 21 : 17) * speedMult;
          e.vz = dirZ * (enraged ? 21 : 17) * speedMult;
        }
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.bossAttackKind === 'dash_claw') {
        if (
          !e.hasDealtDamage &&
          Math.hypot(p.x - e.x, p.z - e.z) < 3.1 &&
          Math.abs(p.y - e.y) < 2.5
        ) {
          e.hasDealtDamage = true;
          this.damagePlayer(e.damage, p.x - e.x, p.z - e.z);
        }
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = enraged ? 0.42 : 0.62;
        e.attackCooldown = enraged ? 0.75 : 1.05;
      }
    } else if (e.state === 'recover') {
      e.vx *= 0.85;
      e.vz *= 0.85;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'approach';
    }
  }

  private damagePlayer(amount: number, dirX: number, dirZ: number) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.screen !== 'PLAYING') return;

    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.72;
    p.hitFlashTimer = 0.24;
    p.animState = 'hurt';
    p.animTimer = 0;
    p.animDuration = 0.22;
    const len = Math.max(0.01, Math.hypot(dirX, dirZ));
    p.vx = (dirX / len) * 9;
    p.vz = (dirZ / len) * 9;
    p.vy = 5;
    p.grounded = false;
    this.combo = 0;

    this.spawnParticleBurst(p.x, p.y + 1.1, p.z, 12, 0xef4444, 6);
    this.spawnFloatingText(p.x, p.y + 2.3, p.z, `-${amount}`, '#f87171', 1.15);
    soundEngine.playPlayerHurt();
    this.triggerShake(0.22, 0.35);

    if (p.hp <= 0) {
      this.screen = 'GAME_OVER';
    }
  }

  private spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    colorHex: number,
    scale: number,
    horizontal: boolean
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(horizontal ? this.fullRingGeo : this.ringSlashGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    if (horizontal) {
      mesh.rotation.x = Math.PI / 2;
    } else {
      mesh.rotation.x = Math.PI / 2 + 0.35;
      mesh.rotation.z = (Math.random() - 0.5) * 0.7;
    }
    mesh.scale.setScalar(scale * 0.7);
    this.scene.add(mesh);
    this.slashes.push({
      mesh,
      mat,
      life: 0.24,
      maxLife: 0.24,
      growSpeed: horizontal ? 4.2 : 2.6,
      spinSpeed: horizontal ? 8 : 5,
    });
  }

  private spawnProjectile3D(
    kind: Projectile3D['kind'],
    owner: 'player' | 'enemy',
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    life: number
  ) {
    const colorMap: Record<Projectile3D['kind'], number> = {
      water_wave: 0x38bdf8,
      flame_orb: 0xf97316,
      wind_blade: 0x34d399,
      venom_orb: 0xa855f7,
      frost_orb: 0x7dd3fc,
      dark_crescent: 0xef4444,
    };
    const geo =
      kind === 'water_wave' || kind === 'wind_blade' || kind === 'dark_crescent'
        ? this.ringSlashGeo
        : new THREE.SphereGeometry(0.45, 10, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: colorMap[kind],
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.atan2(vx, vz);
    if (geo === this.ringSlashGeo) {
      mesh.rotation.x = Math.PI / 2;
      mesh.scale.setScalar(0.85);
    }
    this.scene.add(mesh);

    this.projectiles.push({
      id: this.nextId++,
      x,
      y,
      z,
      vx,
      vy: 0,
      vz,
      radius: kind === 'water_wave' ? 1.9 : 1.15,
      damage,
      owner,
      kind,
      life,
      maxLife: life,
      hitIds: new Set<number>(),
      mesh,
    });
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;
      proj.mesh.position.set(proj.x, proj.y, proj.z);
      if (proj.kind === 'wind_blade') {
        proj.mesh.rotation.z += dt * 12;
      }

      if (proj.owner === 'player') {
        for (const e of [...this.enemies]) {
          if (proj.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - proj.x, e.z - proj.z) < proj.radius + e.radius) {
            proj.hitIds.add(e.id);
            const len = Math.max(0.01, Math.hypot(proj.vx, proj.vz));
            this.damageEnemy(
              e,
              proj.damage,
              (proj.vx / len) * 8,
              (proj.vz / len) * 8,
              true,
              proj.kind
            );
          }
        }
      } else {
        if (
          Math.hypot(p.x - proj.x, p.z - proj.z) < proj.radius + 0.55 &&
          Math.abs(p.y + 1.0 - proj.y) < 1.6
        ) {
          this.damagePlayer(proj.damage, proj.vx, proj.vz);
          this.scene.remove(proj.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (proj.life <= 0 || Math.hypot(proj.x, proj.z) > ARENA_RADIUS + 6) {
        this.scene.remove(proj.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnParticleBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number
  ) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const life = 0.25 + Math.random() * 0.3;
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(theta) * spd,
        vy: 2 + Math.random() * spd * 0.7,
        vz: Math.sin(theta) * spd,
        life,
        maxLife: life,
        gravity: 16,
      });
    }
  }

  private updateParticlesAndSlashes(dt: number) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      s.mesh.scale.addScalar(s.growSpeed * dt);
      s.mesh.rotation.z += s.spinSpeed * dt;
      s.mat.opacity = Math.max(0, s.life / s.maxLife);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mat.opacity = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        pt.mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    color: string,
    scale = 1
  ) {
    this.floatingTexts.push({
      id: this.nextId++,
      x,
      y,
      z,
      text,
      color,
      scale,
      life: 0.78,
      maxLife: 0.78,
    });
  }

  private updateFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += 1.65 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private triggerShake(duration: number, intensity: number) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private updateCamera(dt: number) {
    const p = this.player;
    _camGoal.set(p.x * 0.72, p.y + 10.2, p.z + 13.8);
    if (this.shakeTimer > 0) {
      _camGoal.x += (Math.random() - 0.5) * this.shakeIntensity;
      _camGoal.y += (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 7, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 7, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 7, dt);

    _camTarget.set(p.x * 0.82, p.y + 1.4, p.z - 2.2);
    this.camera.lookAt(_camTarget);
  }

  private projectToScreen(
    x: number,
    y: number,
    z: number
  ): { xPercent: number; yPercent: number; visible: boolean } {
    _projVec.set(x, y, z).project(this.camera);
    const visible = _projVec.z >= -1 && _projVec.z <= 1;
    return {
      xPercent: (_projVec.x * 0.5 + 0.5) * 100,
      yPercent: (-_projVec.y * 0.5 + 0.5) * 100,
      visible,
    };
  }

  public getHudSnapshot(): HudSnapshot {
    const level = getLevelDef(this.levelId);
    const boss = this.enemies.find(
      (e) => e.type === level.bossType && this.isBossWave
    );
    const bannerAlpha =
      this.bannerTimer > 0
        ? Math.min(1, Math.min(this.bannerTimer * 2.5, (this.bannerMaxTimer - this.bannerTimer) * 5 + 0.2))
        : 0;

    const enemyBars: ProjectedEnemyBar[] = [];
    for (const e of this.enemies) {
      if (boss && e.id === boss.id) continue;
      const pos = this.projectToScreen(e.x, e.y + e.height + 0.55, e.z);
      if (!pos.visible) continue;
      enemyBars.push({
        id: e.id,
        name: e.name,
        xPercent: pos.xPercent,
        yPercent: pos.yPercent,
        hp: Math.max(0, Math.ceil(e.hp)),
        maxHp: e.maxHp,
        burning: e.burnTimer > 0,
        slowed: e.slowTimer > 0,
        shocked: e.shockTimer > 0,
      });
    }

    const floatingTexts: ProjectedFloatingText[] = [];
    for (const ft of this.floatingTexts) {
      const pos = this.projectToScreen(ft.x, ft.y, ft.z);
      if (!pos.visible) continue;
      floatingTexts.push({
        id: ft.id,
        xPercent: pos.xPercent,
        yPercent: pos.yPercent,
        text: ft.text,
        color: ft.color,
        scale: ft.scale,
        alpha: Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4)),
      });
    }

    return {
      screen: this.screen,
      levelId: this.levelId,
      levelName: level.name,
      totalLevels: TOTAL_LEVELS,
      characterId: this.characterId,
      characterName: PLAYABLE_CHARACTERS[this.characterId].name,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      spirit: Math.floor(this.player.spirit),
      maxSpirit: this.player.maxSpirit,
      specialCost: this.computeSpecialCost(),
      breathingStyle: this.player.breathingStyle,
      score: this.score,
      skillPoints: this.progression.skillPoints,
      wave: Math.min(this.wave, TOTAL_WAVES_PER_LEVEL),
      totalWaves: TOTAL_WAVES_PER_LEVEL,
      isBossWave: this.isBossWave,
      bossName: boss ? boss.name : level.bossName,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : level.bossMaxHp,
      combo: this.combo,
      maxCombo: this.maxCombo,
      enemiesKilled: this.enemiesKilled,
      enemiesRemaining: this.enemies.length + this.pendingSpawnQueue.length,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      bannerAlpha,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      enemyBars,
      floatingTexts,
    };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.clearDynamicEntities();
    this.sparkGeo.dispose();
    this.ringSlashGeo.dispose();
    this.fullRingGeo.dispose();
    this.renderer.dispose();
  }
}
