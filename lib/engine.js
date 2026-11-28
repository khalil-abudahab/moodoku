import { getConflicts, solveLogically } from './solver.js';

export const CELL_EMPTY = 0;
export const CELL_CROSS = 1;
export const CELL_CAT = 2;

export class GameEngine {
  constructor(puzzle, options = {}) {
    this.puzzle = puzzle;
    this.n = puzzle.n;
    this.mode = options.mode || 'campaign';
    this.autoCrossOnPlace = Boolean(options.autoCrossOnPlace);

    this.grid = Array.from({ length: this.n }, () => new Array(this.n).fill(CELL_EMPTY));
    this.maxHearts = 3;
    this.hearts = 3;
    this.shieldActive = false;
    this.placedCount = 0;
    this.status = 'playing'; // 'playing' | 'won' | 'lost'
    this.mistakes = 0;
    this.powerUpsUsed = 0;
    this.elapsedSeconds = 0;
    this.undoStack = [];
  }

  getPlacedCats() {
    const cats = [];
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        if (this.grid[r][c] === CELL_CAT) cats.push([r, c]);
      }
    }
    return cats;
  }

  _cloneGrid() {
    return this.grid.map((row) => row.slice());
  }

  _pushUndo() {
    this.undoStack.push(this._cloneGrid());
    if (this.undoStack.length > 60) {
      this.undoStack.shift();
    }
  }

  _computeAutoCrossFromCats(catCoords) {
    const blocked = [];
    const seen = new Set();
    const regionSet = new Set();
    const rowSet = new Set();
    const colSet = new Set();

    for (const [cr, cc] of catCoords) {
      rowSet.add(cr);
      colSet.add(cc);
      regionSet.add(this.puzzle.regions[cr][cc]);
    }

    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        if (this.grid[r][c] !== CELL_EMPTY) continue;
        let isBlocked = rowSet.has(r) || colSet.has(c) || regionSet.has(this.puzzle.regions[r][c]);
        if (!isBlocked) {
          for (const [cr, cc] of catCoords) {
            if (Math.abs(cr - r) <= 1 && Math.abs(cc - c) <= 1) {
              isBlocked = true;
              break;
            }
          }
        }
        if (isBlocked) {
          const key = `${r},${c}`;
          if (!seen.has(key)) {
            seen.add(key);
            blocked.push([r, c]);
          }
        }
      }
    }
    return blocked;
  }

  placeCat(r, c) {
    if (this.status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }
    if (r < 0 || r >= this.n || c < 0 || c >= this.n) {
      return { ok: false, reason: 'out_of_bounds' };
    }
    if (this.grid[r][c] === CELL_CAT) {
      return { ok: false, reason: 'already_placed' };
    }

    if (this.puzzle.solution[r] === c) {
      this.grid[r][c] = CELL_CAT;
      this.placedCount++;

      let autoCrossedCells = [];
      if (this.autoCrossOnPlace) {
        autoCrossedCells = this._computeAutoCrossFromCats([[r, c]]);
        for (const [ar, ac] of autoCrossedCells) {
          this.grid[ar][ac] = CELL_CROSS;
        }
      }

      if (this.placedCount === this.n) {
        this.status = 'won';
      }

      return {
        ok: true,
        placed: true,
        won: this.status === 'won',
        autoCrossedCells,
      };
    }

    // Wrong cell! Gather visible rule conflicts first
    const conflict = getConflicts(this.puzzle.regions, this.getPlacedCats(), r, c);
    const reasons =
      conflict.reasons.length > 0
        ? conflict.reasons
        : [{ type: 'solution', conflictCell: null }];

    if (this.shieldActive) {
      this.shieldActive = false;
      return {
        ok: false,
        shielded: true,
        hearts: this.hearts,
        lost: false,
        reasons,
      };
    }

    this.mistakes++;
    this.hearts = Math.max(0, this.hearts - 1);
    if (this.hearts === 0) {
      this.status = 'lost';
    }

    return {
      ok: false,
      shielded: false,
      hearts: this.hearts,
      lost: this.status === 'lost',
      reasons,
    };
  }

  toggleCross(r, c, forceState = null) {
    if (this.status !== 'playing') return false;
    if (r < 0 || r >= this.n || c < 0 || c >= this.n) return false;
    if (this.grid[r][c] === CELL_CAT) return false;

    const current = this.grid[r][c];
    const next =
      forceState !== null ? forceState : current === CELL_CROSS ? CELL_EMPTY : CELL_CROSS;
    if (next !== CELL_EMPTY && next !== CELL_CROSS) return false;
    if (current === next) return false;

    this._pushUndo();
    this.grid[r][c] = next;
    return true;
  }

  clearCrosses() {
    if (this.status !== 'playing') return false;
    let hasCross = false;
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        if (this.grid[r][c] === CELL_CROSS) {
          hasCross = true;
          break;
        }
      }
      if (hasCross) break;
    }
    if (!hasCross) return false;

    this._pushUndo();
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        if (this.grid[r][c] === CELL_CROSS) {
          this.grid[r][c] = CELL_EMPTY;
        }
      }
    }
    return true;
  }

  undo() {
    if (this.status !== 'playing' || this.undoStack.length === 0) return false;
    const prev = this.undoStack.pop();
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        if (this.grid[r][c] !== CELL_CAT && prev[r][c] !== CELL_CAT) {
          this.grid[r][c] = prev[r][c];
        }
      }
    }
    return true;
  }

  getAdjacentBlockedCells() {
    const blocked = new Set();
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        if (this.grid[r][c] === CELL_CAT) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < this.n && nc >= 0 && nc < this.n) {
                blocked.add(`${nr},${nc}`);
              }
            }
          }
        }
      }
    }
    return blocked;
  }

  useCatScan() {
    if (this.status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }

    const remaining = [];
    for (let r = 0; r < this.n; r++) {
      const c = this.puzzle.solution[r];
      if (this.grid[r][c] !== CELL_CAT) {
        remaining.push([r, c]);
      }
    }
    if (remaining.length === 0) {
      return { ok: false, reason: 'already_complete' };
    }

    // Try finding a cell directly deducible from current board state
    const crossMatrix = this.grid.map((row) => row.map((v) => v === CELL_CROSS));
    const logic = solveLogically(this.puzzle.regions, this.getPlacedCats(), crossMatrix);
    const placeStep = logic.steps.find(
      (s) => s.type === 'place' && this.grid[s.r][s.c] !== CELL_CAT
    );

    let targetR;
    let targetC;
    let reasonText;

    if (placeStep && this.puzzle.solution[placeStep.r] === placeStep.c) {
      targetR = placeStep.r;
      targetC = placeStep.c;
      reasonText = placeStep.reason;
    } else {
      const firstElim = logic.steps.find((s) => s.type === 'eliminate');
      [targetR, targetC] = remaining[0];
      reasonText = firstElim
        ? `Cat Scan deduced a guaranteed safe spot (${firstElim.reason})`
        : 'Cat Scan spotted a guaranteed safe spot for a cat!';
    }

    this.grid[targetR][targetC] = CELL_CAT;
    this.placedCount++;
    this.powerUpsUsed++;

    let autoCrossedCells = [];
    if (this.autoCrossOnPlace) {
      autoCrossedCells = this._computeAutoCrossFromCats([[targetR, targetC]]);
      for (const [ar, ac] of autoCrossedCells) {
        this.grid[ar][ac] = CELL_CROSS;
      }
    }

    if (this.placedCount === this.n) {
      this.status = 'won';
    }

    return {
      ok: true,
      cell: [targetR, targetC],
      reason: reasonText,
      won: this.status === 'won',
      autoCrossedCells,
    };
  }

  usePawSwipe(rowIndex = null) {
    if (this.status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }

    let targetRow = rowIndex;
    if (targetRow !== null) {
      if (targetRow < 0 || targetRow >= this.n) {
        return { ok: false, reason: 'invalid_row' };
      }
      const solC = this.puzzle.solution[targetRow];
      const hasCat = this.grid[targetRow][solC] === CELL_CAT;
      let hasWork = this.grid[targetRow][solC] === CELL_CROSS;
      for (let c = 0; c < this.n; c++) {
        if (c !== solC && this.grid[targetRow][c] === CELL_EMPTY) {
          hasWork = true;
          break;
        }
      }
      if (hasCat && !hasWork) {
        return { ok: false, reason: 'row_already_cleared' };
      }
    } else {
      // Auto-pick the unsolved row with the most unmarked cells
      let bestScore = -1;
      for (let r = 0; r < this.n; r++) {
        const solC = this.puzzle.solution[r];
        if (this.grid[r][solC] === CELL_CAT) continue;
        let unmarked = this.grid[r][solC] === CELL_CROSS ? 1 : 0;
        for (let c = 0; c < this.n; c++) {
          if (c !== solC && this.grid[r][c] === CELL_EMPTY) unmarked++;
        }
        if (unmarked > bestScore) {
          bestScore = unmarked;
          targetRow = r;
        }
      }
      if (targetRow === null || bestScore <= 0) {
        return { ok: false, reason: 'nothing_to_swipe' };
      }
    }

    this._pushUndo();
    const solC = this.puzzle.solution[targetRow];
    const crossedCells = [];

    if (this.grid[targetRow][solC] === CELL_CROSS) {
      this.grid[targetRow][solC] = CELL_EMPTY;
    }

    for (let c = 0; c < this.n; c++) {
      if (c !== solC && this.grid[targetRow][c] === CELL_EMPTY) {
        this.grid[targetRow][c] = CELL_CROSS;
        crossedCells.push([targetRow, c]);
      }
    }

    this.powerUpsUsed++;
    return {
      ok: true,
      row: targetRow,
      crossedCells,
      safeCell: [targetRow, solC],
    };
  }

  useNineLives() {
    if (this.status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }
    if (this.shieldActive) {
      return { ok: false, reason: 'already_active' };
    }
    this.shieldActive = true;
    this.powerUpsUsed++;
    return { ok: true };
  }

  useAutoCross() {
    if (this.status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }
    const cats = this.getPlacedCats();
    if (cats.length === 0) {
      return { ok: false, reason: 'nothing_to_cross' };
    }
    const crossedCells = this._computeAutoCrossFromCats(cats);
    if (crossedCells.length === 0) {
      return { ok: false, reason: 'nothing_to_cross' };
    }

    this._pushUndo();
    for (const [r, c] of crossedCells) {
      this.grid[r][c] = CELL_CROSS;
    }
    this.powerUpsUsed++;
    return { ok: true, crossedCells };
  }

  refillHearts() {
    this.hearts = this.maxHearts;
    this.status = this.placedCount === this.n ? 'won' : 'playing';
  }

  serialize() {
    return {
      puzzleId: this.puzzle.id,
      mode: this.mode,
      levelNum: this.puzzle.levelNum || null,
      dateStr: this.puzzle.dateStr || null,
      n: this.n,
      regions: this.puzzle.regions,
      solution: this.puzzle.solution,
      difficultyLabel: this.puzzle.difficultyLabel || '',
      grid: this._cloneGrid(),
      hearts: this.hearts,
      shieldActive: this.shieldActive,
      placedCount: this.placedCount,
      status: this.status,
      mistakes: this.mistakes,
      powerUpsUsed: this.powerUpsUsed,
      elapsedSeconds: this.elapsedSeconds,
    };
  }

  static deserialize(data, overridePuzzle = null) {
    const puzzle = overridePuzzle || {
      id: data.puzzleId,
      n: data.n,
      regions: data.regions,
      solution: data.solution,
      levelNum: data.levelNum,
      dateStr: data.dateStr,
      difficultyLabel: data.difficultyLabel,
    };
    const engine = new GameEngine(puzzle, { mode: data.mode || 'campaign' });
    engine.grid = data.grid.map((row) => row.slice());
    engine.hearts = typeof data.hearts === 'number' ? data.hearts : 3;
    engine.shieldActive = Boolean(data.shieldActive);
    engine.placedCount = typeof data.placedCount === 'number' ? data.placedCount : engine.getPlacedCats().length;
    engine.status = data.status || 'playing';
    engine.mistakes = data.mistakes || 0;
    engine.powerUpsUsed = data.powerUpsUsed || 0;
    engine.elapsedSeconds = data.elapsedSeconds || 0;
    return engine;
  }
}
