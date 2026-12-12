// Lantern Atlas boot and game loop: wires input, world, renderer and sound,
// and routes clicks to buttons or to click-to-walk pathfinding.
import { VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { buttons, cellCentre, drawGame, tileGeometry } from './render.js';
import { stageShot } from './shots.js';
import {
  SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE,
  createWorld, dropChalk, routeTo, say, startLevel, updateWorld, usePulse,
} from './world.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261212;
const world = createWorld(seed);
const audio = createAudio();
startLevel(world, 1);
world.screen = SCREEN_TITLE;
say(world, 'Gather the star shards, then reach the golden EXIT.', 999);

const shot = params.get('shot');
if (shot) stageShot(world, shot);

let seedBumps = 0;
function freshMaze() {
  seedBumps += 1;
  startLevel(world, world.level, seedBumps);
}

function confirm() {
  if (world.screen === SCREEN_TITLE) startLevel(world, 1);
  else if (world.screen === SCREEN_COMPLETE) startLevel(world, world.level + 1);
  else if (world.screen === SCREEN_OVER) startLevel(world, world.level);
}

const input = createInput(canvas, {
  onDirection(dir) {
    if (world.screen === SCREEN_TITLE) {
      startLevel(world, 1);
      return;
    }
    if (world.run) {
      world.run.queuedDir = dir;
      world.run.autoPath = [];
    }
  },
  onPulse: () => usePulse(world),
  onChalk: () => dropChalk(world),
  onRestart() {
    if (world.screen === SCREEN_PLAY || world.screen === SCREEN_OVER) startLevel(world, world.level, seedBumps);
  },
  onNewMaze: () => freshMaze(),
  onMute() {
    say(world, audio.toggleMute() ? 'Sound off.' : 'Sound on.');
  },
  onConfirm: confirm,
  onClick(x, y) {
    const button = buttons.find((item) => x >= item.x && x <= item.x + item.width && y >= item.y && y <= item.y + item.height);
    if (button) {
      if (button.id === 'start' || button.id === 'advance' || button.id === 'retry') confirm();
      else if (button.id === 'pulse') usePulse(world);
      else if (button.id === 'chalk') dropChalk(world);
      else if (button.id === 'restart') startLevel(world, world.level, seedBumps);
      else if (button.id === 'next') freshMaze();
      return;
    }
    if (world.screen === SCREEN_TITLE) {
      startLevel(world, 1);
      return;
    }
    if (world.screen !== SCREEN_PLAY) return;
    const geo = tileGeometry(world.run);
    const cellX = Math.floor((x - geo.ox) / geo.tile);
    const cellY = Math.floor((y - geo.oy) / geo.tile);
    if (cellX < 0 || cellY < 0 || cellX >= world.run.maze.cols || cellY >= world.run.maze.rows) return;
    const path = routeTo(world, { x: cellX, y: cellY });
    if (path && path.length > 1) {
      world.run.autoPath = path.slice(1);
      const centre = cellCentre(geo, cellX, cellY);
      void centre;
      say(world, `Walking the atlas route: ${path.length - 1} steps. Any arrow key takes over.`);
    } else {
      say(world, 'No open route there — a gate or wall bars the way.');
    }
  },
});

let last = performance.now();
let announced = '';
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  // Screenshot scenes hold their staged moment (pulse ring, compass, clock).
  if (!shot) updateWorld(world, dt, input);
  while (world.events.length) audio.play(world.events.shift());
  drawGame(ctx, world, nowMs / 1000);
  const line = `${world.message} Time ${world.run.time.toFixed(0)} seconds, ${world.run.steps} steps.`;
  if (line !== announced) {
    announced = line;
    status.textContent = line;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
