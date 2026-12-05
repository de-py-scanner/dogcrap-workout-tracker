import { describe, it, expect, beforeEach } from 'vitest';
import {
  MUSCLE_GROUPS,
  getMusclesForPlan,
  getAllExercises,
  getExercisesByMuscleGroup,
  getCustomExercises,
  addCustomExercise as addRegistryExercise,
  deleteCustomExercise as deleteRegistryExercise,
  updateExerciseInRegistry,
  resetBuiltInExerciseOverride,
  getExerciseOverrides,
  exerciseExists
} from './exerciseRegistry';
import {
  addCustomExercise as addLegacyExercise,
  getExercisesForMuscleWithCustom,
  loadCustomExercises
} from './exercises';
import {
  getTemplatesForPlan,
  getTemplate,
  formatTemplateInfo
} from './workoutTemplates';
import {
  calculateTotalReps,
  calculateExerciseVolume,
  calculateWorkoutVolume,
  getMaxWeight,
  getWorkoutStats,
  getPersonalRecords,
  calculateEstimated1RM,
  getExerciseEstimated1RM,
  getDCRecommendations
} from './calculations';
import {
  getUsers,
  addUserProfile,
  deleteUserProfile,
  addWorkout,
  getUserWorkouts,
  getLastWorkoutForPlan,
  getLastExerciseData,
  updateExerciseInWorkouts,
  parseCSV,
  importFromCSV
} from './storage';
import {
  loadSyncConfig,
  saveSyncConfig,
  buildSyncPayload,
  mergeRemotePayload
} from './cloudSync';

describe('Unified Exercise Registry & Legacy Compatibility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('includes both template exercises and base catalog exercises', () => {
    const chestExercises = getExercisesForMuscleWithCustom('Chest');
    expect(chestExercises).toContain('Incline Barbell Bench Press');
    expect(chestExercises).toContain('Incline Machine Press');
    expect(chestExercises).toContain('Dumbbell Flyes');
  });

  it('shares custom exercises seamlessly between WorkoutSession and TemplateManager APIs', () => {
    // Added via legacy facade (WorkoutSession)
    const added = addLegacyExercise('Chest', 'Paused Larsen Press');
    expect(added).toBe(true);

    // Visible in registry (WorkoutTemplateManager)
    const registryChest = getExercisesByMuscleGroup('Chest');
    expect(registryChest.some(e => e.exercise_name === 'Paused Larsen Press')).toBe(true);

    // Added via registry (WorkoutTemplateManager)
    addRegistryExercise({
      muscle_group: 'Back Width',
      exercise_name: 'Single-Arm Lat Pulldown',
      technique: 'Rest-Pause',
      target_reps: '11-15 total'
    });

    // Visible in legacy facade (WorkoutSession)
    const sessionBack = getExercisesForMuscleWithCustom('Back Width');
    expect(sessionBack).toContain('Single-Arm Lat Pulldown');
  });

  it('automatically migrates legacy object format in localStorage to normalized array format', () => {
    // Simulate legacy object stored in localStorage
    localStorage.setItem(
      'dogcrap_custom_exercises',
      JSON.stringify({
        Chest: ['Legacy Custom Fly'],
        Quads: ['Belt Squat']
      })
    );

    const customList = getCustomExercises();
    expect(Array.isArray(customList)).toBe(true);
    expect(customList).toHaveLength(2);
    expect(exerciseExists('Legacy Custom Fly', 'Chest')).toBe(true);
    expect(exerciseExists('Belt Squat', 'Quads')).toBe(true);

    // Grouped legacy reader still works
    const grouped = loadCustomExercises();
    expect(grouped.Chest).toContain('Legacy Custom Fly');

    // Deletion works cleanly
    expect(deleteRegistryExercise('Legacy Custom Fly', 'Chest')).toBe(true);
    expect(exerciseExists('Legacy Custom Fly', 'Chest')).toBe(false);
    expect(getAllExercises().length).toBeGreaterThan(30);
  });
});

describe('Workout Templates', () => {
  it('returns templates for Plan A and Plan B with accurate exerciseCount', () => {
    const planATemplates = getTemplatesForPlan('A');
    expect(planATemplates.length).toBeGreaterThanOrEqual(3);
    planATemplates.forEach(t => {
      expect(t.plan).toBe('A');
      expect(t.exerciseCount).toBe(t.exercises.length);
      expect(t.exerciseCount).toBeGreaterThan(0);
    });

    const info = formatTemplateInfo('A1');
    expect(info.name).toBe('Plan A1');
    expect(info.exerciseCount).toBe(getTemplate('A1').exercises.length);
  });
});

describe('Calculations Utility', () => {
  const sampleSets = [
    { set_number: 1, weight_kg: 100, reps: 10 },
    { set_number: 2, weight_kg: 100, reps: 5 },
    { set_number: 3, weight_kg: 100, reps: 3 }
  ];

  const sampleWorkout = {
    id: 'w1',
    date: '2026-11-28',
    plan: 'A',
    exercises: [
      {
        id: 'e1',
        muscle_group: 'Chest',
        exercise_name: 'Flat Barbell Bench Press',
        sets: sampleSets
      }
    ]
  };

  it('calculates total reps, volume, max weight, and workout stats', () => {
    expect(calculateTotalReps(sampleSets)).toBe(18);
    expect(calculateExerciseVolume(sampleSets)).toBe(1800);
    expect(getMaxWeight(sampleSets)).toBe(100);
    expect(calculateWorkoutVolume(sampleWorkout)).toBe(1800);

    const stats = getWorkoutStats(sampleWorkout);
    expect(stats).toEqual({
      exerciseCount: 1,
      totalSets: 3,
      totalReps: 18,
      totalVolume: 1800
    });
  });

  it('computes personal records and estimated 1RM across workouts', () => {
    expect(calculateEstimated1RM(100, 10)).toBe(133.3);
    expect(calculateEstimated1RM(120, 1)).toBe(120);
    expect(getExerciseEstimated1RM(sampleSets)).toBe(133.3);

    const prs = getPersonalRecords([sampleWorkout]);
    expect(prs['Flat Barbell Bench Press'].maxWeight.value).toBe(100);
    expect(prs['Flat Barbell Bench Press'].maxReps.value).toBe(18);
    expect(prs['Flat Barbell Bench Press'].maxVolume.value).toBe(1800);
    expect(prs['Flat Barbell Bench Press'].estimated1RM.value).toBe(133.3);
  });

  it('detects weight increase targets, plateaus, and exercise rotation recommendations', () => {
    const history = [
      {
        id: 'w1',
        date: '2026-11-01',
        plan: 'A',
        exercises: [
          {
            id: 'e1',
            muscle_group: 'Chest',
            exercise_name: 'Incline Barbell Bench Press',
            sets: [{ set_number: 1, weight_kg: 90, reps: 12 }]
          },
          {
            id: 'e2',
            muscle_group: 'Shoulders',
            exercise_name: 'Dumbbell Shoulder Press',
            sets: [{ set_number: 1, weight_kg: 35, reps: 10 }, { set_number: 2, weight_kg: 35, reps: 6 }]
          }
        ]
      },
      {
        id: 'w2',
        date: '2026-11-05',
        plan: 'A',
        exercises: [
          {
            id: 'e3',
            muscle_group: 'Chest',
            exercise_name: 'Incline Barbell Bench Press',
            sets: [{ set_number: 1, weight_kg: 90, reps: 11 }] // Stalled session 1
          }
        ]
      },
      {
        id: 'w3',
        date: '2026-11-10',
        plan: 'A',
        exercises: [
          {
            id: 'e4',
            muscle_group: 'Chest',
            exercise_name: 'Incline Barbell Bench Press',
            sets: [{ set_number: 1, weight_kg: 90, reps: 11 }] // Stalled session 2 -> rotate_exercise
          }
        ]
      }
    ];

    const recs = getDCRecommendations(history);
    const inclineRec = recs.exerciseResults.find(r => r.exercise === 'Incline Barbell Bench Press');
    const shoulderRec = recs.exerciseResults.find(r => r.exercise === 'Dumbbell Shoulder Press');

    expect(inclineRec.status).toBe('rotate_exercise');
    expect(inclineRec.alternatives.length).toBeGreaterThan(0);
    expect(shoulderRec.status).toBe('increase_weight');
  });
});

describe('Storage & CSV Import Utility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('adds workouts and retrieves last workout and last exercise performance', () => {
    addWorkout({
      user_id: 'chris',
      date: '2026-11-25',
      plan: 'A',
      exercises: [
        {
          id: 'ex1',
          muscle_group: 'Chest',
          exercise_name: 'Incline Barbell Bench Press',
          sets: [{ set_number: 1, weight_kg: 90, reps: 12 }]
        }
      ]
    });

    const workouts = getUserWorkouts('chris');
    expect(workouts).toHaveLength(1);

    const lastPlanA = getLastWorkoutForPlan('chris', 'A');
    expect(lastPlanA.date).toBe('2026-11-25');

    const lastEx = getLastExerciseData('chris', 'Incline Barbell Bench Press');
    expect(lastEx.sets[0].weight_kg).toBe(90);
  });

  it('parses and imports CSV with smart merge strategy skipping duplicates', () => {
    const csv = [
      'date,user_id,plan,muscle_group,exercise_name,set_number,weight_kg,reps,notes',
      '2026-11-20,chris,A,Chest,Flat Barbell Bench Press,1,100,10,Good session',
      '2026-11-20,chris,A,Chest,Flat Barbell Bench Press,2,100,4,Good session'
    ].join('\n');

    const parsed = parseCSV(csv);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].exercises[0].sets).toHaveLength(2);

    const firstImport = importFromCSV(csv, 'smart');
    expect(firstImport.success).toBe(true);
    expect(firstImport.imported).toBe(1);
    expect(firstImport.skipped).toBe(0);

    const secondImport = importFromCSV(csv, 'smart');
    expect(secondImport.success).toBe(true);
    expect(secondImport.imported).toBe(0);
    expect(secondImport.skipped).toBe(1);
  });

  it('smart-merges remote Cloud Sync payloads for Chris & Denis without data loss', () => {
    saveSyncConfig({ enabled: true, provider: 'gdrive_webhook' });
    expect(loadSyncConfig().enabled).toBe(true);

    // Local workout for Chris
    addWorkout({
      id: 'chris-w1',
      user_id: 'chris',
      date: '2026-11-28',
      plan: 'A',
      exercises: []
    });

    // Remote payload with a workout for Denis
    const remotePayload = {
      version: '1.2.0',
      data: {
        workouts: [
          {
            id: 'denis-w1',
            user_id: 'denis',
            date: '2026-11-29',
            plan: 'B',
            exercises: []
          }
        ]
      }
    };

    const mergeRes = mergeRemotePayload(remotePayload);
    expect(mergeRes.mergedCount).toBe(1);
    expect(mergeRes.totalCount).toBe(2);

    const fullPayload = buildSyncPayload();
    expect(fullPayload.data.workouts).toHaveLength(2);
  });

  it('adds and deletes dynamic athlete profiles (e.g. Dana)', () => {
    const initial = getUsers();
    expect(Object.keys(initial)).toEqual(['chris', 'denis']);

    const dana = addUserProfile('Dana');
    expect(dana).toEqual({ id: 'dana', name: 'Dana' });
    expect(Object.keys(getUsers())).toContain('dana');

    const removed = deleteUserProfile('dana');
    expect(removed).toBe(true);
    expect(Object.keys(getUsers())).not.toContain('dana');
  });

  it('includes both Triceps and Biceps in Plan A and Plan B without duplicating MUSCLE_GROUPS', () => {
    const planA = getMusclesForPlan('A');
    const planB = getMusclesForPlan('B');

    expect(planA).toContain('Triceps');
    expect(planA).toContain('Biceps');
    expect(planB).toContain('Triceps');
    expect(planB).toContain('Biceps');
    expect(new Set(MUSCLE_GROUPS).size).toBe(MUSCLE_GROUPS.length);
  });

  it('renames and moves exercises between muscle groups and propagates to workouts', () => {
    addRegistryExercise({
      muscle_group: 'Triceps',
      exercise_name: 'Mistaken Bicep Curl'
    });
    addWorkout({
      id: 'w-move-1',
      user_id: 'denis',
      date: '2026-12-05',
      plan: 'A',
      exercises: [
        {
          id: 'ex-1',
          muscle_group: 'Triceps',
          exercise_name: 'Mistaken Bicep Curl',
          sets: [{ set_number: 1, weight_kg: 30, reps: 12 }]
        }
      ]
    });

    updateExerciseInRegistry({
      oldMuscleGroup: 'Triceps',
      oldExerciseName: 'Mistaken Bicep Curl',
      newMuscleGroup: 'Biceps',
      newExerciseName: 'EZ-Bar Preacher Curl'
    });
    const updatedCount = updateExerciseInWorkouts(
      'Triceps',
      'Mistaken Bicep Curl',
      'Biceps',
      'EZ-Bar Preacher Curl'
    );

    expect(updatedCount).toBe(1);
    expect(exerciseExists('Mistaken Bicep Curl', 'Triceps')).toBe(false);
    expect(exerciseExists('EZ-Bar Preacher Curl', 'Biceps')).toBe(true);

    const denisWorkouts = getUserWorkouts('denis');
    expect(denisWorkouts[0].exercises[0].muscle_group).toBe('Biceps');
    expect(denisWorkouts[0].exercises[0].exercise_name).toBe('EZ-Bar Preacher Curl');

    // Built-in rename override and reset
    updateExerciseInRegistry({
      oldMuscleGroup: 'Triceps',
      oldExerciseName: 'Cable Pushdowns',
      newMuscleGroup: 'Triceps',
      newExerciseName: 'Trizepsdrücken am Kabel'
    });
    expect(Object.keys(getExerciseOverrides())).toHaveLength(1);
    expect(exerciseExists('Trizepsdrücken am Kabel', 'Triceps')).toBe(true);

    expect(resetBuiltInExerciseOverride('Triceps', 'Cable Pushdowns')).toBe(true);
    expect(exerciseExists('Cable Pushdowns', 'Triceps')).toBe(true);
  });

  it('syncs workout custom exercises and overrides via Cloud Sync payload', () => {
    const remotePayload = {
      version: '1.3.0',
      data: {
        workouts: [
          {
            id: 'remote-tricep-w1',
            user_id: 'denis',
            date: '2026-12-05',
            plan: 'B',
            exercises: [
              {
                id: 'ex-remote-1',
                muscle_group: 'Triceps',
                exercise_name: 'Single-Arm Cable Extension',
                sets: [{ set_number: 1, weight_kg: 15, reps: 14 }]
              }
            ]
          }
        ]
      },
      exerciseOverrides: {
        'biceps|barbell curls': {
          muscle_group: 'Biceps',
          exercise_name: 'Langhantel Curls',
          updatedAt: '2026-12-05T18:00:00.000Z'
        }
      }
    };

    mergeRemotePayload(remotePayload);

    // Custom exercise from synced workout is automatically selectable under Triceps
    expect(getExercisesForMuscleWithCustom('Triceps')).toContain('Single-Arm Cable Extension');
    // Built-in rename override synced properly
    expect(getExercisesForMuscleWithCustom('Biceps')).toContain('Langhantel Curls');

    const payload = buildSyncPayload();
    expect(payload.customExercises.some(e => e.exercise_name === 'Single-Arm Cable Extension')).toBe(true);
    expect(payload.exerciseOverrides['biceps|barbell curls'].exercise_name).toBe('Langhantel Curls');
  });
});
