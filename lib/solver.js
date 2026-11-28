/**
 * Exact MRV bitmask/backtracking solver & human-style pure-logic deductive solver
 * for MetoDuko (1 cat per row, col, region; no two cats touching even diagonally).
 */

export function isValidSolution(regions, placement) {
  const n = regions.length;
  if (!Array.isArray(placement) || placement.length !== n) return false;

  const colUsed = new Uint8Array(n);
  const regUsed = new Uint8Array(n);

  for (let r = 0; r < n; r++) {
    const c = placement[r];
    if (!Number.isInteger(c) || c < 0 || c >= n) return false;
    if (colUsed[c]) return false;
    colUsed[c] = 1;

    const reg = regions[r][c];
    if (!Number.isInteger(reg) || reg < 0 || reg >= n) return false;
    if (regUsed[reg]) return false;
    regUsed[reg] = 1;

    if (r > 0 && Math.abs(placement[r - 1] - c) <= 1) return false;
  }
  return true;
}

function extractCatCoords(regions, cats) {
  const n = regions.length;
  if (!cats) return [];
  // Support N x N state grid (where 2 indicates CAT)
  if (
    Array.isArray(cats) &&
    cats.length === n &&
    Array.isArray(cats[0]) &&
    cats[0].length === n &&
    typeof cats[0][0] === 'number'
  ) {
    const coords = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (cats[r][c] === 2) coords.push([r, c]);
      }
    }
    return coords;
  }
  // Support array of [r, c] pairs
  return cats;
}

export function getConflicts(regions, cats, r, c) {
  const reasons = [];
  const targetReg = regions[r][c];
  const coords = extractCatCoords(regions, cats);

  for (const [cr, cc] of coords) {
    if (cr === r && cc === c) continue;
    if (cr === r) {
      reasons.push({ type: 'row', conflictCell: [cr, cc] });
    }
    if (cc === c) {
      reasons.push({ type: 'col', conflictCell: [cr, cc] });
    }
    if (regions[cr][cc] === targetReg) {
      reasons.push({ type: 'region', conflictCell: [cr, cc] });
    }
    if (Math.abs(cr - r) <= 1 && Math.abs(cc - c) <= 1) {
      reasons.push({ type: 'adjacent', conflictCell: [cr, cc] });
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

/**
 * Exact solver with Minimum Remaining Values (MRV) over unassigned regions.
 * Returns { count, solutions } where each solution is an array sol[r] = c.
 */
export function countSolutions(regions, limit = 2) {
  const n = regions.length;
  const regionCells = Array.from({ length: n }, () => []);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const reg = regions[r][c];
      if (reg >= 0 && reg < n) {
        regionCells[reg].push([r, c]);
      }
    }
  }

  // If any region is empty, 0 solutions
  for (let reg = 0; reg < n; reg++) {
    if (regionCells[reg].length === 0) {
      return { count: 0, solutions: [] };
    }
  }

  const rowUsed = new Uint8Array(n);
  const colUsed = new Uint8Array(n);
  const regUsed = new Uint8Array(n);
  const adjBlock = Array.from({ length: n }, () => new Uint8Array(n));
  const placement = new Int16Array(n).fill(-1);

  let count = 0;
  const solutions = [];

  function backtrack(placed) {
    if (count >= limit) return;
    if (placed === n) {
      count++;
      solutions.push(Array.from(placement));
      return;
    }

    // MRV: choose unassigned region with fewest valid candidate cells
    let bestReg = -1;
    let bestCandidates = null;
    let bestLen = Infinity;

    for (let reg = 0; reg < n; reg++) {
      if (regUsed[reg]) continue;
      const cells = regionCells[reg];
      const candidates = [];
      for (let i = 0; i < cells.length; i++) {
        const [r, c] = cells[i];
        if (!rowUsed[r] && !colUsed[c] && adjBlock[r][c] === 0) {
          candidates.push(cells[i]);
        }
      }
      if (candidates.length === 0) {
        return; // Dead end
      }
      if (candidates.length < bestLen) {
        bestLen = candidates.length;
        bestReg = reg;
        bestCandidates = candidates;
        if (bestLen === 1) break;
      }
    }

    regUsed[bestReg] = 1;
    for (let i = 0; i < bestCandidates.length; i++) {
      const [r, c] = bestCandidates[i];
      rowUsed[r] = 1;
      colUsed[c] = 1;
      placement[r] = c;

      const rMin = Math.max(0, r - 1);
      const rMax = Math.min(n - 1, r + 1);
      const cMin = Math.max(0, c - 1);
      const cMax = Math.min(n - 1, c + 1);
      for (let rr = rMin; rr <= rMax; rr++) {
        for (let cc = cMin; cc <= cMax; cc++) {
          adjBlock[rr][cc]++;
        }
      }

      backtrack(placed + 1);

      for (let rr = rMin; rr <= rMax; rr++) {
        for (let cc = cMin; cc <= cMax; cc++) {
          adjBlock[rr][cc]--;
        }
      }
      placement[r] = -1;
      colUsed[c] = 0;
      rowUsed[r] = 0;

      if (count >= limit) break;
    }
    regUsed[bestReg] = 0;
  }

  backtrack(0);
  return { count, solutions };
}

/**
 * Human-style deductive solver (no guessing).
 * Optionally accepts initialCats (Array<[r, c]>) and initialCrosses (Set/2D boolean)
 * so Cat Scan can explain the next logical move from the player's current board.
 */
export function solveLogically(regions, initialCats = null, initialCrosses = null) {
  const n = regions.length;
  const regionCells = Array.from({ length: n }, () => []);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      regionCells[regions[r][c]].push([r, c]);
    }
  }

  function createState() {
    const cand = Array.from({ length: n }, () => new Uint8Array(n).fill(1));
    const catInRow = new Int16Array(n).fill(-1);
    const catInCol = new Int16Array(n).fill(-1);
    const catInReg = new Int16Array(n).fill(-1);
    return { cand, catInRow, catInCol, catInReg, placedCount: 0 };
  }

  function cloneState(st) {
    return {
      cand: st.cand.map((row) => new Uint8Array(row)),
      catInRow: new Int16Array(st.catInRow),
      catInCol: new Int16Array(st.catInCol),
      catInReg: new Int16Array(st.catInReg),
      placedCount: st.placedCount,
    };
  }

  function placeCatInState(st, r, c) {
    if (st.catInRow[r] !== -1 || st.catInCol[c] !== -1) return false;
    const reg = regions[r][c];
    if (st.catInReg[reg] !== -1) return false;
    if (!st.cand[r][c]) return false;

    st.catInRow[r] = c;
    st.catInCol[c] = r;
    st.catInReg[reg] = 1;
    st.placedCount++;

    for (let i = 0; i < n; i++) {
      st.cand[r][i] = 0;
      st.cand[i][c] = 0;
    }
    for (const [rr, cc] of regionCells[reg]) {
      st.cand[rr][cc] = 0;
    }
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) {
          st.cand[rr][cc] = 0;
        }
      }
    }
    return true;
  }

  function getRowCandidates(st, r) {
    const res = [];
    for (let c = 0; c < n; c++) {
      if (st.cand[r][c]) res.push([r, c]);
    }
    return res;
  }

  function getColCandidates(st, c) {
    const res = [];
    for (let r = 0; r < n; r++) {
      if (st.cand[r][c]) res.push([r, c]);
    }
    return res;
  }

  function getRegCandidates(st, reg) {
    const res = [];
    const cells = regionCells[reg];
    for (let i = 0; i < cells.length; i++) {
      const [r, c] = cells[i];
      if (st.cand[r][c]) res.push(cells[i]);
    }
    return res;
  }

  function hasContradiction(st) {
    for (let i = 0; i < n; i++) {
      if (st.catInRow[i] === -1 && getRowCandidates(st, i).length === 0) return true;
      if (st.catInCol[i] === -1 && getColCandidates(st, i).length === 0) return true;
      if (st.catInReg[i] === -1 && getRegCandidates(st, i).length === 0) return true;
    }
    return false;
  }

  function applyTier1(st, steps, recordSteps) {
    // Naked/Hidden Singles across regions, rows, cols
    for (let reg = 0; reg < n; reg++) {
      if (st.catInReg[reg] !== -1) continue;
      const cells = getRegCandidates(st, reg);
      if (cells.length === 1) {
        const [r, c] = cells[0];
        placeCatInState(st, r, c);
        if (recordSteps) {
          steps.push({
            type: 'place',
            r,
            c,
            tier: 1,
            reason: 'Only possible cell left in this color region.',
          });
        }
        return true;
      }
    }
    for (let r = 0; r < n; r++) {
      if (st.catInRow[r] !== -1) continue;
      const cells = getRowCandidates(st, r);
      if (cells.length === 1) {
        const [, c] = cells[0];
        placeCatInState(st, r, c);
        if (recordSteps) {
          steps.push({
            type: 'place',
            r,
            c,
            tier: 1,
            reason: `Only valid cell remaining in Row ${r + 1}.`,
          });
        }
        return true;
      }
    }
    for (let c = 0; c < n; c++) {
      if (st.catInCol[c] !== -1) continue;
      const cells = getColCandidates(st, c);
      if (cells.length === 1) {
        const [r] = cells[0];
        placeCatInState(st, r, c);
        if (recordSteps) {
          steps.push({
            type: 'place',
            r,
            c,
            tier: 1,
            reason: `Only valid cell remaining in Column ${c + 1}.`,
          });
        }
        return true;
      }
    }
    return false;
  }

  function applyTier2(st, steps, recordSteps) {
    let changed = false;

    // 2a. Region-to-Line locking
    for (let reg = 0; reg < n; reg++) {
      if (st.catInReg[reg] !== -1) continue;
      const cells = getRegCandidates(st, reg);
      if (cells.length === 0) continue;

      const firstR = cells[0][0];
      const firstC = cells[0][1];
      const sameRow = cells.every(([r]) => r === firstR);
      const sameCol = cells.every(([, c]) => c === firstC);

      if (sameRow) {
        for (let c = 0; c < n; c++) {
          if (st.cand[firstR][c] && regions[firstR][c] !== reg) {
            st.cand[firstR][c] = 0;
            changed = true;
            if (recordSteps) {
              steps.push({
                type: 'eliminate',
                r: firstR,
                c,
                tier: 2,
                reason: `A region is confined to Row ${firstR + 1}, blocking other cells in that row.`,
              });
            }
          }
        }
        if (changed) return true;
      }
      if (sameCol) {
        for (let r = 0; r < n; r++) {
          if (st.cand[r][firstC] && regions[r][firstC] !== reg) {
            st.cand[r][firstC] = 0;
            changed = true;
            if (recordSteps) {
              steps.push({
                type: 'eliminate',
                r,
                c: firstC,
                tier: 2,
                reason: `A region is confined to Column ${firstC + 1}, blocking other cells in that column.`,
              });
            }
          }
        }
        if (changed) return true;
      }
    }

    // 2b. Line-to-Region locking
    for (let r = 0; r < n; r++) {
      if (st.catInRow[r] !== -1) continue;
      const cells = getRowCandidates(st, r);
      if (cells.length === 0) continue;
      const reg = regions[cells[0][0]][cells[0][1]];
      if (cells.every(([rr, cc]) => regions[rr][cc] === reg)) {
        for (const [rr, cc] of regionCells[reg]) {
          if (rr !== r && st.cand[rr][cc]) {
            st.cand[rr][cc] = 0;
            changed = true;
            if (recordSteps) {
              steps.push({
                type: 'eliminate',
                r: rr,
                c: cc,
                tier: 2,
                reason: `Row ${r + 1} requires a cat inside this region, clearing the rest of the region.`,
              });
            }
          }
        }
        if (changed) return true;
      }
    }

    for (let c = 0; c < n; c++) {
      if (st.catInCol[c] !== -1) continue;
      const cells = getColCandidates(st, c);
      if (cells.length === 0) continue;
      const reg = regions[cells[0][0]][cells[0][1]];
      if (cells.every(([rr, cc]) => regions[rr][cc] === reg)) {
        for (const [rr, cc] of regionCells[reg]) {
          if (cc !== c && st.cand[rr][cc]) {
            st.cand[rr][cc] = 0;
            changed = true;
            if (recordSteps) {
              steps.push({
                type: 'eliminate',
                r: rr,
                c: cc,
                tier: 2,
                reason: `Column ${c + 1} requires a cat inside this region, clearing the rest of the region.`,
              });
            }
          }
        }
        if (changed) return true;
      }
    }

    // 2c. Common Neighbor Elimination across any active unit (region, row, col)
    const units = [];
    for (let reg = 0; reg < n; reg++) {
      if (st.catInReg[reg] === -1) units.push({ label: 'a color region', cells: getRegCandidates(st, reg) });
    }
    for (let r = 0; r < n; r++) {
      if (st.catInRow[r] === -1) units.push({ label: `Row ${r + 1}`, cells: getRowCandidates(st, r) });
    }
    for (let c = 0; c < n; c++) {
      if (st.catInCol[c] === -1) units.push({ label: `Column ${c + 1}`, cells: getColCandidates(st, c) });
    }

    for (const unit of units) {
      if (unit.cells.length < 2 || unit.cells.length > 5) continue;
      // Check bounding box of unit candidates; an external common neighbor must be within 1 of all cells
      let minR = n, maxR = -1, minC = n, maxC = -1;
      for (const [ur, uc] of unit.cells) {
        if (ur < minR) minR = ur;
        if (ur > maxR) maxR = ur;
        if (uc < minC) minC = uc;
        if (uc > maxC) maxC = uc;
      }
      if (maxR - minR > 2 || maxC - minC > 2) continue;

      const unitSet = new Set(unit.cells.map(([ur, uc]) => ur * n + uc));
      const rLo = Math.max(0, maxR - 1);
      const rHi = Math.min(n - 1, minR + 1);
      const cLo = Math.max(0, maxC - 1);
      const cHi = Math.min(n - 1, minC + 1);

      for (let r = rLo; r <= rHi; r++) {
        for (let c = cLo; c <= cHi; c++) {
          if (!st.cand[r][c] || unitSet.has(r * n + c)) continue;
          const touchesAll = unit.cells.every(
            ([ur, uc]) => Math.abs(ur - r) <= 1 && Math.abs(uc - c) <= 1
          );
          if (touchesAll) {
            st.cand[r][c] = 0;
            changed = true;
            if (recordSteps) {
              steps.push({
                type: 'eliminate',
                r,
                c,
                tier: 2,
                reason: `Every remaining candidate in ${unit.label} touches this cell, so no cat can sit here.`,
              });
            }
          }
        }
      }
      if (changed) return true;
    }

    return false;
  }

  function applyTier3(st, steps, recordSteps) {
    // Naked Pairs and Triples across Regions<->Rows, Regions<->Cols, Rows<->Cols
    const unplacedRegs = [];
    for (let reg = 0; reg < n; reg++) {
      if (st.catInReg[reg] === -1) unplacedRegs.push(reg);
    }
    const unplacedRows = [];
    for (let r = 0; r < n; r++) {
      if (st.catInRow[r] === -1) unplacedRows.push(r);
    }
    const unplacedCols = [];
    for (let c = 0; c < n; c++) {
      if (st.catInCol[c] === -1) unplacedCols.push(c);
    }

    function checkSubsets(primaryIds, getMaskFn, targetIds, eliminateFn, desc) {
      const masks = primaryIds.map((id) => ({ id, mask: getMaskFn(id) }));
      // Pairs (k = 2)
      for (let i = 0; i < masks.length; i++) {
        if (popcount(masks[i].mask) > 2 || masks[i].mask === 0) continue;
        for (let j = i + 1; j < masks.length; j++) {
          if (popcount(masks[j].mask) > 2 || masks[j].mask === 0) continue;
          const union = masks[i].mask | masks[j].mask;
          if (popcount(union) === 2) {
            const pSet = new Set([masks[i].id, masks[j].id]);
            if (eliminateFn(pSet, union, desc)) return true;
          }
        }
      }
      // Triples (k = 3)
      for (let i = 0; i < masks.length; i++) {
        if (popcount(masks[i].mask) > 3 || masks[i].mask === 0) continue;
        for (let j = i + 1; j < masks.length; j++) {
          if (popcount(masks[j].mask) > 3 || masks[j].mask === 0) continue;
          const u2 = masks[i].mask | masks[j].mask;
          if (popcount(u2) > 3) continue;
          for (let k = j + 1; k < masks.length; k++) {
            if (popcount(masks[k].mask) > 3 || masks[k].mask === 0) continue;
            const union = u2 | masks[k].mask;
            if (popcount(union) === 3) {
              const pSet = new Set([masks[i].id, masks[j].id, masks[k].id]);
              if (eliminateFn(pSet, union, desc)) return true;
            }
          }
        }
      }
      return false;
    }

    function popcount(x) {
      let c = 0;
      while (x) {
        x &= x - 1;
        c++;
      }
      return c;
    }

    // Regions confined to k rows -> eliminate other regions in those rows
    if (
      checkSubsets(
        unplacedRegs,
        (reg) => {
          let m = 0;
          for (const [r, c] of regionCells[reg]) if (st.cand[r][c]) m |= 1 << r;
          return m;
        },
        unplacedRows,
        (regSet, rowMask, desc) => {
          let changed = false;
          for (let r = 0; r < n; r++) {
            if (!(rowMask & (1 << r))) continue;
            for (let c = 0; c < n; c++) {
              if (st.cand[r][c] && !regSet.has(regions[r][c])) {
                st.cand[r][c] = 0;
                changed = true;
                if (recordSteps) steps.push({ type: 'eliminate', r, c, tier: 3, reason: desc });
              }
            }
          }
          return changed;
        },
        'Paired regions claim those rows exclusively, eliminating other regions there.'
      )
    ) {
      return true;
    }

    // Regions confined to k cols -> eliminate other regions in those cols
    if (
      checkSubsets(
        unplacedRegs,
        (reg) => {
          let m = 0;
          for (const [r, c] of regionCells[reg]) if (st.cand[r][c]) m |= 1 << c;
          return m;
        },
        unplacedCols,
        (regSet, colMask, desc) => {
          let changed = false;
          for (let c = 0; c < n; c++) {
            if (!(colMask & (1 << c))) continue;
            for (let r = 0; r < n; r++) {
              if (st.cand[r][c] && !regSet.has(regions[r][c])) {
                st.cand[r][c] = 0;
                changed = true;
                if (recordSteps) steps.push({ type: 'eliminate', r, c, tier: 3, reason: desc });
              }
            }
          }
          return changed;
        },
        'Paired regions claim those columns exclusively, eliminating other regions there.'
      )
    ) {
      return true;
    }

    // Rows confined to k regions -> eliminate other rows inside those regions
    if (
      checkSubsets(
        unplacedRows,
        (r) => {
          let m = 0;
          for (let c = 0; c < n; c++) if (st.cand[r][c]) m |= 1 << regions[r][c];
          return m;
        },
        unplacedRegs,
        (rowSet, regMask, desc) => {
          let changed = false;
          for (let reg = 0; reg < n; reg++) {
            if (!(regMask & (1 << reg))) continue;
            for (const [r, c] of regionCells[reg]) {
              if (st.cand[r][c] && !rowSet.has(r)) {
                st.cand[r][c] = 0;
                changed = true;
                if (recordSteps) steps.push({ type: 'eliminate', r, c, tier: 3, reason: desc });
              }
            }
          }
          return changed;
        },
        'Paired rows claim those color regions exclusively, clearing cells from other rows.'
      )
    ) {
      return true;
    }

    // Cols confined to k regions -> eliminate other cols inside those regions
    if (
      checkSubsets(
        unplacedCols,
        (c) => {
          let m = 0;
          for (let r = 0; r < n; r++) if (st.cand[r][c]) m |= 1 << regions[r][c];
          return m;
        },
        unplacedRegs,
        (colSet, regMask, desc) => {
          let changed = false;
          for (let reg = 0; reg < n; reg++) {
            if (!(regMask & (1 << reg))) continue;
            for (const [r, c] of regionCells[reg]) {
              if (st.cand[r][c] && !colSet.has(c)) {
                st.cand[r][c] = 0;
                changed = true;
                if (recordSteps) steps.push({ type: 'eliminate', r, c, tier: 3, reason: desc });
              }
            }
          }
          return changed;
        },
        'Paired columns claim those color regions exclusively, clearing cells from other columns.'
      )
    ) {
      return true;
    }

    // Rows confined to k cols -> eliminate other rows in those cols
    if (
      checkSubsets(
        unplacedRows,
        (r) => {
          let m = 0;
          for (let c = 0; c < n; c++) if (st.cand[r][c]) m |= 1 << c;
          return m;
        },
        unplacedCols,
        (rowSet, colMask, desc) => {
          let changed = false;
          for (let c = 0; c < n; c++) {
            if (!(colMask & (1 << c))) continue;
            for (let r = 0; r < n; r++) {
              if (st.cand[r][c] && !rowSet.has(r)) {
                st.cand[r][c] = 0;
                changed = true;
                if (recordSteps) steps.push({ type: 'eliminate', r, c, tier: 3, reason: desc });
              }
            }
          }
          return changed;
        },
        'Paired rows are confined to matching columns, eliminating other rows in those columns.'
      )
    ) {
      return true;
    }

    // Cols confined to k rows -> eliminate other cols in those rows
    if (
      checkSubsets(
        unplacedCols,
        (c) => {
          let m = 0;
          for (let r = 0; r < n; r++) if (st.cand[r][c]) m |= 1 << r;
          return m;
        },
        unplacedRows,
        (colSet, rowMask, desc) => {
          let changed = false;
          for (let r = 0; r < n; r++) {
            if (!(rowMask & (1 << r))) continue;
            for (let c = 0; c < n; c++) {
              if (st.cand[r][c] && !colSet.has(c)) {
                st.cand[r][c] = 0;
                changed = true;
                if (recordSteps) steps.push({ type: 'eliminate', r, c, tier: 3, reason: desc });
              }
            }
          }
          return changed;
        },
        'Paired columns are confined to matching rows, eliminating other columns in those rows.'
      )
    ) {
      return true;
    }

    return false;
  }

  function applyTier4(st, steps, recordSteps) {
    // 1-step forcing contradiction: trial placement + Tier 1/2 propagation
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!st.cand[r][c]) continue;
        const trial = cloneState(st);
        placeCatInState(trial, r, c);
        let guard = 0;
        while (guard++ < n * n) {
          if (hasContradiction(trial)) {
            st.cand[r][c] = 0;
            if (recordSteps) {
              steps.push({
                type: 'eliminate',
                r,
                c,
                tier: 4,
                reason: 'Placing a cat here would force a contradiction elsewhere on the board.',
              });
            }
            return true;
          }
          if (applyTier1(trial, null, false)) continue;
          if (applyTier2(trial, null, false)) continue;
          break;
        }
        if (hasContradiction(trial)) {
          st.cand[r][c] = 0;
          if (recordSteps) {
            steps.push({
              type: 'eliminate',
              r,
              c,
              tier: 4,
              reason: 'Placing a cat here would force a contradiction elsewhere on the board.',
            });
          }
          return true;
        }
      }
    }
    return false;
  }

  const st = createState();
  if (initialCats) {
    for (const [r, c] of extractCatCoords(regions, initialCats)) {
      placeCatInState(st, r, c);
    }
  }
  if (initialCrosses) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (initialCrosses[r]?.[c]) {
          st.cand[r][c] = 0;
        }
      }
    }
  }

  const steps = [];
  let maxTier = 1;
  let guard = 0;

  while (st.placedCount < n && guard++ < n * n * 4) {
    if (hasContradiction(st)) break;

    if (applyTier1(st, steps, true)) {
      continue;
    }
    if (applyTier2(st, steps, true)) {
      maxTier = Math.max(maxTier, 2);
      continue;
    }
    if (applyTier3(st, steps, true)) {
      maxTier = Math.max(maxTier, 3);
      continue;
    }
    if (applyTier4(st, steps, true)) {
      maxTier = Math.max(maxTier, 4);
      continue;
    }
    break;
  }

  return {
    solved: st.placedCount === n,
    maxTier,
    steps,
    solution: st.placedCount === n ? Array.from(st.catInRow) : null,
  };
}
