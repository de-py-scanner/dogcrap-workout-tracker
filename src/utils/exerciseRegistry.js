/**
 * Exercise Registry - Centralized database of all exercises
 * Combines built-in exercises (from templates + base catalog) with user-created custom exercises
 */

import { WORKOUT_TEMPLATES } from './workoutTemplates';

export const PLAN_A_MUSCLES = [
  'Chest',
  'Shoulders',
  'Triceps',
  'Back Width',
  'Back Thickness'
];

export const PLAN_B_MUSCLES = [
  'Biceps',
  'Forearms',
  'Quads',
  'Hamstrings',
  'Calves'
];

/**
 * Standard muscle group categories
 */
export const MUSCLE_GROUPS = [...PLAN_A_MUSCLES, ...PLAN_B_MUSCLES];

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
 * Get all exercises (built-in + custom), deduplicated by muscle_group + exercise_name
 */
export const getAllExercises = () => {
  const map = new Map();
  [...BUILT_IN_EXERCISES, ...getCustomExercises()].forEach(ex => {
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
