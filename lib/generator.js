import { createRng } from './rng.js';
import { countSolutions, solveLogically, isValidSolution } from './solver.js';

const campaignCache = new Map();
const dailyCache = new Map();

export function generateRandomKingFreePermutation(n, rng) {
  const colUsed = new Uint8Array(n);
  const sol = new Int16Array(n).fill(-1);

  function backtrack(r) {
    if (r === n) return true;
    const cols = [];
    for (let c = 0; c < n; c++) {
      if (!colUsed[c] && (r === 0 || Math.abs(sol[r - 1] - c) >= 2)) {
        cols.push(c);
      }
    }
    const order = rng.shuffle(cols);
    for (let i = 0; i < order.length; i++) {
      const c = order[i];
      colUsed[c] = 1;
      sol[r] = c;
      if (backtrack(r + 1)) return true;
      sol[r] = -1;
      colUsed[c] = 0;
    }
    return false;
  }

  backtrack(0);
  return Array.from(sol);
}

export function isRegionConnected(regions, regionId, excludeR = -1, excludeC = -1) {
  const n = regions.length;
  let total = 0;
  let startR = -1;
  let startC = -1;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (r === excludeR && c === excludeC) continue;
      if (regions[r][c] === regionId) {
        total++;
        if (startR === -1) {
          startR = r;
          startC = c;
        }
      }
    }
  }

  if (total === 0) return false;
  if (total === 1) return true;

  const visited = Array.from({ length: n }, () => new Uint8Array(n));
  const queue = [[startR, startC]];
  visited[startR][startC] = 1;
  let seen = 1;
  let head = 0;

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (let d = 0; d < 4; d++) {
      const nr = r + dirs[d][0];
      const nc = c + dirs[d][1];
      if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
      if (nr === excludeR && nc === excludeC) continue;
      if (!visited[nr][nc] && regions[nr][nc] === regionId) {
        visited[nr][nc] = 1;
        seen++;
        queue.push([nr, nc]);
      }
    }
  }

  return seen === total;
}

function growBalancedRegions(n, sol, rng, maxRegionSize) {
  const regions = Array.from({ length: n }, () => new Int16Array(n).fill(-1));
  const sizes = new Int16Array(n);
  const frontiers = Array.from({ length: n }, () => []);
  let filled = 0;

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  function addNeighborsToFrontier(reg, r, c) {
    for (let d = 0; d < 4; d++) {
      const nr = r + dirs[d][0];
      const nc = c + dirs[d][1];
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === -1) {
        frontiers[reg].push([nr, nc]);
      }
    }
  }

  for (let r = 0; r < n; r++) {
    const c = sol[r];
    regions[r][c] = r;
    sizes[r] = 1;
    filled++;
    addNeighborsToFrontier(r, r, c);
  }

  while (filled < n * n) {
    // Gather regions that have available frontier cells
    const candidates = [];
    const relaxedCandidates = [];

    for (let reg = 0; reg < n; reg++) {
      // Prune already-claimed frontier entries
      const f = frontiers[reg];
      let writeIdx = 0;
      for (let i = 0; i < f.length; i++) {
        const [fr, fc] = f[i];
        if (regions[fr][fc] === -1) {
          f[writeIdx++] = f[i];
        }
      }
      f.length = writeIdx;

      if (f.length > 0) {
        relaxedCandidates.push(reg);
        if (sizes[reg] < maxRegionSize) {
          candidates.push(reg);
        }
      }
    }

    const pool = candidates.length > 0 ? candidates : relaxedCandidates;
    if (pool.length === 0) break;

    // Bias heavily toward smaller regions for balanced, pleasing layouts
    let minSize = Infinity;
    for (const reg of pool) {
      if (sizes[reg] < minSize) minSize = sizes[reg];
    }
    const preferred = pool.filter((reg) => sizes[reg] <= minSize + (rng.next() < 0.72 ? 0 : 2));
    const chosenReg = rng.pick(preferred.length > 0 ? preferred : pool);

    const f = frontiers[chosenReg];
    const pickIdx = rng.int(0, f.length - 1);
    const [nr, nc] = f[pickIdx];
    f.splice(pickIdx, 1);

    if (regions[nr][nc] !== -1) continue;
    regions[nr][nc] = chosenReg;
    sizes[chosenReg]++;
    filled++;
    addNeighborsToFrontier(chosenReg, nr, nc);
  }

  return { regions: regions.map((row) => Array.from(row)), sizes: Array.from(sizes) };
}

function sameSolution(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function getRegionSizes(regions) {
  const n = regions.length;
  const sizes = new Int16Array(n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      sizes[regions[r][c]]++;
    }
  }
  return sizes;
}

function canonicalizeRegions(regions) {
  const n = regions.length;
  const map = new Int16Array(n).fill(-1);
  let nextId = 0;
  const out = Array.from({ length: n }, () => new Array(n));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const oldId = regions[r][c];
      if (map[oldId] === -1) {
        map[oldId] = nextId++;
      }
      out[r][c] = map[oldId];
    }
  }
  return out;
}

function repairRegionsToUnique(regions, sol, rng, maxRegionSize, maxRepairs = 35) {
  const n = regions.length;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  const solSet = new Set();
  for (let r = 0; r < n; r++) {
    solSet.add(r * n + sol[r]);
  }

  for (let step = 0; step < maxRepairs; step++) {
    const check = countSolutions(regions, 2);
    if (check.count === 1) return { unique: true, regions };
    if (check.count === 0) return { unique: false, regions };

    const alt = check.solutions.find((s) => !sameSolution(s, sol)) || check.solutions[0];
    const sizes = getRegionSizes(regions);

    // Candidate cells from alt that differ from sol (moving them kills alt while preserving sol)
    const moves = [];
    for (let r = 0; r < n; r++) {
      const c = alt[r];
      if (solSet.has(r * n + c)) continue;
      const oldReg = regions[r][c];
      if (sizes[oldReg] <= 2 && n === 4) continue;
      if (!isRegionConnected(regions, oldReg, r, c)) continue;

      const adjRegs = new Set();
      for (let d = 0; d < 4; d++) {
        const nr = r + dirs[d][0];
        const nc = c + dirs[d][1];
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          const neighborReg = regions[nr][nc];
          if (neighborReg !== oldReg) {
            adjRegs.add(neighborReg);
          }
        }
      }

      for (const newReg of adjRegs) {
        if (sizes[newReg] < maxRegionSize + 2) {
          moves.push({ r, c, oldReg, newReg, targetSize: sizes[newReg] });
        }
      }
    }

    if (moves.length === 0) {
      // Fallback: pick any safe boundary cell not in sol to shake up the ambiguity
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (solSet.has(r * n + c)) continue;
          const oldReg = regions[r][c];
          if (sizes[oldReg] <= 2) continue;
          if (!isRegionConnected(regions, oldReg, r, c)) continue;
          for (let d = 0; d < 4; d++) {
            const nr = r + dirs[d][0];
            const nc = c + dirs[d][1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
              const newReg = regions[nr][nc];
              if (newReg !== oldReg && sizes[newReg] < maxRegionSize + 2) {
                moves.push({ r, c, oldReg, newReg, targetSize: sizes[newReg] });
              }
            }
          }
        }
      }
    }

    if (moves.length === 0) break;

    moves.sort((a, b) => a.targetSize - b.targetSize);
    const pool = moves.slice(0, Math.min(4, moves.length));
    const chosen = rng.pick(pool);
    regions[chosen.r][chosen.c] = chosen.newReg;
  }

  const finalCheck = countSolutions(regions, 2);
  return { unique: finalCheck.count === 1, regions };
}

export function generatePuzzle(n, seed, options = {}) {
  const rng = createRng(seed);
  const maxAttempts = options.maxAttempts || (n >= 8 ? 220 : 120);
  const requirePureLogic = options.requirePureLogic !== false;
  const maxTierAllowed = options.maxTierAllowed || 4;

  let fallbackUnique = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const strictBalance = attempt < 60;
    const baseMaxSize =
      n === 4
        ? 6
        : strictBalance
          ? Math.max(5, Math.ceil(n * 1.8))
          : Math.max(6, Math.ceil(n * 2.4));

    const sol = generateRandomKingFreePermutation(n, rng);
    const { regions } = growBalancedRegions(n, sol, rng, baseMaxSize);

    if (n === 4 && strictBalance) {
      const sz = getRegionSizes(regions);
      let ok = true;
      for (let i = 0; i < n; i++) {
        if (sz[i] < 2 || sz[i] > 6) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }

    const repaired = repairRegionsToUnique(regions, sol, rng, baseMaxSize, n >= 8 ? 45 : 30);
    if (!repaired.unique) continue;

    if (n === 4 && strictBalance) {
      const sz = getRegionSizes(repaired.regions);
      let ok = true;
      for (let i = 0; i < n; i++) {
        if (sz[i] < 2 || sz[i] > 6) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }

    if (!isValidSolution(repaired.regions, sol)) continue;

    const logicResult = solveLogically(repaired.regions);
    if (logicResult.solved && logicResult.maxTier <= maxTierAllowed) {
      return {
        id: `${n}x${n}-${seed}`,
        n,
        regions: canonicalizeRegions(repaired.regions),
        solution: sol,
        difficultyTier: logicResult.maxTier,
        seed: String(seed),
      };
    }

    if (!fallbackUnique && logicResult.solved) {
      fallbackUnique = {
        id: `${n}x${n}-${seed}`,
        n,
        regions: canonicalizeRegions(repaired.regions),
        solution: sol,
        difficultyTier: logicResult.maxTier,
        seed: String(seed),
      };
    } else if (!fallbackUnique && !requirePureLogic) {
      fallbackUnique = {
        id: `${n}x${n}-${seed}`,
        n,
        regions: canonicalizeRegions(repaired.regions),
        solution: sol,
        difficultyTier: 4,
        seed: String(seed),
      };
    }
  }

  if (fallbackUnique) return fallbackUnique;

  // Guaranteed deterministic fallback retry with relaxed constraints
  const retrySeed = `${seed}-fallback`;
  return generatePuzzle(n, retrySeed, {
    maxAttempts: 200,
    requirePureLogic: false,
    maxTierAllowed: 4,
  });
}

export function getLevelSpec(levelNum) {
  const level = Math.max(1, Math.floor(levelNum));
  let n = 4;
  let difficultyLabel = 'Cozy';

  if (level <= 3) {
    n = 4;
    difficultyLabel = 'Warm Up';
  } else if (level <= 8) {
    n = 5;
    difficultyLabel = 'Cozy';
  } else if (level <= 16) {
    n = 6;
    difficultyLabel = 'Clever';
  } else if (level <= 26) {
    n = 7;
    difficultyLabel = 'Tricky';
  } else if (level <= 38) {
    n = 8;
    difficultyLabel = 'Sharp';
  } else {
    n = 9;
    difficultyLabel = 'Master';
  }

  return {
    levelNum: level,
    n,
    title: `LEVEL ${level}`,
    difficultyLabel,
    seed: `metoduko-campaign-v1-level-${level}`,
  };
}

export function getCampaignPuzzle(levelNum) {
  const spec = getLevelSpec(levelNum);
  if (campaignCache.has(spec.levelNum)) {
    return campaignCache.get(spec.levelNum);
  }
  const maxTier = spec.levelNum <= 3 ? 2 : spec.levelNum <= 8 ? 3 : 4;
  const puzzle = generatePuzzle(spec.n, spec.seed, {
    maxTierAllowed: maxTier,
    requirePureLogic: true,
  });
  const enriched = { ...puzzle, levelNum: spec.levelNum, difficultyLabel: spec.difficultyLabel };
  campaignCache.set(spec.levelNum, enriched);
  return enriched;
}

export function getDailyPuzzle(dateStr) {
  if (dailyCache.has(dateStr)) {
    return dailyCache.get(dateStr);
  }
  // Weekend challenges are 7x7, weekdays are 6x6
  const dt = new Date(`${dateStr}T12:00:00Z`);
  const day = Number.isNaN(dt.getTime()) ? 1 : dt.getUTCDay();
  const n = day === 0 || day === 6 ? 7 : 6;
  const puzzle = generatePuzzle(n, `metoduko-daily-v1-${dateStr}`, {
    requirePureLogic: true,
  });
  const enriched = {
    ...puzzle,
    dateStr,
    difficultyLabel: n === 7 ? 'Weekend Daily' : 'Daily Puzzle',
  };
  dailyCache.set(dateStr, enriched);
  return enriched;
}

export function getPracticePuzzle(n, seed = Date.now()) {
  const clampedN = Math.max(4, Math.min(9, Math.floor(n)));
  const puzzle = generatePuzzle(clampedN, `practice-${clampedN}-${seed}`, {
    requirePureLogic: true,
  });
  return {
    ...puzzle,
    difficultyLabel: `Free Play ${clampedN}×${clampedN}`,
  };
}
