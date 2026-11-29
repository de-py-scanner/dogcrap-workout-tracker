import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import {
  downloadCSV,
  exportBackup,
  importBackup,
  importFromCSV,
  parseCSV,
  getStorageSize,
  isStorageNearLimit
} from '../utils/storage';
import { seedDatabase, getSeedDataStats } from '../utils/seedData';
import {
  loadSyncConfig,
  saveSyncConfig,
  performCloudSync,
  buildMagicSyncUrl,
  GOOGLE_APPS_SCRIPT_TEMPLATE
} from '../utils/cloudSync';

const Settings = () => {
  const { users, currentUser, switchUser, addNewUser, removeUser, refreshWorkouts } = useApp();
  const { isDarkMode, toggleTheme } = useTheme();
  const [importStatus, setImportStatus] = useState('');
  const [seedStatus, setSeedStatus] = useState('');
  const [csvImportStatus, setCsvImportStatus] = useState('');
  const [csvPreview, setCsvPreview] = useState(null);
  const [csvStrategy, setCsvStrategy] = useState('smart');
  const [newAthleteName, setNewAthleteName] = useState('');

  const handleAddAthlete = (e) => {
    e.preventDefault();
    if (!newAthleteName.trim()) return;
    const created = addNewUser(newAthleteName.trim());
    if (created) {
      setNewAthleteName('');
      alert(`✅ Athlete profile "${created.name}" created!`);
    }
  };

  const handleRemoveAthlete = (userObj) => {
    if (Object.keys(users || {}).length <= 1) {
      alert('At least one athlete profile must remain.');
      return;
    }
    if (window.confirm(`Delete athlete profile "${userObj.name}"?`)) {
      removeUser(userObj.id, false);
    }
  };

  const [syncConfig, setSyncConfig] = useState(() => loadSyncConfig());
  const [isSyncing, setIsSyncing] = useState(false);
  const [showGDriveGuide, setShowGDriveGuide] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const handleUpdateSyncConfig = (updates) => {
    const updated = saveSyncConfig(updates);
    setSyncConfig(updated);
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    const result = await performCloudSync();
    setSyncConfig(loadSyncConfig());
    setIsSyncing(false);

    if (result.success) {
      refreshWorkouts();
      alert(
        `✅ Cloud Sync successful (${result.provider})!\n\n` +
          `Total synced workouts: ${result.totalWorkouts}\n` +
          `New workouts merged from cloud: ${result.mergedCount}`
      );
    } else {
      alert(`❌ Cloud Sync error:\n${result.error}`);
    }
  };

  const handleCopyGDriveScript = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      alert('✅ Google Drive Apps Script copied to clipboard!');
    }
  };

  const handleCopyMagicSmartphoneLink = () => {
    const magicUrl = buildMagicSyncUrl();
    if (!magicUrl) {
      alert('Please enter your Google Drive Web App URL first.');
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(magicUrl);
      alert(
        '📱 Smartphone Magic Sync Link copied!\n\n' +
          'Send this link to your smartphone (e.g. via WhatsApp/Telegram/Email) and open it once: ' +
          'it will automatically configure Google Drive Sync on your phone and load all workouts!'
      );
    }
  };

  const storageSize = getStorageSize();
  const nearLimit = isStorageNearLimit();

  const handleExportUserCSV = (userId) => {
    downloadCSV(userId);
    const label = users?.[userId]?.name || userId;
    alert(`CSV for ${label} exported successfully!`);
  };

  const handleExportAllCSV = () => {
    downloadCSV(null);
    alert('All data exported to CSV successfully!');
  };

  const handleExportBackup = () => {
    exportBackup();
    alert('Backup created successfully!');
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        const success = importBackup(result);
        if (success) {
          setImportStatus('success');
          alert('Backup restored successfully! Please refresh the page.');
          setTimeout(() => window.location.reload(), 1000);
        } else {
          setImportStatus('error');
          alert('Error restoring backup. Please check the file format.');
        }
      }
    };
    reader.readAsText(file);
  };

  const handleCSVFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        try {
          const workouts = parseCSV(result);
          setCsvPreview({
            csvContent: result,
            workouts,
            stats: {
              totalWorkouts: workouts.length,
              users: [...new Set(workouts.map(w => w.user_id))],
              dateRange: {
                start: workouts.reduce((min, w) => w.date < min ? w.date : min, workouts[0]?.date || ''),
                end: workouts.reduce((max, w) => w.date > max ? w.date : max, workouts[0]?.date || '')
              }
            }
          });
          setCsvImportStatus('preview');
        } catch (error) {
          setCsvImportStatus('error');
          alert(`Error parsing CSV: ${error.message}`);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmCSVImport = () => {
    if (!csvPreview) return;

    const result = importFromCSV(csvPreview.csvContent, csvStrategy);

    if (result.success) {
      setCsvImportStatus('success');
      alert(
        `CSV imported successfully!\n\n` +
        `Imported: ${result.imported} workouts\n` +
        `Skipped: ${result.skipped} workouts\n` +
        `Total in file: ${result.total} workouts\n\n` +
        `The page will now reload.`
      );
      setTimeout(() => window.location.reload(), 1000);
    } else {
      setCsvImportStatus('error');
      alert(`Error importing CSV: ${result.error}`);
    }
  };

  const handleCancelCSVImport = () => {
    setCsvPreview(null);
    setCsvImportStatus('');
  };

  const handleLoadSeedData = () => {
    const stats = getSeedDataStats();
    const confirm = window.confirm(
      `🎲 Load Demo Data?\n\n` +
      `This will create ${stats.totalWorkouts} workouts:\n` +
      `• ${stats.chrisWorkouts} for Chris\n` +
      `• ${stats.denisWorkouts} for Denis\n` +
      `• ${stats.totalExercises} exercises\n` +
      `• ${stats.totalSets} total sets\n` +
      `• Date range: ${stats.dateRange.start} to ${stats.dateRange.end}\n\n` +
      `⚠️ This will REPLACE all existing data!\n` +
      `Export a backup first if you want to keep current data.`
    );

    if (!confirm) return;

    try {
      seedDatabase();
      setSeedStatus('success');
      alert('✅ Demo data loaded successfully!\n\nThe page will now reload.');
      setTimeout(() => window.location.reload(), 1000);
    } catch (error) {
      setSeedStatus('error');
      alert('❌ Error loading demo data: ' + error.message);
    }
  };

  const handleClearData = () => {
    const confirm1 = window.confirm(
      '⚠️ WARNING: This will delete ALL workout data. Are you sure?'
    );
    if (!confirm1) return;

    const confirm2 = window.confirm(
      '⚠️ FINAL WARNING: This action cannot be undone! Have you exported a backup?'
    );
    if (!confirm2) return;

    localStorage.clear();
    alert('All data cleared. The page will now reload.');
    window.location.reload();
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <h2 className="text-3xl font-bold text-gray-800 dark:text-white mb-6">Settings & Data Management</h2>

      <div className="space-y-6">
        {/* 1-Click Cloud Sync & Auto-Backup on Workout Finish */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border-2 border-blue-500 transition-colors duration-200">
          <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
            <div>
              <h3 className="text-xl font-bold text-gray-800 dark:text-white">
                ☁️ 1-Click Cloud Sync & Auto-Backup
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Automatically synchronize your workouts to Google Drive or GitHub Cloud as soon as you click &ldquo;✓ Finish Workout&rdquo;
              </p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer bg-blue-50 dark:bg-blue-900/30 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-700">
              <input
                type="checkbox"
                checked={syncConfig.enabled}
                onChange={(e) =>
                  handleUpdateSyncConfig({ enabled: e.target.checked, autoSyncOnFinish: true })
                }
                className="rounded text-blue-600 w-4 h-4"
              />
              <span className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                Auto-Sync on &ldquo;Finish Workout&rdquo;
              </span>
            </label>
          </div>

          {/* Sync Provider Selector */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Sync Destination
            </label>
            <select
              value={syncConfig.provider}
              onChange={(e) => handleUpdateSyncConfig({ provider: e.target.value, enabled: true })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
            >
              <option value="gdrive_webhook">
                Google Drive Auto-Sync (2-Way Cloud Sync via Google Apps Script)
              </option>
              <option value="local_auto_backup">
                Android Google Drive Share / Direct Backup Download on Finish
              </option>
              <option value="github_gist">
                GitHub Cloud Gist (2-Way Cloud Sync for Chris & Denis)
              </option>
            </select>
          </div>

          {/* Provider 1: Google Drive Auto-Sync */}
          {syncConfig.provider === 'gdrive_webhook' && (
            <div className="space-y-3 mb-4 p-4 bg-gray-50 dark:bg-gray-700/60 rounded-lg border border-gray-200 dark:border-gray-600">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Google Drive Web App URL
                </label>
                <input
                  type="url"
                  value={syncConfig.gdriveWebhookUrl}
                  onChange={(e) =>
                    handleUpdateSyncConfig({ gdriveWebhookUrl: e.target.value, enabled: true })
                  }
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowGDriveGuide((prev) => !prev)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {showGDriveGuide
                    ? '▲ Hide 60-Second Google Drive Setup Guide'
                    : '▼ Show 60-Second Google Drive Setup Guide'}
                </button>
                <div className="flex items-center gap-2 flex-wrap">
                  {syncConfig.gdriveWebhookUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowQrModal((prev) => !prev)}
                        className="px-3 py-1 text-xs font-semibold bg-purple-600 text-white rounded hover:bg-purple-700 transition"
                      >
                        📷 {showQrModal ? 'Hide QR Code' : 'Show Smartphone QR Code'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyMagicSmartphoneLink}
                        className="px-3 py-1 text-xs font-semibold bg-green-600 text-white rounded hover:bg-green-700 transition"
                      >
                        📱 Copy Smartphone Sync Link
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyGDriveScript}
                    className="px-3 py-1 text-xs font-medium bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-100 rounded hover:bg-gray-300 dark:hover:bg-gray-500 transition"
                  >
                    📋 Copy Google Drive Script
                  </button>
                </div>
              </div>

              {showQrModal && syncConfig.gdriveWebhookUrl && (
                <div className="p-4 bg-white dark:bg-gray-800 rounded-lg border border-purple-300 dark:border-purple-600 text-center space-y-2">
                  <div className="font-semibold text-sm text-gray-800 dark:text-white">
                    📷 Scan with your Smartphone Camera to Connect & Sync Instantly
                  </div>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                      buildMagicSyncUrl()
                    )}`}
                    alt="Smartphone Sync QR Code"
                    className="mx-auto rounded border p-2 bg-white w-48 h-48"
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    Scanning this QR code opens the app on your phone, automatically saves your Google Drive Web App URL, and loads your workouts!
                  </p>
                </div>
              )}

              {showGDriveGuide && (
                <div className="text-xs text-gray-700 dark:text-gray-300 space-y-2 pt-2 border-t border-gray-200 dark:border-gray-600">
                  <p className="font-semibold">
                    How to connect your Google Drive in 60 seconds (100% free, no server needed):
                  </p>
                  <ol className="list-decimal ml-4 space-y-1">
                    <li>
                      Click <strong>&ldquo;📋 Copy Google Drive Script&rdquo;</strong> above.
                    </li>
                    <li>
                      Open{' '}
                      <a
                        href="https://script.google.com"
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 dark:text-blue-400 underline"
                      >
                        script.google.com
                      </a>{' '}
                      → click <strong>New Project</strong> → paste the script and save.
                    </li>
                    <li>
                      Click <strong>Deploy → New deployment</strong> → Type: <strong>Web app</strong>,
                      Execute as: <strong>Me</strong>, Who has access: <strong>Anyone</strong>.
                    </li>
                    <li>
                      Paste the generated <code>https://script.google.com/macros/s/.../exec</code> URL
                      into the field above. Both you and your colleague can use the same URL!
                    </li>
                  </ol>
                </div>
              )}
            </div>
          )}

          {/* Provider 2: Android Share / Local Auto-Backup */}
          {syncConfig.provider === 'local_auto_backup' && (
            <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-700/60 rounded-lg border border-gray-200 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-300">
              📱 <strong>Zero-Setup Mode:</strong> Every time you click{' '}
              <strong>&ldquo;✓ Finish Workout&rdquo;</strong>, your smartphone automatically opens the
              native Android share menu (where you tap <strong>Google Drive</strong>) or downloads the
              latest <code>dogcrap_backup.json</code> file.
            </div>
          )}

          {/* Provider 3: GitHub Cloud Gist */}
          {syncConfig.provider === 'github_gist' && (
            <div className="space-y-3 mb-4 p-4 bg-gray-50 dark:bg-gray-700/60 rounded-lg border border-gray-200 dark:border-gray-600">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  GitHub Personal Access Token (with <code>gist</code> scope)
                </label>
                <input
                  type="password"
                  value={syncConfig.githubToken}
                  onChange={(e) =>
                    handleUpdateSyncConfig({ githubToken: e.target.value, enabled: true })
                  }
                  placeholder="ghp_... or github_pat_..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Shared Gist ID (leave empty on first sync to auto-create)
                </label>
                <input
                  type="text"
                  value={syncConfig.githubGistId}
                  onChange={(e) => handleUpdateSyncConfig({ githubGistId: e.target.value })}
                  placeholder="Auto-filled on first sync"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-white"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="bg-blue-600 text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-60"
            >
              {isSyncing ? '🔄 Syncing...' : '🔄 Sync Now (Push & Smart Merge)'}
            </button>

            {syncConfig.lastSyncStatus && (
              <div className="text-xs text-gray-600 dark:text-gray-400">
                {syncConfig.lastSyncStatus}
                {syncConfig.lastSyncedAt && (
                  <span className="ml-1">
                    ({new Date(syncConfig.lastSyncedAt).toLocaleTimeString('de-DE')})
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Athlete / Profile Management */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-2">
            👥 Athlete Profiles
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Add new training partners (e.g., Dana) or remove profiles. All athletes appear in the header and workout athlete selector.
          </p>

          <div className="flex flex-wrap gap-2 mb-4">
            {Object.values(users || {}).map((u) => (
              <div
                key={u.id}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium ${
                  currentUser === u.id
                    ? 'bg-blue-50 dark:bg-blue-900/40 border-blue-500 text-blue-700 dark:text-blue-300'
                    : 'bg-gray-50 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => switchUser(u.id)}
                  className="font-semibold"
                >
                  {u.name} {currentUser === u.id ? '(Active)' : ''}
                </button>
                {Object.keys(users || {}).length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveAthlete(u)}
                    className="text-red-500 hover:text-red-700 font-bold ml-1"
                    title={`Delete ${u.name}`}
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAthlete} className="flex gap-2">
            <input
              type="text"
              value={newAthleteName}
              onChange={(e) => setNewAthleteName(e.target.value)}
              placeholder="New athlete name (e.g., Dana)"
              className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition"
            >
              + Add Athlete
            </button>
          </form>
        </div>

        {/* Theme Toggle */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Appearance</h3>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-800 dark:text-white">Dark Mode</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Switch between light and dark theme
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className={`relative inline-flex h-8 w-16 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                isDarkMode ? 'bg-blue-600' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform duration-200 ${
                  isDarkMode ? 'translate-x-9' : 'translate-x-1'
                }`}
              >
                <span className="flex items-center justify-center h-full text-sm">
                  {isDarkMode ? '🌙' : '☀️'}
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Storage Info */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Storage Information</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 dark:text-gray-400">Storage Used:</span>
              <span className="font-semibold text-gray-800 dark:text-white">
                {storageSize.toFixed(2)} MB / 10 MB
              </span>
            </div>

            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-4">
              <div
                className={`h-4 rounded-full transition-all ${
                  nearLimit ? 'bg-red-500' : 'bg-blue-500'
                }`}
                style={{ width: `${Math.min((storageSize / 10) * 100, 100)}%` }}
              ></div>
            </div>

            {nearLimit && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-3 rounded-lg text-sm">
                ⚠️ Storage is near capacity! Consider exporting and archiving old data.
              </div>
            )}
          </div>
        </div>

        {/* Export Options */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Export Data</h3>

          <div className="space-y-3">
            {Object.values(users || {}).map((u) => (
              <button
                key={u.id}
                onClick={() => handleExportUserCSV(u.id)}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition flex items-center justify-between"
              >
                <span>📊 Export {u.name} Workouts (CSV)</span>
                <span className="text-sm opacity-90 font-semibold">
                  {u.name} only
                </span>
              </button>
            ))}

            <button
              onClick={handleExportAllCSV}
              className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-purple-700 transition flex items-center justify-between"
            >
              <span>📊 Export All Workouts (CSV)</span>
              <span className="text-sm opacity-90 font-semibold">
                {Object.values(users || {})
                  .map((u) => u.name)
                  .join(' + ')}
              </span>
            </button>

            <button
              onClick={handleExportBackup}
              className="w-full bg-green-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-green-700 transition"
            >
              💾 Create Full Backup (JSON)
            </button>
          </div>

          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-400">
            <strong>Tip:</strong> Export regularly to prevent data loss! CSV is great for
            spreadsheets, JSON backup preserves all data.
          </div>
        </div>

        {/* Import from CSV */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Import from CSV</h3>

          {!csvPreview ? (
            <>
              <div className="mb-4">
                <label className="block w-full cursor-pointer">
                  <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center hover:border-green-500 dark:hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 transition">
                    <div className="text-4xl mb-2">📊</div>
                    <div className="font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Click to select CSV file
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      Upload a CSV file to import workouts
                    </div>
                  </div>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleCSVFileSelect}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400">
                <strong>CSV Format:</strong> Use the same format as exported CSV files (Date, User, Plan, Muscle Group, Exercise, Set Number, Weight, Reps, Notes)
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <h4 className="font-semibold text-gray-800 dark:text-white mb-2">Import Preview</h4>
                <div className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
                  <div>📋 <strong>Total Workouts:</strong> {csvPreview.stats.totalWorkouts}</div>
                  <div>👥 <strong>Users:</strong> {csvPreview.stats.users.join(', ')}</div>
                  <div>📅 <strong>Date Range:</strong> {csvPreview.stats.dateRange.start} to {csvPreview.stats.dateRange.end}</div>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Import Strategy
                </label>
                <select
                  value={csvStrategy}
                  onChange={(e) => setCsvStrategy(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-500 dark:bg-gray-700 dark:text-white"
                >
                  <option value="smart">Smart Merge (Skip Duplicates)</option>
                  <option value="merge">Merge All (Keep Existing + Add New)</option>
                  <option value="replace">Replace All (Delete Existing)</option>
                </select>
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  {csvStrategy === 'smart' && '✅ Recommended: Skips workouts with same date, user, and plan'}
                  {csvStrategy === 'merge' && '⚠️ Adds all workouts without checking for duplicates'}
                  {csvStrategy === 'replace' && '⚠️ WARNING: Deletes all existing workouts!'}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleConfirmCSVImport}
                  className="flex-1 bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 transition"
                >
                  ✅ Confirm Import
                </button>
                <button
                  onClick={handleCancelCSVImport}
                  className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-medium hover:bg-gray-600 transition"
                >
                  Cancel
                </button>
              </div>
            </>
          )}

          {csvImportStatus === 'error' && (
            <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg text-sm">
              ✗ Error importing CSV. Please check the file format.
            </div>
          )}
        </div>

        {/* Demo Data (Testing) */}
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-2 border-purple-200 dark:border-purple-700 rounded-lg p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-purple-800 dark:text-purple-300 mb-4">🎲 Demo Data for Testing</h3>

          <p className="text-sm text-purple-700 dark:text-purple-400 mb-4">
            Load realistic training data (150 workouts for Chris & Denis from Jan 2024 to Jan 2025)
            to test all features including analytics and progression charts.
          </p>

          <button
            onClick={handleLoadSeedData}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white py-3 px-4 rounded-lg font-medium hover:from-purple-700 hover:to-pink-700 transition shadow-md"
          >
            🎲 Load 150 Demo Workouts
          </button>

          {seedStatus === 'success' && (
            <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 rounded-lg text-sm">
              ✓ Demo data loaded successfully!
            </div>
          )}

          {seedStatus === 'error' && (
            <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg text-sm">
              ✗ Error loading demo data
            </div>
          )}

          <div className="mt-4 p-3 bg-purple-100 dark:bg-purple-900/30 border border-purple-300 dark:border-purple-700 rounded-lg text-sm text-purple-800 dark:text-purple-300">
            <strong>What you'll get:</strong>
            <ul className="mt-2 space-y-1 ml-4 list-disc">
              <li>75 workouts for Chris (Plan A & B alternating)</li>
              <li>75 workouts for Denis (Plan A & B alternating)</li>
              <li>Progressive weight increases over time</li>
              <li>Realistic rest-pause sets (2-4 mini-sets)</li>
              <li>Random workout notes</li>
              <li>Full year of training data to analyze</li>
            </ul>
          </div>

          <div className="mt-4 p-3 bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-300 dark:border-yellow-700 rounded-lg text-sm text-yellow-800 dark:text-yellow-300">
            <strong>⚠️ Warning:</strong> This will replace all existing data! Export a backup first if needed.
          </div>
        </div>

        {/* Import/Restore */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Restore Backup</h3>

          <div className="mb-4">
            <label className="block w-full cursor-pointer">
              <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center hover:border-blue-500 dark:hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition">
                <div className="text-4xl mb-2">📁</div>
                <div className="font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Click to select backup file
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  Upload a JSON backup file to restore data
                </div>
              </div>
              <input
                type="file"
                accept=".json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>

          {importStatus === 'success' && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 rounded-lg text-sm">
              ✓ Backup restored successfully!
            </div>
          )}

          {importStatus === 'error' && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg text-sm">
              ✗ Error restoring backup. Please check the file.
            </div>
          )}

          <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700 rounded-lg text-sm text-yellow-700 dark:text-yellow-300">
            <strong>Warning:</strong> Importing a backup will overwrite all existing data!
          </div>
        </div>

        {/* Danger Zone */}
        <div className="bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-lg p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-red-800 dark:text-red-400 mb-4">⚠️ Danger Zone</h3>

          <p className="text-sm text-red-600 dark:text-red-400 mb-4">
            The following action is irreversible. Make sure you have exported your data
            before proceeding.
          </p>

          <button
            onClick={handleClearData}
            className="bg-red-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-red-700 transition"
          >
            🗑️ Clear All Data
          </button>
        </div>

        {/* About */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">About</h3>
          <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <p>
              <strong className="text-gray-800 dark:text-white">Dog Crap Workout Tracker</strong> v1.2.0
            </p>
            <p>Rest-Pause Training Logger for Chris & Denis</p>
            <p className="pt-3 border-t border-gray-200 dark:border-gray-700">
              Built with React, Tailwind CSS, and Recharts
            </p>
            <p>Data stored locally in your browser (LocalStorage)</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
