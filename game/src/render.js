// The picture: dusk sky, drifting clouds, the sea, the island sliced open so its strata and seams show,
// the beacon climbing out of the crown, the lamp-lit miner, chips of dug rock, and the hover cursor.
// The HUD is drawn over it from hud.js. Nothing here changes the rules.
import {
  AIR, BEACON_HEIGHT, BEACON_X, BLOCKS, DIRT, GRASS, MODE_PLAY, SHAKE, STONE, TILE, VIEW, WORLD,
  cellAt,
} from './config.js';
import { drawHud } from './hud.js';

const X0 = WORLD.originX;
const Y0 = WORLD.originY;
const W = WORLD.width * TILE;
const H = WORLD.height * TILE;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

const shadeCache = new Map();
/** A hex colour moved toward black (negative) or white (positive) by `amount` (0..1). */
function shade(hex, amount) {
  const key = `${hex}|${amount.toFixed(2)}`;
  if (shadeCache.has(key)) return shadeCache.get(key);
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount))));
  const out = `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
  shadeCache.set(key, out);
  return out;
}

function hash01(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const seaY = (world) => Y0 + world.seaLine * TILE;

function drawSky(ctx, world, t) {
  const sky = ctx.createLinearGradient(0, Y0 - 90, 0, seaY(world));
  sky.addColorStop(0, '#0b1a2c');
  sky.addColorStop(0.45, '#1d3a54');
  sky.addColorStop(0.78, '#3f6472');
  sky.addColorStop(1, '#c9885e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // The sun sits low over the island's left shoulder, with slow rays.
  const sx = X0 + W * 0.22;
  const sy = Y0 + 66;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
  glow.addColorStop(0, 'rgba(255, 214, 150, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 168, 110, 0.16)');
  glow.addColorStop(1, 'rgba(255, 150, 100, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.03);
  ctx.fillStyle = 'rgba(255, 220, 170, 0.055)';
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate((Math.PI * 2) / 8);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(210, 4);
    ctx.lineTo(210, 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const disc = ctx.createRadialGradient(sx - 6, sy - 6, 2, sx, sy, 34);
  disc.addColorStop(0, '#fff2cf');
  disc.addColorStop(0.6, '#ffcf8f');
  disc.addColorStop(1, '#e39a63');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sx, sy, 31, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, t) {
  const span = W + 520;
  for (let i = 0; i < 7; i += 1) {
    const seed = hash01(i, 3, 11);
    const speed = 5 + seed * 9;
    const x = X0 - 160 + ((seed * span + t * speed) % span);
    const y = Y0 - 40 + hash01(i, 7, 5) * 250;
    const scale = 0.7 + hash01(i, 9, 2) * 0.8;
    ctx.fillStyle = `rgba(226, 236, 244, ${0.07 + hash01(i, 2, 8) * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 58 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * scale, y - 8 * scale, 40 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 44 * scale, y + 3 * scale, 34 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function waveAt(x, t) {
  return Math.sin(x * 0.028 + t * 1.6) * 2.4 + Math.sin(x * 0.061 - t * 2.3) * 1.4 + Math.sin(x * 0.011 + t * 0.7) * 2.6;
}

function drawSea(ctx, world, t, flash = 0) {
  const line = seaY(world);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(X0, line + waveAt(X0, t));
  for (let x = X0; x <= X0 + W; x += 12) ctx.lineTo(x, line + waveAt(x, t));
  ctx.lineTo(X0 + W, Y0 + H);
  ctx.lineTo(X0, Y0 + H);
  ctx.closePath();
  const water = ctx.createLinearGradient(0, line - 10, 0, Y0 + H);
  water.addColorStop(0, 'rgba(52, 150, 158, 0.92)');
  water.addColorStop(0.28, 'rgba(20, 92, 108, 0.94)');
  water.addColorStop(1, 'rgba(6, 34, 46, 0.98)');
  ctx.fillStyle = water;
  ctx.fill();

  // Wave crest highlight and a second, slower swell under it.
  ctx.strokeStyle = 'rgba(190, 245, 240, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = X0; x <= X0 + W; x += 8) {
    const y = line + waveAt(x, t);
    if (x === X0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(156, 232, 228, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = X0; x <= X0 + W; x += 10) {
    const y = line + 10 + waveAt(x + 60, t) * 1.5;
    if (x === X0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // A fresh dig sends a bright ring along the waterline, so the cost is seen and not only read.
  if (flash > 0.01) {
    ctx.strokeStyle = `rgba(190, 255, 248, ${flash * 0.75})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = X0; x <= X0 + W; x += 8) {
      const y = line + waveAt(x, t) - flash * 6;
      if (x === X0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Foam dashes riding the crest.
  for (let i = 0; i < 46; i += 1) {
    const fx = X0 + ((i * 97 + t * 18) % W);
    const fy = line + waveAt(fx, t) + hash01(i, 4, 3) * 6;
    ctx.fillStyle = `rgba(220, 250, 246, ${0.15 + hash01(i, 5, 1) * 0.35})`;
    ctx.fillRect(fx, fy, 5 + hash01(i, 6, 2) * 7, 1.6);
  }
  ctx.restore();
}

function drawBlock(ctx, type, px, py, x, y, submerged, depth = 0) {
  const meta = BLOCKS[type];
  const v = hash01(x, y, 1);
  // Deeper ground is a shade cooler and darker than the crown, so the slice reads as one mass with
  // a top and a bottom rather than a single repeated tile.
  const band = type === GRASS ? 0 : depth > 6 ? -0.07 : depth > 3 ? -0.035 : 0.02;
  ctx.fillStyle = shade(meta.color, (v - 0.5) * 0.16 + band);
  ctx.fillRect(px, py, TILE, TILE);

  if (type === 1) {
    ctx.fillStyle = shade(meta.top, (v - 0.5) * 0.1);
    ctx.fillRect(px, py, TILE, 7);
  } else if (type === 2) {
    ctx.fillStyle = shade(meta.top, -0.05);
    ctx.fillRect(px, py, TILE, 3);
  } else if (type === 3) {
    ctx.fillStyle = shade(meta.color, 0.07);
    ctx.fillRect(px + 2, py + 2, TILE * 0.4, TILE * 0.22);
    ctx.fillStyle = shade(meta.color, -0.16);
    ctx.fillRect(px + TILE * 0.5, py + TILE * 0.55, TILE * 0.3, TILE * 0.26);
    // Two flecks of grit in the basalt, placed by cell so they never crawl between frames.
    ctx.fillStyle = shade(meta.color, -0.24);
    ctx.fillRect(px + 3 + hash01(x, y, 41) * (TILE - 7), py + 4 + hash01(x, y, 42) * (TILE - 8), 2, 2);
    ctx.fillRect(px + 3 + hash01(x, y, 43) * (TILE - 7), py + 4 + hash01(x, y, 44) * (TILE - 8), 2, 2);
  } else if (type === 4) {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = shade(meta.top, -0.06 - hash01(x + i, y, 4) * 0.1);
      ctx.fillRect(px + hash01(x, y + i, 6) * (TILE - 4), py + hash01(x + i, y, 9) * (TILE - 3), 2, 2);
    }
  } else if (type === 5) {
    ctx.fillStyle = shade(meta.color, -0.2);
    ctx.fillRect(px + TILE * 0.18, py, TILE * 0.12, TILE);
    ctx.fillStyle = shade(meta.top, -0.05);
    ctx.fillRect(px + TILE * 0.62, py + 3, TILE * 0.1, TILE - 6);
  } else if (type === 6) {
    ctx.fillStyle = '#3d4b58';
    for (let i = 0; i < 3; i += 1) {
      const cx = px + 4 + hash01(x, y + i, 12) * (TILE - 9);
      const cy = py + 4 + hash01(x + i, y, 13) * (TILE - 9);
      ctx.fillRect(cx, cy, 4, 4);
    }
    ctx.fillStyle = 'rgba(160, 200, 214, 0.55)';
    ctx.fillRect(px + 6, py + 6, 3, 2);
  } else if (type === 7) {
    ctx.fillStyle = '#8a5a1d';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = meta.top;
    ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(px + 9, py + 8, 3, 3);
    ctx.fillRect(px + 13, py + 13, 2, 2);
  } else if (type === 8) {
    ctx.fillStyle = shade(meta.color, -0.25);
    ctx.fillRect(px, py + TILE - 4, TILE, 4);
  }

  // A lit rim where the cell meets the sky, a shadowed rim where it meets nothing below.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

  if (submerged) {
    // A light tint here; the water veil over the whole island does the rest of the drowning.
    ctx.fillStyle = 'rgba(10, 58, 76, 0.3)';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(90, 190, 190, 0.12)';
    ctx.fillRect(px, py + 6 + ((x * 7 + y * 3) % 10), TILE, 2);
  }
}

/** Grass on the crown: a few blades off the top edge, bending the same way on every repaint. */
function drawTufts(ctx, px, py, x, y) {
  const blades = 3 + Math.round(hash01(x, y, 21) * 3);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < blades; i += 1) {
    const height = 3 + hash01(x + i, y, 22) * 8;
    const bx = px + 2 + ((i + 0.5) / blades) * (TILE - 4) + (hash01(x, y + i, 23) - 0.5) * 3;
    const lean = (i % 2 === 0 ? 1 : -1) * (2 + hash01(x + i, y, 24) * 2.4);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(128, 208, 152, 0.85)' : 'rgba(86, 164, 122, 0.85)';
    ctx.beginPath();
    ctx.moveTo(bx, py + 1);
    ctx.quadraticCurveTo(bx + lean * 0.6, py - height * 0.6, bx + lean, py - height);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

/** Roots off the underside of the moss, so the crown's soil hangs together instead of floating. */
function drawRoots(ctx, px, py, x, y) {
  const roots = 2 + Math.round(hash01(x, y, 31) * 2);
  ctx.strokeStyle = 'rgba(48, 29, 19, 0.72)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < roots; i += 1) {
    const bx = px + 4 + hash01(x + i, y, 32) * (TILE - 8);
    const len = 8 + hash01(x, y + i, 33) * 10;
    ctx.beginPath();
    ctx.moveTo(bx, py + 1);
    ctx.quadraticCurveTo(bx + (hash01(x, y, 34) - 0.5) * 4, py + len * 0.6, bx + (hash01(x + i, y, 35) - 0.5) * 7, py + len);
    ctx.stroke();
  }
}

function drawIsland(ctx, world, t) {
  const crown = world.crownAt(WORLD.center);
  for (let y = 0; y < WORLD.height; y += 1) {
    for (let x = 0; x < WORLD.width; x += 1) {
      const type = world.get(x, y);
      if (type === AIR) continue;
      const px = X0 + x * TILE;
      const py = Y0 + y * TILE;
      const depth = y - crown;
      drawBlock(ctx, type, px, py, x, y, y + 0.5 > world.seaLine, depth);
      // Deep strata sit in their own shadow, and the deepest rock goes cold and blue.
      if (depth > 0) {
        ctx.fillStyle = `rgba(4, 12, 18, ${Math.min(0.28, depth * 0.014)})`;
        ctx.fillRect(px, py, TILE, TILE);
        if (depth > 5) {
          ctx.fillStyle = `rgba(24, 58, 78, ${Math.min(0.16, (depth - 5) * 0.022)})`;
          ctx.fillRect(px, py, TILE, TILE);
        }
      }
      // A hairline stratum every third row, continuous across the slice.
      if (y % 3 === 0 && (type === STONE || type === DIRT)) {
        ctx.fillStyle = 'rgba(8, 20, 28, 0.16)';
        ctx.fillRect(px, py, TILE, 1);
      }
      // Rim light where a column meets open air, and a shadow on the far side of it.
      if (world.get(x - 1, y) === AIR) {
        ctx.fillStyle = 'rgba(255, 236, 200, 0.13)';
        ctx.fillRect(px, py, 1.5, TILE);
      } else if (world.get(x + 1, y) === AIR) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
        ctx.fillRect(px + TILE - 1.5, py, 1.5, TILE);
      }
      if (type === GRASS && world.get(x, y - 1) === AIR) drawTufts(ctx, px, py, x, y);
      if (type === DIRT && world.get(x, y - 1) === GRASS) drawRoots(ctx, px, py, x, y);
    }
  }

  // Wet sheen over everything below the waterline, and moving light bands.
  const line = seaY(world);
  ctx.save();
  ctx.beginPath();
  ctx.rect(X0, line, W, Y0 + H - line);
  ctx.clip();
  for (let i = 0; i < 14; i += 1) {
    const bx = X0 + ((i * 83 + t * 14) % W);
    const by = line + 18 + i * 9;
    ctx.fillStyle = 'rgba(120, 226, 220, 0.07)';
    ctx.fillRect(bx, by, 40 + (i % 4) * 18, 2);
  }
  ctx.restore();
}

function drawBeacon(ctx, game, t) {
  const world = game.world;
  const run = game.run;
  const base = world.beaconBase();
  const bx = X0 + BEACON_X * TILE;
  const built = world.beaconHeight();
  const next = world.nextBeaconRow();

  // Guide line up the column, so the tower's target height is legible.
  ctx.strokeStyle = 'rgba(255, 207, 114, 0.2)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(bx + TILE / 2, Y0 + (base - BEACON_HEIGHT) * TILE);
  ctx.lineTo(bx + TILE / 2, Y0 + base * TILE);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < BEACON_HEIGHT; i += 1) {
    const y = base - 1 - i;
    const py = Y0 + y * TILE;
    const isBuilt = i < built;
    if (isBuilt) {
      // A dressed stone: solid body, lit left face, dark mortar line, gold inlay every third course.
      ctx.fillStyle = i % 2 === 0 ? '#93aab6' : '#84999f';
      ctx.fillRect(bx + 1, py, TILE - 2, TILE);
      ctx.fillStyle = 'rgba(232, 246, 246, 0.35)';
      ctx.fillRect(bx + 3, py + 2, 3, TILE - 4);
      ctx.fillStyle = 'rgba(20, 32, 40, 0.45)';
      ctx.fillRect(bx + 1, py + TILE - 2, TILE - 2, 2);
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(255, 207, 114, 0.8)';
        ctx.fillRect(bx + TILE / 2 - 2, py + TILE / 2 - 2, 4, 4);
      }
    } else {
      const nextSlot = game.world.isBeaconSlot(BEACON_X, y);
      if (nextSlot) {
        ctx.fillStyle = `rgba(255, 207, 114, ${0.1 + 0.07 * Math.sin(t * 5)})`;
        ctx.fillRect(bx + 2, py + 2, TILE - 4, TILE - 4);
      }
      ctx.strokeStyle = nextSlot ? `rgba(255, 207, 114, ${0.6 + 0.35 * Math.sin(t * 5)})` : 'rgba(200, 230, 230, 0.2)';
      // Corner ticks only: the unbuilt column hints at the target height without becoming a ladder.
      const c = 5;
      ctx.beginPath();
      for (const [ox, oy, sx2, sy2] of [[2, 2, 1, 1], [TILE - 2, 2, -1, 1], [2, TILE - 2, 1, -1], [TILE - 2, TILE - 2, -1, -1]]) {
        ctx.moveTo(bx + ox, py + oy + sy2 * c);
        ctx.lineTo(bx + ox, py + oy);
        ctx.lineTo(bx + ox + sx2 * c, py + oy);
      }
      ctx.stroke();
    }
  }

  // The ring stack: one collar per built level, brighter as the tower climbs.
  for (let i = 0; i < built; i += 1) {
    const y = Y0 + (base - i) * TILE;
    const alpha = 0.25 + (i / BEACON_HEIGHT) * 0.6;
    ctx.strokeStyle = `rgba(255, 207, 114, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 7, y - 2);
    ctx.lineTo(bx + TILE + 7, y - 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 235, 190, ${alpha})`;
    ctx.fillRect(bx + TILE + 3, y - 5, 4, 5);
  }
  ctx.lineWidth = 1;

  if (built >= BEACON_HEIGHT) {
    // The whole tower is hot, not only its head: a warm wash down the courses so a lit beacon reads
    // even where the head sits under the top panel.
    const top = Y0 + (base - BEACON_HEIGHT) * TILE;
    const wash = ctx.createLinearGradient(0, top, 0, Y0 + base * TILE);
    const heat = 0.7 + 0.3 * Math.sin(t * 3.2);
    wash.addColorStop(0, `rgba(255, 236, 170, ${0.4 * heat})`);
    wash.addColorStop(0.35, `rgba(255, 214, 130, ${0.17 * heat})`);
    wash.addColorStop(1, 'rgba(255, 200, 110, 0.05)');
    ctx.fillStyle = wash;
    ctx.fillRect(bx + 1, top, TILE - 2, BEACON_HEIGHT * TILE - 2);
    drawBeaconBeam(ctx, bx, top, t);
  } else if (run.mode === MODE_PLAY) {
    label(ctx, 'BEACON', bx + TILE / 2, Y0 + (base - BEACON_HEIGHT) * TILE - 8, 8, 'rgba(255, 207, 114, 0.7)');
  }
}

/**
 * The lit beacon: a wide soft shaft, a bright core that runs off the top of the sky, a crown flame at
 * the tower's head, slow turning rays and a ladder of sparks climbing the beam.
 */
function drawBeaconBeam(ctx, bx, topY, t) {
  const cx = bx + TILE / 2;
  const skyTop = Y0 - 220;
  const tall = Math.max(40, topY - skyTop);
  const pulse = 0.66 + 0.34 * Math.sin(t * 3.2);

  // Wide, soft shaft: the beam seen through the haze.
  const wide = ctx.createLinearGradient(0, topY, 0, skyTop);
  wide.addColorStop(0, `rgba(255, 224, 150, ${0.34 * pulse})`);
  wide.addColorStop(0.5, `rgba(255, 198, 106, ${0.13 * pulse})`);
  wide.addColorStop(1, 'rgba(255, 198, 106, 0)');
  ctx.fillStyle = wide;
  ctx.beginPath();
  ctx.moveTo(cx - TILE * 0.8, topY);
  ctx.lineTo(cx - TILE * 2.4, skyTop);
  ctx.lineTo(cx + TILE * 2.4, skyTop);
  ctx.lineTo(cx + TILE * 0.8, topY);
  ctx.closePath();
  ctx.fill();

  // The bright core, narrow enough to still read as a beam when the shot is shrunk.
  const core = ctx.createLinearGradient(0, topY, 0, skyTop);
  core.addColorStop(0, `rgba(255, 251, 228, ${0.92 * pulse})`);
  core.addColorStop(0.55, `rgba(255, 232, 168, ${0.4 * pulse})`);
  core.addColorStop(1, 'rgba(255, 232, 168, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(cx - 4, skyTop, 8, tall);

  // Rays over the crown, turning slowly.
  ctx.save();
  ctx.translate(cx, topY);
  ctx.rotate(t * 0.45);
  ctx.fillStyle = `rgba(255, 240, 190, ${0.13 * pulse})`;
  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(104, -8);
    ctx.lineTo(104, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Halo, then the flame itself.
  const halo = ctx.createRadialGradient(cx, topY, 3, cx, topY, 88);
  halo.addColorStop(0, `rgba(255, 250, 222, ${0.72 * pulse})`);
  halo.addColorStop(0.36, `rgba(255, 226, 150, ${0.33 * pulse})`);
  halo.addColorStop(1, 'rgba(255, 210, 120, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, topY, 88, 0, Math.PI * 2);
  ctx.fill();
  const flame = ctx.createRadialGradient(cx, topY - 3, 1, cx, topY - 3, 17);
  flame.addColorStop(0, '#fffdf0');
  flame.addColorStop(0.5, '#ffe9a8');
  flame.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(cx, topY - 3, 17, 0, Math.PI * 2);
  ctx.fill();

  // Light spilling down off the head over the tower and the crown it stands on.
  const spill = ctx.createLinearGradient(0, topY, 0, topY + 158);
  spill.addColorStop(0, `rgba(255, 238, 176, ${0.2 * pulse})`);
  spill.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.moveTo(cx - 11, topY);
  ctx.lineTo(cx + 11, topY);
  ctx.lineTo(cx + 78, topY + 158);
  ctx.lineTo(cx - 78, topY + 158);
  ctx.closePath();
  ctx.fill();

  // Sparks riding the beam upward, each at its own height in the climb.
  for (let i = 0; i < 9; i += 1) {
    const phase = (t * 0.22 + i / 9) % 1;
    const y = topY - 6 - phase * tall * 0.92;
    const x = cx + Math.sin(i * 2.4 + t * 1.4) * (5 + (i % 3) * 3);
    ctx.fillStyle = `rgba(255, 246, 205, ${(1 - phase) * 0.85})`;
    ctx.fillRect(x - 1.5, y - 4, 3, 5);
  }
}

/**
 * A lit beacon pours light onto its own water: a warm column through the sea under the tower and a
 * few drifting glints on it. Drawn after the veil, so the win frame's beam is not drowned by tint.
 */
function drawBeaconReflection(ctx, game, t) {
  const world = game.world;
  if (world.beaconHeight() < BEACON_HEIGHT) return;
  const cx = X0 + BEACON_X * TILE + TILE / 2;
  const line = seaY(world);
  const floor = Math.min(Y0 + H, line + 232);
  if (line >= floor - 6) return;
  const pulse = 0.7 + 0.3 * Math.sin(t * 3.2);

  const grad = ctx.createLinearGradient(0, line, 0, floor);
  grad.addColorStop(0, `rgba(255, 226, 158, ${0.34 * pulse})`);
  grad.addColorStop(0.45, `rgba(255, 200, 110, ${0.14 * pulse})`);
  grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - TILE * 1.05, line);
  ctx.lineTo(cx + TILE * 1.05, line);
  ctx.lineTo(cx + TILE * 1.7, floor);
  ctx.lineTo(cx - TILE * 1.7, floor);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i += 1) {
    const y = line + 16 + i * 27 + Math.sin(t * 1.6 + i) * 3;
    if (y > floor - 4) break;
    const w = 28 + i * 11 + Math.sin(t * 1.1 + i * 2) * 6;
    ctx.fillStyle = `rgba(255, 238, 190, ${(0.3 - i * 0.055) * pulse})`;
    ctx.fillRect(cx - w / 2, y, w, 2);
  }
}

/** The light a lifted sunshard leaves behind: a gold halo, a ring opening outward, four rising sparks. */
function drawShardPulse(ctx, run, t) {
  const pulse = run.shardPulse;
  if (!pulse || pulse.life <= 0) return;
  const k = Math.max(0, Math.min(1, pulse.life));
  const grow = (1 - k) * 44;

  const glow = ctx.createRadialGradient(pulse.x, pulse.y, 2, pulse.x, pulse.y, 34 + grow);
  glow.addColorStop(0, `rgba(255, 242, 186, ${0.55 * k})`);
  glow.addColorStop(0.45, `rgba(255, 200, 96, ${0.24 * k})`);
  glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, 34 + grow, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 228, 154, ${0.85 * k})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, 8 + grow, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;

  for (let i = 0; i < 4; i += 1) {
    const rise = (1 - k) * (24 + i * 10);
    const x = pulse.x + Math.sin((i + 1) * 1.7 + t) * (6 + i * 2);
    ctx.fillStyle = `rgba(255, 244, 200, ${0.85 * k})`;
    ctx.fillRect(x - 1.5, pulse.y - 6 - rise, 3, 3);
  }
}

function label(ctx, text, x, y, size, color, align = 'center') {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function drawMiner(ctx, game, t) {
  const p = game.player;
  const px = X0 + p.x * TILE;
  const py = Y0 + p.y * TILE;
  const w = p.w * TILE;
  const h = p.h * TILE;
  const swing = p.onGround && Math.abs(p.vx) > 0.1 ? Math.sin(p.stride) : 0;

  // Shadow on the ground.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(px + w / 2, py + h + 1, w * 0.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  ctx.fillStyle = '#2b3a48';
  ctx.fillRect(px + w * 0.16, py + h - 12 + swing * 1.6, w * 0.28, 12);
  ctx.fillRect(px + w * 0.56, py + h - 12 - swing * 1.6, w * 0.28, 12);
  ctx.fillStyle = '#1c2731';
  ctx.fillRect(px + w * 0.1, py + h - 2, w * 0.36, 3);
  ctx.fillRect(px + w * 0.54, py + h - 2, w * 0.36, 3);

  // Suit and pack.
  ctx.fillStyle = '#356073';
  ctx.fillRect(px + w * 0.1, py + 12, w * 0.8, h - 22);
  ctx.fillStyle = '#274a59';
  ctx.fillRect(px + w * 0.1, py + h - 20, w * 0.8, 3);
  ctx.fillStyle = '#ffcf72';
  ctx.fillRect(px + w * 0.18, py + h - 17, w * 0.2, 3);
  ctx.fillStyle = '#8a5a36';
  ctx.fillRect(px - w * 0.02 + (p.facing > 0 ? 0 : w * 0.86), py + 16, w * 0.22, 13);

  // Arms: one trailing, one holding a pick.
  ctx.strokeStyle = '#2b5468';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(px + w * 0.24, py + 18);
  ctx.lineTo(px + w * 0.02 + swing * 2, py + 27);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + w * 0.76, py + 18);
  ctx.lineTo(px + w * (p.facing > 0 ? 1.12 : -0.12), py + 24 - swing * 2);
  ctx.stroke();
  ctx.strokeStyle = '#c8d4d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + w * (p.facing > 0 ? 1.02 : -0.02), py + 22);
  ctx.lineTo(px + w * (p.facing > 0 ? 1.3 : -0.3), py + 14);
  ctx.stroke();
  ctx.lineWidth = 1;

  // Helmet with a lamp, and the cone of light it throws.
  const hx = px + w * 0.5;
  const hy = py + 7;
  const dir = p.facing > 0 ? 1 : -1;
  const halo = ctx.createRadialGradient(hx, hy, 2, hx, hy, 46);
  halo.addColorStop(0, 'rgba(255, 236, 176, 0.4)');
  halo.addColorStop(0.5, 'rgba(255, 220, 140, 0.1)');
  halo.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(hx, hy, 46, 0, Math.PI * 2);
  ctx.fill();
  const cone = ctx.createLinearGradient(hx, hy, hx + dir * 120, hy + 46);
  cone.addColorStop(0, 'rgba(255, 240, 190, 0.3)');
  cone.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(hx + dir * 4, hy - 2);
  ctx.lineTo(hx + dir * 128, hy - 34);
  ctx.lineTo(hx + dir * 128, hy + 70);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#b9853f';
  ctx.beginPath();
  ctx.arc(hx, hy, 7.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6b26a';
  ctx.beginPath();
  ctx.arc(hx - dir * 1.6, hy - 1.6, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e1a20';
  ctx.fillRect(hx - 4, hy + 1, 8, 4);
  ctx.fillStyle = `rgba(255, 244, 200, ${0.65 + 0.25 * Math.sin(t * 8)})`;
  ctx.fillRect(hx + dir * 3, hy - 1, 4, 3);

  // The sea tints the miner too, so depth reads at a glance. The body is still drawn over the veil, so
  // the suit and lamp stay legible rather than disappearing behind a wall of blue.
  const waterline = seaY(game.world);
  if (py + h > waterline) {
    const washTop = Math.max(py, waterline);
    ctx.fillStyle = 'rgba(10, 58, 78, 0.24)';
    ctx.fillRect(px + 1, washTop, w - 2, py + h - washTop);
    // A bubble or two off the lamp, so a submerged miner is obviously submerged.
    ctx.fillStyle = 'rgba(200, 250, 246, 0.5)';
    for (let i = 0; i < 3; i += 1) {
      const rise = ((t * 14 + i * 17) % 26) * -1;
      ctx.beginPath();
      ctx.arc(px + w * (0.3 + i * 0.2), py + 6 + rise, 1.2 + (i % 2) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (py + h > waterline - 30) {
    ctx.fillStyle = 'rgba(150, 230, 226, 0.25)';
    ctx.fillRect(px, py + h - 1, w, 2);
  }
}

/**
 * The waterline, drawn over the island rather than behind it: everything below the sea line is washed
 * with a translucent blue, and a bright crest crosses the whole cross-section, so drowned ground and a
 * drowned beacon read at a glance instead of showing only where a shaft opens.
 */
function drawWaterVeil(ctx, world, t, flash) {
  const line = seaY(world);
  if (line >= Y0 + H) return;
  const top = Math.max(Y0, line);
  ctx.save();
  ctx.beginPath();
  ctx.rect(X0, Y0, W, H);
  ctx.clip();

  const body = ctx.createLinearGradient(0, top, 0, Y0 + H);
  body.addColorStop(0, 'rgba(38, 132, 146, 0.34)');
  body.addColorStop(0.4, 'rgba(14, 78, 98, 0.44)');
  body.addColorStop(1, 'rgba(4, 24, 38, 0.6)');
  ctx.beginPath();
  ctx.moveTo(X0, line + waveAt(X0, t));
  for (let x = X0; x <= X0 + W; x += 12) ctx.lineTo(x, line + waveAt(x, t));
  ctx.lineTo(X0 + W, Y0 + H);
  ctx.lineTo(X0, Y0 + H);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();

  // The waterline itself: a lit crest and a shadow just under it, so the sea level is unmistakable.
  ctx.beginPath();
  for (let x = X0; x <= X0 + W; x += 8) {
    const y = line + waveAt(x, t);
    if (x === X0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = flash > 0.01 ? `rgba(214, 255, 250, ${0.8 + flash * 0.2})` : 'rgba(170, 240, 238, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(3, 30, 44, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = X0; x <= X0 + W; x += 8) {
    const y = line + waveAt(x, t) + 4;
    if (x === X0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.lineWidth = 1;

  // Two thin light bands under the crest, drifting with the swell.
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = `rgba(150, 235, 230, ${0.16 - i * 0.04})`;
    ctx.beginPath();
    for (let x = X0; x <= X0 + W; x += 12) {
      const y = line + 16 + i * 22 + Math.sin((x + t * 90) * 0.02 + i) * 3;
      if (x === X0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, run) {
  for (const p of run.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.max));
    ctx.globalAlpha = a;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.angle) ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    // A lit top edge, so a chip reads as a shard of block and not as a dot.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, 1);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawHover(ctx, game, mouse) {
  if (game.run.mode !== MODE_PLAY || !mouse || mouse.inside === false) return;
  const cell = cellAt(mouse.x, mouse.y);
  if (!cell) return;
  const { tx, ty } = cell;
  const type = game.world.get(tx, ty);
  const px = X0 + tx * TILE;
  const py = Y0 + ty * TILE;
  const filled = type !== AIR;

  ctx.strokeStyle = filled ? 'rgba(255, 246, 220, 0.8)' : 'rgba(255, 207, 114, 0.45)';
  ctx.lineWidth = 1.5;
  const corner = 7;
  ctx.beginPath();
  ctx.moveTo(px + 1, py + corner);
  ctx.lineTo(px + 1, py + 1);
  ctx.lineTo(px + corner, py + 1);
  ctx.moveTo(px + TILE - corner, py + 1);
  ctx.lineTo(px + TILE - 1, py + 1);
  ctx.lineTo(px + TILE - 1, py + corner);
  ctx.moveTo(px + TILE - 1, py + TILE - corner);
  ctx.lineTo(px + TILE - 1, py + TILE - 1);
  ctx.lineTo(px + TILE - corner, py + TILE - 1);
  ctx.moveTo(px + corner, py + TILE - 1);
  ctx.lineTo(px + 1, py + TILE - 1);
  ctx.lineTo(px + 1, py + TILE - corner);
  ctx.stroke();
  ctx.lineWidth = 1;

  // The hovered block's name, so a seam is identifiable at a glance.
  if (filled) {
    const meta = BLOCKS[type];
    const text = meta.name.toUpperCase();
    ctx.font = `700 9px ${FONT}`;
    const w = ctx.measureText(text).width + 10;
    const bx = Math.min(VIEW.width - w - 4, px + TILE / 2 - w / 2);
    ctx.fillStyle = 'rgba(6, 14, 20, 0.85)';
    ctx.fillRect(bx, py - 16, w, 14);
    ctx.fillStyle = type === 7 ? '#ffcf72' : '#dfeef0';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + w / 2, py - 6);
    ctx.textAlign = 'left';
  }
}

function drawVignette(ctx) {
  const v = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 380, VIEW.width / 2, VIEW.height / 2, 820);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(game, mouse, t = 0) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      const world = game.world;
      // The island's viewport, clipped so sky, sea and blocks never spill into the panels.
      ctx.save();
      ctx.beginPath();
      ctx.rect(X0, Y0 - 200, W, H + 200);
      ctx.clip();
      drawSky(ctx, world, t);
      drawClouds(ctx, t);
      drawSea(ctx, world, t, game.run.seaFlash);

      // The sea and the sky hold still; the ground judders. A whole row of tide taken is the island
      // dropping a step, so the shake belongs to the island, the tower and the miner on it.
      const shake = game.run.shake ?? 0;
      const shx = shake > 0 ? Math.sin(t * 63) * SHAKE.amp * shake : 0;
      const shy = shake > 0 ? Math.cos(t * 51) * SHAKE.amp * shake * 0.8 : 0;
      ctx.save();
      ctx.translate(shx, shy);
      drawIsland(ctx, world, t);
      drawBeacon(ctx, game, t);
      ctx.restore();

      // The veil goes over the ground and the tower. The miner is drawn after it, still juddering with
      // the island, so its suit and lamp stay legible in a drowned run instead of sinking into the
      // blue wash; a fresh shard's light glows through the veil as well.
      drawWaterVeil(ctx, world, t, game.run.seaFlash);
      ctx.save();
      ctx.translate(shx, shy);
      drawMiner(ctx, game, t);
      ctx.restore();
      drawBeaconReflection(ctx, game, t);
      drawShardPulse(ctx, game.run, t);
      drawParticles(ctx, game.run);
      drawHover(ctx, game, mouse);
      ctx.restore();
      drawVignette(ctx);
      drawHud(ctx, game);
      return ctx;
    },
  };
}
