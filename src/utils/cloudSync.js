/**
 * Cloud Sync & Auto-Backup Utility for Dog Crap Workout Tracker
 * Supports:
 * 1. Google Drive 2-Way Auto-Sync (via user's Google Apps Script Web App URL)
 * 2. GitHub Gist 2-Way Auto-Sync (via GitHub Personal Access Token & Gist ID)
 * 3. Device Auto-Backup / Web Share API (for Android Google Drive app) on Workout Finish
 */

import { loadData, saveData } from './storage';
import {
  getCustomExercises,
  saveCustomExercises,
  getExerciseOverrides,
  saveExerciseOverrides,
  syncWorkoutExercisesToRegistry
} from './exerciseRegistry';
import { getCustomTemplates } from './workoutTemplates';

const SYNC_CONFIG_KEY = 'dogcrap_cloud_sync_config';

export const DEFAULT_GDRIVE_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbz___BuxUG9PLz3CQxO_NS8SVP028P-UEL_bLm4rnCN_tSrpW5gGhflBq8SdN3NezmKAA/exec';

const DEFAULT_SYNC_CONFIG = {
  enabled: true,
  autoSyncOnFinish: true,
  provider: 'gdrive_webhook', // 'gdrive_webhook' | 'github_gist' | 'local_auto_backup'
  gdriveWebhookUrl: DEFAULT_GDRIVE_WEBHOOK_URL,
  githubToken: '',
  githubGistId: '',
  lastSyncedAt: null,
  lastSyncStatus: null
};

/**
 * Check URL parameters (?gdrive=...) to auto-configure Cloud Sync on mobile devices with 1 link
 */
export const initSyncFromUrlParams = () => {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return null;
    const params = new URLSearchParams(window.location.search);
    const gdriveUrl = params.get('gdrive');
    if (gdriveUrl && gdriveUrl.startsWith('https://script.google.com/')) {
      const updated = saveSyncConfig({
        enabled: true,
        autoSyncOnFinish: true,
        provider: 'gdrive_webhook',
        gdriveWebhookUrl: gdriveUrl.trim()
      });
      // Clean URL bar without reloading
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history?.replaceState({}, document.title, cleanUrl);
      return updated;
    }
  } catch {
    // Ignore URL parsing errors
  }
  return null;
};

/**
 * Build a shareable Magic Sync URL for smartphones / training partner
 */
export const buildMagicSyncUrl = () => {
  const config = loadSyncConfig();
  if (!config.gdriveWebhookUrl) return '';
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://de-py-scanner.github.io/dogcrap-workout-tracker/';
  return `${baseUrl}?gdrive=${encodeURIComponent(config.gdriveWebhookUrl.trim())}`;
};

/**
 * Load Cloud Sync configuration from LocalStorage
 */
export const loadSyncConfig = () => {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_SYNC_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SYNC_CONFIG,
      ...parsed,
      gdriveWebhookUrl: parsed.gdriveWebhookUrl?.trim() || DEFAULT_GDRIVE_WEBHOOK_URL
    };
  } catch {
    return { ...DEFAULT_SYNC_CONFIG };
  }
};

/**
 * Save Cloud Sync configuration to LocalStorage
 */
export const saveSyncConfig = (updates) => {
  const current = loadSyncConfig();
  const next = { ...current, ...updates };
  localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(next));
  return next;
};

/**
 * Build full sync payload (workouts + custom exercises + exercise overrides + custom templates)
 */
export const buildSyncPayload = () => {
  const appData = loadData();
  syncWorkoutExercisesToRegistry(appData.workouts || []);
  return {
    version: '1.3.0',
    updatedAt: new Date().toISOString(),
    data: appData,
    customExercises: getCustomExercises(),
    exerciseOverrides: getExerciseOverrides(),
    customTemplates: getCustomTemplates()
  };
};

/**
 * Smart-merge remote payload with local data without losing workouts from either Chris or Denis
 */
export const mergeRemotePayload = (remotePayload) => {
  if (!remotePayload || !remotePayload.data || !Array.isArray(remotePayload.data.workouts)) {
    return { mergedCount: 0, totalCount: loadData().workouts.length };
  }

  const localData = loadData();
  const localWorkouts = localData.workouts || [];
  const remoteWorkouts = remotePayload.data.workouts || [];

  // Map workouts by id, or by composite key (user_id + date + plan) if IDs differ
  const workoutMap = new Map();

  localWorkouts.forEach((w) => {
    const key = w.id || `${w.user_id}|${w.date}|${w.plan}`;
    workoutMap.set(key, w);
  });

  let mergedCount = 0;

  remoteWorkouts.forEach((rw) => {
    const idKey = rw.id;
    const compositeExists = Array.from(workoutMap.values()).some(
      (lw) =>
        lw.id === rw.id ||
        (lw.user_id === rw.user_id &&
          lw.date === rw.date &&
          lw.plan === rw.plan &&
          (lw.exercises?.length || 0) >= (rw.exercises?.length || 0))
    );

    if (!compositeExists) {
      workoutMap.set(idKey || `${rw.user_id}|${rw.date}|${rw.plan}`, rw);
      mergedCount++;
    } else if (idKey && workoutMap.has(idKey)) {
      // Keep the version with more exercises/sets
      const existing = workoutMap.get(idKey);
      const existingSetsCount =
        existing.exercises?.reduce((s, e) => s + (e.sets?.length || 0), 0) || 0;
      const remoteSetsCount =
        rw.exercises?.reduce((s, e) => s + (e.sets?.length || 0), 0) || 0;
      if (remoteSetsCount > existingSetsCount) {
        workoutMap.set(idKey, rw);
        mergedCount++;
      }
    }
  });

  const mergedWorkouts = Array.from(workoutMap.values()).sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  // If the current active user on this device has 0 workouts, but the other user has workouts in the synced data,
  // adopt the remote currentUser (or the user who actually has workouts) so mobile devices don't show 0 workouts!
  let nextCurrentUser = localData.currentUser || 'chris';
  const currentUserHasWorkouts = mergedWorkouts.some((w) => w.user_id === nextCurrentUser);
  if (!currentUserHasWorkouts && mergedWorkouts.length > 0) {
    nextCurrentUser = remotePayload.data.currentUser || mergedWorkouts[0].user_id || nextCurrentUser;
  }

  const mergedDeletedUsers = Array.from(
    new Set([...(localData.deletedUsers || []), ...(remotePayload.data.deletedUsers || [])])
  );
  const mergedUsers = {
    chris: { id: 'chris', name: 'Chris' },
    denis: { id: 'denis', name: 'Denis' },
    ...(remotePayload.data.users || {}),
    ...(localData.users || {})
  };
  mergedDeletedUsers.forEach((id) => delete mergedUsers[id]);

  saveData({
    ...localData,
    users: mergedUsers,
    deletedUsers: mergedDeletedUsers,
    currentUser: nextCurrentUser,
    workouts: mergedWorkouts
  });

  // Merge custom exercises if present
  if (Array.isArray(remotePayload.customExercises) && remotePayload.customExercises.length > 0) {
    const localCustom = getCustomExercises();
    const combined = [...localCustom];
    remotePayload.customExercises.forEach((rex) => {
      const exists = combined.some(
        (lex) =>
          lex.muscle_group === rex.muscle_group &&
          lex.exercise_name?.toLowerCase() === rex.exercise_name?.toLowerCase()
      );
      if (!exists) combined.push(rex);
    });
    saveCustomExercises(combined);
  }

  // Merge built-in exercise overrides (renames & muscle group reassignments)
  if (remotePayload.exerciseOverrides && typeof remotePayload.exerciseOverrides === 'object') {
    const localOverrides = getExerciseOverrides();
    const mergedOverrides = { ...localOverrides };
    Object.entries(remotePayload.exerciseOverrides).forEach(([key, remoteOverride]) => {
      const localOverride = mergedOverrides[key];
      if (!localOverride) {
        mergedOverrides[key] = remoteOverride;
      } else {
        const localTime = new Date(localOverride.updatedAt || 0).getTime();
        const remoteTime = new Date(remoteOverride.updatedAt || 0).getTime();
        if (remoteTime > localTime) {
          mergedOverrides[key] = remoteOverride;
        }
      }
    });
    saveExerciseOverrides(mergedOverrides);
  }

  // Ensure any exercises from merged workouts are registered in their muscle group
  syncWorkoutExercisesToRegistry(mergedWorkouts);

  // Merge custom templates if present
  if (remotePayload.customTemplates && typeof remotePayload.customTemplates === 'object') {
    const localTemplates = getCustomTemplates();
    const mergedTemplates = { ...remotePayload.customTemplates, ...localTemplates };
    localStorage.setItem('dogcrap_custom_templates', JSON.stringify(mergedTemplates));
  }

  return {
    mergedCount,
    totalCount: mergedWorkouts.length
  };
};

/**
 * Validate that a response from Google Apps Script is real JSON and not an HTML Google Sign-In page
 */
const parseGoogleAppsScriptResponse = async (res) => {
  const text = await res.text();
  if (text.trim().startsWith('<')) {
    throw new Error(
      'Google Drive blocked access with a Sign-In page. In Google Apps Script → Bereitstellen → Bereitstellungen verwalten → Bearbeiten (Stift-Icon), stelle "Zugriff" auf "Jeder" (OHNE Google-Konto) um!'
    );
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON response from Google Apps Script Web App.');
  }
};

/**
 * Sync with Google Drive via Google Apps Script Web App URL
 */
const syncWithGoogleDriveWebhook = async (config) => {
  const url = config.gdriveWebhookUrl?.trim();
  if (!url) {
    throw new Error('Please enter your Google Drive Apps Script Web App URL in Settings.');
  }

  const separator = url.includes('?') ? '&' : '?';
  const getUrl = `${url}${separator}t=${Date.now()}`;

  // 1. Pull remote backup first to smart-merge
  let mergedCount = 0;
  const getRes = await fetch(getUrl, { method: 'GET', redirect: 'follow' });
  if (!getRes.ok) {
    throw new Error(`Google Drive GET failed with status ${getRes.status}`);
  }
  const remoteJson = await parseGoogleAppsScriptResponse(getRes);
  if (remoteJson && remoteJson.data) {
    const mergeResult = mergeRemotePayload(remoteJson);
    mergedCount = mergeResult.mergedCount;
  }

  // 2. Push merged payload to Google Drive
  const payload = buildSyncPayload();
  const postRes = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });

  if (!postRes.ok) {
    throw new Error(`Google Drive POST failed with status ${postRes.status}`);
  }
  await parseGoogleAppsScriptResponse(postRes);

  return {
    provider: 'Google Drive',
    mergedCount,
    totalWorkouts: payload.data.workouts.length
  };
};

/**
 * Sync with GitHub Gist (2-way pull + smart merge + push)
 */
const syncWithGitHubGist = async (config) => {
  const token = config.githubToken?.trim();
  if (!token) {
    throw new Error('Please enter a GitHub Personal Access Token (with gist scope) in Settings.');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  let gistId = config.githubGistId?.trim();
  let mergedCount = 0;

  // 1. If Gist ID exists, pull and merge first
  if (gistId) {
    const getRes = await fetch(`https://api.github.com/gists/${gistId}`, {
      method: 'GET',
      headers
    });
    if (getRes.ok) {
      const gistData = await getRes.json();
      const fileContent = gistData.files?.['dogcrap_cloud_sync.json']?.content;
      if (fileContent) {
        const remotePayload = JSON.parse(fileContent);
        const mergeResult = mergeRemotePayload(remotePayload);
        mergedCount = mergeResult.mergedCount;
      }
    }
  }

  // 2. Push latest merged payload to Gist (create if no gistId yet)
  const payload = buildSyncPayload();
  const body = JSON.stringify({
    description: 'Dog Crap Workout Tracker - Cloud Sync Backup (Chris & Denis)',
    public: false,
    files: {
      'dogcrap_cloud_sync.json': {
        content: JSON.stringify(payload, null, 2)
      }
    }
  });

  const endpoint = gistId
    ? `https://api.github.com/gists/${gistId}`
    : 'https://api.github.com/gists';
  const method = gistId ? 'PATCH' : 'POST';

  const pushRes = await fetch(endpoint, { method, headers, body });
  if (!pushRes.ok) {
    throw new Error(`GitHub Gist sync failed (${pushRes.status}). Check your token permissions.`);
  }

  const savedGist = await pushRes.json();
  if (!gistId && savedGist.id) {
    saveSyncConfig({ githubGistId: savedGist.id });
  }

  return {
    provider: 'GitHub Cloud Gist',
    gistId: savedGist.id,
    mergedCount,
    totalWorkouts: payload.data.workouts.length
  };
};

/**
 * Trigger device/Android share or automatic JSON backup file download
 */
const triggerDeviceAutoBackup = async () => {
  const payload = buildSyncPayload();
  const jsonString = JSON.stringify(payload.data, null, 2);
  const dateStr = new Date().toISOString().split('T')[0];
  const fileName = `dogcrap_backup_${dateStr}.json`;

  // On Android Chrome, navigator.canShare allows sharing the file directly to Google Drive app
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([jsonString], fileName, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Dog Crap Workout Backup',
          text: `Workout Backup (${dateStr})`,
          files: [file]
        });
        return {
          provider: 'Android / Device Share (Google Drive)',
          mergedCount: 0,
          totalWorkouts: payload.data.workouts.length
        };
      }
    } catch {
      // Fallback to direct download if share dialog was dismissed or unsupported
    }
  }

  // Fallback: automatic download
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return {
    provider: 'Auto-Backup Download',
    mergedCount: 0,
    totalWorkouts: payload.data.workouts.length
  };
};

/**
 * Execute Cloud Sync using the currently configured provider
 */
export const performCloudSync = async () => {
  const config = loadSyncConfig();
  try {
    let result;
    if (config.provider === 'gdrive_webhook') {
      result = await syncWithGoogleDriveWebhook(config);
    } else if (config.provider === 'github_gist') {
      result = await syncWithGitHubGist(config);
    } else {
      result = await triggerDeviceAutoBackup();
    }

    const now = new Date().toISOString();
    saveSyncConfig({
      lastSyncedAt: now,
      lastSyncStatus: `✅ Synced via ${result.provider} (${result.totalWorkouts} workouts)`
    });

    return {
      success: true,
      ...result,
      syncedAt: now
    };
  } catch (error) {
    const message = error.message || 'Cloud sync failed';
    saveSyncConfig({
      lastSyncStatus: `❌ ${message}`
    });
    return {
      success: false,
      error: message
    };
  }
};

/**
 * Google Apps Script template that users can paste into script.google.com
 * to turn their Google Drive into a free 1-click Cloud Sync server
 */
export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Dog Crap Workout Tracker - Google Drive Auto-Sync Script
// 1. Go to https://script.google.com and click "New Project"
// 2. Paste this code, click "Deploy" -> "New deployment"
// 3. Select type: "Web app", Execute as: "Me", Who has access: "Anyone"
// 4. Copy the Web App URL into Dog Crap Tracker -> Settings -> Cloud Sync

const FILE_NAME = 'dogcrap_cloud_sync.json';

function doGet() {
  const files = DriveApp.getFilesByName(FILE_NAME);
  if (!files.hasNext()) {
    return ContentService.createTextOutput(JSON.stringify({ data: { workouts: [] } }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const content = files.next().getBlob().getDataAsString();
  return ContentService.createTextOutput(content)
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const content = e.postData.contents;
  const files = DriveApp.getFilesByName(FILE_NAME);
  if (files.hasNext()) {
    files.next().setContent(content);
  } else {
    DriveApp.createFile(FILE_NAME, content, MimeType.PLAIN_TEXT);
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      const payload = JSON.parse(content);
      const workouts = (payload.data && payload.data.workouts) || [];
      const sheet = ss.getSheets()[0];
      sheet.clearContents();
      const rows = [['Date', 'User', 'Plan', 'Muscle Group', 'Exercise', 'Set #', 'Weight (kg)', 'Reps', 'Volume (kg)', 'Notes']];
      workouts.forEach(function(w) {
        (w.exercises || []).forEach(function(ex) {
          (ex.sets || []).forEach(function(s, idx) {
            rows.push([w.date, w.user_id, w.plan, ex.muscle_group, ex.exercise_name, s.set_number || (idx + 1), s.weight_kg, s.reps, (s.weight_kg || 0) * (s.reps || 0), w.notes || '']);
          });
        });
      });
      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    }
  } catch (err) {}
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok', updatedAt: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
