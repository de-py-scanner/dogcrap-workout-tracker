import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { loadSyncConfig, performCloudSync } from '../utils/cloudSync';

const Header = () => {
  const { currentUser, switchUser, setView, view, refreshWorkouts } = useApp();
  const [isSyncing, setIsSyncing] = useState(false);

  const handleQuickSync = async () => {
    const config = loadSyncConfig();
    if (!config.gdriveWebhookUrl && !config.githubToken && config.provider !== 'local_auto_backup') {
      setView('settings');
      return;
    }
    setIsSyncing(true);
    const res = await performCloudSync();
    setIsSyncing(false);
    if (res.success) {
      refreshWorkouts();
      alert(`✅ Synced (${res.totalWorkouts} workouts, ${res.mergedCount} new loaded)!`);
    } else {
      alert(`❌ Sync error: ${res.error}`);
    }
  };

  return (
    <header className="bg-gradient-to-r from-blue-600 to-blue-800 dark:from-blue-800 dark:to-gray-900 text-white shadow-lg transition-colors duration-200">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          {/* Logo and Title */}
          <div className="flex items-center gap-3">
            <div className="text-3xl font-bold">💪</div>
            <div>
              <h1 className="text-2xl font-bold">Dog Crap Tracker</h1>
              <p className="text-xs text-blue-100">Rest-Pause Training Logger</p>
            </div>
          </div>

          {/* User Selection & Quick Sync */}
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={handleQuickSync}
              disabled={isSyncing}
              title="Sync workouts with Cloud (Google Drive / GitHub)"
              className="px-3 py-2 rounded-md text-sm font-semibold bg-white/15 hover:bg-white/25 text-white transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>{isSyncing ? '🔄' : '☁️'}</span>
              <span>{isSyncing ? 'Syncing...' : 'Sync'}</span>
            </button>
            <span className="text-sm font-medium">Training as:</span>
            <div className="flex gap-2 bg-white/10 rounded-lg p-1">
              <button
                onClick={() => switchUser('chris')}
                className={`px-4 py-2 rounded-md font-medium transition-all ${
                  currentUser === 'chris'
                    ? 'bg-white text-blue-700 shadow-md'
                    : 'text-white hover:bg-white/20'
                }`}
              >
                Chris
              </button>
              <button
                onClick={() => switchUser('denis')}
                className={`px-4 py-2 rounded-md font-medium transition-all ${
                  currentUser === 'denis'
                    ? 'bg-white text-blue-700 shadow-md'
                    : 'text-white hover:bg-white/20'
                }`}
              >
                Denis
              </button>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mt-4 flex flex-wrap gap-1.5 md:gap-2 border-t border-blue-500 pt-3">
          <button
            onClick={() => setView('dashboard')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'dashboard'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setView('new-workout')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'new-workout'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            + New Workout
          </button>
          <button
            onClick={() => setView('history')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'history'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            History
          </button>
          <button
            onClick={() => setView('analytics')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'analytics'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            Analytics
          </button>
          <button
            onClick={() => setView('competition')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'competition'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            Competition
          </button>
          <button
            onClick={() => setView('templates')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'templates'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            Templates
          </button>
          <button
            onClick={() => setView('settings')}
            className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
              view === 'settings'
                ? 'bg-white text-blue-700'
                : 'text-white hover:bg-white/20'
            }`}
          >
            Settings
          </button>
        </nav>
      </div>
    </header>
  );
};

export default Header;
