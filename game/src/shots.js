// The four scenes behind ?shot=start|play|end|fall: each starts the real world from the seed, then
// plays the rules forward with the game's own dig and build calls and stops on the frame worth
// keeping. Same seed, same scene, every time.
import {
  AIR, BEACON_HEIGHT, BEACON_X, BLOCKS, DIRT, GRASS, MODE_LOST, MODE_PLAY, MODE_TITLE, MODE_WON,
  ORE, SAND, SHARDS_NEEDED, STONE, SUNSHARD, WOOD, WORLD, cellCenter,
} from './config.js';
import { scoreOf } from './game.js';

/** Remove a cell anywhere (the staging pass is not the miner, so it is not held to arm's reach). */
function carve(game, x, y) {
  const type = game.world.dig(x, y);
  if (type === AIR) return false;
  game.run.mined += 1;
  game.run.inv[type] = (game.run.inv[type] ?? 0) + 1;
  return true;
}

/** Set beacon stones in the next open slots, as a right-click there would. */
function raiseBeacon(game, count) {
  const run = game.run;
  run.inv[STONE] = Math.max(run.inv[STONE] ?? 0, count);
  for (let i = 0; i < count; i += 1) {
    const row = game.world.nextBeaconRow();
    if (row < 0) break;
    if (!game.world.place(BEACON_X, row, STONE)) break;
    run.inv[STONE] -= 1;
    run.placed += 1;
  }
  run.beacon = game.world.beaconHeight();
}

/** Stand the miner with its feet resting on top of `groundRow` (not inside it). */
function standOn(game, tx, groundRow) {
  const p = game.player;
  p.x = tx + (1 - p.w) / 2;
  p.y = groundRow - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
}

/** The cargo panel as a run of this much digging would have filled it. */
function setCargo(game, counts) {
  const run = game.run;
  run.inv.fill(0);
  for (const [type, n] of Object.entries(counts)) run.inv[Number(type)] = n;
}

function setMessages(game, lines) {
  game.run.messages = lines.slice(-3);
}

function centreOf(tx, ty) {
  const point = cellCenter(tx, ty);
  return { ...point, inside: true };
}

function startScene(game) {
  const run = game.run;
  run.mode = MODE_TITLE;
  run.time = 0;
  run.beacon = 0;
  run.score = 0;
  worldSea(game, 0, 0);
  setMessages(game, [
    'SINKSTONE — every block you take sinks the island.',
    'Dig out 6 sunshards, raise the beacon to 12.',
  ]);
  const p = game.player;
  return { mouse: centreOf(Math.floor(p.x + 3), Math.floor(p.y) - 1), t: 1.2 };
}

/** Stage the ledger: net mined blocks, and where the sea stands for them. */
function worldSea(game, mined, placed) {
  const world = game.world;
  world.mined = mined;
  world.placed = placed;
  world.refreshSea();
  game.run.mined = mined;
  game.run.placed = placed;
}

function playScene(game) {
  const run = game.run;
  const world = game.world;
  run.mode = MODE_PLAY;

  // The shallowest sunshard on the island's left half is the seam this shot is aimed at.
  let shard = null;
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 4; x < WORLD.center; x += 1) {
      if (world.get(x, y) !== SUNSHARD) continue;
      if (!shard || y < shard[1] || (y === shard[1] && x > shard[0])) shard = [x, y];
    }
  }
  if (!shard) shard = [WORLD.center - 4, 20];

  // A two-wide shaft straight down to the seam's shoulder, leaving the sunshard itself in the wall,
  // then a small gallery off the bottom so the pocket reads as worked ground.
  const sx = shard[0];
  const sy = shard[1];
  for (let x = sx - 2; x <= sx - 1; x += 1) {
    for (let y = world.surfaceAt(x) - 1; y <= sy; y += 1) carve(game, x, y);
  }
  for (let x = sx - 4; x <= sx - 3; x += 1) {
    carve(game, x, sy - 1);
    carve(game, x, sy);
  }
  carve(game, sx - 3, sy - 3);
  carve(game, sx - 4, sy - 3);

  raiseBeacon(game, 6);
  // A stone ledge set back into the shaft: the miner keeps the seam in reach while the water below
  // rises, which is the habit the twist asks for.
  const ledgeRow = sy - 2;
  game.world.place(sx - 2, ledgeRow, STONE);
  run.placed += 1;
  run.shards = 2;
  run.slot = 2;
  run.time = 107;

  // One ledger for the whole shot: 24 blocks leaving the island, 7 set back (6 beacon stones and the
  // ledge), and the sea standing at 16.6m, two rows above the footing and just under the ledge.
  worldSea(game, 24, 7);
  setCargo(game, { [GRASS]: 3, [DIRT]: 6, [STONE]: 11, [SAND]: 2, [WOOD]: 1, [ORE]: 1, [SUNSHARD]: 2 });
  run.score = scoreOf(run);

  standOn(game, sx - 2, ledgeRow);
  game.burst(sx, sy, BLOCKS[SUNSHARD].top, 18, 95, { alt: BLOCKS[SUNSHARD].color, drive: true });
  game.burst(sx - 1, sy, BLOCKS[STONE].color, 8, 55, { alt: BLOCKS[STONE].top, drive: true });
  // The frame the shot keeps is the one just after a shard came out and a whole row of tide was paid
  // for it: the pickup's light is still burning, the crest is throwing water, the ground is juddering.
  const seam = cellCenter(sx, sy);
  run.shardPulse = { x: seam.x, y: seam.y, life: 0.82 };
  run.shake = 1;
  run.sinkLevel = world.sunkLevels();
  game.spawnSpray(sx);
  setMessages(game, [
    `Tide level ${world.sunkLevels()} — a row of air gone above the footing.`,
    `Sunshard seam ahead — ${run.shards}/${SHARDS_NEEDED} carried, tide at ${world.seaLine.toFixed(1)}m.`,
    'Beacon stone 6/12 set — the island rises a step.',
  ]);
  run.score = scoreOf(run);
  return { mouse: centreOf(sx, sy), t: 4.4 };
}

function endScene(game) {
  const run = game.run;
  const world = game.world;
  run.mode = MODE_PLAY;
  raiseBeacon(game, BEACON_HEIGHT);
  run.shards = SHARDS_NEEDED;
  run.slot = 2;
  run.time = 138;

  // 32 blocks out, 12 beacon stones back: the sea stands at 16.0m, three rows clear of the footing,
  // so the win frame shows a lit tower on an island that still has sky over its crown.
  worldSea(game, 32, BEACON_HEIGHT);
  setCargo(game, { [GRASS]: 2, [DIRT]: 4, [STONE]: 4, [SAND]: 1, [WOOD]: 1, [ORE]: 2, [SUNSHARD]: 6 });

  // Stand clear of the win card (it covers the island's left half) so the miner still reads.
  standOn(game, BEACON_X + 4, world.surfaceAt(BEACON_X + 4));
  game.burst(BEACON_X, world.crownAt(BEACON_X) - BEACON_HEIGHT, '#ffe6a3', 22, 80);
  run.beacon = BEACON_HEIGHT;
  run.mode = MODE_WON;
  run.resultReason = 'Beacon lit at full height';
  run.score = scoreOf(run);
  setMessages(game, [
    'Beacon stone 12/12 set — the island rises a step.',
    'Sunshard 6/6 carried in from the deep seams.',
    'The beacon burns — the island is charted at last.',
  ]);
  return { mouse: centreOf(BEACON_X - 2, world.crownAt(BEACON_X) - 8), t: 2.2 };
}

function fallScene(game) {
  const run = game.run;
  const world = game.world;
  run.mode = MODE_PLAY;
  raiseBeacon(game, 5);
  run.shards = 2;
  run.slot = 2;
  run.time = 171;

  // 64 blocks gone and 6 set back puts the sea 11.6 rows higher; the staged line is pinned to 6.6m,
  // over the crown and over all five stones of the half-built tower.
  worldSea(game, 64, 6);
  world.seaLine = Math.min(world.seaLine, world.crownAt(BEACON_X) - 6.4);
  setCargo(game, { [GRASS]: 5, [DIRT]: 13, [STONE]: 24, [SAND]: 5, [WOOD]: 3, [ORE]: 6, [SUNSHARD]: 2 });

  standOn(game, 16, world.surfaceAt(16));
  // Drowned, and still settling: water off the crest and the island's last judder,
  // so the loss frame shows the tide taking the ground rather than only a card about it.
  game.spawnSpray(BEACON_X - 2);
  run.shake = 0.8;
  run.sinkLevel = world.sunkLevels();
  run.mode = MODE_LOST;
  run.resultReason = 'The sea covered the beacon footing';
  run.score = scoreOf(run);
  setMessages(game, [
    'Mined Ironsand — the sea climbs 0.2m.',
    'The beacon footing is under water.',
    'The island sank — press R to sail again.',
  ]);
  return { mouse: centreOf(16, 17), t: 3.1 };
}

export function stageShot(name, game) {
  game.reset();
  if (name === 'play') return playScene(game);
  if (name === 'end') return endScene(game);
  if (name === 'fall') return fallScene(game);
  return startScene(game);
}
