// Rendering: the parchment maze on the left, the atlas map that fills as you
// explore on the right, and a HUD that always shows time, steps and map percent.
import { HUD_RECT, MAZE_RECT, PALETTE, PANEL_RECT, VIEW, cellKey, formatTime } from './config.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_TITLE, compassTarget, exitUnlocked, mapPercent, objectiveText, shardsLeft } from './world.js';

export const buttons = [];

function rounded(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function panel(ctx, rect, fill = PALETTE.panel) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rounded(ctx, rect.x, rect.y, rect.width, rect.height, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rounded(ctx, rect.x, rect.y, rect.width, rect.height, 18);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour = PALETTE.cream, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function tileGeometry(run) {
  const tile = Math.min(MAZE_RECT.width / run.maze.cols, MAZE_RECT.height / run.maze.rows);
  const width = tile * run.maze.cols;
  const height = tile * run.maze.rows;
  return {
    tile,
    ox: MAZE_RECT.x + (MAZE_RECT.width - width) / 2,
    oy: MAZE_RECT.y + (MAZE_RECT.height - height) / 2,
    width,
    height,
  };
}

export function cellCentre(geo, x, y) {
  return { cx: geo.ox + (x + 0.5) * geo.tile, cy: geo.oy + (y + 0.5) * geo.tile };
}

function drawBackground(ctx, now) {
  const gradient = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
  gradient.addColorStop(0, '#0d1433');
  gradient.addColorStop(0.55, PALETTE.ink);
  gradient.addColorStop(1, '#160f2e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(255,246,221,0.5)';
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 173 + 41) % VIEW.width;
    const y = (i * 97 + 23) % VIEW.height;
    const twinkle = 0.35 + 0.3 * Math.sin(now * 1.7 + i);
    ctx.globalAlpha = twinkle;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  const run = world.run;
  panel(ctx, HUD_RECT);
  text(ctx, 'LANTERN ATLAS', HUD_RECT.x + 22, HUD_RECT.y + 28, 27, PALETTE.goldSoft);
  text(ctx, `Level ${world.level} · ${run.spec.name}`, HUD_RECT.x + 22, HUD_RECT.y + 58, 16, PALETTE.muted);
  const stats = [
    ['TIME', formatTime(run.time)],
    ['STEPS', String(run.steps)],
    ['MAP FILLED', `${mapPercent(run)}%`],
    ['SHARDS', `${run.shards.length - shardsLeft(run)}/${run.shards.length}`],
    ['HEARTS', '♥'.repeat(Math.max(0, run.hearts)) + '·'.repeat(Math.max(0, 3 - run.hearts))],
    ['SCORE', String(world.screen === SCREEN_COMPLETE ? world.score : world.score + run.levelScore)],
  ];
  stats.forEach(([label, value], index) => {
    const x = 372 + index * 146;
    text(ctx, label, x, HUD_RECT.y + 24, 13, PALETTE.muted, 'center', 800);
    text(ctx, value, x, HUD_RECT.y + 55, label === 'HEARTS' ? 24 : 27,
      label === 'MAP FILLED' ? PALETTE.cyan : label === 'HEARTS' ? PALETTE.rose : PALETTE.cream, 'center', 900);
  });
  // Stamina bar under the score.
  const barX = 372 + 5 * 146 - 52;
  rounded(ctx, barX, HUD_RECT.y + 70, 104, 6, 3);
  ctx.fillStyle = '#2a3568';
  ctx.fill();
  rounded(ctx, barX, HUD_RECT.y + 70, 104 * (run.stamina / 100), 6, 3);
  ctx.fillStyle = PALETTE.good;
  ctx.fill();
}

function drawFloorAndFog(ctx, world, geo, now) {
  const run = world.run;
  const { tile } = geo;
  for (let y = 0; y < run.maze.rows; y += 1) {
    for (let x = 0; x < run.maze.cols; x += 1) {
      const px = geo.ox + x * tile;
      const py = geo.oy + y * tile;
      const explored = run.explored.has(cellKey(x, y));
      const near = Math.hypot(x - run.player.px, y - run.player.py) <= run.spec.sight + 0.4;
      if (!explored) {
        ctx.fillStyle = PALETTE.fog;
        ctx.fillRect(px, py, tile + 1, tile + 1);
        ctx.fillStyle = PALETTE.fogDot;
        ctx.beginPath();
        ctx.arc(px + tile / 2, py + tile / 2, Math.max(1.4, tile * 0.05), 0, Math.PI * 2);
        ctx.fill();
      } else if (near) {
        ctx.fillStyle = (x + y) % 2 ? PALETTE.floorA : PALETTE.floorB;
        ctx.fillRect(px, py, tile + 1, tile + 1);
      } else {
        ctx.fillStyle = (x + y) % 2 ? PALETTE.floorSeenA : PALETTE.floorSeenB;
        ctx.fillRect(px, py, tile + 1, tile + 1);
      }
    }
  }
  // Breadcrumb trail: where the lantern has actually been.
  ctx.fillStyle = 'rgba(146,84,32,0.55)';
  for (const step of run.trail) {
    const { cx, cy } = cellCentre(geo, step.x, step.y);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.6, tile * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  // Chalk marks.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, tile * 0.09);
  ctx.lineCap = 'round';
  for (const key of run.chalk) {
    const [x, y] = key.split(',').map(Number);
    const { cx, cy } = cellCentre(geo, x, y);
    const r = tile * 0.26;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  void now;
}

function drawWalls(ctx, world, geo) {
  const run = world.run;
  const { tile } = geo;
  const thickness = Math.max(4, tile * 0.2);
  ctx.lineCap = 'round';
  const segments = [];
  for (let y = 0; y < run.maze.rows; y += 1) {
    for (let x = 0; x < run.maze.cols; x += 1) {
      if (!run.explored.has(cellKey(x, y))) continue;
      const cell = run.maze.cells[y][x];
      const px = geo.ox + x * tile;
      const py = geo.oy + y * tile;
      if (cell.walls.n) segments.push([px, py, px + tile, py]);
      if (cell.walls.w) segments.push([px, py, px, py + tile]);
      if (y === run.maze.rows - 1 && cell.walls.s) segments.push([px, py + tile, px + tile, py + tile]);
      if (x === run.maze.cols - 1 && cell.walls.e) segments.push([px + tile, py, px + tile, py + tile]);
    }
  }
  for (const [colour, width, dy] of [[PALETTE.wallEdge, thickness + 3, 2], [PALETTE.wall, thickness, 0], [PALETTE.wallTop, Math.max(1.6, thickness * 0.36), -thickness * 0.22]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(x1, y1 + dy);
      ctx.lineTo(x2, y2 + dy);
    }
    ctx.stroke();
  }
}

function drawExit(ctx, world, geo, now) {
  const run = world.run;
  const { cx, cy } = cellCentre(geo, run.exit.x, run.exit.y);
  const tile = geo.tile;
  const unlocked = exitUnlocked(run);
  const pulse = 1 + 0.1 * Math.sin(now * 4);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 2.1);
  glow.addColorStop(0, unlocked ? 'rgba(255,198,61,0.75)' : 'rgba(255,198,61,0.4)');
  glow.addColorStop(1, 'rgba(255,198,61,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Portal arch.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, tile * 0.14);
  ctx.beginPath();
  ctx.arc(cx, cy + tile * 0.32, tile * 0.34 * pulse, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.34 * pulse, cy + tile * 0.32);
  ctx.lineTo(cx - tile * 0.34 * pulse, cy + tile * 0.44);
  ctx.moveTo(cx + tile * 0.34 * pulse, cy + tile * 0.32);
  ctx.lineTo(cx + tile * 0.34 * pulse, cy + tile * 0.44);
  ctx.stroke();
  ctx.fillStyle = unlocked ? PALETTE.goldSoft : '#c99b3f';
  ctx.beginPath();
  ctx.arc(cx, cy + tile * 0.05, tile * 0.17 * pulse, 0, Math.PI * 2);
  ctx.fill();
  if (!unlocked) text(ctx, '🔒', cx, cy + tile * 0.05, tile * 0.42, PALETTE.ink, 'center');
  // EXIT label rides above the portal, readable even through fog.
  const labelW = Math.max(58, tile * 1.7);
  rounded(ctx, cx - labelW / 2, cy - tile * 0.95, labelW, 24, 12);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  text(ctx, unlocked ? 'EXIT ★' : 'EXIT', cx, cy - tile * 0.95 + 13, 15, '#3a2703', 'center', 900);
}

function drawPickups(ctx, world, geo, now) {
  const run = world.run;
  const tile = geo.tile;
  for (const torch of run.torches) {
    if (!run.explored.has(cellKey(torch.x, torch.y))) continue;
    const { cx, cy } = cellCentre(geo, torch.x, torch.y);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = Math.max(2.4, tile * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx, cy + tile * 0.34);
    ctx.lineTo(cx, cy - tile * 0.05);
    ctx.stroke();
    const flame = torch.lit ? 1 + 0.18 * Math.sin(now * 9 + torch.x) : 0.45;
    ctx.fillStyle = torch.lit ? '#ff9a3d' : '#8d7c55';
    ctx.beginPath();
    ctx.ellipse(cx, cy - tile * 0.2, tile * 0.13 * flame, tile * 0.22 * flame, 0, 0, Math.PI * 2);
    ctx.fill();
    if (torch.lit) {
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.ellipse(cx, cy - tile * 0.16, tile * 0.06, tile * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const shard of run.shards) {
    if (shard.taken || !run.explored.has(cellKey(shard.x, shard.y))) continue;
    const { cx, cy } = cellCentre(geo, shard.x, shard.y);
    const bob = Math.sin(now * 3 + shard.x * 1.3) * tile * 0.06;
    const r = tile * 0.3;
    ctx.save();
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r + bob);
    ctx.lineTo(cx + r * 0.62, cy + bob);
    ctx.lineTo(cx, cy + r + bob);
    ctx.lineTo(cx - r * 0.62, cy + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(cx, cy + bob, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  if (run.key && !run.key.taken && run.explored.has(cellKey(run.key.x, run.key.y))) {
    const { cx, cy } = cellCentre(geo, run.key.x, run.key.y);
    const bob = Math.sin(now * 3.4) * tile * 0.05;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(3, tile * 0.12);
    ctx.beginPath();
    ctx.arc(cx - tile * 0.14, cy + bob, tile * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy + bob);
    ctx.lineTo(cx + tile * 0.34, cy + bob);
    ctx.moveTo(cx + tile * 0.24, cy + bob);
    ctx.lineTo(cx + tile * 0.24, cy + tile * 0.16 + bob);
    ctx.moveTo(cx + tile * 0.36, cy + bob);
    ctx.lineTo(cx + tile * 0.36, cy + tile * 0.2 + bob);
    ctx.stroke();
  }
  if (run.gate && !run.gate.open) {
    const { cx, cy } = cellCentre(geo, run.gate.x, run.gate.y);
    ctx.fillStyle = 'rgba(58,39,3,0.35)';
    ctx.fillRect(cx - tile / 2, cy - tile / 2, tile, tile);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(2.6, tile * 0.11);
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * tile * 0.26, cy - tile * 0.44);
      ctx.lineTo(cx + i * tile * 0.26, cy + tile * 0.44);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - tile * 0.44, cy - tile * 0.2);
    ctx.lineTo(cx + tile * 0.44, cy - tile * 0.2);
    ctx.moveTo(cx - tile * 0.44, cy + tile * 0.2);
    ctx.lineTo(cx + tile * 0.44, cy + tile * 0.2);
    ctx.stroke();
    text(ctx, 'GATE', cx, cy - tile * 0.68, 12, PALETTE.goldSoft, 'center', 900);
  }
}

function drawWisps(ctx, world, geo, now) {
  const run = world.run;
  for (const wisp of run.wisps) {
    if (!run.explored.has(cellKey(Math.round(wisp.px), Math.round(wisp.py)))) continue;
    const { cx, cy } = cellCentre(geo, wisp.px, wisp.py);
    const tile = geo.tile;
    const bob = Math.sin(now * 5 + wisp.phase) * tile * 0.07;
    ctx.save();
    ctx.shadowColor = PALETTE.violet;
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(109,78,224,0.92)';
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.08 + bob, tile * 0.3, Math.PI, 0);
    ctx.lineTo(cx + tile * 0.3, cy + tile * 0.3 + bob);
    for (let i = 0; i < 3; i += 1) {
      const wx = cx + tile * 0.3 - (i + 0.5) * tile * 0.2;
      ctx.lineTo(wx, cy + tile * 0.16 + bob);
      ctx.lineTo(wx - tile * 0.1, cy + tile * 0.3 + bob);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - tile * 0.11, cy - tile * 0.1 + bob, tile * 0.065, 0, Math.PI * 2);
    ctx.arc(cx + tile * 0.11, cy - tile * 0.1 + bob, tile * 0.065, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, geo, now) {
  const run = world.run;
  const tile = geo.tile;
  const { cx, cy } = cellCentre(geo, run.player.px, run.player.py);
  const blink = run.time < run.invulnerableUntil && Math.floor(now * 10) % 2 === 0;
  // Lantern light.
  const light = ctx.createRadialGradient(cx, cy, tile * 0.3, cx, cy, tile * (run.spec.sight + 0.7));
  light.addColorStop(0, 'rgba(255,214,120,0.34)');
  light.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(cx, cy, tile * (run.spec.sight + 0.7), 0, Math.PI * 2);
  ctx.fill();
  // Pulse ring.
  const pulseAge = run.time - run.pulseAt;
  if (pulseAge >= 0 && pulseAge < 1.1) {
    ctx.strokeStyle = `rgba(69,227,208,${0.85 * (1 - pulseAge / 1.1)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * (0.5 + pulseAge * 4.4), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (blink) ctx.globalAlpha = 0.35;
  const bob = run.player.moving ? Math.abs(Math.sin(now * 11)) * tile * 0.05 : 0;
  // Cloak.
  ctx.fillStyle = '#c94f6d';
  ctx.beginPath();
  ctx.moveTo(cx, cy - tile * 0.42 - bob);
  ctx.quadraticCurveTo(cx + tile * 0.34, cy - tile * 0.1 - bob, cx + tile * 0.3, cy + tile * 0.4);
  ctx.quadraticCurveTo(cx, cy + tile * 0.3, cx - tile * 0.3, cy + tile * 0.4);
  ctx.quadraticCurveTo(cx - tile * 0.34, cy - tile * 0.1 - bob, cx, cy - tile * 0.42 - bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#8e3350';
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.2 - bob, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.17 - bob, tile * 0.16, 0, Math.PI * 2);
  ctx.fill();
  const look = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[run.player.facing] || [1, 0];
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath();
  ctx.arc(cx + look[0] * tile * 0.05 - tile * 0.06, cy - tile * 0.18 - bob + look[1] * tile * 0.04, tile * 0.028, 0, Math.PI * 2);
  ctx.arc(cx + look[0] * tile * 0.05 + tile * 0.06, cy - tile * 0.18 - bob + look[1] * tile * 0.04, tile * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand.
  const lx = cx + tile * 0.36;
  const ly = cy + tile * 0.12 - bob;
  ctx.save();
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 18;
  ctx.fillStyle = PALETTE.goldSoft;
  rounded(ctx, lx - tile * 0.09, ly - tile * 0.12, tile * 0.18, tile * 0.24, 3);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 2;
  rounded(ctx, lx - tile * 0.09, ly - tile * 0.12, tile * 0.18, tile * 0.24, 3);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Compass arrow while a pulse is fresh.
  if (run.time < run.compassUntil) {
    const target = compassTarget(run);
    const angle = Math.atan2(target.y - run.player.py, target.x - run.player.px);
    const ax = cx + Math.cos(angle) * tile * 1.05;
    const ay = cy + Math.sin(angle) * tile * 1.05;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, target.label, ax, ay - 20, 13, PALETTE.cyan, 'center', 900);
  }
}

function drawMinimap(ctx, world) {
  const run = world.run;
  const x = PANEL_RECT.x + 20;
  const y = PANEL_RECT.y + 54;
  const width = PANEL_RECT.width - 40;
  const tile = Math.min(width / run.maze.cols, 196 / run.maze.rows);
  const mapW = tile * run.maze.cols;
  const mapH = tile * run.maze.rows;
  const ox = x + (width - mapW) / 2;
  rounded(ctx, ox - 8, y - 8, mapW + 16, mapH + 16, 12);
  ctx.fillStyle = '#0d1433';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let cy = 0; cy < run.maze.rows; cy += 1) {
    for (let cx = 0; cx < run.maze.cols; cx += 1) {
      if (!run.explored.has(cellKey(cx, cy))) continue;
      ctx.fillStyle = (cx + cy) % 2 ? '#cdb276' : '#bfa567';
      ctx.fillRect(ox + cx * tile, y + cy * tile, tile + 0.6, tile + 0.6);
    }
  }
  // Explored walls on the atlas.
  ctx.strokeStyle = '#1d4e5f';
  ctx.lineWidth = Math.max(1.2, tile * 0.22);
  ctx.beginPath();
  for (let cy = 0; cy < run.maze.rows; cy += 1) {
    for (let cx = 0; cx < run.maze.cols; cx += 1) {
      if (!run.explored.has(cellKey(cx, cy))) continue;
      const cell = run.maze.cells[cy][cx];
      const px = ox + cx * tile;
      const py = y + cy * tile;
      if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + tile, py); }
      if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + tile); }
      if (cell.walls.s) { ctx.moveTo(px, py + tile); ctx.lineTo(px + tile, py + tile); }
      if (cell.walls.e) { ctx.moveTo(px + tile, py); ctx.lineTo(px + tile, py + tile); }
    }
  }
  ctx.stroke();
  const dot = (cell, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * tile, y + (cell.y + 0.5) * tile, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of run.chalk) {
    const [cx, cy] = key.split(',').map(Number);
    dot({ x: cx, y: cy }, '#ffffff', Math.max(2, tile * 0.3));
  }
  for (const shard of run.shards) if (!shard.taken) dot(shard, PALETTE.cyan, Math.max(3, tile * 0.42));
  if (run.key && !run.key.taken) dot(run.key, '#ffb020', Math.max(3.4, tile * 0.46));
  if (run.gate && !run.gate.open) dot(run.gate, '#ff8a3d', Math.max(3.4, tile * 0.46));
  // Exit beacon always on the atlas: the way out is marked from the first step.
  const ex = ox + (run.exit.x + 0.5) * tile;
  const ey = y + (run.exit.y + 0.5) * tile;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(5, tile * 0.62), 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'EXIT', ex, ey - Math.max(12, tile * 0.9), 12, PALETTE.goldSoft, 'center', 900);
  dot(run.player, PALETTE.rose, Math.max(3.6, tile * 0.5));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (run.player.x + 0.5) * tile, y + (run.player.y + 0.5) * tile, Math.max(3.6, tile * 0.5), 0, Math.PI * 2);
  ctx.stroke();
  return y + mapH + 22;
}

function drawButton(ctx, id, x, y, width, height, label, sub, enabled = true) {
  rounded(ctx, x, y, width, height, 12);
  ctx.fillStyle = enabled ? '#24306b' : '#1a2148';
  ctx.fill();
  ctx.strokeStyle = enabled ? PALETTE.cyan : PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + width / 2, y + height / 2 - 9, 15, enabled ? PALETTE.cream : PALETTE.muted, 'center', 900);
  text(ctx, sub, x + width / 2, y + height / 2 + 12, 12, PALETTE.muted, 'center', 700);
  buttons.push({ id, x, y, width, height });
}

function drawPanel(ctx, world) {
  const run = world.run;
  panel(ctx, PANEL_RECT);
  text(ctx, 'ATLAS MAP', PANEL_RECT.x + 22, PANEL_RECT.y + 26, 21, PALETTE.cyan);
  text(ctx, 'fills as you explore', PANEL_RECT.x + PANEL_RECT.width - 20, PANEL_RECT.y + 26, 14, PALETTE.muted, 'right');
  let y = drawMinimap(ctx, world);
  // Map progress bar.
  const barX = PANEL_RECT.x + 22;
  const barW = PANEL_RECT.width - 44;
  rounded(ctx, barX, y, barW, 14, 7);
  ctx.fillStyle = '#0d1433';
  ctx.fill();
  rounded(ctx, barX, y, barW * (mapPercent(run) / 100), 14, 7);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fill();
  text(ctx, `MAP ${mapPercent(run)}% FILLED`, PANEL_RECT.x + PANEL_RECT.width / 2, y + 28, 15, PALETTE.cyan, 'center', 900);
  y += 46;
  text(ctx, 'OBJECTIVE', barX, y, 13, PALETTE.muted);
  text(ctx, objectiveText(run), barX, y + 23, 17, PALETTE.goldSoft);
  y += 44;
  const pulseReady = run.pulseCooldown <= 0;
  drawButton(ctx, 'pulse', barX, y, 132, 48, '◉ PULSE', pulseReady ? 'P · reveal + compass' : `ready in ${run.pulseCooldown.toFixed(0)}s`, pulseReady);
  drawButton(ctx, 'chalk', barX + 144, y, 132, 48, '✕ CHALK', `C · ${run.chalkLeft} marks left`);
  y += 56;
  drawButton(ctx, 'restart', barX, y, 132, 42, '↺ RESTART', 'R · same maze');
  drawButton(ctx, 'next', barX + 144, y, 132, 42, 'NEW MAZE', 'N · fresh seed');
  y += 58;
  const legend = [
    [PALETTE.gold, 'EXIT portal (gold)'],
    [PALETTE.cyan, 'star shard — unlocks EXIT'],
    ['#ffb020', 'brass key → gilded gate'],
    [PALETTE.violet, 'wisp — catch = +8s, lose ♥'],
    [PALETTE.rose, 'you, with the lantern'],
  ];
  for (const [colour, label] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(barX + 8, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, label, barX + 24, y, 14.5, PALETTE.cream);
    y += 21;
  }
  text(ctx, 'WASD / arrows move · Shift dash', barX, PANEL_RECT.y + PANEL_RECT.height - 30, 13.5, PALETTE.muted);
  text(ctx, 'Click a corridor to walk there · M mute', barX, PANEL_RECT.y + PANEL_RECT.height - 11, 13.5, PALETTE.muted);
}

function drawMessage(ctx, world) {
  const run = world.run;
  if (!world.message || run.time > world.messageUntil) return;
  const width = Math.min(760, 34 + world.message.length * 8.6);
  const x = MAZE_RECT.x + (MAZE_RECT.width - width) / 2;
  const y = MAZE_RECT.y + MAZE_RECT.height - 46;
  rounded(ctx, x, y, width, 38, 19);
  ctx.fillStyle = 'rgba(11,16,38,0.88)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, world.message, x + width / 2, y + 20, 16.5, PALETTE.cream, 'center', 800);
}

function drawOverlay(ctx, world, now) {
  const run = world.run;
  if (world.screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(8,11,28,0.62)';
    ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height);
    const cx = MAZE_RECT.x + MAZE_RECT.width / 2;
    text(ctx, 'LANTERN ATLAS', cx, MAZE_RECT.y + 170, 64, PALETTE.goldSoft, 'center', 900);
    text(ctx, 'The map fills in as you walk. The EXIT is marked in gold.', cx, MAZE_RECT.y + 226, 21, PALETTE.cream, 'center');
    text(ctx, 'Gather every star shard to unseal the portal. Wisps cost time and hearts.', cx, MAZE_RECT.y + 258, 18, PALETTE.muted, 'center');
    const pulse = 1 + 0.04 * Math.sin(now * 4);
    rounded(ctx, cx - 150 * pulse, MAZE_RECT.y + 300, 300 * pulse, 58, 29);
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
    text(ctx, '▶  START EXPLORING', cx, MAZE_RECT.y + 330, 22, '#3a2703', 'center', 900);
    buttons.push({ id: 'start', x: cx - 150, y: MAZE_RECT.y + 300, width: 300, height: 58 });
    text(ctx, 'WASD / arrows · Shift dash · P pulse · C chalk · click to walk', cx, MAZE_RECT.y + 396, 16, PALETTE.muted, 'center');
  }
  if (world.screen === SCREEN_COMPLETE || world.screen === SCREEN_OVER) {
    const complete = world.screen === SCREEN_COMPLETE;
    ctx.fillStyle = 'rgba(8,11,28,0.58)';
    ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height);
    const cx = MAZE_RECT.x + MAZE_RECT.width / 2;
    const card = { x: cx - 300, y: MAZE_RECT.y + 104, width: 600, height: 412 };
    panel(ctx, card, '#141d47');
    text(ctx, complete ? '★ EXIT REACHED ★' : 'THE LANTERN WENT OUT', cx, card.y + 56, 40, complete ? PALETTE.goldSoft : PALETTE.rose, 'center', 900);
    text(ctx, complete ? `Level ${world.level} · ${run.spec.name} complete` : 'The wisps took your last heart.', cx, card.y + 96, 18, PALETTE.muted, 'center');
    const rows = [
      ['TIME', formatTime(run.time)],
      ['STEPS', `${run.steps}  (par ${run.parSteps})`],
      ['MAP FILLED', `${mapPercent(run)}%`],
      ['SHARDS', `${run.shards.length - shardsLeft(run)}/${run.shards.length}`],
      ['LEVEL SCORE', String(run.levelScore)],
      ['TOTAL SCORE', String(world.score)],
    ];
    rows.forEach(([label, value], index) => {
      const y = card.y + 136 + index * 32;
      text(ctx, label, cx - 190, y, 16, PALETTE.muted);
      text(ctx, value, cx + 190, y, 20, PALETTE.cream, 'right', 900);
    });
    rounded(ctx, cx - 170, card.y + 340, 340, 52, 26);
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
    text(ctx, complete ? `▶  LEVEL ${world.level + 1} — BIGGER MAZE` : '▶  TRY THIS MAZE AGAIN', cx, card.y + 367, 19, '#3a2703', 'center', 900);
    buttons.push({ id: complete ? 'advance' : 'retry', x: cx - 170, y: card.y + 340, width: 340, height: 52 });
  }
}

export function drawGame(ctx, world, now) {
  buttons.length = 0;
  drawBackground(ctx, now);
  const run = world.run;
  panel(ctx, MAZE_RECT, '#10173a');
  const geo = tileGeometry(run);
  ctx.save();
  rounded(ctx, MAZE_RECT.x + 6, MAZE_RECT.y + 6, MAZE_RECT.width - 12, MAZE_RECT.height - 12, 14);
  ctx.clip();
  drawFloorAndFog(ctx, world, geo, now);
  drawWalls(ctx, world, geo);
  drawPickups(ctx, world, geo, now);
  drawExit(ctx, world, geo, now);
  drawWisps(ctx, world, geo, now);
  drawPlayer(ctx, world, geo, now);
  ctx.restore();
  drawHud(ctx, world);
  drawPanel(ctx, world);
  drawMessage(ctx, world);
  drawOverlay(ctx, world, now);
}
