// The run itself: one lantern-bearer, a filling atlas, star shards, a gilded gate,
// patrolling wisps and the tools (pulse, chalk, dash) that change a route.
import { DIRS, RULES, cellKey, levelSpec } from './config.js';
import { deadEnds, distanceMap, farthestCell, findPath, generateMaze, openNeighbours, pickSpread } from './maze.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_OVER = 'over';

export function createWorld(seed = 20261212) {
  return {
    seed,
    level: 1,
    screen: SCREEN_TITLE,
    score: 0,
    bestScore: 0,
    totalSteps: 0,
    totalTime: 0,
    run: null,
    message: '',
    messageUntil: 0,
    events: [],
  };
}

export function startLevel(world, level, seedOffset = 0) {
  const spec = levelSpec(level);
  const seed = (world.seed + level * 7919 + seedOffset * 104729) >>> 0;
  const random = makeRandom(seed ^ 0x51ab);
  const maze = generateMaze(spec.cols, spec.rows, seed, spec.braid);
  const start = { x: 0, y: spec.rows - 1 };
  const exitFar = farthestCell(maze, start);
  const exit = { x: exitFar.x, y: exitFar.y };
  const solution = findPath(maze, start, exit) || [start, exit];

  // A gilded gate bars the solution route; its key hides in a branch you can reach first.
  let gate = null;
  let key = null;
  if (level >= 2 && solution.length > 24) {
    const gateCell = solution[Math.floor(solution.length * 0.62)];
    const blocked = new Set([cellKey(gateCell.x, gateCell.y)]);
    const reachable = distanceMap(maze, start, blocked);
    const keySpots = deadEnds(maze).filter((cell) => {
      const d = reachable.get(cellKey(cell.x, cell.y));
      return d !== undefined && d >= 8 && !(cell.x === start.x && cell.y === start.y);
    });
    const picked = pickSpread(maze, keySpots, 1, start, 1);
    if (picked.length) {
      gate = { x: gateCell.x, y: gateCell.y, open: false };
      key = { x: picked[0].x, y: picked[0].y, taken: false };
    }
  }

  const reserved = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  if (gate) reserved.add(cellKey(gate.x, gate.y));
  if (key) reserved.add(cellKey(key.x, key.y));
  const shardSpots = deadEnds(maze).filter((cell) => !reserved.has(cellKey(cell.x, cell.y)));
  const shards = pickSpread(maze, shardSpots, spec.shards, start, 7)
    .map((cell) => ({ x: cell.x, y: cell.y, taken: false }));
  for (const shard of shards) reserved.add(cellKey(shard.x, shard.y));

  const torches = [];
  for (const fraction of [0.3, 0.55, 0.8]) {
    const cell = solution[Math.floor(solution.length * fraction)];
    if (cell && !reserved.has(cellKey(cell.x, cell.y))) {
      torches.push({ x: cell.x, y: cell.y, lit: false });
      reserved.add(cellKey(cell.x, cell.y));
    }
  }

  const wisps = [];
  const wispSpots = pickSpread(
    maze,
    solution.filter((cell) => !reserved.has(cellKey(cell.x, cell.y))),
    spec.wisps,
    start,
    9,
  );
  for (const spot of wispSpots) {
    const far = farthestCell(maze, spot);
    wisps.push({
      x: spot.x, y: spot.y, px: spot.x, py: spot.y,
      home: { x: spot.x, y: spot.y },
      target: { x: far.x, y: far.y },
      path: [], step: 0, speed: random.range(1.15, 1.55) + level * 0.06,
      phase: random.range(0, Math.PI * 2),
    });
  }

  world.level = level;
  world.screen = SCREEN_PLAY;
  world.run = {
    spec,
    maze,
    start,
    exit,
    solution,
    parSteps: solution.length - 1,
    gate,
    key,
    hasKey: false,
    shards,
    torches,
    wisps,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 'east', moving: false },
    checkpoint: { ...start },
    explored: new Set(),
    trail: [],
    chalk: new Set(),
    chalkLeft: RULES.chalkSupply,
    steps: 0,
    time: 0,
    started: false,
    hearts: RULES.hearts,
    stamina: RULES.staminaMax,
    pulseCooldown: 0,
    pulseAt: -99,
    compassUntil: 0,
    invulnerableUntil: 0,
    autoPath: [],
    queuedDir: null,
    bumpAt: -99,
    finishedAt: null,
    levelScore: 0,
  };
  revealAround(world, start.x, start.y, spec.sight);
  say(world, level === 1 ? 'Find the star shards, then reach the golden EXIT.' : `${spec.name}: shards first, EXIT last. Mind the wisps.`);
  return world.run;
}

export function say(world, text, seconds = 4.5) {
  world.message = text;
  world.messageUntil = (world.run ? world.run.time : 0) + seconds;
}

export function blockedCells(run) {
  const blocked = new Set();
  if (run.gate && !run.gate.open) blocked.add(cellKey(run.gate.x, run.gate.y));
  return blocked;
}

export function revealAround(world, cx, cy, radius) {
  const run = world.run;
  const reach = Math.ceil(radius);
  for (let y = cy - reach; y <= cy + reach; y += 1) {
    for (let x = cx - reach; x <= cx + reach; x += 1) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius) run.explored.add(cellKey(x, y));
    }
  }
}

export function mapPercent(run) {
  return Math.round((run.explored.size / (run.maze.cols * run.maze.rows)) * 100);
}

export function shardsLeft(run) {
  return run.shards.filter((shard) => !shard.taken).length;
}

export function exitUnlocked(run) {
  return shardsLeft(run) === 0;
}

export function objectiveText(run) {
  if (run.key && !run.hasKey && run.gate && !run.gate.open) return 'Find the brass key';
  if (shardsLeft(run) > 0) return `Collect star shards (${run.shards.length - shardsLeft(run)}/${run.shards.length})`;
  return 'EXIT open — run for gold!';
}

export function compassTarget(run) {
  if (run.key && !run.hasKey && run.gate && !run.gate.open) return { ...run.key, label: 'KEY' };
  const shard = run.shards.find((item) => !item.taken);
  if (shard) return { ...shard, label: 'SHARD' };
  return { ...run.exit, label: 'EXIT' };
}

function enterCell(world, x, y) {
  const run = world.run;
  run.player.x = x;
  run.player.y = y;
  run.steps += 1;
  run.started = true;
  run.trail.push({ x, y });
  if (run.trail.length > 900) run.trail.shift();
  revealAround(world, x, y, run.spec.sight);

  for (const shard of run.shards) {
    if (!shard.taken && shard.x === x && shard.y === y) {
      shard.taken = true;
      run.levelScore += RULES.shardScore;
      world.events.push('shard');
      say(world, exitUnlocked(run) ? 'Last shard! The EXIT portal is open.' : `Star shard ${run.shards.length - shardsLeft(run)}/${run.shards.length}. The atlas brightens.`);
    }
  }
  if (run.key && !run.key.taken && run.key.x === x && run.key.y === y) {
    run.key.taken = true;
    run.hasKey = true;
    run.levelScore += RULES.keyScore;
    world.events.push('key');
    say(world, 'Brass key in hand. The gilded gate will open.');
  }
  for (const torch of run.torches) {
    if (!torch.lit && torch.x === x && torch.y === y) {
      torch.lit = true;
      run.checkpoint = { x, y };
      run.levelScore += RULES.torchScore;
      revealAround(world, x, y, run.spec.sight + 1.6);
      world.events.push('torch');
      say(world, 'Torch lit. You will wake here if a wisp catches you.');
    }
  }
  if (x === run.exit.x && y === run.exit.y) {
    if (exitUnlocked(run)) finishLevel(world);
    else say(world, `The EXIT is sealed: ${shardsLeft(run)} star shard${shardsLeft(run) === 1 ? '' : 's'} still missing.`);
  }
}

export function finishLevel(world) {
  const run = world.run;
  const timeBonus = Math.max(0, Math.round(600 - run.time * 2));
  const stepBonus = Math.max(0, (run.parSteps * 2 - run.steps) * 2);
  const mapBonus = mapPercent(run) * 3;
  run.levelScore += 400 + timeBonus + stepBonus + mapBonus;
  run.finishedAt = run.time;
  world.score += run.levelScore;
  world.totalSteps += run.steps;
  world.totalTime += run.time;
  world.bestScore = Math.max(world.bestScore, world.score);
  world.screen = SCREEN_COMPLETE;
  world.events.push('finish');
}

export function tryMove(world, dirName) {
  const run = world.run;
  if (!run || world.screen !== SCREEN_PLAY) return false;
  const dir = DIRS.find((item) => item.name === dirName);
  if (!dir) return false;
  run.player.facing = dirName;
  const { x, y } = run.player;
  const cell = run.maze.cells[y][x];
  if (cell.walls[dir.wall]) {
    run.bumpAt = run.time;
    world.events.push('bump');
    return false;
  }
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (run.gate && !run.gate.open && nx === run.gate.x && ny === run.gate.y) {
    if (run.hasKey) {
      run.gate.open = true;
      world.events.push('gate');
      say(world, 'The gilded gate swings open.');
    } else {
      run.bumpAt = run.time;
      say(world, 'A gilded gate. It wants the brass key.');
      world.events.push('bump');
      return false;
    }
  }
  enterCell(world, nx, ny);
  return true;
}

export function walkPath(world, path) {
  // Instant walk used by the screenshot autopilot: real rules, real collecting.
  for (let i = 1; i < path.length; i += 1) {
    const from = path[i - 1];
    const to = path[i];
    const dir = DIRS.find((item) => item.dx === to.x - from.x && item.dy === to.y - from.y);
    if (!dir) continue;
    if (world.run.gate && !world.run.gate.open && to.x === world.run.gate.x && to.y === world.run.gate.y && world.run.hasKey) {
      world.run.gate.open = true;
    }
    world.run.player.facing = dir.name;
    enterCell(world, to.x, to.y);
    if (world.screen !== SCREEN_PLAY) break;
  }
  const run = world.run;
  run.player.px = run.player.x;
  run.player.py = run.player.y;
}

export function routeTo(world, target) {
  const run = world.run;
  const blocked = run.hasKey ? new Set() : blockedCells(run);
  return findPath(run.maze, run.player, target, blocked);
}

export function usePulse(world) {
  const run = world.run;
  if (!run || world.screen !== SCREEN_PLAY || run.pulseCooldown > 0) return false;
  run.pulseCooldown = RULES.pulseCooldown;
  run.pulseAt = run.time;
  run.compassUntil = run.time + 4;
  revealAround(world, run.player.x, run.player.y, RULES.pulseRadius);
  world.events.push('pulse');
  say(world, `Lantern pulse: the atlas fills in. Compass points to the ${compassTarget(run).label}.`);
  return true;
}

export function dropChalk(world) {
  const run = world.run;
  if (!run || world.screen !== SCREEN_PLAY) return false;
  const key = cellKey(run.player.x, run.player.y);
  if (run.chalk.has(key)) {
    run.chalk.delete(key);
    say(world, 'Chalk mark rubbed out.');
    return true;
  }
  if (run.chalkLeft <= 0) {
    say(world, 'No chalk left. Trust the atlas.');
    return false;
  }
  run.chalk.add(key);
  run.chalkLeft -= 1;
  world.events.push('chalk');
  say(world, `Chalk X marked (${run.chalkLeft} left). It shows on the atlas.`);
  return true;
}

function moveWisps(world, dt) {
  const run = world.run;
  for (const wisp of run.wisps) {
    if (!wisp.path.length || wisp.step >= wisp.path.length) {
      const back = wisp.target;
      wisp.target = wisp.home;
      wisp.home = back;
      wisp.path = findPath(run.maze, { x: Math.round(wisp.px), y: Math.round(wisp.py) }, wisp.target, blockedCells(run)) || [];
      wisp.step = 1;
    }
    const node = wisp.path[wisp.step];
    if (!node) continue;
    const dx = node.x - wisp.px;
    const dy = node.y - wisp.py;
    const distance = Math.hypot(dx, dy);
    const travel = wisp.speed * dt;
    if (distance <= travel) {
      wisp.px = node.x;
      wisp.py = node.y;
      wisp.x = node.x;
      wisp.y = node.y;
      wisp.step += 1;
    } else {
      wisp.px += (dx / distance) * travel;
      wisp.py += (dy / distance) * travel;
    }
    const caught = Math.hypot(wisp.px - run.player.px, wisp.py - run.player.py) < 0.45;
    if (caught && run.time >= run.invulnerableUntil && world.screen === SCREEN_PLAY) {
      run.hearts -= 1;
      run.time += RULES.wispPenaltySeconds;
      run.invulnerableUntil = run.time + RULES.invulnerableSeconds;
      run.autoPath = [];
      world.events.push('caught');
      if (run.hearts <= 0) {
        world.screen = SCREEN_OVER;
        say(world, 'The wisps snuffed your lantern.', 99);
      } else {
        run.player.x = run.checkpoint.x;
        run.player.y = run.checkpoint.y;
        run.player.px = run.checkpoint.x;
        run.player.py = run.checkpoint.y;
        revealAround(world, run.player.x, run.player.y, run.spec.sight);
        say(world, `A wisp caught you: +${RULES.wispPenaltySeconds}s, back to the last torch. ${run.hearts} heart${run.hearts === 1 ? '' : 's'} left.`);
      }
    }
  }
}

export function updateWorld(world, dt, input) {
  const run = world.run;
  if (!run || world.screen !== SCREEN_PLAY) return;
  if (run.started) run.time += dt;
  run.pulseCooldown = Math.max(0, run.pulseCooldown - dt);

  const dashing = input.dash && run.stamina > 1;
  run.stamina = Math.max(0, Math.min(RULES.staminaMax,
    run.stamina + (dashing ? -RULES.staminaDrain : RULES.staminaRegen) * dt));
  const speed = RULES.walkCellsPerSecond * (dashing ? RULES.dashMultiplier : 1);

  // Smooth glide toward the logical cell; queue the next turn so corners feel instant.
  const dx = run.player.x - run.player.px;
  const dy = run.player.y - run.player.py;
  const distance = Math.hypot(dx, dy);
  const travel = speed * dt;
  if (distance > 0.001) {
    const step = Math.min(distance, travel);
    run.player.px += (dx / distance) * step;
    run.player.py += (dy / distance) * step;
    run.player.moving = true;
  } else {
    run.player.moving = false;
    let moved = false;
    if (input.dir) moved = tryMove(world, input.dir);
    if (!moved && run.queuedDir && run.queuedDir !== input.dir) moved = tryMove(world, run.queuedDir);
    if (!moved && run.autoPath.length) {
      const next = run.autoPath[0];
      const dir = DIRS.find((item) => item.dx === next.x - run.player.x && item.dy === next.y - run.player.y);
      if (dir && tryMove(world, dir.name)) run.autoPath.shift();
      else run.autoPath = [];
    }
    if (moved) run.queuedDir = null;
  }
  moveWisps(world, dt);
}

export function neighboursOf(run, x, y) {
  return openNeighbours(run.maze, x, y, blockedCells(run));
}
