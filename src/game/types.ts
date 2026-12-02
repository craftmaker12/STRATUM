export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'stage_clear'
  | 'victory'
  | 'gameover';

export type PlatformKind = 'solid' | 'moving' | 'crumble' | 'wall';

export interface PlatformDef {
  id: string;
  x: number; // center X
  y: number; // center Y
  w: number; // width
  h: number; // height
  d?: number; // Z depth (default 3.2)
  kind: PlatformKind;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  hasPillar?: boolean;
}

export interface SpringDef {
  id: string;
  x: number;
  y: number;
  power?: number;
}

export interface HazardDef {
  id: string;
  kind: 'spikes' | 'saw';
  x: number;
  y: number;
  w?: number;
  radius?: number;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
}

export interface EnemyDef {
  id: string;
  kind: 'sentinel' | 'drone';
  x: number;
  y: number;
  patrolMin: number;
  patrolMax: number;
  speed?: number;
}

export interface ShardDef {
  id: string;
  x: number;
  y: number;
}

export interface CheckpointDef {
  id: string;
  x: number;
  y: number;
}

export interface BossDef {
  name: string;
  x: number;
  y: number;
  arenaMinX: number;
  arenaMaxX: number;
  arenaFloorY: number;
  maxHp: number;
  damage: number;
}

export interface LevelDef {
  index: number;
  name: string;
  subtitle: string;
  skyTopColor: string;
  skyBottomColor: string;
  fogColor: string;
  spawn: { x: number; y: number };
  goal: { x: number; y: number };
  killY: number;
  platforms: PlatformDef[];
  springs: SpringDef[];
  hazards: HazardDef[];
  enemies: EnemyDef[];
  shards: ShardDef[];
  checkpoints: CheckpointDef[];
  boss?: BossDef;
}

export interface BossHudState {
  active: boolean;
  defeated: boolean;
  name: string;
  hp: number;
  maxHp: number;
  damage: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  stageIndex: number;
  stageCount: number;
  stageName: string;
  hp: number;
  maxHp: number;
  hearts: number;
  maxHearts: number;
  shardsCollected: number;
  totalShards: number;
  score: number;
  combo: number;
  elapsedSeconds: number;
  dashReady: boolean;
  doubleJumpReady: boolean;
  muted: boolean;
  contextLost: boolean;
  boss: BossHudState | null;
}
