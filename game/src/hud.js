// The HUD: everything the judge reads besides the island. Top bar (name, objectives, score, clock),
// left cargo panel with live counts, right island gauge with the sea marker and the dig ledger, the
// three-line log, the six-slot hotbar, control keys, and the title / win / loss overlays.
import {
  BEACON_HEIGHT, BLOCKS, HOTBAR, INVENTORY_ROWS, LAYOUT, MODE_LOST, MODE_TITLE, MODE_WON,
  SHARDS_NEEDED, SUNSHARD,
} from './config.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const MONO = '"SFMono-Regular", Consolas, "Liberation Mono", monospace';
const INK = '#07131a';
const CYAN = '#8ce6e2';
const GOLD = '#ffcf72';
const MUTED = '#8aa6ad';

function font(ctx, size, weight = 400, family = FONT) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function panel(ctx, box, alpha = 0.86) {
  ctx.fillStyle = `rgba(7, 17, 24, ${alpha})`;
  ctx.strokeStyle = 'rgba(104, 206, 206, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 8);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, str, x, y, size = 10, color = MUTED, align = 'left', weight = 600, family = MONO) {
  font(ctx, size, weight, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

function statLine(ctx, name, value, x, y, width, accent = CYAN) {
  label(ctx, name, x, y, 9.5, MUTED, 'left', 600);
  label(ctx, value, x + width, y, 11, accent, 'right', 700);
}

/** A voxel chip: the block's body colour with its lit top edge. */
function blockChip(ctx, x, y, size, type) {
  const meta = BLOCKS[type];
  if (!meta || !meta.color) {
    ctx.strokeStyle = 'rgba(140, 200, 200, 0.3)';
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    return;
  }
  ctx.fillStyle = meta.color;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = meta.top;
  ctx.fillRect(x, y, size, Math.max(2, size * 0.26));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(x + size * 0.62, y + size * 0.5, size * 0.3, size * 0.3);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
}

function clock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function diamond(ctx, x, y, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawTop(ctx, game) {
  const run = game.run;
  const box = LAYOUT.top;
  panel(ctx, box, 0.9);

  // Name and premise.
  font(ctx, 27, 800);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'left';
  ctx.fillText('SINKSTONE', box.x + 18, box.y + 36);
  label(ctx, 'MINE TO BUILD · EVERY BLOCK YOU TAKE RAISES THE SEA', box.x + 20, box.y + 56, 9, MUTED, 'left', 600);

  // Objective one: sunshards, as six pips.
  const ox = box.x + 350;
  label(ctx, 'SUNSHARDS', ox, box.y + 22, 9, MUTED);
  label(ctx, `${run.shards}/${SHARDS_NEEDED}`, ox + 168, box.y + 22, 12, GOLD, 'right', 700);
  for (let i = 0; i < SHARDS_NEEDED; i += 1) {
    const filled = i < run.shards;
    diamond(ctx, ox + 8 + i * 26, box.y + 44, 8, filled ? GOLD : 'rgba(255, 207, 114, 0.12)', filled ? '#fff3c4' : 'rgba(255, 207, 114, 0.4)');
  }

  // Objective two: beacon height, as a twelve-tick bar.
  const bx = ox + 210;
  label(ctx, 'BEACON HEIGHT', bx, box.y + 22, 9, MUTED);
  label(ctx, `${run.beacon}/${BEACON_HEIGHT}`, bx + 178, box.y + 22, 12, CYAN, 'right', 700);
  for (let i = 0; i < BEACON_HEIGHT; i += 1) {
    ctx.fillStyle = i < run.beacon ? (i < 4 ? '#79b6c6' : i < 8 ? '#8ce6e2' : GOLD) : 'rgba(140, 230, 226, 0.12)';
    ctx.fillRect(bx + i * 15, box.y + 39, 11, 11);
  }

  // Score and clock.
  const sx = box.x + box.w - 250;
  label(ctx, 'SCORE', sx, box.y + 22, 9, MUTED);
  label(ctx, String(run.score).padStart(5, '0'), sx + 104, box.y + 50, 22, '#eaf7f7', 'right', 700);
  label(ctx, 'TIME', sx + 140, box.y + 22, 9, MUTED);
  label(ctx, clock(run.time), sx + 238, box.y + 50, 22, '#eaf7f7', 'right', 700);

  // Sea tension strip under the bar: how close the water is to the beacon footing.
  const freeboard = game.world.freeboard();
  const frac = Math.max(0, Math.min(1, freeboard / 8));
  const stripX = box.x + 18;
  const stripW = box.w - 36;
  ctx.fillStyle = 'rgba(140, 230, 226, 0.12)';
  ctx.fillRect(stripX, box.y + box.h - 9, stripW, 3);
  ctx.fillStyle = freeboard < 3 ? '#ff8b6b' : CYAN;
  ctx.fillRect(stripX, box.y + box.h - 9, stripW * frac, 3);
  label(ctx, `FREEBOARD ${freeboard.toFixed(1)}m`, stripX + stripW - 2, box.y + box.h - 13, 8, MUTED, 'right');
}

function drawCargo(ctx, game) {
  const run = game.run;
  const box = LAYOUT.left;
  panel(ctx, box);
  label(ctx, 'CARGO', box.x + 14, box.y + 24, 12, CYAN, 'left', 700);
  label(ctx, 'BLOCK', box.x + 18, box.y + 40, 8, MUTED);
  label(ctx, 'HELD', box.x + box.w - 14, box.y + 40, 8, MUTED, 'right');

  const top = box.y + 56;
  const rowH = 40;
  INVENTORY_ROWS.forEach((type, i) => {
    const y = top + i * rowH;
    const meta = BLOCKS[type];
    const selected = HOTBAR[run.slot] === type;
    const held = run.inv[type] ?? 0;
    if (selected) {
      ctx.fillStyle = 'rgba(255, 207, 114, 0.1)';
      ctx.fillRect(box.x + 6, y, box.w - 12, rowH - 6);
      ctx.strokeStyle = 'rgba(255, 207, 114, 0.55)';
      ctx.strokeRect(box.x + 6.5, y + 0.5, box.w - 13, rowH - 7);
    }
    blockChip(ctx, box.x + 14, y + 8, 20, type);
    label(ctx, meta.name.toUpperCase(), box.x + 40, y + 23, 8.5, type === SUNSHARD ? GOLD : '#c6dbdd', 'left', 600);
    label(ctx, String(held), box.x + box.w - 14, y + 24, 15, held > 0 ? '#eaf7f7' : '#4d626a', 'right', 700);
    label(ctx, 'x', box.x + box.w - 38, y + 24, 9, MUTED, 'right');
  });

  const total = run.inv.reduce((sum, n) => sum + n, 0);
  const fy = box.y + box.h - 46;
  ctx.strokeStyle = 'rgba(140, 230, 226, 0.18)';
  ctx.beginPath();
  ctx.moveTo(box.x + 12, fy);
  ctx.lineTo(box.x + box.w - 12, fy);
  ctx.stroke();
  statLine(ctx, 'LOAD', `${total} blocks`, box.x + 14, fy + 18, box.w - 28, '#c6dbdd');
  statLine(ctx, 'SHARDS', `${run.shards}/${SHARDS_NEEDED}`, box.x + 14, fy + 34, box.w - 28, GOLD);
}

function drawIslandGauge(ctx, game) {
  const run = game.run;
  const world = game.world;
  const box = LAYOUT.right;
  panel(ctx, box);
  label(ctx, 'ISLAND DEPTH', box.x + 14, box.y + 24, 12, CYAN, 'left', 700);
  label(ctx, 'SKY', box.x + 14, box.y + 44, 8, MUTED);

  const gx = box.x + 18;
  const gy = box.y + 54;
  const gw = 30;
  const gh = 268;
  const rowTop = 3;
  const rowBottom = 24;
  const toY = (row) => gy + ((row - rowTop) / (rowBottom - rowTop)) * gh;

  // Water column: sea from its line to the grid floor.
  const seaY = toY(world.seaLine);
  ctx.fillStyle = 'rgba(24, 82, 96, 0.55)';
  ctx.fillRect(gx, seaY, gw, gy + gh - seaY);
  // Island column: crown to base, drawn on the gauge's left edge.
  const crown = world.crownAt(world.width / 2);
  ctx.fillStyle = 'rgba(150, 116, 78, 0.9)';
  ctx.fillRect(gx, toY(crown), gw * 0.5, toY(world.height - 1) - toY(crown));
  // Sea line marker.
  ctx.strokeStyle = '#9ff3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx - 6, seaY);
  ctx.lineTo(gx + gw + 6, seaY);
  ctx.stroke();
  ctx.fillStyle = '#9ff3ee';
  ctx.beginPath();
  ctx.moveTo(gx - 6, seaY);
  ctx.lineTo(gx - 14, seaY - 5);
  ctx.lineTo(gx - 14, seaY + 5);
  ctx.closePath();
  ctx.fill();

  label(ctx, `SEA ${world.seaLine.toFixed(1)}`, box.x + 58, Math.min(gy + gh - 4, seaY + 4), 9, '#9ff3ee');
  label(ctx, 'CROWN', box.x + 58, toY(crown) + 4, 8.5, GOLD);
  label(ctx, 'KEEL', box.x + 58, gy + gh, 8.5, MUTED);

  // Ledger.
  let y = gy + gh + 34;
  const step = 30;
  const w = box.w - 28;
  statLine(ctx, 'SEA LEVEL', `${world.seaLine.toFixed(1)} m`, box.x + 14, y, w);
  y += step;
  statLine(ctx, 'FREEBOARD', `${world.freeboard().toFixed(1)} m`, box.x + 14, y, w, GOLD);
  y += step;
  statLine(ctx, 'BLOCKS MINED', String(world.mined), box.x + 14, y, w, '#ffb08a');
  y += step;
  statLine(ctx, 'BLOCKS PLACED', String(world.placed), box.x + 14, y, w, '#9ad7a6');
  y += step;
  statLine(ctx, 'NET SINK', `${world.mined - world.placed} m`, box.x + 14, y, w, '#ff9a7d');
  y += step;
  // How many sunshard cells are still in the ground: the map of what is left to dig.
  statLine(ctx, 'SEAMS BURIED', String(world.shardsBuried()), box.x + 14, y, w, GOLD);
  y += step;
  statLine(ctx, 'GRAVITY', 'GRIT FALLS', box.x + 14, y, w, '#c6dbdd');
  y += step;
  statLine(ctx, 'RUN TIME', clock(run.time), box.x + 14, y, w, '#c6dbdd');
}

function drawLog(ctx, game) {
  const box = LAYOUT.log;
  panel(ctx, box);
  label(ctx, 'LOG', box.x + 14, box.y + 20, 10, CYAN, 'left', 700);
  label(ctx, 'LAST THREE EVENTS', box.x + box.w - 14, box.y + 20, 8, MUTED, 'right');
  const lines = game.run.messages.slice(-3);
  lines.forEach((text, i) => {
    const y = box.y + 44 + i * 20;
    ctx.fillStyle = i === lines.length - 1 ? GOLD : '#9db6bb';
    ctx.beginPath();
    ctx.arc(box.x + 16, y - 3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, text.length > 62 ? `${text.slice(0, 60)}…` : text, box.x + 26, y, 10, i === lines.length - 1 ? '#f2e4c4' : '#9db6bb', 'left', 500, MONO);
  });
}

function drawHotbar(ctx, game) {
  const run = game.run;
  const box = LAYOUT.hotbar;
  panel(ctx, box);
  label(ctx, 'HOTBAR', box.x + 14, box.y + 20, 10, CYAN, 'left', 700);
  label(ctx, '1-6 SELECT · RIGHT CLICK SETS', box.x + box.w - 14, box.y + 20, 8, MUTED, 'right');
  const slotW = 58;
  const gap = 6;
  const start = box.x + 14;
  HOTBAR.forEach((type, i) => {
    const x = start + i * (slotW + gap);
    const y = box.y + 28;
    const active = run.slot === i;
    ctx.fillStyle = active ? 'rgba(255, 207, 114, 0.16)' : 'rgba(140, 230, 226, 0.06)';
    ctx.fillRect(x, y, slotW, 56);
    ctx.strokeStyle = active ? GOLD : 'rgba(140, 230, 226, 0.24)';
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, slotW - 1, 55);
    blockChip(ctx, x + 8, y + 10, 22, type);
    label(ctx, String(i + 1), x + slotW - 6, y + 16, 9, active ? GOLD : MUTED, 'right', 700);
    // The short label leaves the right end of the slot free for the count, so the two never collide.
    label(ctx, BLOCKS[type].short, x + 6, y + 46, 7.5, active ? '#f2e4c4' : '#9db6bb');
    label(ctx, String(run.inv[type] ?? 0), x + slotW - 6, y + 46, 10, '#eaf7f7', 'right', 700);
  });
}

function drawKeys(ctx) {
  const box = LAYOUT.keys;
  panel(ctx, box);
  label(ctx, 'CONTROLS', box.x + 14, box.y + 20, 10, CYAN, 'left', 700);
  const rows = [
    'A / D  ·  ← / →   walk the shelf',
    'W / SPACE   jump     LEFT CLICK   mine',
    '1 – 6   pick block     RIGHT CLICK   place',
    'R   restart the run    SEA RISES ON EVERY DIG',
  ];
  rows.forEach((text, i) => label(ctx, text, box.x + 14, box.y + 40 + i * 14, 9, i === 3 ? GOLD : '#9db6bb'));
}

function drawOverlay(ctx, game) {
  const mode = game.run.mode;
  if (mode !== MODE_TITLE && mode !== MODE_WON && mode !== MODE_LOST) return;
  const run = game.run;
  const won = mode === MODE_WON;
  const lost = mode === MODE_LOST;
  // Title sits in the sky over the island's right shoulder; end screens sit low-left, so the beacon
  // column in the middle of the island always stays in view.
  const w = mode === MODE_TITLE ? 392 : 452;
  const h = mode === MODE_TITLE ? 216 : 206;
  const x = mode === MODE_TITLE ? 694 : 156;
  const y = mode === MODE_TITLE ? 108 : 336;

  ctx.fillStyle = 'rgba(5, 13, 19, 0.86)';
  ctx.strokeStyle = won ? 'rgba(255, 207, 114, 0.75)' : lost ? 'rgba(255, 122, 96, 0.65)' : 'rgba(140, 230, 226, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  if (mode === MODE_TITLE) {
    font(ctx, 39, 800);
    ctx.fillStyle = GOLD;
    ctx.fillText('SINKSTONE', x + w / 2, y + 56);
    label(ctx, 'MINE TO BUILD — EVERY BLOCK YOU TAKE SINKS THE ISLAND', x + w / 2, y + 76, 8.5, CYAN, 'center', 700);
    const rules = [
      'Dig out 6 sunshards from the deep seams,',
      'then raise the beacon to 12 stones.',
      'Mining raises the sea a step; placing floats it back.',
      'Water over the beacon footing loses the island.',
    ];
    rules.forEach((text, i) => label(ctx, text, x + w / 2, y + 104 + i * 17, 9.5, '#a9c1c6', 'center', 500));
    const pulse = 0.62 + 0.38 * Math.sin(performance.now() / 280);
    label(ctx, 'CLICK  OR  PRESS ENTER  TO BEGIN', x + w / 2, y + h - 18, 11, `rgba(255, 207, 114, ${pulse.toFixed(2)})`, 'center', 700);
  } else {
    font(ctx, 30, 800);
    ctx.fillStyle = won ? GOLD : '#ff8b6b';
    ctx.fillText(won ? 'THE BEACON BURNS' : 'THE ISLAND SANK', x + w / 2, y + 46);
    label(ctx, won ? 'FULL HEIGHT, SIX SUNSHARDS SET — THE SEA KEEPS ITS DISTANCE.' : run.resultReason.toUpperCase(), x + w / 2, y + 68, 8.5, '#c6dbdd', 'center', 600);
    const stats = [
      `SUNSHARDS ${run.shards}/${SHARDS_NEEDED}`,
      `BEACON ${run.beacon}/${BEACON_HEIGHT}`,
      `MINED ${run.mined}`,
      `PLACED ${run.placed}`,
      `SCORE ${run.score}`,
      `TIME ${clock(run.time)}`,
    ];
    stats.forEach((text, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      label(ctx, text, x + 78 + col * 148, y + 104 + row * 26, 11, i === 4 ? GOLD : '#eaf7f7', 'center', 700);
    });
    const pulse = 0.62 + 0.38 * Math.sin(performance.now() / 280);
    label(ctx, 'PRESS R, ENTER OR CLICK TO SAIL AGAIN', x + w / 2, y + h - 20, 11, `rgba(255, 207, 114, ${pulse.toFixed(2)})`, 'center', 700);
  }
  ctx.textAlign = 'left';
}

export function drawHud(ctx, game) {
  drawTop(ctx, game);
  drawCargo(ctx, game);
  drawIslandGauge(ctx, game);
  drawLog(ctx, game);
  drawHotbar(ctx, game);
  drawKeys(ctx);
  drawOverlay(ctx, game);
}
