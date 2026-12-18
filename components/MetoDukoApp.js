'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getCampaignPuzzle,
  getDailyPuzzle,
  getLevelSpec,
  getPracticePuzzle,
} from '@/lib/generator';
import { CELL_CAT, CELL_CROSS, CELL_EMPTY, GameEngine } from '@/lib/engine';
import {
  createDefaultSave,
  getEffectiveStreak,
  getLocalDateStr,
  loadSave,
  recordPuzzleWin,
  saveState,
} from '@/lib/storage';
import { sfx } from '@/lib/audio';
import HomeView from './HomeView';
import GameView from './GameView';
import Modals from './Modals';

const DOUBLE_TAP_MS = 240;

const CONFLICT_MESSAGES = {
  adjacent: 'Cats cannot touch — not even diagonally!',
  row: 'Only 1 cat allowed per row!',
  col: 'Only 1 cat allowed per column!',
  region: 'Only 1 cat allowed per color region!',
  solution: 'A cat there would break the puzzle!',
};

export default function MetoDukoApp() {
  const [save, setSave] = useState(createDefaultSave);
  const [todayStr, setTodayStr] = useState('2026-01-01');
  const [screen, setScreen] = useState('home'); // 'home' | 'game'
  const [activeModal, setActiveModal] = useState(null); // null | 'rules' | 'settings' | 'levels' | 'victory' | 'gameover'
  const [pawSwipeArmed, setPawSwipeArmed] = useState(false);
  const [focusedCell, setFocusedCell] = useState([0, 0]);
  const [toast, setToast] = useState({ visible: false, text: '', variant: 'info' });
  const [conflictKeys, setConflictKeys] = useState(() => new Set());
  const [safeGlowKey, setSafeGlowKey] = useState(null);
  const [catScanSpot, setCatScanSpot] = useState(null);
  const [pawSwipeFx, setPawSwipeFx] = useState(null);
  const [nineLivesBurstFx, setNineLivesBurstFx] = useState(false);
  const [victoryInfo, setVictoryInfo] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [, setRenderTick] = useState(0);

  const engineRef = useRef(null);
  const saveRef = useRef(save);
  const screenRef = useRef(screen);
  const activeModalRef = useRef(activeModal);
  const pawSwipeArmedRef = useRef(pawSwipeArmed);
  const focusedCellRef = useRef(focusedCell);
  const dragStateRef = useRef(null);
  const pendingCrossTapRef = useRef(null);
  const toastTimerRef = useRef(null);
  const deferredInstallPromptRef = useRef(null);

  saveRef.current = save;
  screenRef.current = screen;
  activeModalRef.current = activeModal;
  pawSwipeArmedRef.current = pawSwipeArmed;
  focusedCellRef.current = focusedCell;

  const bump = useCallback(() => {
    setRenderTick((t) => t + 1);
  }, []);

  const showToast = useCallback((text, variant = 'info', durationMs = 2800) => {
    clearTimeout(toastTimerRef.current);
    setToast({ visible: true, text, variant });
    if (durationMs > 0) {
      toastTimerRef.current = setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }));
      }, durationMs);
    }
  }, []);

  const clearToast = useCallback(() => {
    clearTimeout(toastTimerRef.current);
    setToast({ visible: false, text: '', variant: 'info' });
  }, []);

  const persistActiveSession = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const nextSave = {
      ...saveRef.current,
      activeSession: eng.status === 'playing' ? eng.serialize() : null,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    saveState(nextSave);
  }, []);

  const cancelPendingCrossTap = useCallback(() => {
    const pending = pendingCrossTapRef.current;
    if (!pending) return;
    clearTimeout(pending.timerId);
    pendingCrossTapRef.current = null;
  }, []);

  const flushPendingCrossTap = useCallback(() => {
    const pending = pendingCrossTapRef.current;
    if (!pending) return;
    clearTimeout(pending.timerId);
    pendingCrossTapRef.current = null;
    const eng = engineRef.current;
    if (eng && eng.status === 'playing' && eng.grid[pending.r][pending.c] === CELL_CROSS) {
      if (eng.toggleCross(pending.r, pending.c, CELL_EMPTY)) {
        sfx.playMark();
        bump();
        persistActiveSession();
      }
    }
  }, [bump, persistActiveSession]);

  // Hydrate saved state, register SW & online/install listeners on mount
  useEffect(() => {
    const loaded = loadSave();
    saveRef.current = loaded;
    setSave(loaded);
    setTodayStr(getLocalDateStr());
    sfx.setEnabled(loaded.settings.sound);
    document.body.classList.toggle('colorblind-patterns', Boolean(loaded.settings.colorblindPatterns));

    const updateOnline = () => setIsOffline(navigator.onLine === false);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      deferredInstallPromptRef.current = e;
      setCanInstall(true);
    };
    const handleInstalled = () => {
      deferredInstallPromptRef.current = null;
      setCanInstall(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    if ('serviceWorker' in navigator) {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      navigator.serviceWorker.register(`${basePath}/sw.js`, { scope: `${basePath}/` }).catch(() => {});
    }

    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      cancelPendingCrossTap();
      clearTimeout(toastTimerRef.current);
    };
  }, [cancelPendingCrossTap]);

  // Keep body colorblind class & sfx synced
  useEffect(() => {
    sfx.setEnabled(save.settings.sound);
    document.body.classList.toggle('colorblind-patterns', Boolean(save.settings.colorblindPatterns));
  }, [save.settings.sound, save.settings.colorblindPatterns]);

  // Gameplay elapsed timer
  useEffect(() => {
    const id = setInterval(() => {
      const eng = engineRef.current;
      if (!eng || eng.status !== 'playing' || screenRef.current !== 'game' || activeModalRef.current !== null) {
        return;
      }
      eng.elapsedSeconds++;
      bump();
      if (eng.elapsedSeconds % 5 === 0) {
        persistActiveSession();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [bump, persistActiveSession]);

  // Global pointerup listener for drag painting
  useEffect(() => {
    const onPointerUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener('pointerup', onPointerUp);
    return () => window.removeEventListener('pointerup', onPointerUp);
  }, []);

  const onPuzzleWon = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    sfx.playVictory();
    const today = getLocalDateStr();
    setTodayStr(today);

    const nextSave = structuredClone(saveRef.current);
    const { stars, rewardKey } = recordPuzzleWin(
      nextSave,
      {
        mode: eng.mode,
        levelNum: eng.puzzle.levelNum,
        dateStr: eng.puzzle.dateStr,
        elapsedSeconds: eng.elapsedSeconds,
        mistakes: eng.mistakes,
      },
      today
    );
    saveRef.current = nextSave;
    setSave(nextSave);

    setVictoryInfo({
      mode: eng.mode,
      levelNum: eng.puzzle.levelNum,
      dateStr: eng.puzzle.dateStr || today,
      n: eng.n,
      elapsedSeconds: eng.elapsedSeconds,
      mistakes: eng.mistakes,
      stars,
      rewardKey,
    });
    setActiveModal('victory');
  }, []);

  const flashConflict = useCallback((r, c, reasons) => {
    const keys = new Set([`${r},${c}`]);
    for (const item of reasons) {
      if (item.conflictCell) {
        keys.add(`${item.conflictCell[0]},${item.conflictCell[1]}`);
      }
    }
    setConflictKeys(keys);
    setTimeout(() => setConflictKeys(new Set()), 600);
    const primaryType = reasons[0]?.type || 'solution';
    return CONFLICT_MESSAGES[primaryType] || CONFLICT_MESSAGES.solution;
  }, []);

  const handleCatPlacementAttempt = useCallback(
    (r, c) => {
      const eng = engineRef.current;
      if (!eng) return;
      const res = eng.placeCat(r, c);
      if (res.ok) {
        sfx.playCatPlace();
        bump();
        persistActiveSession();
        if (res.won) onPuzzleWon();
        return;
      }

      if (res.reason === 'already_placed' || res.reason === 'not_playing') return;

      bump();
      const msg = flashConflict(r, c, res.reasons || []);
      if (res.shielded) {
        sfx.playShieldBlock();
        showToast('🛡️ Nine Lives shield protected your heart!', 'power', 3000);
      } else {
        sfx.playMistake();
        showToast(msg, 'error', 3200);
      }

      persistActiveSession();
      if (res.lost) {
        setTimeout(() => setActiveModal('gameover'), 420);
      }
    },
    [bump, flashConflict, onPuzzleWon, persistActiveSession, showToast]
  );

  const executePawSwipe = useCallback(
    (rowIndex = null) => {
      const eng = engineRef.current;
      if (!eng || eng.status !== 'playing') return;
      if ((saveRef.current.inventory.pawSwipe || 0) <= 0) {
        showToast('Out of Paw Swipe charges — tap Refill Pouch below!', 'error');
        return;
      }

      const res = eng.usePawSwipe(rowIndex);
      if (!res.ok) {
        showToast('That row is already cleared!', 'info');
        bump();
        return;
      }

      const nextSave = {
        ...saveRef.current,
        inventory: {
          ...saveRef.current.inventory,
          pawSwipe: saveRef.current.inventory.pawSwipe - 1,
        },
        activeSession: eng.status === 'playing' ? eng.serialize() : null,
      };
      saveRef.current = nextSave;
      setSave(nextSave);
      saveState(nextSave);

      sfx.playPawSwipe();
      bump();
      setPawSwipeFx({ row: res.row });
      setTimeout(() => setPawSwipeFx(null), 700);

      const [sr, sc] = res.safeCell;
      setSafeGlowKey(`${sr},${sc}`);
      setTimeout(() => setSafeGlowKey(null), 1300);
      showToast(`⚡ Paw Swipe cleared Row ${res.row + 1}!`, 'power', 3000);
    },
    [bump, showToast]
  );

  const executeCatScan = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || eng.status !== 'playing') return;
    if ((saveRef.current.inventory.catScan || 0) <= 0) {
      showToast('Out of Cat Scan charges — tap Refill Pouch below!', 'error');
      return;
    }

    const res = eng.useCatScan();
    if (!res.ok) return;

    const nextSave = {
      ...saveRef.current,
      inventory: {
        ...saveRef.current.inventory,
        catScan: saveRef.current.inventory.catScan - 1,
      },
      activeSession: eng.status === 'playing' ? eng.serialize() : null,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    saveState(nextSave);

    sfx.playCatScan();
    bump();

    const [r, c] = res.cell;
    setCatScanSpot({ r, c });
    setTimeout(() => setCatScanSpot(null), 1150);
    showToast(`🔍 ${res.reason}`, 'power', 4200);

    if (res.won) {
      setTimeout(onPuzzleWon, 950);
    }
  }, [bump, onPuzzleWon, showToast]);

  const executeNineLives = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || eng.status !== 'playing') return;
    if (eng.shieldActive) {
      showToast('🛡️ Nine Lives shield is already guarding your heart!', 'power');
      return;
    }
    if ((saveRef.current.inventory.nineLives || 0) <= 0) {
      showToast('Out of Nine Lives charges — tap Refill Pouch below!', 'error');
      return;
    }

    const res = eng.useNineLives();
    if (!res.ok) return;

    const nextSave = {
      ...saveRef.current,
      inventory: {
        ...saveRef.current.inventory,
        nineLives: saveRef.current.inventory.nineLives - 1,
      },
      activeSession: eng.status === 'playing' ? eng.serialize() : null,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    saveState(nextSave);

    sfx.playShieldActivate();
    bump();
    setNineLivesBurstFx(true);
    setTimeout(() => setNineLivesBurstFx(false), 850);
    showToast('🛡️ Nine Lives active! Your next mistake is protected.', 'power', 3200);
  }, [bump, showToast]);

  const executeAutoCross = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || eng.status !== 'playing') return;
    if ((saveRef.current.inventory.autoCross || 0) <= 0) {
      showToast('Out of Auto Cross charges — tap Refill Pouch below!', 'error');
      return;
    }

    const res = eng.useAutoCross();
    if (!res.ok) {
      showToast('Place a cat first (or no new blocked cells to mark)!', 'info');
      return;
    }

    const nextSave = {
      ...saveRef.current,
      inventory: {
        ...saveRef.current.inventory,
        autoCross: saveRef.current.inventory.autoCross - 1,
      },
      activeSession: eng.status === 'playing' ? eng.serialize() : null,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    saveState(nextSave);

    sfx.playAutoCross();
    bump();
    showToast(`✕ Auto Cross marked ${res.crossedCells.length} blocked cells!`, 'power', 2800);
  }, [bump, showToast]);

  const handlePowerUpClick = useCallback(
    (type) => {
      const eng = engineRef.current;
      if (!eng || eng.status !== 'playing') return;
      cancelPendingCrossTap();

      if (type === 'pawSwipe') {
        if ((saveRef.current.inventory.pawSwipe || 0) <= 0) {
          showToast('Out of Paw Swipe charges — tap Refill Pouch below!', 'error');
          return;
        }
        if (pawSwipeArmedRef.current) {
          setPawSwipeArmed(false);
          executePawSwipe(null);
        } else {
          setPawSwipeArmed(true);
          showToast('⚡ Tap any row to zap — or tap Paw Swipe again to auto-pick!', 'power', 4500);
        }
        return;
      }

      if (pawSwipeArmedRef.current) {
        setPawSwipeArmed(false);
      }

      if (type === 'catScan') executeCatScan();
      else if (type === 'nineLives') executeNineLives();
      else if (type === 'autoCross') executeAutoCross();
    },
    [cancelPendingCrossTap, executeAutoCross, executeCatScan, executeNineLives, executePawSwipe, showToast]
  );

  const handleCellTap = useCallback(
    (r, c, isRightClick = false) => {
      const eng = engineRef.current;
      if (!eng || eng.status !== 'playing') return;
      setFocusedCell([r, c]);

      if (pawSwipeArmedRef.current) {
        cancelPendingCrossTap();
        setPawSwipeArmed(false);
        executePawSwipe(r);
        return;
      }

      if (isRightClick) {
        flushPendingCrossTap();
        if (eng.grid[r][c] === CELL_CAT) return;
        if (eng.toggleCross(r, c)) {
          sfx.playMark();
          bump();
          persistActiveSession();
        }
        return;
      }

      const current = eng.grid[r][c];
      if (current === CELL_CAT) return;

      if (current === CELL_EMPTY) {
        flushPendingCrossTap();
        if (eng.toggleCross(r, c, CELL_CROSS)) {
          sfx.playMark();
          bump();
          persistActiveSession();
        }
        return;
      }

      if (current === CELL_CROSS) {
        const pending = pendingCrossTapRef.current;
        if (pending && pending.r === r && pending.c === c) {
          cancelPendingCrossTap();
          dragStateRef.current = null;
          handleCatPlacementAttempt(r, c);
          return;
        }

        flushPendingCrossTap();
        pendingCrossTapRef.current = {
          r,
          c,
          timerId: setTimeout(() => {
            pendingCrossTapRef.current = null;
            const currentEng = engineRef.current;
            if (!currentEng || currentEng.status !== 'playing') return;
            if (currentEng.grid[r][c] === CELL_CROSS && currentEng.toggleCross(r, c, CELL_EMPTY)) {
              sfx.playMark();
              bump();
              persistActiveSession();
            }
          }, DOUBLE_TAP_MS),
        };
      }
    },
    [
      bump,
      cancelPendingCrossTap,
      executePawSwipe,
      flushPendingCrossTap,
      handleCatPlacementAttempt,
      persistActiveSession,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (activeModalRef.current && activeModalRef.current !== 'victory' && activeModalRef.current !== 'gameover') {
          setActiveModal(null);
        } else if (pawSwipeArmedRef.current) {
          setPawSwipeArmed(false);
        }
        return;
      }

      const eng = engineRef.current;
      if (screenRef.current !== 'game' || activeModalRef.current !== null || !eng || eng.status !== 'playing') {
        return;
      }

      const n = eng.n;
      const [fr, fc] = focusedCellRef.current || [0, 0];

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setFocusedCell([(fr - 1 + n) % n, fc]);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setFocusedCell([(fr + 1) % n, fc]);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setFocusedCell([fr, (fc - 1 + n) % n]);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setFocusedCell([fr, (fc + 1) % n]);
      } else if (e.key === ' ' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        cancelPendingCrossTap();
        handleCellTap(fr, fc, !pawSwipeArmedRef.current);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        cancelPendingCrossTap();
        if (pawSwipeArmedRef.current) {
          handleCellTap(fr, fc, false);
        } else if (eng.grid[fr][fc] !== CELL_CAT) {
          handleCatPlacementAttempt(fr, fc);
        }
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        cancelPendingCrossTap();
        if (eng.undo()) {
          sfx.playClick();
          bump();
          persistActiveSession();
        }
      } else if (e.key === '1') handlePowerUpClick('catScan');
      else if (e.key === '2') handlePowerUpClick('pawSwipe');
      else if (e.key === '3') handlePowerUpClick('nineLives');
      else if (e.key === '4') handlePowerUpClick('autoCross');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bump, cancelPendingCrossTap, handleCatPlacementAttempt, handleCellTap, handlePowerUpClick, persistActiveSession]);

  const startCampaignLevel = useCallback(
    (levelNum) => {
      cancelPendingCrossTap();
      const curSave = saveRef.current;
      let eng;
      if (
        curSave.activeSession &&
        curSave.activeSession.mode === 'campaign' &&
        curSave.activeSession.levelNum === levelNum &&
        curSave.activeSession.status === 'playing'
      ) {
        eng = GameEngine.deserialize(curSave.activeSession);
        eng.autoCrossOnPlace = Boolean(curSave.settings.autoCrossOnPlace);
      } else {
        const puzzle = getCampaignPuzzle(levelNum);
        eng = new GameEngine(puzzle, {
          mode: 'campaign',
          autoCrossOnPlace: curSave.settings.autoCrossOnPlace,
        });
      }

      engineRef.current = eng;
      const nextSave = {
        ...curSave,
        currentLevel: levelNum,
        activeSession: eng.status === 'playing' ? eng.serialize() : null,
      };
      saveRef.current = nextSave;
      setSave(nextSave);
      saveState(nextSave);

      setFocusedCell([0, 0]);
      setPawSwipeArmed(false);
      setCatScanSpot(null);
      setPawSwipeFx(null);
      setNineLivesBurstFx(false);
      clearToast();
      setScreen('game');
      bump();
    },
    [bump, cancelPendingCrossTap, clearToast]
  );

  const startDailyPuzzle = useCallback(() => {
    cancelPendingCrossTap();
    const today = getLocalDateStr();
    setTodayStr(today);
    const curSave = saveRef.current;
    let eng;

    if (
      curSave.activeSession &&
      curSave.activeSession.mode === 'daily' &&
      curSave.activeSession.dateStr === today &&
      curSave.activeSession.status === 'playing'
    ) {
      eng = GameEngine.deserialize(curSave.activeSession);
      eng.autoCrossOnPlace = Boolean(curSave.settings.autoCrossOnPlace);
    } else {
      const puzzle = getDailyPuzzle(today);
      eng = new GameEngine(puzzle, {
        mode: 'daily',
        autoCrossOnPlace: curSave.settings.autoCrossOnPlace,
      });
    }

    engineRef.current = eng;
    const nextSave = {
      ...curSave,
      activeSession: eng.status === 'playing' ? eng.serialize() : null,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    saveState(nextSave);

    setFocusedCell([0, 0]);
    setPawSwipeArmed(false);
    setCatScanSpot(null);
    setPawSwipeFx(null);
    setNineLivesBurstFx(false);
    clearToast();
    setScreen('game');
    bump();
  }, [bump, cancelPendingCrossTap, clearToast]);

  const startPracticePuzzle = useCallback(
    (n) => {
      cancelPendingCrossTap();
      const curSave = saveRef.current;
      const puzzle = getPracticePuzzle(n, Date.now());
      const eng = new GameEngine(puzzle, {
        mode: 'practice',
        autoCrossOnPlace: curSave.settings.autoCrossOnPlace,
      });

      engineRef.current = eng;
      const nextSave = {
        ...curSave,
        activeSession: eng.serialize(),
      };
      saveRef.current = nextSave;
      setSave(nextSave);
      saveState(nextSave);

      setFocusedCell([0, 0]);
      setPawSwipeArmed(false);
      setCatScanSpot(null);
      setPawSwipeFx(null);
      setNineLivesBurstFx(false);
      clearToast();
      setScreen('game');
      bump();
    },
    [bump, cancelPendingCrossTap, clearToast]
  );

  const showHome = useCallback(() => {
    cancelPendingCrossTap();
    persistActiveSession();
    setPawSwipeArmed(false);
    setCatScanSpot(null);
    setPawSwipeFx(null);
    setNineLivesBurstFx(false);
    setTodayStr(getLocalDateStr());
    setScreen('home');
  }, [cancelPendingCrossTap, persistActiveSession]);

  const handleGridPointerDown = useCallback(
    (e) => {
      const cell = e.target.closest('.cell');
      const eng = engineRef.current;
      if (!cell || !eng || eng.status !== 'playing') return;
      if (e.button === 2) return;

      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);

      if (pawSwipeArmedRef.current) {
        handleCellTap(r, c, false);
        return;
      }

      if (eng.grid[r][c] === CELL_EMPTY) {
        flushPendingCrossTap();
        setFocusedCell([r, c]);
        dragStateRef.current = {
          targetState: CELL_CROSS,
          startedFromPendingCross: false,
          startR: r,
          startC: c,
        };
        if (eng.toggleCross(r, c, CELL_CROSS)) {
          sfx.playMark();
          bump();
          persistActiveSession();
        }
        return;
      }

      if (eng.grid[r][c] === CELL_CROSS) {
        const pending = pendingCrossTapRef.current;
        const isSecondTap = pending && pending.r === r && pending.c === c;
        handleCellTap(r, c, false);
        if (!isSecondTap) {
          dragStateRef.current = {
            targetState: CELL_EMPTY,
            startedFromPendingCross: true,
            startR: r,
            startC: c,
          };
        }
        return;
      }

      handleCellTap(r, c, false);
    },
    [bump, flushPendingCrossTap, handleCellTap, persistActiveSession]
  );

  const handleGridPointerMove = useCallback(
    (e) => {
      const drag = dragStateRef.current;
      const eng = engineRef.current;
      if (!drag || !eng || eng.status !== 'playing') return;

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el?.closest?.('.cell');
      if (!cell) return;

      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);

      if (drag.startedFromPendingCross) {
        if (r === drag.startR && c === drag.startC) return;
        flushPendingCrossTap();
        drag.startedFromPendingCross = false;
      }

      if (eng.grid[r][c] === CELL_CAT) return;
      if (eng.grid[r][c] !== drag.targetState) {
        if (eng.toggleCross(r, c, drag.targetState)) {
          sfx.playMark();
          bump();
          persistActiveSession();
        }
      }
    },
    [bump, flushPendingCrossTap, persistActiveSession]
  );

  const handleGridContextMenu = useCallback(
    (e) => {
      e.preventDefault();
      const cell = e.target.closest('.cell');
      if (!cell) return;
      handleCellTap(Number(cell.dataset.r), Number(cell.dataset.c), true);
    },
    [handleCellTap]
  );

  const handleInstallApp = useCallback(async () => {
    const promptEvt = deferredInstallPromptRef.current;
    if (!promptEvt) return;
    sfx.playClick();
    promptEvt.prompt();
    await promptEvt.userChoice.catch(() => null);
    deferredInstallPromptRef.current = null;
    setCanInstall(false);
  }, []);

  // Derived Home View props
  const solvedCount = Object.keys(save.completedLevels).length;
  const spec = getLevelSpec(save.currentLevel);
  const canResume =
    save.activeSession &&
    save.activeSession.mode === 'campaign' &&
    save.activeSession.levelNum === save.currentLevel &&
    save.activeSession.status === 'playing' &&
    save.activeSession.placedCount > 0;
  const playSubtitle = canResume
    ? `Resume Level ${spec.levelNum} · ${spec.n}×${spec.n}`
    : `Level ${spec.levelNum} · ${spec.n}×${spec.n}`;

  const dailyPreview = getDailyPuzzle(todayStr);
  const dailyDone = Boolean(save.dailyCompleted[todayStr]);
  const dailySubtitle = dailyDone
    ? `Completed! (${dailyPreview.n}×${dailyPreview.n})`
    : `Today's ${dailyPreview.n}×${dailyPreview.n}`;
  const effStreak = getEffectiveStreak(save, todayStr);

  return (
    <div id="app" className="app-shell">
      {screen === 'home' ? (
        <HomeView
          solvedCount={solvedCount}
          isOffline={isOffline}
          streakCount={effStreak.count}
          completedToday={effStreak.completedToday}
          activeSlot={effStreak.activeSlot}
          playSubtitle={playSubtitle}
          dailySubtitle={dailySubtitle}
          canInstall={canInstall}
          onPlay={() => {
            sfx.playClick();
            startCampaignLevel(save.currentLevel || 1);
          }}
          onDaily={() => {
            sfx.playClick();
            startDailyPuzzle();
          }}
          onOpenLevels={() => {
            sfx.playClick();
            setActiveModal('levels');
          }}
          onOpenSettings={() => {
            sfx.playClick();
            setActiveModal('settings');
          }}
          onInstallApp={handleInstallApp}
        />
      ) : (
        <GameView
          engine={engineRef.current}
          settings={save.settings}
          inventory={save.inventory}
          focusedCell={focusedCell}
          pawSwipeArmed={pawSwipeArmed}
          toast={toast}
          conflictKeys={conflictKeys}
          safeGlowKey={safeGlowKey}
          catScanSpot={catScanSpot}
          pawSwipeFx={pawSwipeFx}
          nineLivesBurstFx={nineLivesBurstFx}
          onBack={() => {
            sfx.playClick();
            showHome();
          }}
          onOpenLevels={() => {
            sfx.playClick();
            setActiveModal('levels');
          }}
          onOpenRules={() => {
            sfx.playClick();
            setActiveModal('rules');
          }}
          onOpenSettings={() => {
            sfx.playClick();
            setActiveModal('settings');
          }}
          onGridPointerDown={handleGridPointerDown}
          onGridPointerMove={handleGridPointerMove}
          onGridContextMenu={handleGridContextMenu}
          onUndo={() => {
            cancelPendingCrossTap();
            if (engineRef.current?.undo()) {
              sfx.playClick();
              bump();
              persistActiveSession();
            }
          }}
          onClearCrosses={() => {
            cancelPendingCrossTap();
            if (engineRef.current?.clearCrosses()) {
              sfx.playClick();
              bump();
              persistActiveSession();
            }
          }}
          onPowerUp={handlePowerUpClick}
          onRefillPouch={() => {
            sfx.playShieldActivate();
            const inv = { ...saveRef.current.inventory };
            for (const key of ['catScan', 'pawSwipe', 'nineLives', 'autoCross']) {
              inv[key] = Math.min(9, (inv[key] || 0) + 2);
            }
            const nextSave = { ...saveRef.current, inventory: inv };
            saveRef.current = nextSave;
            setSave(nextSave);
            saveState(nextSave);
            showToast('🐾 Catnip Pouch refilled (+2 each)!', 'power');
          }}
        />
      )}

      <Modals
        activeModal={activeModal}
        save={save}
        victoryInfo={victoryInfo}
        engine={engineRef.current}
        onClose={() => {
          sfx.playClick();
          setActiveModal(null);
        }}
        onToggleSetting={(key, val) => {
          const nextSave = {
            ...saveRef.current,
            settings: { ...saveRef.current.settings, [key]: val },
          };
          saveRef.current = nextSave;
          setSave(nextSave);
          saveState(nextSave);
          if (engineRef.current && key === 'autoCrossOnPlace') {
            engineRef.current.autoCrossOnPlace = Boolean(val);
          }
        }}
        onSelectLevel={(lvl) => {
          sfx.playClick();
          setActiveModal(null);
          startCampaignLevel(lvl);
        }}
        onSelectPractice={(n) => {
          sfx.playClick();
          setActiveModal(null);
          startPracticePuzzle(n);
        }}
        onNextLevel={() => {
          sfx.playClick();
          setActiveModal(null);
          const eng = engineRef.current;
          if (!eng) return;
          if (eng.mode === 'campaign') {
            startCampaignLevel((eng.puzzle.levelNum || 1) + 1);
          } else if (eng.mode === 'daily') {
            startCampaignLevel(saveRef.current.currentLevel || 1);
          } else {
            startPracticePuzzle(eng.n);
          }
        }}
        onBackHome={() => {
          sfx.playClick();
          setActiveModal(null);
          const nextSave = { ...saveRef.current, activeSession: null };
          saveRef.current = nextSave;
          setSave(nextSave);
          saveState(nextSave);
          showHome();
        }}
        onContinueHearts={() => {
          sfx.playShieldActivate();
          const eng = engineRef.current;
          if (!eng) return;
          eng.refillHearts();
          setActiveModal(null);
          bump();
          persistActiveSession();
          showToast('❤️ Hearts refilled — keep deducing!', 'power');
        }}
        onRetryLevel={() => {
          sfx.playClick();
          setActiveModal(null);
          const eng = engineRef.current;
          const nextSave = { ...saveRef.current, activeSession: null };
          saveRef.current = nextSave;
          setSave(nextSave);
          saveState(nextSave);
          if (!eng) return;
          if (eng.mode === 'campaign') {
            startCampaignLevel(eng.puzzle.levelNum || nextSave.currentLevel);
          } else if (eng.mode === 'daily') {
            startDailyPuzzle();
          } else {
            startPracticePuzzle(eng.n);
          }
        }}
      />
    </div>
  );
}
