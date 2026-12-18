import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { countSolutions, solveLogically, isValidSolution, getConflicts } from '../lib/solver.js';
import {
  generatePuzzle,
  getCampaignPuzzle,
  getDailyPuzzle,
  isRegionConnected,
} from '../lib/generator.js';
import {
  GameEngine,
  CELL_EMPTY,
  CELL_CROSS,
  CELL_CAT,
} from '../lib/engine.js';

function makeRowRegions(n) {
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, () => r));
}

test('countSolutions computes exact unconstrained king-free permutation counts (4x4=2, 5x5=14, 6x6=90)', () => {
  assert.equal(countSolutions(makeRowRegions(4), 1000).count, 2);
  assert.equal(countSolutions(makeRowRegions(5), 1000).count, 14);
  assert.equal(countSolutions(makeRowRegions(6), 1000).count, 90);
});

test('Campaign levels 1..20 generate connected, unique-solution, pure-logic solvable puzzles', () => {
  for (let lvl = 1; lvl <= 20; lvl++) {
    const t0 = performance.now();
    const puzzle = getCampaignPuzzle(lvl);
    const dt = performance.now() - t0;

    assert.ok(isValidSolution(puzzle.regions, puzzle.solution), `Level ${lvl} solution valid`);

    for (let reg = 0; reg < puzzle.n; reg++) {
      assert.ok(isRegionConnected(puzzle.regions, reg), `Level ${lvl} region ${reg} connected`);
    }

    const solCheck = countSolutions(puzzle.regions, 2);
    assert.equal(solCheck.count, 1, `Level ${lvl} has unique solution`);

    const logic = solveLogically(puzzle.regions);
    assert.equal(logic.solved, true, `Level ${lvl} is pure-logic solvable`);
    assert.ok(dt < 2000, `Level ${lvl} generated quickly (${dt.toFixed(1)}ms)`);
  }
});

test('8x8 and 9x9 puzzles generate fast and validly', () => {
  for (const n of [8, 9]) {
    const t0 = performance.now();
    const puzzle = generatePuzzle(n, `bench-${n}x${n}`, { requirePureLogic: true });
    const dt = performance.now() - t0;

    assert.equal(puzzle.n, n);
    assert.ok(isValidSolution(puzzle.regions, puzzle.solution));
    for (let reg = 0; reg < n; reg++) {
      assert.ok(isRegionConnected(puzzle.regions, reg), `${n}x${n} region ${reg} connected`);
    }
    assert.equal(countSolutions(puzzle.regions, 2).count, 1, `${n}x${n} unique solution`);
    assert.ok(dt < 1500, `${n}x${n} generated in ${dt.toFixed(1)}ms`);
  }
});

test('Daily puzzle is deterministic for a date', () => {
  const a = getDailyPuzzle('2026-11-27');
  const b = getDailyPuzzle('2026-11-27');
  assert.deepEqual(a.regions, b.regions);
  assert.deepEqual(a.solution, b.solution);
});

test('GameEngine handles placement, conflicts, hearts, loss/refill, undo, serialization, and all 4 power-ups', () => {
  const puzzle = getCampaignPuzzle(1);
  const engine = new GameEngine(puzzle, { mode: 'campaign' });

  assert.equal(engine.hearts, 3);
  assert.equal(engine.status, 'playing');

  // Place first correct cat on row 0
  const c0 = puzzle.solution[0];
  const placeRes = engine.placeCat(0, c0);
  assert.equal(placeRes.ok, true);
  assert.equal(engine.placedCount, 1);
  assert.equal(engine.grid[0][c0], CELL_CAT);

  // Auto Cross marks blocked cells and returns true; calling again returns nothing_to_cross
  const ac1 = engine.useAutoCross();
  assert.equal(ac1.ok, true);
  assert.ok(ac1.crossedCells.length > 0);
  const ac2 = engine.useAutoCross();
  assert.equal(ac2.ok, false);
  assert.equal(ac2.reason, 'nothing_to_cross');

  // Adjacent blocked cells include neighbors of (0, c0)
  const adj = engine.getAdjacentBlockedCells();
  assert.ok(adj.has(`1,${c0}`));

  // Undo reverts Auto Cross marks without touching the placed cat
  assert.equal(engine.undo(), true);
  assert.equal(engine.grid[0][c0], CELL_CAT);
  assert.equal(engine.grid[1][c0], CELL_EMPTY);

  // Nine Lives protects against 1 mistake
  const nl1 = engine.useNineLives();
  assert.equal(nl1.ok, true);
  assert.equal(engine.useNineLives().ok, false);
  const wrongCol = (c0 + 1) % puzzle.n;
  const shieldedMistake = engine.placeCat(0, wrongCol);
  assert.equal(shieldedMistake.ok, false);
  assert.equal(shieldedMistake.shielded, true);
  assert.equal(engine.hearts, 3);
  assert.equal(engine.shieldActive, false);
  assert.ok(shieldedMistake.reasons.some((r) => r.type === 'row' || r.type === 'adjacent'));

  // Three real mistakes trigger lost state, refillHearts recovers
  for (let i = 0; i < 3; i++) {
    const r = engine.placeCat(0, wrongCol);
    assert.equal(r.ok, false);
    assert.equal(r.shielded, false);
  }
  assert.equal(engine.hearts, 0);
  assert.equal(engine.status, 'lost');

  engine.refillHearts();
  assert.equal(engine.hearts, 3);
  assert.equal(engine.status, 'playing');

  // Paw Swipe clears an unsolved row and leaves its solution cell open
  const ps = engine.usePawSwipe(1);
  assert.equal(ps.ok, true);
  assert.equal(ps.row, 1);
  assert.equal(engine.grid[1][puzzle.solution[1]], CELL_EMPTY);
  for (let c = 0; c < puzzle.n; c++) {
    if (c !== puzzle.solution[1]) {
      assert.equal(engine.grid[1][c], CELL_CROSS);
    }
  }

  // Serialization round-trip
  const snap = engine.serialize();
  const restored = GameEngine.deserialize(snap);
  assert.deepEqual(restored.grid, engine.grid);
  assert.equal(restored.placedCount, engine.placedCount);

  // Cat Scan completes remaining cats up to win
  while (restored.status === 'playing') {
    const cs = restored.useCatScan();
    assert.equal(cs.ok, true);
  }
  assert.equal(restored.status, 'won');
  assert.equal(restored.placedCount, puzzle.n);

  // getConflicts unit check
  const conf = getConflicts(puzzle.regions, [[0, c0]], 1, c0);
  assert.equal(conf.valid, false);
  assert.ok(conf.reasons.some((x) => x.type === 'col'));
  assert.ok(conf.reasons.some((x) => x.type === 'adjacent'));
});

test('PWA manifest, PNG icons (IHDR dimensions), and service worker precache assets are valid', async () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const manifestRaw = await fs.readFile(path.join(rootDir, 'public', 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(manifestRaw);

  assert.equal(manifest.name, 'MetoDuko — Cat Logic Puzzle');
  assert.equal(manifest.short_name, 'MetoDuko');
  assert.equal(manifest.display, 'standalone');

  const pngIcons = manifest.icons.filter((ic) => ic.type === 'image/png');
  assert.ok(pngIcons.some((ic) => ic.sizes === '192x192'));
  assert.ok(pngIcons.some((ic) => ic.sizes === '512x512' && ic.purpose === 'any'));
  assert.ok(pngIcons.some((ic) => ic.sizes === '512x512' && ic.purpose === 'maskable'));

  const pngFilesToCheck = [
    ...pngIcons.map((ic) => ({ rel: path.join('public', ic.src.replace(/^\.?\//, '')), sizes: ic.sizes })),
    { rel: 'public/icons/apple-touch-icon.png', sizes: '180x180' },
  ];

  const pngMagic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  for (const item of pngFilesToCheck) {
    const buf = await fs.readFile(path.join(rootDir, item.rel));
    assert.ok(buf.subarray(0, 8).equals(pngMagic), `${item.rel} has PNG header`);
    assert.equal(buf.toString('ascii', 12, 16), 'IHDR', `${item.rel} has IHDR chunk`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const [expW, expH] = item.sizes.split('x').map(Number);
    assert.equal(width, expW, `${item.rel} width matches ${expW}`);
    assert.equal(height, expH, `${item.rel} height matches ${expH}`);
  }

  const nojekyllStat = await fs.stat(path.join(rootDir, 'public', '.nojekyll'));
  assert.ok(nojekyllStat.isFile(), 'public/.nojekyll exists for GitHub Pages');

  const swSrc = await fs.readFile(path.join(rootDir, 'public', 'sw.js'), 'utf8');
  const match = swSrc.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
  assert.ok(match, 'public/sw.js defines PRECACHE_URLS');
  const entries = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 6, 'public/sw.js precaches core shell & icons');
  assert.ok(entries.some((e) => e.endsWith('/sounds/cat-meow.m4a')), 'public/sw.js precaches cat meow audio');

  for (const rel of entries) {
    const target =
      rel === '/' || rel === './'
        ? path.join('app', 'page.js')
        : path.join('public', rel.replace(/^\.?\//, ''));
    const stat = await fs.stat(path.join(rootDir, target));
    assert.ok(stat.isFile(), `Precache target exists: ${rel} -> ${target}`);
    assert.ok(stat.size > 0, `Precache target is non-empty: ${rel}`);
  }
});
