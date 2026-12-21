import { useState, useEffect, useRef, useCallback } from 'react';

const PRESETS = [
  { label: '30s (10 Breaths)', seconds: 30 },
  { label: '45s (15 Breaths • DC)', seconds: 45 },
  { label: '60s (20 Breaths)', seconds: 60 },
  { label: '90s (Straight Set)', seconds: 90 }
];

const playAlertBeep = () => {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([200, 100, 200]);
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio errors in environments without Web Audio API
  }
};

const RestPauseTimer = ({ triggerKey = 0, defaultSeconds = 45 }) => {
  const [targetSeconds, setTargetSeconds] = useState(defaultSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState(defaultSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const [autoStart, setAutoStart] = useState(() => {
    const saved = localStorage.getItem('dogcrap_timer_autostart');
    return saved !== null ? saved === 'true' : true;
  });

  const [soundEnabled, setSoundEnabled] = useState(() => {
    const saved = localStorage.getItem('dogcrap_timer_sound');
    return saved !== null ? saved === 'true' : true;
  });

  const prevTriggerRef = useRef(triggerKey);

  const startTimer = useCallback((duration) => {
    const secs = duration ?? targetSeconds;
    setRemainingSeconds(secs);
    setIsFinished(false);
    setIsRunning(true);
  }, [targetSeconds]);

  // Auto-start when triggerKey increments (e.g., when a mini-set is logged)
  useEffect(() => {
    if (triggerKey > prevTriggerRef.current) {
      prevTriggerRef.current = triggerKey;
      if (autoStart) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        startTimer(targetSeconds);
      }
    }
  }, [triggerKey, autoStart, targetSeconds, startTimer]);

  // Countdown interval
  useEffect(() => {
    if (!isRunning) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsRunning(false);
          setIsFinished(true);
          if (soundEnabled) {
            playAlertBeep();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isRunning, soundEnabled]);

  const handleSelectPreset = (seconds) => {
    setTargetSeconds(seconds);
    setRemainingSeconds(seconds);
    setIsRunning(false);
    setIsFinished(false);
  };

  const handleToggleRun = () => {
    if (isFinished || remainingSeconds === 0) {
      startTimer(targetSeconds);
    } else {
      setIsRunning((prev) => !prev);
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    setIsFinished(false);
    setRemainingSeconds(targetSeconds);
  };

  const handleAdjustSeconds = (delta) => {
    setIsFinished(false);
    setRemainingSeconds((prev) => Math.max(0, prev + delta));
  };

  const toggleAutoStart = () => {
    setAutoStart((prev) => {
      const next = !prev;
      localStorage.setItem('dogcrap_timer_autostart', String(next));
      return next;
    });
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('dogcrap_timer_sound', String(next));
      return next;
    });
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const estimatedBreaths = Math.ceil(remainingSeconds / 3);
  const progressPercent = targetSeconds > 0
    ? Math.min(100, Math.max(0, ((targetSeconds - remainingSeconds) / targetSeconds) * 100))
    : 0;

  return (
    <div
      className={`rounded-lg border-2 p-4 mb-4 transition-colors duration-200 ${
        isFinished
          ? 'bg-green-50 dark:bg-green-900/30 border-green-500 dark:border-green-500'
          : isRunning
          ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-400 dark:border-amber-600'
          : 'bg-gray-50 dark:bg-gray-700/60 border-gray-200 dark:border-gray-600'
      }`}
    >
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">⏱️</span>
          <span className="font-bold text-gray-800 dark:text-white text-sm">
            Rest-Pause Timer
          </span>
          {isRunning && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-200 font-semibold animate-pulse">
              Resting...
            </span>
          )}
          {isFinished && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-600 text-white font-bold">
              🔥 GO! Next Mini-Set!
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-600 dark:text-gray-300">
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={autoStart}
              onChange={toggleAutoStart}
              className="rounded text-blue-600"
            />
            Auto-start
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={toggleSound}
              className="rounded text-blue-600"
            />
            🔔 Alert
          </label>
        </div>
      </div>

      {/* Timer Display & Main Controls */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-3">
        <div>
          <div
            data-testid="timer-display"
            className={`text-3xl font-mono font-bold ${
              isFinished
                ? 'text-green-600 dark:text-green-400'
                : remainingSeconds <= 10 && isRunning
                ? 'text-red-600 dark:text-red-400'
                : 'text-gray-900 dark:text-white'
            }`}
          >
            {formatTime(remainingSeconds)}
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-400">
            {isFinished
              ? '15 deep breaths complete — lift!'
              : `~${estimatedBreaths} deep breath${estimatedBreaths === 1 ? '' : 's'} left`}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleAdjustSeconds(-15)}
            className="px-2.5 py-1.5 text-xs font-semibold rounded bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-500 transition"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={handleToggleRun}
            className={`px-4 py-1.5 text-sm font-semibold rounded text-white transition ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isRunning ? 'Pause' : isFinished ? 'Restart' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => handleAdjustSeconds(15)}
            className="px-2.5 py-1.5 text-xs font-semibold rounded bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-500 transition"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1.5 text-xs font-medium rounded border border-gray-300 dark:border-gray-500 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 transition"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden mb-3">
        <div
          className={`h-full transition-all duration-300 ${
            isFinished
              ? 'bg-green-500'
              : remainingSeconds <= 10 && isRunning
              ? 'bg-red-500'
              : 'bg-blue-500'
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.seconds}
            type="button"
            onClick={() => handleSelectPreset(preset.seconds)}
            className={`px-2.5 py-1 text-xs rounded font-medium transition ${
              targetSeconds === preset.seconds
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default RestPauseTimer;
