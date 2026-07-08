/**
 * Cloud sync layer for the Dog Crap Workout Tracker.
 *
 * Design: localStorage stays the synchronous source of truth for the UI
 * (all reads in storage.js are unchanged). This module mirrors every write
 * to a Supabase table so both training partners see the same data across
 * devices. Writes that happen offline are kept in a queue (also in
 * localStorage) and pushed the next time the app is online.
 *
 * Supabase table (see SETUP.md):
 *   workouts(id uuid pk, user_id text, date text, data jsonb, updated_at timestamptz)
 * The full workout object lives in the `data` column, so schema changes in
 * the app never require a database migration.
 */
import { supabase, isCloudEnabled } from './supabaseClient';

// Must match STORAGE_KEY in storage.js. Defined here too so this module has
// no import from storage.js (avoids a circular dependency).
const STORAGE_KEY = 'dogcrap_workout_data';
const QUEUE_KEY = 'dogcrap_sync_queue';

const readCache = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
};

const writeCache = (data) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const readQueue = () => {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY)) || [];
  } catch {
    return [];
  }
};

const writeQueue = (queue) => {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
};

export const getPendingCount = () => readQueue().length;

/**
 * Queue operations:
 *   { type: 'upsert', workout }  – create/update one workout
 *   { type: 'delete', id }       – delete one workout
 *   { type: 'replaceAll' }       – cloud state becomes current local state
 *                                  (used by seed, backup import, CSV import)
 */
const enqueue = (op) => {
  if (!isCloudEnabled()) return;

  let queue = readQueue();

  if (op.type === 'replaceAll') {
    // Everything queued before is superseded by a full replace
    queue = [{ type: 'replaceAll' }];
  } else if (op.type === 'upsert') {
    // Only the latest state of a workout matters
    queue = queue.filter(
      (q) => !(q.type === 'upsert' && q.workout.id === op.workout.id)
    );
    queue.push(op);
  } else if (op.type === 'delete') {
    queue = queue.filter(
      (q) => !(q.type === 'upsert' && q.workout.id === op.id)
    );
    queue.push(op);
  }

  writeQueue(queue);
  scheduleFlush();
};

export const enqueueUpsert = (workout) => enqueue({ type: 'upsert', workout });
export const enqueueDelete = (id) => enqueue({ type: 'delete', id });
export const enqueueReplaceAll = () => enqueue({ type: 'replaceAll' });

const toRow = (workout) => ({
  id: workout.id,
  user_id: workout.user_id,
  date: workout.date || null,
  data: workout,
  updated_at: new Date().toISOString()
});

let flushTimer = null;
let flushing = false;

// Push queued writes shortly after they happen, without blocking the UI
const scheduleFlush = () => {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushQueue().catch((error) => {
      console.warn('Cloud sync: flush failed, will retry later.', error.message);
    });
  }, 300);
};

/**
 * Push all pending operations to Supabase, in order. On the first failure
 * the remaining operations (including the failed one) stay in the queue.
 */
export const flushQueue = async () => {
  if (!isCloudEnabled() || flushing) return { pushed: 0 };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { pushed: 0, offline: true };
  }

  flushing = true;
  let pushed = 0;
  try {
    // Re-read the queue on every iteration: while an op is awaited, new ops
    // may be enqueued (or the queue collapsed to a single replaceAll).
    for (;;) {
      const queue = readQueue();
      if (queue.length === 0) break;
      const op = queue[0];

      if (op.type === 'upsert') {
        const { error } = await supabase.from('workouts').upsert(toRow(op.workout));
        if (error) throw error;
      } else if (op.type === 'delete') {
        const { error } = await supabase.from('workouts').delete().eq('id', op.id);
        if (error) throw error;
      } else if (op.type === 'replaceAll') {
        const workouts = readCache()?.workouts || [];
        const del = await supabase.from('workouts').delete().not('id', 'is', null);
        if (del.error) throw del.error;
        if (workouts.length > 0) {
          const { error } = await supabase.from('workouts').upsert(workouts.map(toRow));
          if (error) throw error;
        }
      }

      // Remove the processed op only if it is still at the front; if an
      // enqueue collapsed the queue meanwhile, leave the new queue as is.
      const fresh = readQueue();
      if (fresh.length > 0 && JSON.stringify(fresh[0]) === JSON.stringify(op)) {
        writeQueue(fresh.slice(1));
      }
      pushed++;
    }
    return { pushed };
  } finally {
    flushing = false;
  }
};

/**
 * Full sync: push pending local writes first, then pull the cloud state
 * into the local cache. If the cloud is still empty but local data exists
 * (first run after the upgrade), local data is migrated up instead.
 *
 * Returns { enabled, migrated, pulled } and throws on network/API errors.
 */
export const syncFromCloud = async () => {
  if (!isCloudEnabled()) return { enabled: false };

  await flushQueue();

  const { data: rows, error } = await supabase
    .from('workouts')
    .select('data')
    .order('updated_at', { ascending: true });
  if (error) throw error;

  const cache = readCache();
  const localWorkouts = cache?.workouts || [];

  if (rows.length === 0 && localWorkouts.length > 0) {
    // One-time migration: cloud is empty, local device has history
    const { error: upError } = await supabase
      .from('workouts')
      .upsert(localWorkouts.map(toRow));
    if (upError) throw upError;
    return { enabled: true, migrated: localWorkouts.length, pulled: 0 };
  }

  const merged = cache || {
    users: {
      chris: { id: 'chris', name: 'Chris' },
      denis: { id: 'denis', name: 'Denis' }
    },
    workouts: [],
    currentUser: 'chris'
  };
  merged.workouts = rows.map((r) => r.data);
  writeCache(merged);

  return { enabled: true, migrated: 0, pulled: rows.length };
};
