// The miner: a small body that walks, jumps and falls through the island's cells. Movement is tried
// in short slices per axis so a fast fall never tunnels through a floor.
import { PLAYER } from './config.js';

const SLICE = 0.18;

/** True when the body's box overlaps any solid cell. */
export function boxBlocked(world, x, y, w, h) {
  const x0 = Math.floor(x);
  const x1 = Math.floor(x + w - 1e-6);
  const y0 = Math.floor(y);
  const y1 = Math.floor(y + h - 1e-6);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (world.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    w: PLAYER.width,
    h: PLAYER.height,
    onGround: false,
    facing: 1,
    stride: 0,
  };
}

/** Places the miner with its feet on the first solid cell at column x. */
export function dropOntoSurface(world, x) {
  const top = world.surfaceAt(x);
  return createPlayer(x - PLAYER.width / 2, top - PLAYER.height);
}

function moveAxis(player, world, axis, delta) {
  let left = Math.abs(delta);
  const sign = Math.sign(delta);
  let hit = false;
  while (left > 1e-6) {
    const step = Math.min(SLICE, left);
    const nx = axis === 'x' ? player.x + sign * step : player.x;
    const ny = axis === 'y' ? player.y + sign * step : player.y;
    if (boxBlocked(world, nx, ny, player.w, player.h)) {
      hit = true;
      break;
    }
    player.x = nx;
    player.y = ny;
    left -= step;
  }
  return hit;
}

/** One step of the miner's motion: walk, jump, gravity, and the ground it lands on. */
export function updatePlayer(player, world, controls, dt) {
  const dir = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
  player.vx = dir * PLAYER.speed;
  if (dir !== 0) {
    player.facing = dir;
    player.stride += dt * 9;
  }

  if (controls.jump && player.onGround) {
    player.vy = -PLAYER.jump;
    player.onGround = false;
  }

  player.vy = Math.min(22, player.vy + PLAYER.gravity * dt);

  const hitWall = moveAxis(player, world, 'x', player.vx * dt);
  if (hitWall) player.vx = 0;
  const falling = player.vy > 0;
  const hitFloor = moveAxis(player, world, 'y', player.vy * dt);
  player.onGround = hitFloor && falling && player.vy > 0;
  if (hitFloor) player.vy = 0;
  // Walking off a ledge must cost the jump at once: probe just under the feet rather than trusting
  // the previous frame's contact.
  if (player.onGround && !boxBlocked(world, player.x, player.y + 0.06, player.w, player.h)) {
    player.onGround = false;
  }

  // The sea's edge of the world: nothing stands on open water, so the miner is held above it.
  if (player.y + player.h > world.height) {
    player.y = world.height - player.h;
    player.vy = 0;
    player.onGround = true;
  }
  if (player.x < 0) player.x = 0;
  if (player.x + player.w > world.width) player.x = world.width - player.w;
}
