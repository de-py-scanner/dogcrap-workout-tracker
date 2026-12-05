/**
 * Exercise Registry - Centralized database of all exercises
 * Combines built-in exercises (from templates + base catalog) with user-created custom exercises
 */

import { WORKOUT_TEMPLATES } from './workoutTemplates';

export const PLAN_A_MUSCLES = [
  'Chest',
  'Shoulders',
  'Triceps',
  'Biceps',
  'Back Width',
  'Back Thickness'
];

export const PLAN_B_MUSCLES = [
  'Biceps',
  'Triceps',
  'Forearms',
  'Quads',
  'Hamstrings',
  'Calves'
];

/**
 * Standard muscle group categories (deduplicated across Plan A & Plan B)
 */
export const MUSCLE_GROUPS = Array.from(new Set([...PLAN_A_MUSCLES, ...PLAN_B_MUSCLES]));

/**
 * Comprehensive base exercise catalog by muscle group
 */
export const BASE_EXERCISE_DATABASE = {
  'Chest': [
    'Flat Barbell Bench Press',
    'Incline Barbell Bench Press',
    'Flat Dumbbell Press',
    'Incline Dumbbell Press',
    'Incline Machine Press',
    'Dumbbell Flyes',
    'Cable Crossovers',
    'Dips (Chest)',
    'Push-ups (Weighted)'
  ],
  'Shoulders': [
    'Barbell Overhead Press',
    'Dumbbell Overhead Press',
    'Dumbbell Shoulder Press',
    'Standing Shoulder Press Machine',
    'Arnold Press',
    'Lateral Raises',
    'Cable Lateral Raises',
    'Front Raises',
    'Rear Delt Flyes',
    'Face Pulls',
    'Upright Rows'
  ],
  'Triceps': [
    'Close-Grip Bench Press',
    'Tricep Dips',
    'Skull Crushers',
    'EZ-Bar Lying Extensions',
    'Cable Pushdowns',
    'Overhead Tricep Extension',
    'Diamond Push-ups'
  ],
  'Back Width': [
    'Pull-ups',
    'Lat Pulldowns',
    'Close-Grip Pulldowns',
    'Lat Pulldown Machine',
    'Wide-Grip Rows',
    'T-Bar Rows',
    'Cable Rows',
    'Straight-Arm Pulldowns'
  ],
  'Back Thickness': [
    'Barbell Rows',
    'Dumbbell Rows',
    'Deadlifts',
    'Rack Pulls',
    'Seated Cable Rows',
    'Seated Row Machine',
    'Chest-Supported Rows'
  ],
  'Biceps': [
    'Barbell Curls',
    'Standing Barbell Curls',
    'Dumbbell Curls',
    'Alternating Dumbbell Curls',
    'Standing Dumbbell Curls',
    'Hammer Curls',
    'Preacher Curls',
    'Concentration Curls',
    'Cable Curls',
    'Incline Dumbbell Curls'
  ],
  'Forearms': [
    'Wrist Curls',
    'Reverse Wrist Curls',
    'Hammer Curls',
    'Hammer Preacher Curls',
    'Reverse Cable Curls',
    'Farmer Walks',
    'Reverse Curls',
    'Plate Pinches'
  ],
  'Quads': [
    'Barbell Squats',
    'Squats',
    'Front Squats',
    'Leg Press',
    'Hack Squats',
    'Lunges',
    'Bulgarian Split Squats',
    'Leg Extensions'
  ],
  'Hamstrings': [
    'Romanian Deadlifts',
    'Leg Curls',
    'Lying Leg Curls',
    'Seated Leg Curls',
    'Stiff-Leg Deadlifts',
    'Good Mornings',
    'Glute-Ham Raises',
    'Nordic Curls'
  ],
  'Calves': [
    'Standing Calf Raises',
    'Seated Calf Raises',
    'Calf Press Machine',
    'Donkey Calf Raises',
    'Calf Press on Leg Press',
    'Single-Leg Calf Raises'
  ]
};

const CUSTOM_EXERCISES_KEY = 'dogcrap_custom_exercises';
const EXERCISE_OVERRIDES_KEY = 'dogcrap_exercise_overrides';
const CUSTOM_TEMPLATES_KEY = 'dogcrap_custom_templates';

/**
 * Extract and merge all unique exercises from built-in templates and base catalog
 */
const extractBuiltInExercises = () => {
  const exerciseMap = new Map();

  // 1. Add template exercises first (they include rich metadata like technique & alternatives)
  Object.values(WORKOUT_TEMPLATES).forEach(template => {
    template.exercises.forEach(exercise => {
      const key = `${exercise.muscle_group}|${exercise.exercise_name}`.toLowerCase();

      if (!exerciseMap.has(key)) {
        exerciseMap.set(key, {
          muscle_group: exercise.muscle_group,
          exercise_name: exercise.exercise_name,
          technique: exercise.technique || 'Rest-Pause',
          target_reps: exercise.target_reps || '11-15 total',
          alternatives: exercise.alternatives || [],
          isBuiltIn: true
        });
      }
    });
  });

  // 2. Add base catalog exercises if not already present
  Object.entries(BASE_EXERCISE_DATABASE).forEach(([muscleGroup, exercises]) => {
    exercises.forEach(exerciseName => {
      const key = `${muscleGroup}|${exerciseName}`.toLowerCase();
      if (!exerciseMap.has(key)) {
        exerciseMap.set(key, {
          muscle_group: muscleGroup,
          exercise_name: exerciseName,
          technique: 'Rest-Pause',
          target_reps: '11-15 total',
          alternatives: [],
          isBuiltIn: true
        });
      }
    });
  });

  return Array.from(exerciseMap.values());
};

/**
 * Built-in exercises extracted from templates and base catalog
 */
export const BUILT_IN_EXERCISES = extractBuiltInExercises();

/**
 * Normalize legacy object format { [muscleGroup]: ['Name'] } or array format into standard array of exercise objects
 */
const normalizeCustomExercises = (parsed) => {
  if (!parsed) return { list: [], migrated: false };

  if (Array.isArray(parsed)) {
    return {
      list: parsed
        .filter(ex => ex && ex.muscle_group && ex.exercise_name)
        .map(ex => ({
          muscle_group: ex.muscle_group,
          exercise_name: ex.exercise_name,
          technique: ex.technique || 'Rest-Pause',
          target_reps: ex.target_reps || '11-15 total',
          alternatives: Array.isArray(ex.alternatives) ? ex.alternatives : [],
          isBuiltIn: false,
          createdAt: ex.createdAt || new Date().toISOString()
        })),
      migrated: false
    };
  }

  if (typeof parsed === 'object') {
    const migratedList = [];
    Object.entries(parsed).forEach(([muscleGroup, names]) => {
      if (Array.isArray(names)) {
        names.forEach(name => {
          if (typeof name === 'string' && name.trim()) {
            migratedList.push({
              muscle_group: muscleGroup,
              exercise_name: name.trim(),
              technique: 'Rest-Pause',
              target_reps: '11-15 total',
              alternatives: [],
              isBuiltIn: false,
              createdAt: new Date().toISOString()
            });
          }
        });
      }
    });
    return { list: migratedList, migrated: true };
  }

  return { list: [], migrated: false };
};

/**
 * Save custom exercises to localStorage (always as normalized array)
 */
export const saveCustomExercises = (exercises) => {
  try {
    const { list } = normalizeCustomExercises(exercises);
    localStorage.setItem(CUSTOM_EXERCISES_KEY, JSON.stringify(list));
    return true;
  } catch (error) {
    console.error('Error saving custom exercises:', error);
    return false;
  }
};

/**
 * Get custom exercises from localStorage (automatically migrates legacy format)
 */
export const getCustomExercises = () => {
  try {
    const saved = localStorage.getItem(CUSTOM_EXERCISES_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    const { list, migrated } = normalizeCustomExercises(parsed);
    if (migrated) {
      saveCustomExercises(list);
    }
    return list;
  } catch (error) {
    console.error('Error loading custom exercises:', error);
    return [];
  }
};

/**
 * Get built-in exercise overrides (renames & muscle group reassignments) from localStorage
 */
export const getExerciseOverrides = () => {
  try {
    const saved = localStorage.getItem(EXERCISE_OVERRIDES_KEY);
    if (!saved) return {};
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.error('Error loading exercise overrides:', error);
    return {};
  }
};

/**
 * Save built-in exercise overrides to localStorage
 */
export const saveExerciseOverrides = (overrides) => {
  try {
    localStorage.setItem(EXERCISE_OVERRIDES_KEY, JSON.stringify(overrides || {}));
    return true;
  } catch (error) {
    console.error('Error saving exercise overrides:', error);
    return false;
  }
};

/**
 * Get all exercises (built-in with overrides + custom), deduplicated by muscle_group + exercise_name
 */
export const getAllExercises = () => {
  const overrides = getExerciseOverrides();
  const map = new Map();

  BUILT_IN_EXERCISES.forEach(ex => {
    const origKey = `${ex.muscle_group}|${ex.exercise_name}`.toLowerCase();
    const override = overrides[origKey];
    const effective = override
      ? {
          ...ex,
          muscle_group: override.muscle_group || ex.muscle_group,
          exercise_name: override.exercise_name || ex.exercise_name,
          original_muscle_group: ex.muscle_group,
          original_exercise_name: ex.exercise_name,
          isModified: true
        }
      : {
          ...ex,
          original_muscle_group: ex.muscle_group,
          original_exercise_name: ex.exercise_name,
          isModified: false
        };

    const key = `${effective.muscle_group}|${effective.exercise_name}`.toLowerCase();
    if (!map.has(key)) {
      map.set(key, effective);
    }
  });

  getCustomExercises().forEach(ex => {
    const key = `${ex.muscle_group}|${ex.exercise_name}`.toLowerCase();
    if (!map.has(key)) {
      map.set(key, ex);
    }
  });

  return Array.from(map.values());
};

/**
 * Get exercises filtered by muscle group (returns exercise objects)
 */
export const getExercisesByMuscleGroup = (muscleGroup) => {
  const allExercises = getAllExercises();
  return allExercises.filter(ex => ex.muscle_group === muscleGroup);
};

/**
 * Get exercise names for a muscle group (returns string[])
 */
export const getExerciseNamesByMuscleGroup = (muscleGroup) => {
  return getExercisesByMuscleGroup(muscleGroup).map(ex => ex.exercise_name);
};

/**
 * Get muscle groups for a specific plan ('A' or 'B')
 */
export const getMusclesForPlan = (plan) => {
  return plan === 'A' ? PLAN_A_MUSCLES : PLAN_B_MUSCLES;
};

/**
 * Search for an exercise by exact name (case-insensitive)
 */
export const findExerciseByName = (exerciseName) => {
  const allExercises = getAllExercises();
  return allExercises.find(
    ex => ex.exercise_name.toLowerCase() === exerciseName.toLowerCase()
  );
};

/**
 * Check if an exercise already exists (case-insensitive)
 */
export const exerciseExists = (exerciseName, muscleGroup = null) => {
  const allExercises = getAllExercises();
  return allExercises.some(ex => {
    const nameMatch = ex.exercise_name.toLowerCase() === exerciseName.toLowerCase();
    if (muscleGroup) {
      return nameMatch && ex.muscle_group === muscleGroup;
    }
    return nameMatch;
  });
};

/**
 * Add a new custom exercise
 */
export const addCustomExercise = (exercise) => {
  // Validate required fields
  if (!exercise || !exercise.muscle_group || !exercise.exercise_name?.trim()) {
    throw new Error('Muscle group and exercise name are required');
  }

  const cleanName = exercise.exercise_name.trim();

  // Check if exercise already exists
  if (exerciseExists(cleanName, exercise.muscle_group)) {
    throw new Error(`Exercise "${cleanName}" already exists for ${exercise.muscle_group}`);
  }

  const customExercises = getCustomExercises();
  const newExercise = {
    muscle_group: exercise.muscle_group,
    exercise_name: cleanName,
    technique: exercise.technique || 'Rest-Pause',
    target_reps: exercise.target_reps || '11-15 total',
    alternatives: exercise.alternatives || [],
    isBuiltIn: false,
    createdAt: new Date().toISOString()
  };

  customExercises.push(newExercise);
  saveCustomExercises(customExercises);

  return newExercise;
};

/**
 * Delete a custom exercise
 */
export const deleteCustomExercise = (exerciseName, muscleGroup) => {
  const customExercises = getCustomExercises();
  const filtered = customExercises.filter(ex =>
    !(ex.exercise_name.toLowerCase() === exerciseName.toLowerCase() &&
      ex.muscle_group === muscleGroup)
  );

  saveCustomExercises(filtered);
  return filtered.length < customExercises.length;
};

/**
 * Update custom templates in localStorage when an exercise is renamed or moved
 */
const propagateExerciseUpdateToCustomTemplates = (oldMuscleGroup, oldExerciseName, newMuscleGroup, newExerciseName) => {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return;
    const templates = JSON.parse(raw);
    if (!templates || typeof templates !== 'object') return;

    let changed = false;
    Object.values(templates).forEach((tpl) => {
      if (Array.isArray(tpl.exercises)) {
        tpl.exercises = tpl.exercises.map((ex) => {
          if (
            ex.muscle_group === oldMuscleGroup &&
            ex.exercise_name?.toLowerCase() === oldExerciseName.toLowerCase()
          ) {
            changed = true;
            return {
              ...ex,
              muscle_group: newMuscleGroup,
              exercise_name: newExerciseName
            };
          }
          return ex;
        });
      }
    });

    if (changed) {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
    }
  } catch (error) {
    console.error('Error propagating exercise update to custom templates:', error);
  }
};

/**
 * Rename an exercise and/or move it to another muscle group (works for both custom and built-in exercises)
 */
export const updateExerciseInRegistry = ({
  oldMuscleGroup,
  oldExerciseName,
  newMuscleGroup,
  newExerciseName,
  originalMuscleGroup = null,
  originalExerciseName = null
}) => {
  const cleanNewName = (newExerciseName || '').trim();
  const cleanNewGroup = (newMuscleGroup || '').trim();

  if (!cleanNewName || !cleanNewGroup) {
    throw new Error('Exercise name and muscle group are required');
  }

  const sameSlot =
    oldMuscleGroup === cleanNewGroup &&
    oldExerciseName.toLowerCase() === cleanNewName.toLowerCase();

  if (!sameSlot && exerciseExists(cleanNewName, cleanNewGroup)) {
    throw new Error(`Exercise "${cleanNewName}" already exists in ${cleanNewGroup}`);
  }

  // 1. Check if it is a custom exercise
  const customExercises = getCustomExercises();
  const customIdx = customExercises.findIndex(
    (ex) =>
      ex.muscle_group === oldMuscleGroup &&
      ex.exercise_name.toLowerCase() === oldExerciseName.toLowerCase()
  );

  if (customIdx !== -1) {
    customExercises[customIdx] = {
      ...customExercises[customIdx],
      muscle_group: cleanNewGroup,
      exercise_name: cleanNewName,
      updatedAt: new Date().toISOString()
    };
    saveCustomExercises(customExercises);
    propagateExerciseUpdateToCustomTemplates(oldMuscleGroup, oldExerciseName, cleanNewGroup, cleanNewName);
    return { type: 'custom', exercise: customExercises[customIdx] };
  }

  // 2. Otherwise it is a built-in exercise -> store override keyed by original built-in muscle_group|exercise_name
  const origGroup = originalMuscleGroup || oldMuscleGroup;
  const origName = originalExerciseName || oldExerciseName;
  const origKey = `${origGroup}|${origName}`.toLowerCase();

  const overrides = getExerciseOverrides();
  if (origGroup === cleanNewGroup && origName === cleanNewName) {
    delete overrides[origKey];
  } else {
    overrides[origKey] = {
      muscle_group: cleanNewGroup,
      exercise_name: cleanNewName,
      updatedAt: new Date().toISOString()
    };
  }
  saveExerciseOverrides(overrides);
  propagateExerciseUpdateToCustomTemplates(oldMuscleGroup, oldExerciseName, cleanNewGroup, cleanNewName);
  return {
    type: 'built-in',
    exercise: {
      muscle_group: cleanNewGroup,
      exercise_name: cleanNewName,
      original_muscle_group: origGroup,
      original_exercise_name: origName
    }
  };
};

/**
 * Reset a renamed/moved built-in exercise back to its original name and muscle group
 */
export const resetBuiltInExerciseOverride = (originalMuscleGroup, originalExerciseName) => {
  const overrides = getExerciseOverrides();
  const origKey = `${originalMuscleGroup}|${originalExerciseName}`.toLowerCase();
  if (!overrides[origKey]) return false;
  delete overrides[origKey];
  saveExerciseOverrides(overrides);
  return true;
};

/**
 * Ensure every exercise present in a list of workouts is registered in customExercises
 * if it is not already present in the exercise registry (keeps dropdowns & register in sync across devices)
 */
export const syncWorkoutExercisesToRegistry = (workouts = []) => {
  if (!Array.isArray(workouts) || workouts.length === 0) return 0;

  const existing = getAllExercises();
  const existingKeys = new Set(
    existing.map((ex) => `${ex.muscle_group}|${ex.exercise_name}`.toLowerCase())
  );

  const customExercises = getCustomExercises();
  let addedCount = 0;

  workouts.forEach((workout) => {
    if (!Array.isArray(workout?.exercises)) return;
    workout.exercises.forEach((ex) => {
      const group = ex?.muscle_group?.trim();
      const name = ex?.exercise_name?.trim();
      if (!group || !name) return;

      const key = `${group}|${name}`.toLowerCase();
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        customExercises.push({
          muscle_group: group,
          exercise_name: name,
          technique: 'Rest-Pause',
          target_reps: '11-15 total',
          alternatives: [],
          isBuiltIn: false,
          createdAt: workout.date || new Date().toISOString()
        });
        addedCount++;
      }
    });
  });

  if (addedCount > 0) {
    saveCustomExercises(customExercises);
  }

  return addedCount;
};

/**
 * Get exercise statistics
 */
export const getExerciseStats = () => {
  const builtIn = BUILT_IN_EXERCISES;
  const custom = getCustomExercises();
  const all = getAllExercises();

  return {
    totalExercises: all.length,
    builtInExercises: builtIn.length,
    customExercises: custom.length,
    byMuscleGroup: MUSCLE_GROUPS.reduce((acc, group) => {
      const count = all.filter(ex => ex.muscle_group === group).length;
      if (count > 0) {
        acc[group] = count;
      }
      return acc;
    }, {})
  };
};

/**
 * Get unique muscle groups from all exercises
 */
export const getAllMuscleGroups = () => {
  const allExercises = getAllExercises();
  const groups = new Set(allExercises.map(ex => ex.muscle_group));
  return Array.from(groups).sort();
};

/**
 * Format exercise for display
 */
export const formatExerciseDisplay = (exercise) => {
  return {
    label: exercise.exercise_name,
    value: exercise.exercise_name,
    muscleGroup: exercise.muscle_group,
    technique: exercise.technique,
    targetReps: exercise.target_reps,
    alternatives: exercise.alternatives,
    isBuiltIn: exercise.isBuiltIn
  };
};

/**
 * Get suggested alternatives for an exercise
 */
export const getSuggestedAlternatives = (muscleGroup, excludeExercise = null) => {
  const exercises = getExercisesByMuscleGroup(muscleGroup);
  return exercises
    .filter(ex => ex.exercise_name !== excludeExercise)
    .map(ex => ex.exercise_name);
};
