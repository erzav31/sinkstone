// The island itself: one seeded slice of voxel ground, its layers and veins, the sea line the island
// sinks into, and the one piece of physics the ground has (grit falls when nothing holds it up).
//
// Coordinates are grid cells: x across, y down, 0 at the top of the sky. The sea is not made of cells;
// it is a single drawn height that climbs as the island's mass leaves it.
import {
  AIR, BEACON_HEIGHT, BEACON_X, BLOCKS, BEDROCK, DIRT, FALL_EVERY, GRASS, ORE, SAND,
  SEA_MAX, SEA_MIN, SEA_START, SHARD_DEPTH, SINK_PER_BLOCK, STONE, SUNSHARD, WOOD, WORLD,
} from './config.js';

const EDGE = 6;

/** Backfills the island's silhouette: a dome of ground wide enough to stand on and deep enough to bury veins in. */
function shapeIsland(rng) {
  const { width, center } = WORLD;
  const topRow = new Int16Array(width).fill(-1);
  const bottomRow = new Int16Array(width).fill(-1);
  const half = width / 2 - EDGE - 1;
  for (let x = EDGE; x < width - EDGE; x += 1) {
    const d = Math.min(1, Math.abs(x - center) / half);
    const crown = 2.4 * Math.pow(d, 2.1);
    const wobble = Math.sin(x * 0.83) * 0.4 + (rng.next() - 0.5) * 0.6;
    const top = Math.round(13 + crown + wobble);
    const belly = 4 + Math.round(7.2 * (1 - Math.pow(d, 1.6)));
    const bottom = Math.min(WORLD.height - 1, Math.max(top + 4, top + belly + rng.int(2)));
    topRow[x] = top;
    bottomRow[x] = bottom;
  }
  return { topRow, bottomRow };
}

/** Paints the strata: moss on top, loam under it, basalt below, anchorstone at the base, grit at the shores. */
function paintStrata(grid, topRow, bottomRow, rng) {
  const { width } = WORLD;
  for (let x = EDGE; x < width - EDGE; x += 1) {
    const top = topRow[x];
    const bottom = bottomRow[x];
    const shore = x < 7 || x > width - 9;
    for (let y = top; y <= bottom; y += 1) {
      let type = STONE;
      if (y === bottom) type = BEDROCK;
      else if (y === top) type = shore ? SAND : GRASS;
      else if (y <= top + 2) type = shore ? SAND : DIRT;
      else if (y === top + 3 && rng.next() < 0.35) type = DIRT;
      grid[y * width + x] = type;
    }
  }
}

/** A short random walk through the stone, planting one vein's cells. */
function plantVein(grid, topRow, bottomRow, rng, type, cells, minDepth) {
  const { width } = WORLD;
  for (let tries = 0; tries < 26; tries += 1) {
    const x = EDGE + 2 + rng.int(width - EDGE * 2 - 4);
    if (topRow[x] < 0) continue;
    const low = Math.max(topRow[x] + minDepth, 2);
    const high = bottomRow[x] - 2;
    if (high <= low) continue;
    let cx = x;
    let cy = low + rng.int(high - low + 1);
    for (let i = 0; i < cells; i += 1) {
      if (grid[cy * width + cx] === STONE) grid[cy * width + cx] = type;
      // Step somewhere that is still inside the ground.
      const dir = rng.int(4);
      const nx = cx + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
      const ny = cy + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
      if (nx < EDGE || nx >= width - EDGE) continue;
      if (ny <= topRow[nx] + 2 || ny >= bottomRow[nx]) continue;
      cx = nx;
      cy = ny;
    }
    return true;
  }
  return false;
}

/** A few bare saltwood spars standing on the crown, for the wood the beacon wants. */
function plantSpars(grid, topRow, bottomRow, rng) {
  const { width } = WORLD;
  const spars = [8, 13, 26, 32];
  for (const x of spars) {
    if (topRow[x] < 0) continue;
    const height = 3 + rng.int(2);
    for (let i = 1; i <= height; i += 1) {
      const y = topRow[x] - i;
      if (y < 0) break;
      grid[y * width + x] = WOOD;
    }
    // A stub of a branch, so a spar reads as a tree and not as a pole.
    const by = topRow[x] - height + 1;
    const bx = x + (x < WORLD.center ? 1 : -1);
    if (by > 0 && bx >= 0 && bx < width) grid[by * width + bx] = WOOD;
  }
  void bottomRow;
}

export function createWorld(rng) {
  const { width, height, center } = WORLD;
  const grid = new Uint8Array(width * height);
  const { topRow, bottomRow } = shapeIsland(rng);
  paintStrata(grid, topRow, bottomRow, rng);
  plantSpars(grid, topRow, bottomRow, rng);
  for (let i = 0; i < 4; i += 1) plantVein(grid, topRow, bottomRow, rng, ORE, 3 + rng.int(3), 3);
  for (let i = 0; i < 4; i += 1) plantVein(grid, topRow, bottomRow, rng, ORE, 2 + rng.int(2), 6);
  for (let i = 0; i < 9; i += 1) plantVein(grid, topRow, bottomRow, rng, SUNSHARD, 1 + rng.int(2), SHARD_DEPTH);

  const world = {
    width,
    height,
    grid,
    topRow,
    bottomRow,
    seedId: rng.int(1e9),
    seaLine: SEA_START,
    mined: 0,
    placed: 0,
    fallTimer: 0,

    inBounds(x, y) {
      return x >= 0 && x < width && y >= 0 && y < height;
    },

    get(x, y) {
      if (!world.inBounds(x, y)) return AIR;
      return grid[y * width + x];
    },

    set(x, y, type) {
      if (!world.inBounds(x, y)) return;
      grid[y * width + x] = type;
    },

    isSolid(x, y) {
      const type = world.get(x, y);
      return type !== AIR && BLOCKS[type].solid;
    },

    /** The row of the island's own surface above column x, or the grid floor if the column is all sea. */
    surfaceAt(x) {
      const tx = Math.max(0, Math.min(width - 1, Math.floor(x)));
      for (let y = 0; y < height; y += 1) if (grid[y * width + tx] !== AIR) return y;
      return height;
    },

    /** The original crown row: the beacon's footing never moves, however deep the miner digs. */
    crownAt(x) {
      const tx = Math.max(0, Math.min(width - 1, Math.floor(x)));
      return topRow[tx] < 0 ? height - 4 : topRow[tx];
    },

    /** The deepest row that still holds ground in a column: the keel the shaft hangs from. */
    keelAt(x) {
      const tx = Math.max(0, Math.min(width - 1, Math.floor(x)));
      for (let y = height - 1; y >= 0; y -= 1) if (grid[y * width + tx] !== AIR) return y;
      return height - 1;
    },

    /**
     * The first ground row under the crown. Beacon stones are stacked above the footing, so the
     * surface a shaft is dug from is not the top of whatever tower stands there.
     */
    groundAt(x) {
      const tx = Math.max(0, Math.min(width - 1, Math.floor(x)));
      const start = Math.max(0, Math.min(height - 1, world.crownAt(tx)));
      for (let y = start; y < height; y += 1) if (grid[y * width + tx] !== AIR) return y;
      return world.keelAt(tx);
    },

    /** How many blocks of ground stand in a column right now, crown-side surface to keel. */
    depthAt(x) {
      return Math.max(0, world.keelAt(x) - world.groundAt(x) + 1);
    },

    /** Whole rows the sea has climbed since the start: the island's level count. */
    sunkLevels() {
      return Math.max(0, Math.floor(SEA_START - world.seaLine + 1e-6));
    },

    beaconBase() {
      return world.crownAt(BEACON_X);
    },

    /** How many beacon stones stand in the tower's column, counted up from the crown. */
    beaconHeight() {
      const base = world.beaconBase();
      let n = 0;
      while (n < BEACON_HEIGHT && world.get(BEACON_X, base - 1 - n) !== AIR) n += 1;
      return n;
    },

    /** The next row a beacon stone goes in, or -1 when the tower is already full. */
    nextBeaconRow() {
      const built = world.beaconHeight();
      return built >= BEACON_HEIGHT ? -1 : world.beaconBase() - 1 - built;
    },

    isBeaconSlot(x, y) {
      return x === BEACON_X && y === world.nextBeaconRow();
    },

    /** The sea line after the island loses `mined` blocks and gains `placed` back. */
    refreshSea() {
      const net = world.mined - world.placed;
      // Rows grow downward, so a smaller seaLine is a higher sea. SEA_MIN is the highest the water may
      // climb and SEA_MAX the lowest it may fall; the clamp order keeps both ends inclusive.
      world.seaLine = Math.max(SEA_MIN, Math.min(SEA_MAX, SEA_START - net * SINK_PER_BLOCK));
    },

    /** The rows of open air between the sea and the beacon's footing; 0 once the water is over it. */
    freeboard() {
      return Math.max(0, world.seaLine - world.beaconBase());
    },

    /** Removes a block and lets the island settle lower. Returns the block removed, or AIR. */
    dig(x, y) {
      const type = world.get(x, y);
      if (type === AIR || type === BEDROCK) return AIR;
      world.set(x, y, AIR);
      world.mined += 1;
      world.refreshSea();
      return type;
    },

    /** Adds a block; the island rides a little higher for it. */
    place(x, y, type) {
      if (type === AIR || type === BEDROCK) return false;
      if (!world.inBounds(x, y) || world.get(x, y) !== AIR) return false;
      world.set(x, y, type);
      world.placed += 1;
      world.refreshSea();
      return true;
    },

    /** One pass of the grit rule: every loose block with air under it drops a cell. */
    settle() {
      let moved = 0;
      // Bottom row first, so a block that drops into a cell this pass is not moved twice in it.
      for (let y = height - 2; y >= 2; y -= 1) {
        for (let x = 0; x < width; x += 1) {
          const type = grid[y * width + x];
          if (!BLOCKS[type].loose) continue;
          if (grid[(y + 1) * width + x] !== AIR) continue;
          grid[(y + 1) * width + x] = type;
          grid[y * width + x] = AIR;
          moved += 1;
        }
      }
      return moved;
    },

    update(dt) {
      world.fallTimer += dt;
      if (world.fallTimer < FALL_EVERY) return 0;
      world.fallTimer = 0;
      return world.settle();
    },

    /** How many sunshard blocks are still buried, for the objective's denominator. */
    shardsBuried() {
      let n = 0;
      for (let i = 0; i < grid.length; i += 1) if (grid[i] === SUNSHARD) n += 1;
      return n;
    },
  };
  return world;
}
