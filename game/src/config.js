// Every fixed number of SINKSTONE: the canvas and its panels, the island's grid, the sea's rules,
// the block palette, and the miner's body. Lengths are tiles; times are seconds.

/** Fixed simulation step. */
export const STEP = 1 / 60;
/** The drawing surface; index.html scales the canvas to the window. */
export const VIEW = { width: 1280, height: 800 };
/** One tile on screen. */
export const TILE = 24;
/** The grid, and where its top-left corner sits on the canvas. */
export const WORLD = { width: 40, height: 25, center: 20, originX: 140, originY: 96 };
/** Panel boxes drawn over the canvas margins, in pixels. */
export const LAYOUT = {
  top: { x: 10, y: 8, w: 1260, h: 76 },
  left: { x: 10, y: 92, w: 122, h: 596 },
  right: { x: 1108, y: 92, w: 162, h: 596 },
  log: { x: 10, y: 696, w: 424, h: 96 },
  hotbar: { x: 446, y: 696, w: 402, h: 96 },
  keys: { x: 856, y: 696, w: 414, h: 96 },
};
/** Where the sea's surface starts, in tile rows, before anything is mined (larger rows are deeper). */
export const SEA_START = 20;
/**
 * How far the sea climbs for every block the island loses (mined minus placed). At 0.13 a browser
 * playtest reached the flooding in a run that mined nothing out of the ordinary — the whole island
 * took 51 net digs to lose, and a winning run spends about 20, so the tide never bit. At 0.2 the
 * footing is 35 net digs away, every 5 digs is one whole level, and the sink is felt about seven
 * times a run instead of three.
 */
export const SINK_PER_BLOCK = 0.2;
/** The highest row the sea may climb to: above this it would leave the sky no room at all. */
export const SEA_MIN = 1.2;
/** The sea may rise this far past its start when the miner backfills. */
export const SEA_MAX = SEA_START + 2.4;
/** A sunshard vein is buried at least this far below the surface. */
export const SHARD_DEPTH = 5;
export const SHARDS_NEEDED = 6;
export const BEACON_HEIGHT = 12;
/** The beacon's column, always the island's middle. */
export const BEACON_X = WORLD.center;
/**
 * The camera shake after the sea takes another whole row (one level): seconds of decay, and pixels.
 * A lost level is the loudest thing the island does, so the throw lasts a little longer and hits
 * harder than a single dig's churn.
 */
export const SHAKE = { time: 0.45, amp: 4.2 };
/** Freeboard, in rows, under which the gauge and its numbers turn to the danger colour. */
export const DANGER_ROWS = 3;
/** Loose blocks with air under them step down once every this many seconds. */
export const FALL_EVERY = 0.11;
/** How far the miner's arm reaches, in tiles. */
export const REACH = 5.5;
/** How far up the beacon's column a stone may be set: the tower's rope is longer than the pick's reach. */
export const BEACON_REACH = 12;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const WOOD = 5;
export const ORE = 6;
export const SUNSHARD = 7;
export const BEDROCK = 8;

/**
 * One entry per block kind: label, the two colours its voxel is shaded from, whether it blocks the
 * miner, and whether it falls when nothing holds it up.
 */
export const BLOCKS = [
  { name: 'Air', short: 'AIR', color: null, top: null, solid: false, loose: false },
  { name: 'Mossgrass', short: 'MOSS', color: '#4f8f6a', top: '#6fbf86', solid: true, loose: false },
  { name: 'Loam', short: 'LOAM', color: '#7d5638', top: '#946743', solid: true, loose: false },
  { name: 'Basalt', short: 'BASALT', color: '#5d6979', top: '#74828f', solid: true, loose: false },
  { name: 'Grit', short: 'GRIT', color: '#c9b184', top: '#e0cba0', solid: true, loose: true },
  { name: 'Saltwood', short: 'SALT', color: '#8a6242', top: '#a3794f', solid: true, loose: false },
  { name: 'Ironsand', short: 'IRON', color: '#7c8fa3', top: '#9db3c6', solid: true, loose: false },
  { name: 'Sunshard', short: 'SHARD', color: '#e8ac3c', top: '#ffe08a', solid: true, loose: false },
  { name: 'Anchorstone', short: 'ANCHOR', color: '#2b333d', top: '#3c4653', solid: true, loose: false },
];

/** Inventory panel rows, top to bottom. */
export const INVENTORY_ROWS = [GRASS, DIRT, STONE, SAND, WOOD, ORE, SUNSHARD];
/** The six hotbar slots (keys 1-6). */
export const HOTBAR = [GRASS, DIRT, STONE, SAND, WOOD, ORE];

export const PLAYER = { width: 0.72, height: 1.75, speed: 5.6, jump: 10.8, gravity: 30 };

/** The screen pixel at the middle of a cell. */
export function cellCenter(tx, ty) {
  return {
    x: WORLD.originX + tx * TILE + TILE / 2,
    y: WORLD.originY + ty * TILE + TILE / 2,
  };
}

/** The cell under a screen pixel, or null when the pixel is outside the island's grid. */
export function cellAt(px, py) {
  const tx = Math.floor((px - WORLD.originX) / TILE);
  const ty = Math.floor((py - WORLD.originY) / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD.width || ty >= WORLD.height) return null;
  return { tx, ty };
}

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';
