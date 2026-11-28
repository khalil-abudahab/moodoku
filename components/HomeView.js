'use client';

import { MetoDukoLogo, HexBadgeSvg, SettingsGearIcon } from './Artwork';

export default function HomeView({
  solvedCount,
  isOffline,
  streakCount,
  completedToday,
  activeSlot,
  playSubtitle,
  dailySubtitle,
  canInstall,
  onPlay,
  onDaily,
  onOpenLevels,
  onOpenSettings,
  onInstallApp,
}) {
  const days = [1, 2, 3, 4, 5, 6, 7];

  let streakMessage = 'Solve a puzzle today to light up Day 1!';
  if (completedToday) {
    streakMessage = `Day ${activeSlot} complete! Come back tomorrow to keep your streak.`;
  } else if (streakCount > 0) {
    streakMessage = `Solve any puzzle today to light up Day ${activeSlot}!`;
  }

  return (
    <section id="view-home" className="view view-home active" aria-label="Home Screen">
      <header className="home-topbar">
        <div className="home-topbar-left">
          <div className="home-badge-pill" id="home-total-solved" title="Levels Solved">
            <span aria-hidden="true">🐾</span>
            <span id="home-solved-count">{solvedCount} Solved</span>
          </div>
          {isOffline && (
            <span id="offline-pill" className="offline-pill">
              Offline Ready
            </span>
          )}
        </div>
        <button
          id="btn-home-settings"
          className="icon-btn icon-btn-taupe"
          type="button"
          aria-label="Settings"
          title="Settings"
          onClick={onOpenSettings}
        >
          <SettingsGearIcon />
        </button>
      </header>

      <main className="home-main">
        <div id="home-logo" className="home-logo-wrap">
          <MetoDukoLogo />
        </div>

        <div className="streak-card" aria-label="Daily Streak">
          <div className="streak-header">
            <h2 className="streak-title">Streak</h2>
            <span id="streak-count-pill" className="streak-pill">
              {streakCount} {streakCount === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div id="streak-track" className="streak-track">
            {days.map((day) => {
              let state = 'upcoming';
              if (completedToday) {
                state = day <= activeSlot ? 'completed' : 'upcoming';
              } else if (day < activeSlot) {
                state = 'completed';
              } else if (day === activeSlot) {
                state = 'current';
              }
              return (
                <div key={day} className="hex-node">
                  <HexBadgeSvg day={day} state={state} />
                </div>
              );
            })}
          </div>
          <p id="streak-subtitle" className="streak-subtitle">
            {streakMessage}
          </p>
        </div>

        <div className="home-actions">
          <button id="btn-play" className="btn-play" type="button" onClick={onPlay}>
            <span className="btn-play-label">PLAY</span>
            <span id="btn-play-sub" className="btn-play-sub">
              {playSubtitle}
            </span>
          </button>

          <div className="home-secondary-row">
            <button id="btn-daily" className="btn-secondary" type="button" onClick={onDaily}>
              <span className="sec-icon" aria-hidden="true">
                📅
              </span>
              <span className="sec-text">
                <strong>Daily Puzzle</strong>
                <small id="daily-status-sub">{dailySubtitle}</small>
              </span>
            </button>
            <button id="btn-levels" className="btn-secondary" type="button" onClick={onOpenLevels}>
              <span className="sec-icon" aria-hidden="true">
                🧩
              </span>
              <span className="sec-text">
                <strong>Levels &amp; Free Play</strong>
                <small>4×4 to 9×9</small>
              </span>
            </button>
          </div>

          {canInstall && (
            <button id="btn-install-app" className="btn-install-app" type="button" onClick={onInstallApp}>
              <span aria-hidden="true">📲</span> Install MetoDuko App
            </button>
          )}
        </div>
      </main>
    </section>
  );
}
