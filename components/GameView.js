'use client';

import { CELL_CAT, CELL_CROSS } from '@/lib/engine';
import {
  AvatarBadgeSvg,
  CalicoCatSvg,
  CrossMarkSvg,
  HeartSvg,
  PowerUpIconSvg,
  SettingsGearIcon,
} from './Artwork';

const POWERUP_META = [
  { key: 'catScan', label: 'Cat Scan', title: 'Cat Scan: Reveal a safe spot' },
  { key: 'pawSwipe', label: 'Paw Swipe', title: 'Paw Swipe: Zap a row' },
  { key: 'nineLives', label: 'Nine Lives', title: 'Nine Lives: Shield next wrong move' },
  { key: 'autoCross', label: 'Auto Cross', title: 'Auto Cross: Mark cells blocked by cats' },
];

function formatTime(secs) {
  const s = Math.max(0, Math.floor(secs));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function GameView({
  engine,
  settings,
  inventory,
  focusedCell,
  pawSwipeArmed,
  toast,
  conflictKeys,
  safeGlowKey,
  catScanSpot,
  pawSwipeFx,
  nineLivesBurstFx,
  onBack,
  onOpenLevels,
  onOpenRules,
  onOpenSettings,
  onGridPointerDown,
  onGridPointerMove,
  onGridContextMenu,
  onUndo,
  onClearCrosses,
  onPowerUp,
  onRefillPouch,
}) {
  if (!engine) return null;

  const n = engine.n;
  const regions = engine.puzzle.regions;
  const adjBlocked = settings.showAdjacencyHalo ? engine.getAdjacentBlockedCells() : new Set();

  let title = 'FREE PLAY';
  if (engine.mode === 'campaign') title = `LEVEL ${engine.puzzle.levelNum || 1}`;
  else if (engine.mode === 'daily') title = 'DAILY PUZZLE';

  const pct = (engine.placedCount / n) * 100;
  const clampedThumbPct = Math.max(4, Math.min(96, pct));

  let hasCross = false;
  for (let r = 0; r < n && !hasCross; r++) {
    for (let c = 0; c < n; c++) {
      if (engine.grid[r][c] === CELL_CROSS) {
        hasCross = true;
        break;
      }
    }
  }

  const anyPowerupEmpty = POWERUP_META.some((p) => (inventory[p.key] ?? 0) <= 0);
  const showRefill = anyPowerupEmpty || engine.mode === 'practice';

  const toastClass = [
    'game-toast',
    toast?.visible ? 'visible' : '',
    toast?.variant === 'error' ? 'toast-error' : '',
    toast?.variant === 'power' ? 'toast-power' : '',
  ]
    .filter(Boolean)
    .join(' ');

  let pawSwipePts = '';
  let pawSwipeY = 0;
  let pawSwipeCellH = 0;
  if (pawSwipeFx) {
    pawSwipeCellH = 400 / n;
    pawSwipeY = pawSwipeFx.row * pawSwipeCellH + pawSwipeCellH / 2;
    const pts = [`8,${pawSwipeY}`];
    for (let i = 1; i < 10; i++) {
      const x = (400 / 10) * i;
      const jitter = i % 2 === 0 ? -10 : 10;
      pts.push(`${x},${pawSwipeY + jitter}`);
    }
    pts.push(`392,${pawSwipeY}`);
    pawSwipePts = pts.join(' ');
  }

  return (
    <section id="view-game" className="view view-game" aria-label="Gameplay Screen">
      <header className="game-topbar">
        <button
          id="btn-back"
          className="icon-btn icon-btn-gold"
          type="button"
          aria-label="Back to Home"
          title="Home"
          onClick={onBack}
        >
          <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
            <path
              d="M15.5 5 L8.5 12 L15.5 19"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div className="hud-center">
          <button
            type="button"
            className="hud-level-btn"
            title="Select Level"
            aria-label={`Select level (currently ${title})`}
            onClick={onOpenLevels}
          >
            <span id="game-title" className="game-title">
              {title}
            </span>
            <span id="game-diff-tag" className="diff-tag">
              {n}×{n}
            </span>
            <span className="hud-chevron" aria-hidden="true">
              ▾
            </span>
          </button>
          <div id="game-timer" className={`game-timer${settings.showTimer ? '' : ' hidden-timer'}`}>
            {formatTime(engine.elapsedSeconds)}
          </div>
          <div id="hearts-row" className="hearts-row" aria-label="Lives remaining">
            {Array.from({ length: engine.maxHearts }, (_, i) => {
              const filled = i < engine.hearts;
              const isShieldTarget = engine.shieldActive && filled && i === engine.hearts - 1;
              return (
                <span key={i} className={`heart-slot${isShieldTarget ? ' shielded' : ''}`}>
                  <HeartSvg filled={filled} shielded={isShieldTarget} />
                </span>
              );
            })}
          </div>
        </div>

        <div className="hud-right">
          <button
            id="btn-info"
            className="icon-btn icon-btn-gold"
            type="button"
            aria-label="How to Play"
            title="Rules"
            onClick={onOpenRules}
          >
            <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
              <circle cx="12" cy="7.2" r="1.7" fill="currentColor" />
              <path d="M12 11 L12 18" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
            </svg>
          </button>
          <button
            id="btn-game-settings"
            className="icon-btn icon-btn-gold"
            type="button"
            aria-label="Settings"
            title="Settings"
            onClick={onOpenSettings}
          >
            <SettingsGearIcon />
          </button>
        </div>
      </header>

      <div className="progress-wrap" aria-label="Cats placed progress">
        <div className="progress-track">
          <div id="progress-fill" className="progress-fill" style={{ width: `${pct}%` }} />
          <div id="progress-thumb" className="progress-thumb" style={{ left: `${clampedThumbPct}%` }}>
            <AvatarBadgeSvg />
          </div>
          <span id="progress-text" className="progress-text">
            {engine.placedCount}/{n}
          </span>
        </div>
      </div>

      <div id="game-toast" className={toastClass} role="status" aria-live="polite">
        {toast?.text || ''}
      </div>

      <div className="board-stage">
        <div id="board-card" className={`board-card${pawSwipeArmed ? ' swipe-armed' : ''}`}>
          <div
            id="puzzle-grid"
            className="puzzle-grid"
            role="grid"
            aria-label="MetoDuko Grid"
            style={{ '--grid-n': String(n) }}
            onPointerDown={onGridPointerDown}
            onPointerMove={onGridPointerMove}
            onContextMenu={onGridContextMenu}
          >
            {Array.from({ length: n * n }, (_, idx) => {
              const r = Math.floor(idx / n);
              const c = idx % n;
              const reg = regions[r][c];
              const val = engine.grid[r][c];
              const key = `${r},${c}`;

              const classes = [`cell`, `region-${reg % 9}`];
              if (r === 0 || regions[r - 1][c] !== reg) classes.push('edge-top');
              if (c === n - 1 || regions[r][c + 1] !== reg) classes.push('edge-right');
              if (r === n - 1 || regions[r + 1][c] !== reg) classes.push('edge-bottom');
              if (c === 0 || regions[r][c - 1] !== reg) classes.push('edge-left');
              if (val === CELL_CROSS && adjBlocked.has(key)) classes.push('cell-adjacent-blocked');
              if (conflictKeys.has(key)) classes.push('cell-conflict');
              if (safeGlowKey === key) classes.push('cell-safe-glow');
              if (focusedCell && focusedCell[0] === r && focusedCell[1] === c) classes.push('cell-focused');

              return (
                <button
                  key={key}
                  type="button"
                  className={classes.join(' ')}
                  data-r={r}
                  data-c={c}
                  role="gridcell"
                  aria-label={`Row ${r + 1} Column ${c + 1}`}
                >
                  {val === CELL_CROSS && <CrossMarkSvg />}
                  {val === CELL_CAT && (
                    <span className="cat-sprite-wrap">
                      <CalicoCatSvg variant="happy" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {catScanSpot && (
            <div id="cat-scan-overlay" className="cat-scan-overlay">
              <div
                className="cat-scan-spotlight"
                style={{
                  left: `${catScanSpot.c * (100 / n)}%`,
                  top: `${catScanSpot.r * (100 / n)}%`,
                  width: `${100 / n}%`,
                  height: `${100 / n}%`,
                }}
              >
                <div className="cat-scan-glass">
                  <PowerUpIconSvg type="catScan" />
                </div>
              </div>
            </div>
          )}

          {pawSwipeFx && (
            <svg id="paw-swipe-overlay" className="paw-swipe-overlay" viewBox="0 0 400 400">
              <rect x="0" y={pawSwipeFx.row * pawSwipeCellH} width="400" height={pawSwipeCellH} rx="10" fill="#3BD0F5" opacity="0.22" />
              <polyline
                points={pawSwipePts}
                fill="none"
                stroke="#3BD0F5"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.85"
              />
              <polyline
                points={pawSwipePts}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <g transform={`translate(174, ${pawSwipeY - 26})`}>
                <circle cx="26" cy="26" r="22" fill="#7B6EF6" stroke="#FFFFFF" strokeWidth="3" />
                <ellipse cx="26" cy="29" rx="7" ry="5" fill="#FFFFFF" />
                <circle cx="18" cy="21" r="2.8" fill="#FFFFFF" />
                <circle cx="23.5" cy="18" r="2.8" fill="#FFFFFF" />
                <circle cx="29" cy="18" r="2.8" fill="#FFFFFF" />
                <circle cx="34" cy="21" r="2.8" fill="#FFFFFF" />
              </g>
            </svg>
          )}

          {nineLivesBurstFx && (
            <div id="nine-lives-burst" className="nine-lives-burst">
              <PowerUpIconSvg type="nineLives" />
            </div>
          )}
        </div>
      </div>

      <div className="action-bar">
        <div className="util-btns">
          <button
            id="btn-undo"
            className="util-btn"
            type="button"
            title="Undo mark (Z)"
            disabled={engine.undoStack.length === 0 || engine.status !== 'playing'}
            onClick={onUndo}
          >
            <span aria-hidden="true">↩</span> Undo
          </button>
          <button
            id="btn-clear-x"
            className="util-btn"
            type="button"
            title="Clear all X marks"
            disabled={!hasCross || engine.status !== 'playing'}
            onClick={onClearCrosses}
          >
            Clear ✕
          </button>
        </div>
      </div>

      <div className="powerup-section">
        <div id="powerup-dock" className="powerup-dock">
          {POWERUP_META.map((pu) => {
            const count = inventory[pu.key] ?? 0;
            const isArmed =
              (pu.key === 'pawSwipe' && pawSwipeArmed) || (pu.key === 'nineLives' && engine.shieldActive);
            const classes = ['powerup-btn'];
            if (count <= 0) classes.push('empty-pu');
            if (isArmed) classes.push('armed');

            return (
              <button
                key={pu.key}
                id={`pu-${pu.key}`}
                className={classes.join(' ')}
                type="button"
                title={pu.title}
                onClick={() => onPowerUp(pu.key)}
              >
                <span className="pu-icon">
                  <PowerUpIconSvg type={pu.key} />
                </span>
                <span className="pu-name">{pu.label}</span>
                <span className="pu-badge" id={`badge-${pu.key}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        {showRefill && (
          <button id="btn-refill-pouch" className="refill-pouch-btn" type="button" onClick={onRefillPouch}>
            🐾 Refill Catnip Pouch (+2 each)
          </button>
        )}
      </div>
    </section>
  );
}
