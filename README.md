# Lantern Atlas (make.fun best-maze-game-20261212-1200)

[![make.fun best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/naotengwang147-star/lantern-atlas-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/naotengwang147-star/lantern-atlas-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

The maze map that fills as you explore. Carry a lantern through a fogged
parchment maze: every corridor you walk is inked onto the atlas map on the
right, the golden EXIT is marked from the first step, and the run is timed
and step-counted in the HUD.

## How it plays

- **Explore and fill the map** — fog hides the maze; explored corridors stay
  inked on both the maze and the atlas minimap, with a live MAP % FILLED bar.
- **Star shards unseal the EXIT** — gather every cyan shard, then run for the
  gold portal. The portal shows its lock until the last shard is in hand.
- **A gilded gate and a brass key** (level 2+) bar the direct route; the key
  hides in a branch you must detour into.
- **Wisps patrol** the corridors: a catch costs a heart, adds 8 seconds and
  sends you back to the last lit torch. Three hearts, then the lantern dies.
- **Tools change the route** — lantern pulse (P) reveals the dark and points a
  compass at your objective, chalk (C) marks dead ends on the atlas, dash
  (Shift) burns stamina, and clicking a corridor pathfinds there.
- **Levels grow** — bigger mazes, more shards, more wisps, shorter sight.
  Score rewards shards, map coverage, few steps and a fast clock.

Controls: WASD / arrow keys move, Shift dashes, P pulses, C chalks,
R restarts, N deals a fresh maze, M mutes, mouse click walks.

## Run

Static files, no build step, no network: serve `game/` with any static
server (or `node serve.ts`) and open `game/index.html` in desktop Chrome.

Hand-in (Node 22.18+, standard library only):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` via the vendored `vendor/makefun-game.ts`.

MIT licensed.
