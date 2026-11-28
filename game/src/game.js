// The rules of SINKSTONE, in one place: what the island is made of, what mining and placing cost the
// island's freeboard, how the beacon grows, and when the run is won or lost. Rendering and input live
// in their own modules; this one owns the numbers.
import {
  AIR, BEACON_HEIGHT, BEACON_REACH, BEDROCK, BLOCKS, HOTBAR, MODE_LOST, MODE_PLAY, MODE_TITLE,
  MODE_WON, REACH, SHARDS_NEEDED, SUNSHARD, TILE, WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { createPlayer, dropOntoSurface, updatePlayer } from './player.js';
import { createWorld } from './world.js';

const SPAWN_X = 16;
const MAX_MESSAGES = 3;

/** Score is a live read of the run: shards and tower height first, time and tidiness after. */
export function scoreOf(run) {
  const speed = Math.max(0, 900 - Math.floor(run.time) * 5);
  return run.shards * 1200 + run.beacon * 150 + run.placed * 8 - run.mined * 3 + speed;
}

export function createGame(seed) {
  const game = {
    seed,
    world: null,
    player: null,
    run: null,
    reset,
    step,
    digAt,
    placeAt,
    message,
    burst,
    drainsSea,
  };

  function reset() {
    const rng = createRandom(seed);
    const world = createWorld(rng);
    const player = dropOntoSurface(world, SPAWN_X);
    game.world = world;
    game.player = player;
    game.run = {
      mode: MODE_TITLE,
      time: 0,
      shards: 0,
      beacon: 0,
      mined: 0,
      placed: 0,
      score: 0,
      slot: 0,
      inv: new Array(BLOCKS.length).fill(0),
      messages: [],
      particles: [],
      sounds: [],
      hover: null,
      seaFlash: 0,
      beamGlow: 0,
      resultReason: '',
    };
    game.message('SINKSTONE — every block you take sinks the island.');
    game.message('Dig out 6 sunshards, raise the beacon to 12.');
  }

  function message(text) {
    const run = game.run;
    run.messages.push(text);
    while (run.messages.length > MAX_MESSAGES) run.messages.shift();
  }

  function sound(kind) {
    game.run.sounds.push(kind);
  }

  /** A handful of square chips thrown from a cell, in screen pixels. */
  function burst(tx, ty, color, count = 9, power = 70) {
    const ox = WORLD.originX + (tx + 0.5) * TILE;
    const oy = WORLD.originY + (ty + 0.5) * TILE;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.9);
      game.run.particles.push({
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.35 + Math.random() * 0.5,
        max: 0.85,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  /** A plain count per block kind, held by the run so a restart starts empty-handed. */
  function carry(type) {
    return game.run.inv[type] ?? 0;
  }
  function give(type, n) {
    const run = game.run;
    run.inv[type] = Math.max(0, carry(type) + n);
    // A miner who has just picked up a kind of block they were not holding gets it in hand.
    if (n > 0 && carry(HOTBAR[run.slot]) === 0) {
      const index = HOTBAR.indexOf(type);
      if (index >= 0) run.slot = index;
    }
  }

  function distanceToCell(tx, ty) {
    const p = game.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const dx = tx + 0.5 - cx;
    const dy = ty + 0.5 - cy;
    return Math.hypot(dx, dy);
  }

  function drainedBy(net) {
    const blocks = Math.abs(net);
    if (blocks < 1) return '0m';
    return `${blocks}m`;
  }

  /** Dig one cell. Mining is the cost: it takes a block and gives the sea a step up. */
  function digAt(tx, ty) {
    const run = game.run;
    if (run.mode !== MODE_PLAY) return false;
    if (!game.world.inBounds(tx, ty)) return false;
    if (distanceToCell(tx, ty) > REACH) {
      game.message('Too far — step closer to that seam.');
      return false;
    }
    const seaBefore = game.world.seaLine;
    const type = game.world.dig(tx, ty);
    if (type === AIR) {
      if (game.world.get(tx, ty) === BEDROCK) game.message('Anchorstone holds the island together.');
      return false;
    }
    const meta = BLOCKS[type];
    give(type, 1);
    run.mined += 1;
    if (type === SUNSHARD) {
      const before = run.shards;
      run.shards = Math.min(SHARDS_NEEDED, run.shards + 1);
      if (before >= SHARDS_NEEDED) game.message('A spare sunshard — the beacon already has all six.');
      else game.message(`Sunshard recovered ${run.shards}/${SHARDS_NEEDED} — the sea takes ${drainedBy(run.mined - run.placed)} back.`);
      sound('shard');
      burst(tx, ty, '#ffe08a', 18, 110);
    } else {
      game.message(`Mined ${meta.name} — the sea climbs.`);
      sound('mine');
      burst(tx, ty, meta.color, 8, 70);
    }
    run.seaFlash = 1;
    // A low swell every half row of rise, so the island's cost is heard and not only read.
    if (Math.floor(seaBefore * 2) !== Math.floor(game.world.seaLine * 2)) sound('sea');
    run.beacon = game.world.beaconHeight();
    run.score = scoreOf(run);
    checkEnd();
    return true;
  }

  function overlapsPlayer(tx, ty) {
    const p = game.player;
    return p.x < tx + 1 && p.x + p.w > tx && p.y < ty + 1 && p.y + p.h > ty;
  }

  /** Place the selected hotbar block. Every placed block lifts the island a step. */
  function placeAt(tx, ty) {
    const run = game.run;
    if (run.mode !== MODE_PLAY) return false;
    if (!game.world.inBounds(tx, ty)) return false;
    if (game.world.get(tx, ty) !== AIR) {
      if (game.world.isBeaconSlot(tx, ty)) game.message('That beacon slot already holds a stone.');
      return false;
    }
    const onBeacon = game.world.isBeaconSlot(tx, ty);
    // The tower is climbed by its rope, not by the pick: its next slot can be set from the crown.
    if (distanceToCell(tx, ty) > (onBeacon ? BEACON_REACH : REACH)) {
      game.message(onBeacon ? 'The beacon rope cannot reach that high yet.' : 'Too far to set a block there.');
      return false;
    }
    if (overlapsPlayer(tx, ty)) {
      game.message('You are standing there.');
      return false;
    }
    const type = HOTBAR[run.slot];
    if (carry(type) <= 0) {
      game.message(`No ${BLOCKS[type].name} to place — mine some first.`);
      return false;
    }
    if (!game.world.place(tx, ty, type)) return false;
    give(type, -1);
    run.placed += 1;
    run.beacon = game.world.beaconHeight();
    burst(tx, ty, BLOCKS[type].top, 5, 40);
    sound('place');
    if (onBeacon) {
      game.message(`Beacon stone ${run.beacon}/${BEACON_HEIGHT} set — the island rises a step.`);
      if (run.beacon === BEACON_HEIGHT) game.message('The beacon is complete — light it with the shards.');
    } else {
      game.message(`Placed ${BLOCKS[type].name} — the island rises a step.`);
    }
    run.score = scoreOf(run);
    checkEnd();
    return true;
  }

  function checkEnd() {
    const run = game.run;
    const world = game.world;
    if (run.shards >= SHARDS_NEEDED && run.beacon >= BEACON_HEIGHT) {
      run.mode = MODE_WON;
      run.resultReason = 'Beacon lit at full height';
      run.score = scoreOf(run);
      sound('win');
      game.message('The beacon burns — the island is charted at last.');
      return;
    }
    if (world.seaLine <= world.beaconBase() + 0.4) {
      run.mode = MODE_LOST;
      run.resultReason = 'The sea covered the beacon footing';
      game.message('The sea is over the beacon footing — the island is lost.');
      sound('lose');
      return;
    }
    // The shaft is safe however deep it goes; stepping off the shelf into open water is not.
    if (game.player.y + game.player.h >= world.height - 0.15) {
      run.mode = MODE_LOST;
      run.resultReason = 'Washed off the shelf into open sea';
      sound('lose');
    }
  }

  function drainsSea() {
    return game.world.mined - game.world.placed;
  }

  function step(dt, controls) {
    const run = game.run;
    const world = game.world;
    run.beamGlow = Math.max(0, run.beamGlow - dt * 1.4);
    run.seaFlash = Math.max(0, run.seaFlash - dt * 1.6);
    for (let i = run.particles.length - 1; i >= 0; i -= 1) {
      const p = run.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        run.particles.splice(i, 1);
        continue;
      }
      p.vy += 220 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
    }
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    updatePlayer(game.player, world, controls, dt);
    world.update(dt);
    if (controls.slot >= 0) run.slot = controls.slot;
    run.beacon = world.beaconHeight();
    run.score = scoreOf(run);
    checkEnd();
  }

  reset();
  return game;
}
