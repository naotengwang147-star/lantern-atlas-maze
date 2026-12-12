// Lantern Atlas: every tuning number and colour the maze, world and renderer share.
export const VIEW = { width: 1280, height: 800 };
export const MAZE_RECT = { x: 28, y: 118, width: 884, height: 640 };
export const PANEL_RECT = { x: 932, y: 118, width: 320, height: 640 };
export const HUD_RECT = { x: 28, y: 22, width: 1224, height: 80 };

export const LEVELS = [
  { name: 'First Ink', cols: 21, rows: 15, shards: 2, wisps: 1, braid: 0.10, sight: 2.6 },
  { name: 'The Gilded Gate', cols: 25, rows: 17, shards: 3, wisps: 2, braid: 0.08, sight: 2.5 },
  { name: 'Wispwood', cols: 29, rows: 19, shards: 3, wisps: 3, braid: 0.07, sight: 2.4 },
  { name: 'The Long Dark', cols: 31, rows: 21, shards: 4, wisps: 4, braid: 0.06, sight: 2.3 },
  { name: 'Atlas Deep', cols: 35, rows: 23, shards: 4, wisps: 5, braid: 0.05, sight: 2.2 },
];

export function levelSpec(level) {
  const base = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
  const extra = Math.max(0, level - LEVELS.length);
  return {
    ...base,
    name: extra ? `Atlas Deep ${extra + 1}` : base.name,
    cols: base.cols + extra * 2,
    rows: base.rows + extra * 2,
    wisps: base.wisps + extra,
  };
}

export const RULES = {
  walkCellsPerSecond: 5.2,
  dashMultiplier: 1.85,
  staminaMax: 100,
  staminaDrain: 42,
  staminaRegen: 26,
  pulseCooldown: 12,
  pulseRadius: 5.2,
  chalkSupply: 10,
  hearts: 3,
  wispPenaltySeconds: 8,
  invulnerableSeconds: 2.2,
  shardScore: 150,
  keyScore: 100,
  torchScore: 40,
};

export const PALETTE = {
  ink: '#0b1026',
  deep: '#111936',
  panel: '#182248',
  panelEdge: '#33407e',
  parchment: '#f2dfae',
  parchmentDim: '#b9a678',
  floorA: '#e8d29a',
  floorB: '#dfc384',
  floorSeenA: '#8d7c55',
  floorSeenB: '#7d6d49',
  fog: '#141c3d',
  fogDot: '#232f5e',
  wall: '#1d4e5f',
  wallTop: '#2b7a8c',
  wallEdge: '#0d2b38',
  gold: '#ffc63d',
  goldSoft: '#ffe08a',
  cyan: '#45e3d0',
  rose: '#ff6b8a',
  violet: '#8b6cff',
  cream: '#fff6dd',
  muted: '#aeb9e8',
  good: '#5ee38d',
  bad: '#ff7a6b',
};

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  return `${String(minutes).padStart(2, '0')}:${rest.toFixed(1).padStart(4, '0')}`;
}

export function cellKey(x, y) {
  return `${x},${y}`;
}
