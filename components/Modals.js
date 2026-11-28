'use client';

import { useState } from 'react';
import { getLevelSpec } from '@/lib/generator';
import { CalicoCatSvg } from './Artwork';

const POWERUP_LABELS = {
  catScan: 'Cat Scan',
  pawSwipe: 'Paw Swipe',
  nineLives: 'Nine Lives',
  autoCross: 'Auto Cross',
};

function formatTime(secs) {
  const s = Math.max(0, Math.floor(secs));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function Modals({
  activeModal,
  save,
  victoryInfo,
  engine,
  onClose,
  onToggleSetting,
  onSelectLevel,
  onSelectPractice,
  onNextLevel,
  onBackHome,
  onContinueHearts,
  onRetryLevel,
}) {
  const [copiedText, setCopiedText] = useState(null);
  const [extraLevels, setExtraLevels] = useState(0);

  if (!activeModal) return null;

  const canDismissBackdrop = activeModal !== 'victory' && activeModal !== 'gameover';
  const totalLevelsShown =
    Math.max(50, (save.currentLevel || 1) + 10, (save.maxUnlockedLevel || 1) + 10) + extraLevels;
  const confettiColors = ['#FFC61A', '#3BD0F5', '#F47B7B', '#7AD8A8', '#F4933E'];

  const handleShareDaily = async () => {
    if (!victoryInfo) return;
    const starsStr = '★'.repeat(victoryInfo.stars) + '☆'.repeat(3 - victoryInfo.stars);
    const text = `🐱 MetoDuko Daily (${victoryInfo.dateStr}) ${victoryInfo.n}×${victoryInfo.n}\n${starsStr} in ${formatTime(
      victoryInfo.elapsedSeconds
    )} · ${victoryInfo.mistakes} mistakes`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText('Copied to Clipboard!');
    } catch {
      setCopiedText(text);
    }
  };

  return (
    <div
      id="modal-backdrop"
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && canDismissBackdrop) onClose();
      }}
    >
      {activeModal === 'rules' && (
        <div id="modal-rules" className="modal-card" role="dialog" aria-modal="true" aria-labelledby="rules-heading">
          <div className="modal-head">
            <h2 id="rules-heading">How to Play MetoDuko</h2>
            <button className="modal-close" type="button" aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="modal-body rules-body">
            <p className="rules-lead">Use pure logic to place adorable cats — no guessing needed!</p>
            <ul className="rules-list">
              <li>
                <strong>One per Row:</strong> Place exactly 1 cat in every horizontal row.
              </li>
              <li>
                <strong>One per Column:</strong> Place exactly 1 cat in every vertical column.
              </li>
              <li>
                <strong>One per Color Region:</strong> Place exactly 1 cat in every colored zone.
              </li>
              <li>
                <strong>Cats Cannot Touch:</strong> No two cats can be adjacent — not even diagonally!
              </li>
            </ul>
            <div className="rules-tip-box">
              <strong>Controls &amp; Power-Ups</strong>
              <p>
                • One tap adds or removes <strong>✕</strong> (or drag across cells to mark/erase ✕ quickly).
              </p>
              <p>
                • Double-tap an <strong>✕</strong> to place a <strong>🐱</strong> (right-click also toggles ✕ anytime).
              </p>
              <p>
                • <strong>Cat Scan</strong> reveals a guaranteed safe cat spot. <strong>Paw Swipe</strong> zaps impossible
                cells in a row. <strong>Nine Lives</strong> shields 1 mistake. <strong>Auto Cross</strong> marks cells
                blocked by placed cats.
              </p>
            </div>
          </div>
          <div className="modal-foot">
            <button className="btn-primary-gold" type="button" onClick={onClose}>
              Got It!
            </button>
          </div>
        </div>
      )}

      {activeModal === 'settings' && (
        <div
          id="modal-settings"
          className="modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-heading"
        >
          <div className="modal-head">
            <h2 id="settings-heading">Settings</h2>
            <button className="modal-close" type="button" aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="modal-body settings-body">
            <label className="setting-row">
              <span>Sound Effects</span>
              <input
                type="checkbox"
                id="set-sound"
                checked={save.settings.sound}
                onChange={(e) => onToggleSetting('sound', e.target.checked)}
              />
            </label>
            <label className="setting-row">
              <span>Show Timer</span>
              <input
                type="checkbox"
                id="set-timer"
                checked={save.settings.showTimer}
                onChange={(e) => onToggleSetting('showTimer', e.target.checked)}
              />
            </label>
            <label className="setting-row">
              <span>Auto-Cross Blocked Cells on Place</span>
              <input
                type="checkbox"
                id="set-autocross"
                checked={save.settings.autoCrossOnPlace}
                onChange={(e) => onToggleSetting('autoCrossOnPlace', e.target.checked)}
              />
            </label>
            <label className="setting-row">
              <span>Show Adjacent Exclusion Tint</span>
              <input
                type="checkbox"
                id="set-halo"
                checked={save.settings.showAdjacencyHalo}
                onChange={(e) => onToggleSetting('showAdjacencyHalo', e.target.checked)}
              />
            </label>
            <label className="setting-row">
              <span>Colorblind Region Patterns</span>
              <input
                type="checkbox"
                id="set-colorblind"
                checked={save.settings.colorblindPatterns}
                onChange={(e) => onToggleSetting('colorblindPatterns', e.target.checked)}
              />
            </label>
          </div>
          <div className="modal-foot">
            <button className="btn-primary-gold" type="button" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      )}

      {activeModal === 'levels' && (
        <div
          id="modal-levels"
          className="modal-card modal-wide"
          role="dialog"
          aria-modal="true"
          aria-labelledby="levels-heading"
        >
          <div className="modal-head">
            <h2 id="levels-heading">Levels &amp; Free Play</h2>
            <button className="modal-close" type="button" aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="modal-body levels-body">
            <div className="levels-section">
              <h3>Campaign Levels (All Unlocked)</h3>
              <div id="levels-grid" className="levels-grid">
                {Array.from({ length: totalLevelsShown }, (_, idx) => {
                  const lvl = idx + 1;
                  const spec = getLevelSpec(lvl);
                  const comp = save.completedLevels[String(lvl)];
                  const isCurrent = lvl === save.currentLevel;

                  const cls = ['level-tile'];
                  if (comp) cls.push('completed');
                  if (isCurrent) cls.push('current');

                  const meta = comp ? `${'★'.repeat(comp.stars)} · ${spec.n}×${spec.n}` : `${spec.n}×${spec.n}`;

                  return (
                    <button
                      key={lvl}
                      type="button"
                      className={cls.join(' ')}
                      onClick={() => onSelectLevel(lvl)}
                    >
                      <span className="level-num">{lvl}</span>
                      <span className="level-meta">{meta}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="load-more-levels-btn"
                onClick={() => setExtraLevels((prev) => prev + 25)}
              >
                Show More Levels (+25)
              </button>
            </div>
            <div className="levels-section">
              <h3>Free Play Grid Size</h3>
              <div id="practice-sizes" className="practice-sizes">
                {[4, 5, 6, 7, 8, 9].map((n) => (
                  <button key={n} type="button" className="practice-btn" onClick={() => onSelectPractice(n)}>
                    {n}×{n}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'victory' && victoryInfo && (
        <div
          id="modal-victory"
          className="modal-card modal-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-heading"
        >
          <div id="victory-confetti" className="victory-confetti" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => {
              const left = (i * 4.1 + (i % 3) * 2) % 98;
              const delay = ((i % 7) * 0.08).toFixed(2);
              const col = confettiColors[i % confettiColors.length];
              return (
                <span
                  key={i}
                  className="confetti-piece"
                  style={{ left: `${left}%`, background: col, animationDelay: `${delay}s` }}
                />
              );
            })}
          </div>
          <div id="victory-cat" className="modal-cat-hero">
            <CalicoCatSvg variant="crowned" />
          </div>
          <h2 id="victory-heading" className="victory-heading">
            Purrfect!
          </h2>
          <div id="victory-stars" className="victory-stars" aria-label="Star Rating">
            {'★'.repeat(victoryInfo.stars) + '☆'.repeat(3 - victoryInfo.stars)}
          </div>
          <p id="victory-stats" className="victory-stats">
            Time {formatTime(victoryInfo.elapsedSeconds)} · {victoryInfo.mistakes}{' '}
            {victoryInfo.mistakes === 1 ? 'Mistake' : 'Mistakes'}
          </p>
          <div id="victory-reward" className="victory-reward">
            🎁 Bonus Reward: +1 {POWERUP_LABELS[victoryInfo.rewardKey]}!
          </div>
          <div className="modal-foot modal-foot-stack">
            <button id="btn-next-level" className="btn-primary-gold" type="button" onClick={onNextLevel}>
              {victoryInfo.mode === 'campaign'
                ? `NEXT LEVEL (Level ${(victoryInfo.levelNum || 1) + 1})`
                : victoryInfo.mode === 'daily'
                  ? 'PLAY CAMPAIGN'
                  : `NEW ${engine?.n || 4}×${engine?.n || 4} PUZZLE`}
            </button>
            {victoryInfo.mode === 'daily' && (
              <button
                id="btn-share-daily"
                className="btn-secondary-cream"
                type="button"
                onClick={handleShareDaily}
              >
                {copiedText || 'Copy Share Result'}
              </button>
            )}
            <button id="btn-victory-home" className="btn-text-brown" type="button" onClick={onBackHome}>
              Back to Home
            </button>
          </div>
        </div>
      )}

      {activeModal === 'gameover' && (
        <div
          id="modal-gameover"
          className="modal-card modal-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-heading"
        >
          <div id="gameover-cat" className="modal-cat-hero">
            <CalicoCatSvg variant="dizzy" />
          </div>
          <h2 id="gameover-heading" className="gameover-heading">
            Out of Lives!
          </h2>
          <p className="gameover-sub">
            Too many conflicting cat placements. Want to try again or continue from here?
          </p>
          <div className="modal-foot modal-foot-stack">
            <button id="btn-continue-hearts" className="btn-primary-gold" type="button" onClick={onContinueHearts}>
              CONTINUE (+3 ❤️)
            </button>
            <button id="btn-retry-level" className="btn-secondary-cream" type="button" onClick={onRetryLevel}>
              TRY AGAIN
            </button>
            <button id="btn-gameover-home" className="btn-text-brown" type="button" onClick={onBackHome}>
              Back to Home
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
