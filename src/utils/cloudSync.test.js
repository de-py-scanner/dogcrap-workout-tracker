import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// In-memory Supabase double: `rows` is the cloud table, failUpserts lets a
// test simulate network errors for the next N upsert calls.
const { cloud } = vi.hoisted(() => ({ cloud: { rows: [], failUpserts: 0 } }));

vi.mock('./supabaseClient', () => {
  const upsert = async (input) => {
    if (cloud.failUpserts > 0) {
      cloud.failUpserts--;
      return { error: new Error('network down') };
    }
    const rows = Array.isArray(input) ? input : [input];
    rows.forEach((r) => {
      cloud.rows = cloud.rows.filter((c) => c.id !== r.id);
      cloud.rows.push(r);
    });
    return { error: null };
  };
  const supabase = {
    from: () => ({
      upsert,
      delete: () => ({
        eq: async (_col, id) => {
          cloud.rows = cloud.rows.filter((r) => r.id !== id);
          return { error: null };
        },
        not: async () => {
          cloud.rows = [];
          return { error: null };
        }
      }),
      select: () => ({
        order: async () => ({
          data: cloud.rows.map((r) => ({ data: r.data })),
          error: null
        })
      })
    })
  };
  return { supabase, isCloudEnabled: () => true };
});

import {
  enqueueReplaceAll,
  flushQueue,
  syncFromCloud,
  getPendingCount
} from './cloudSync';
import { addWorkout, deleteWorkout, loadData } from './storage';

describe('cloudSync', () => {
  beforeEach(() => {
    cloud.rows = [];
    cloud.failUpserts = 0;
    // Keep the debounced auto-flush from firing; tests flush explicitly
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('addWorkout queues an upsert and flush pushes it to the cloud', async () => {
    const workout = addWorkout({ user_id: 'chris', date: '2026-07-09', plan: 'A', exercises: [] });
    expect(getPendingCount()).toBe(1);

    await flushQueue();

    expect(getPendingCount()).toBe(0);
    expect(cloud.rows).toHaveLength(1);
    expect(cloud.rows[0].id).toBe(workout.id);
    expect(cloud.rows[0].data.plan).toBe('A');
  });

  it('deleteWorkout supersedes a pending upsert of the same workout', async () => {
    const workout = addWorkout({ user_id: 'chris', date: '2026-07-09', plan: 'A', exercises: [] });
    deleteWorkout(workout.id);

    expect(getPendingCount()).toBe(1); // only the delete remains
    await flushQueue();

    expect(cloud.rows).toHaveLength(0);
    expect(getPendingCount()).toBe(0);
  });

  it('keeps failed operations queued and retries them later', async () => {
    cloud.failUpserts = 1;
    addWorkout({ user_id: 'denis', date: '2026-07-09', plan: 'B', exercises: [] });

    await expect(flushQueue()).rejects.toThrow('network down');
    expect(getPendingCount()).toBe(1);
    expect(cloud.rows).toHaveLength(0);

    await flushQueue();
    expect(getPendingCount()).toBe(0);
    expect(cloud.rows).toHaveLength(1);
  });

  it('syncFromCloud pulls the shared cloud state into the local cache', async () => {
    cloud.rows = [
      { id: 'w1', data: { id: 'w1', user_id: 'chris', plan: 'A', exercises: [] } },
      { id: 'w2', data: { id: 'w2', user_id: 'denis', plan: 'B', exercises: [] } }
    ];

    const result = await syncFromCloud();

    expect(result.pulled).toBe(2);
    const data = loadData();
    expect(data.workouts).toHaveLength(2);
    expect(data.workouts.map((w) => w.user_id).sort()).toEqual(['chris', 'denis']);
  });

  it('empties the local cache when the cloud is empty (no auto-migration)', async () => {
    // Stale cache on a device whose data was deliberately wiped in the cloud
    localStorage.setItem(
      'dogcrap_workout_data',
      JSON.stringify({
        users: { chris: { id: 'chris', name: 'Chris' }, denis: { id: 'denis', name: 'Denis' } },
        workouts: [{ id: 'old1', user_id: 'chris', plan: 'A', exercises: [] }],
        currentUser: 'chris'
      })
    );

    const result = await syncFromCloud();

    expect(result.pulled).toBe(0);
    expect(cloud.rows).toHaveLength(0); // nothing gets uploaded on its own
    expect(loadData().workouts).toHaveLength(0); // cloud is the source of truth
  });

  it('replaceAll collapses the queue and mirrors the full local state', async () => {
    addWorkout({ user_id: 'chris', date: '2026-07-08', plan: 'A', exercises: [] });
    addWorkout({ user_id: 'denis', date: '2026-07-09', plan: 'B', exercises: [] });
    enqueueReplaceAll();

    expect(getPendingCount()).toBe(1);
    await flushQueue();

    expect(cloud.rows).toHaveLength(2);
    expect(getPendingCount()).toBe(0);
  });
});
