/**
 * Per-User Google Drive Cloud Sync for Dog Crap Workout Tracker
 *
 * Each athlete profile (e.g., chris, denis, dana) configures their own
 * Google Apps Script Web App URL. Push & Pull strictly filter by `userId`
 * so each athlete only syncs their own workouts to their own Google Drive.
 */

import { loadData, saveData, getCurrentUser, setCurrentUser, getUsers } from './storage';
import {
  getCustomExercises,
  saveCustomExercises,
  getExerciseOverrides,
  saveExerciseOverrides,
  syncWorkoutExercisesToRegistry
} from './exerciseRegistry';
import { getCustomTemplates } from './workoutTemplates';

const SYNC_CONFIG_KEY = 'dogcrap_per_user_sync_config';

const DEFAULT_USER_SYNC_CONFIG = {
  enabled: false,
  autoSyncOnFinish: true,
  gdriveWebhookUrl: '',
  lastSyncedAt: null,
  lastSyncStatus: null
};

const readAllConfigs = () => {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return { userConfigs: {} };
    const parsed = JSON.parse(raw);
    return { userConfigs: parsed?.userConfigs || {} };
  } catch {
    return { userConfigs: {} };
  }
};

const writeAllConfigs = (store) => {
  localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(store));
};

/**
 * Load Google Drive sync configuration for a specific athlete
 */
export const loadUserSyncConfig = (userId) => {
  const targetUser = userId || getCurrentUser();
  const store = readAllConfigs();
  const userCfg = store.userConfigs[targetUser] || {};
  return {
    ...DEFAULT_USER_SYNC_CONFIG,
    ...userCfg,
    gdriveWebhookUrl: (userCfg.gdriveWebhookUrl || '').trim()
  };
};

/**
 * Save Google Drive sync configuration for a specific athlete
 */
export const saveUserSyncConfig = (userId, partialConfig) => {
  const targetUser = userId || getCurrentUser();
  const store = readAllConfigs();
  const current = loadUserSyncConfig(targetUser);
  const updated = {
    ...current,
    ...partialConfig
  };
  if (typeof updated.gdriveWebhookUrl === 'string') {
    updated.gdriveWebhookUrl = updated.gdriveWebhookUrl.trim();
  }
  store.userConfigs[targetUser] = updated;
  writeAllConfigs(store);
  return updated;
};

/**
 * Check whether Google Drive sync is configured and enabled for a specific athlete
 */
export const isUserCloudEnabled = (userId) => {
  const cfg = loadUserSyncConfig(userId);
  return Boolean(cfg.enabled && cfg.gdriveWebhookUrl);
};

/**
 * Check URL parameters (?user=<id>&gdrive=<url>) to configure per-user sync on mobile in 1 tap
 */
export const initSyncFromUrlParams = () => {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return null;
    const params = new URLSearchParams(window.location.search);
    const gdriveUrl = params.get('gdrive');
    if (gdriveUrl && gdriveUrl.startsWith('https://script.google.com/')) {
      const targetUser = (params.get('user') || getCurrentUser()).trim().toLowerCase();
      if (params.get('user')) {
        setCurrentUser(targetUser);
      }
      const updated = saveUserSyncConfig(targetUser, {
        enabled: true,
        autoSyncOnFinish: true,
        gdriveWebhookUrl: gdriveUrl.trim()
      });
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history?.replaceState({}, document.title, cleanUrl);
      return { userId: targetUser, config: updated };
    }
  } catch {
    // Ignore URL parsing errors
  }
  return null;
};

/**
 * Build a shareable Magic Sync URL for a specific athlete's smartphone
 */
export const buildMagicSyncUrl = (userId) => {
  const targetUser = userId || getCurrentUser();
  const config = loadUserSyncConfig(targetUser);
  if (!config.gdriveWebhookUrl) return '';
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return `${baseUrl}?user=${encodeURIComponent(targetUser)}&gdrive=${encodeURIComponent(config.gdriveWebhookUrl)}`;
};

/**
 * Build the JSON payload for a specific athlete (strictly filtered to `userId`)
 */
export const buildSyncPayload = (userId) => {
  const targetUser = userId || getCurrentUser();
  const data = loadData();
  const allUsers = getUsers();
  const userWorkouts = (data.workouts || []).filter((w) => w.user_id === targetUser);

  return {
    version: '1.3.0',
    userId: targetUser,
    syncedAt: new Date().toISOString(),
    data: {
      users: {
        [targetUser]: allUsers[targetUser] || { id: targetUser, name: targetUser }
      },
      workouts: userWorkouts
    },
    customExercises: getCustomExercises(),
    exerciseOverrides: getExerciseOverrides(),
    customTemplates: getCustomTemplates()
  };
};

const pickNewerWorkout = (localW, remoteW) => {
  const localTs = Date.parse(localW.updated_at || localW.created_at || 0) || 0;
  const remoteTs = Date.parse(remoteW.updated_at || remoteW.created_at || 0) || 0;
  if (remoteTs !== localTs) {
    return remoteTs > localTs ? remoteW : localW;
  }
  const localSets = (localW.exercises || []).reduce((sum, ex) => sum + (ex.sets?.length || 0), 0);
  const remoteSets = (remoteW.exercises || []).reduce((sum, ex) => sum + (ex.sets?.length || 0), 0);
  return remoteSets >= localSets ? remoteW : localW;
};

/**
 * Merge a remote payload strictly for `userId` without modifying other athletes' local workouts
 */
export const mergeRemotePayload = (remotePayload, userId) => {
  const targetUser = userId || getCurrentUser();
  if (!remotePayload || typeof remotePayload !== 'object') {
    return { mergedCount: 0, totalUserWorkouts: 0 };
  }

  const localData = loadData();
  const otherUsersWorkouts = (localData.workouts || []).filter((w) => w.user_id !== targetUser);
  const localUserWorkouts = (localData.workouts || []).filter((w) => w.user_id === targetUser);

  const remoteWorkoutsRaw = Array.isArray(remotePayload.data?.workouts)
    ? remotePayload.data.workouts
    : [];

  // Only accept workouts belonging to targetUser (or legacy workouts without user_id)
  const remoteUserWorkouts = remoteWorkoutsRaw
    .filter((w) => !w.user_id || w.user_id === targetUser)
    .map((w) => ({ ...w, user_id: targetUser }));

  const workoutMap = new Map();
  localUserWorkouts.forEach((w) => {
    if (w?.id) workoutMap.set(w.id, w);
  });

  let mergedCount = 0;
  remoteUserWorkouts.forEach((rw) => {
    if (!rw?.id) return;
    const existing = workoutMap.get(rw.id);
    if (!existing) {
      workoutMap.set(rw.id, rw);
      mergedCount++;
    } else {
      const winner = pickNewerWorkout(existing, rw);
      if (winner === rw) {
        workoutMap.set(rw.id, rw);
      }
    }
  });

  const mergedUserWorkouts = Array.from(workoutMap.values());
  localData.workouts = [...otherUsersWorkouts, ...mergedUserWorkouts];
  saveData(localData);

  // Merge custom exercises & overrides
  if (Array.isArray(remotePayload.customExercises) && remotePayload.customExercises.length > 0) {
    const localCustom = getCustomExercises();
    const keySet = new Set(
      localCustom.map((e) => `${e.muscle_group}|${(e.exercise_name || '').toLowerCase()}`)
    );
    const combined = [...localCustom];
    remotePayload.customExercises.forEach((re) => {
      const k = `${re.muscle_group}|${(re.exercise_name || '').toLowerCase()}`;
      if (!keySet.has(k) && re.muscle_group && re.exercise_name) {
        keySet.add(k);
        combined.push(re);
      }
    });
    saveCustomExercises(combined);
  }

  if (remotePayload.exerciseOverrides && typeof remotePayload.exerciseOverrides === 'object') {
    const localOverrides = getExerciseOverrides();
    const mergedOverrides = { ...localOverrides };
    Object.entries(remotePayload.exerciseOverrides).forEach(([key, remoteOv]) => {
      const localOv = localOverrides[key];
      const localTs = Date.parse(localOv?.updatedAt || 0) || 0;
      const remoteTs = Date.parse(remoteOv?.updatedAt || 0) || 0;
      if (!localOv || remoteTs >= localTs) {
        mergedOverrides[key] = remoteOv;
      }
    });
    saveExerciseOverrides(mergedOverrides);
  }

  syncWorkoutExercisesToRegistry(mergedUserWorkouts);

  return {
    mergedCount,
    totalUserWorkouts: mergedUserWorkouts.length
  };
};

/**
 * Perform 2-Way Google Drive Sync (Pull -> Merge -> Push) strictly for `userId`
 */
export const performCloudSync = async (userId) => {
  const targetUser = userId || getCurrentUser();
  const config = loadUserSyncConfig(targetUser);

  if (!config.enabled || !config.gdriveWebhookUrl) {
    return {
      success: false,
      error: `Google Drive Sync is not configured for "${targetUser}".`
    };
  }

  const webhookUrl = config.gdriveWebhookUrl;

  try {
    // 1. PULL from athlete's Google Drive Web App
    const getRes = await fetch(webhookUrl, { method: 'GET', redirect: 'follow' });
    if (!getRes.ok) {
      throw new Error(`HTTP ${getRes.status} while reading from Google Drive`);
    }
    const rawText = await getRes.text();
    let remotePayload = null;
    try {
      remotePayload = JSON.parse(rawText);
    } catch {
      throw new Error(
        'Google Drive returned HTML instead of JSON. Please check that your Apps Script Web App is deployed with "Who has access: Anyone".'
      );
    }

    const mergeResult = mergeRemotePayload(remotePayload, targetUser);

    // 2. PUSH merged athlete-only payload back to Google Drive
    const payload = buildSyncPayload(targetUser);
    const postRes = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    if (!postRes.ok) {
      throw new Error(`HTTP ${postRes.status} while saving to Google Drive`);
    }

    const now = new Date().toISOString();
    saveUserSyncConfig(targetUser, {
      lastSyncedAt: now,
      lastSyncStatus: 'synced'
    });

    return {
      success: true,
      userId: targetUser,
      mergedCount: mergeResult.mergedCount,
      totalWorkouts: payload.data.workouts.length,
      syncedAt: now
    };
  } catch (error) {
    saveUserSyncConfig(targetUser, {
      lastSyncStatus: 'error'
    });
    return {
      success: false,
      error: error.message || 'Cloud sync failed'
    };
  }
};

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `const FILE_NAME = 'dogcrap_cloud_sync.json';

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

      const rows = [
        ['Date', 'User', 'Plan', 'Muscle Group', 'Exercise', 'Set #', 'Weight (kg)', 'Reps', 'Volume (kg)', 'Notes']
      ];

      workouts.forEach(function (w) {
        const exercises = w.exercises || [];
        if (exercises.length === 0) {
          rows.push([w.date, w.user_id, w.plan, '', '', '', '', '', '', w.notes || '']);
        } else {
          exercises.forEach(function (ex) {
            (ex.sets || []).forEach(function (s, idx) {
              const weight = Number(s.weight_kg) || 0;
              const reps = Number(s.reps) || 0;
              rows.push([
                w.date,
                w.user_id,
                w.plan,
                ex.muscle_group,
                ex.exercise_name,
                s.set_number || idx + 1,
                weight,
                reps,
                weight * reps,
                w.notes || ''
              ]);
            });
          });
        }
      });

      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    }
  } catch (err) {}

  return ContentService.createTextOutput(
    JSON.stringify({ status: 'ok', updatedAt: new Date().toISOString() })
  ).setMimeType(ContentService.MimeType.JSON);
}`;
