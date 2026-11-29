/**
 * Legacy-compatible facade over exerciseRegistry.js
 * Delegates all exercise lookups and custom exercise storage to the unified registry.
 */

import {
  PLAN_A_MUSCLES,
  PLAN_B_MUSCLES,
  BASE_EXERCISE_DATABASE,
  getMusclesForPlan,
  getExerciseNamesByMuscleGroup,
  getCustomExercises,
  saveCustomExercises as saveRegistryCustomExercises,
  addCustomExercise as addRegistryCustomExercise,
  deleteCustomExercise as deleteRegistryCustomExercise,
  getAllExercises as getRegistryAllExercises
} from './exerciseRegistry';

export { PLAN_A_MUSCLES, PLAN_B_MUSCLES, getMusclesForPlan };

export const EXERCISE_DATABASE = BASE_EXERCISE_DATABASE;

/**
 * Get built-in exercises for a specific muscle group
 */
export const getExercisesForMuscle = (muscleGroup) => {
  return EXERCISE_DATABASE[muscleGroup] || [];
};

/**
 * Get all exercise names across all muscle groups (including custom)
 */
export const getAllExercises = () => {
  return getRegistryAllExercises().map(ex => ex.exercise_name);
};

/**
 * Search exercises by name
 */
export const searchExercises = (query) => {
  const lowerQuery = query.toLowerCase();
  return getRegistryAllExercises()
    .filter(ex => ex.exercise_name.toLowerCase().includes(lowerQuery))
    .map(ex => ({ muscle: ex.muscle_group, exercise: ex.exercise_name }));
};

/**
 * Load custom exercises grouped by muscle group
 */
export const loadCustomExercises = () => {
  const list = getCustomExercises();
  return list.reduce((acc, ex) => {
    if (!acc[ex.muscle_group]) {
      acc[ex.muscle_group] = [];
    }
    if (!acc[ex.muscle_group].includes(ex.exercise_name)) {
      acc[ex.muscle_group].push(ex.exercise_name);
    }
    return acc;
  }, {});
};

/**
 * Save custom exercises (accepts either grouped object or array)
 */
export const saveCustomExercises = (customExercises) => {
  return saveRegistryCustomExercises(customExercises);
};

/**
 * Add a custom exercise to a muscle group (returns boolean for backwards compatibility)
 */
export const addCustomExercise = (muscleGroup, exerciseName) => {
  try {
    addRegistryCustomExercise({
      muscle_group: muscleGroup,
      exercise_name: exerciseName
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * Get all exercise names for a muscle group (built-in + templates + custom)
 */
export const getExercisesForMuscleWithCustom = (muscleGroup) => {
  return getExerciseNamesByMuscleGroup(muscleGroup);
};

/**
 * Delete a custom exercise
 */
export const deleteCustomExercise = (muscleGroup, exerciseName) => {
  return deleteRegistryCustomExercise(exerciseName, muscleGroup);
};

/**
 * Get all custom exercises grouped by muscle group
 */
export const getAllCustomExercises = () => {
  return loadCustomExercises();
};
