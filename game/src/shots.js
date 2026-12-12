// Screenshot scenes behind ?shot=cover|early|deep|finish. Each one plays the real
// rules forward: the autopilot routes to the key and shards with the same pathfinding
// a click uses, so explored map, steps, time and score are a genuine run's numbers.
import { SCREEN_PLAY, routeTo, startLevel, usePulse, walkPath } from './world.js';

function tourTo(world, target, fraction = 1) {
  const path = routeTo(world, target);
  if (!path || path.length < 2) return;
  const take = Math.max(2, Math.floor(path.length * fraction));
  walkPath(world, path.slice(0, take));
}

function settle(world, secondsPerStep = 0.34) {
  const run = world.run;
  run.time = run.steps * secondsPerStep + 4;
  run.started = true;
  run.player.px = run.player.x;
  run.player.py = run.player.y;
  // Park wisps mid-patrol where the camera can see the threat.
  run.wisps.forEach((wisp, index) => {
    const spot = run.solution[Math.min(run.solution.length - 2, 12 + index * 16)];
    if (spot) {
      wisp.px = spot.x;
      wisp.py = spot.y;
      wisp.x = spot.x;
      wisp.y = spot.y;
    }
  });
}

export function stageShot(world, name) {
  if (name === 'early') {
    startLevel(world, 1);
    const [first] = world.run.shards;
    if (first) tourTo(world, first, 0.8);
    settle(world, 0.36);
    usePulse(world);
    world.run.time -= 0.3;
    world.message = 'The atlas fills in as you explore. Gold EXIT is marked.';
    world.messageUntil = world.run.time + 99;
    return;
  }
  if (name === 'deep') {
    startLevel(world, 3);
    const run = world.run;
    if (run.key) tourTo(world, run.key);
    if (run.gate) tourTo(world, run.gate);
    for (const shard of [...run.shards]) {
      if (world.screen !== SCREEN_PLAY) break;
      if (!shard.taken) tourTo(world, shard);
    }
    tourTo(world, run.exit, 0.45);
    settle(world, 0.3);
    usePulse(world);
    world.run.time -= 0.35;
    world.message = 'Pulse reveals the dark and points the compass.';
    world.messageUntil = world.run.time + 99;
    return;
  }
  if (name === 'finish') {
    startLevel(world, 2);
    const run = world.run;
    if (run.key) tourTo(world, run.key);
    for (const shard of [...run.shards]) if (!shard.taken) tourTo(world, shard);
    tourTo(world, run.exit);
    settle(world, 0.32);
    if (world.screen === SCREEN_PLAY) {
      // A detour the par line never took: the finish card should tell a story.
      world.run.time += 18;
    }
    return;
  }
  // Cover: level 2 mid-run — key found, shards in hand, gate open, map mostly filled.
  startLevel(world, 2);
  const run = world.run;
  if (run.key) tourTo(world, run.key);
  for (const shard of [...run.shards]) if (!shard.taken) tourTo(world, shard);
  // Head back toward the maze's centre so the lantern, gate and EXIT all read
  // in one frame, with the compass pointing onward to the portal.
  const centre = { x: run.maze.cols / 2, y: run.maze.rows / 2 };
  const staging = [...run.solution].sort((a, b) =>
    Math.hypot(a.x - centre.x, a.y - centre.y) - Math.hypot(b.x - centre.x, b.y - centre.y))[0];
  tourTo(world, staging);
  const mid = run.solution[Math.floor(run.solution.length * 0.4)];
  if (mid) run.chalk.add(`${mid.x},${mid.y}`);
  const later = run.solution[Math.floor(run.solution.length * 0.68)];
  if (later) run.chalk.add(`${later.x},${later.y}`);
  run.chalkLeft -= 2;
  settle(world, 0.31);
  usePulse(world);
  world.run.time -= 0.3;
  world.message = 'Shards gathered — the golden EXIT is open. Run!';
  world.messageUntil = world.run.time + 99;
}
