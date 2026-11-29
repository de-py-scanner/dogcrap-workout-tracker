/**
 * Calculation utilities for workout analytics & Dog Crap (DC) progression intelligence
 */

import { findExerciseByName, getSuggestedAlternatives } from './exerciseRegistry';

/**
 * Calculate total reps for an exercise
 */
export const calculateTotalReps = (sets) => {
  if (!sets || sets.length === 0) return 0;
  return sets.reduce((total, set) => total + (set.reps || 0), 0);
};

/**
 * Calculate total volume for an exercise (Weight × Reps)
 */
export const calculateExerciseVolume = (sets) => {
  if (!sets || sets.length === 0) return 0;
  return sets.reduce((total, set) => {
    return total + ((set.weight_kg || 0) * (set.reps || 0));
  }, 0);
};

/**
 * Calculate total volume for a workout
 */
export const calculateWorkoutVolume = (workout) => {
  if (!workout.exercises || workout.exercises.length === 0) return 0;

  return workout.exercises.reduce((total, exercise) => {
    return total + calculateExerciseVolume(exercise.sets);
  }, 0);
};

/**
 * Get max weight used in an exercise
 */
export const getMaxWeight = (sets) => {
  if (!sets || sets.length === 0) return 0;
  return Math.max(...sets.map(set => set.weight_kg || 0));
};

/**
 * Calculate Estimated 1-Rep Max (Epley formula) for a single set
 * 1RM = weight * (1 + reps / 30)
 */
export const calculateEstimated1RM = (weightKg, reps) => {
  const weight = Number(weightKg) || 0;
  const r = Number(reps) || 0;
  if (weight <= 0 || r <= 0) return 0;
  if (r === 1) return Number(weight.toFixed(1));
  return Number((weight * (1 + r / 30)).toFixed(1));
};

/**
 * Get the highest single-set Estimated 1RM across all mini-sets of an exercise
 */
export const getExerciseEstimated1RM = (sets) => {
  if (!sets || sets.length === 0) return 0;
  return Math.max(...sets.map(set => calculateEstimated1RM(set.weight_kg, set.reps)));
};

/**
 * Get workout statistics
 */
export const getWorkoutStats = (workout) => {
  const exerciseCount = workout.exercises?.length || 0;
  const totalSets = workout.exercises?.reduce((total, ex) =>
    total + (ex.sets?.length || 0), 0) || 0;
  const totalReps = workout.exercises?.reduce((total, ex) =>
    total + calculateTotalReps(ex.sets), 0) || 0;
  const totalVolume = calculateWorkoutVolume(workout);

  return {
    exerciseCount,
    totalSets,
    totalReps,
    totalVolume: Math.round(totalVolume)
  };
};

/**
 * Get progression data for a specific exercise across workouts
 */
export const getExerciseProgression = (workouts, exerciseName) => {
  const progressionData = [];

  [...workouts]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .forEach(workout => {
      workout.exercises?.forEach(exercise => {
        if (exercise.exercise_name === exerciseName) {
          const maxWeight = getMaxWeight(exercise.sets);
          const totalReps = calculateTotalReps(exercise.sets);
          const volume = calculateExerciseVolume(exercise.sets);
          const estimated1RM = getExerciseEstimated1RM(exercise.sets);

          progressionData.push({
            date: workout.date,
            maxWeight,
            totalReps,
            volume,
            estimated1RM,
            workout_id: workout.id
          });
        }
      });
    });

  return progressionData;
};

/**
 * Get volume progression across all workouts
 */
export const getVolumeProgression = (workouts) => {
  return [...workouts]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map(workout => ({
      date: workout.date,
      plan: workout.plan,
      volume: calculateWorkoutVolume(workout),
      workout_id: workout.id
    }));
};

/**
 * Get all unique exercises from workouts
 */
export const getUniqueExercises = (workouts) => {
  const exercises = new Set();

  workouts.forEach(workout => {
    workout.exercises?.forEach(exercise => {
      exercises.add(exercise.exercise_name);
    });
  });

  return Array.from(exercises).sort();
};

/**
 * Calculate personal records (including Estimated 1RM)
 */
export const getPersonalRecords = (workouts) => {
  const records = {};

  workouts.forEach(workout => {
    workout.exercises?.forEach(exercise => {
      const exerciseName = exercise.exercise_name;
      const maxWeight = getMaxWeight(exercise.sets);
      const totalReps = calculateTotalReps(exercise.sets);
      const volume = calculateExerciseVolume(exercise.sets);
      const estimated1RM = getExerciseEstimated1RM(exercise.sets);

      if (!records[exerciseName]) {
        records[exerciseName] = {
          maxWeight: { value: maxWeight, date: workout.date },
          maxReps: { value: totalReps, date: workout.date },
          maxVolume: { value: volume, date: workout.date },
          estimated1RM: { value: estimated1RM, date: workout.date }
        };
      } else {
        if (maxWeight > records[exerciseName].maxWeight.value) {
          records[exerciseName].maxWeight = { value: maxWeight, date: workout.date };
        }
        if (totalReps > records[exerciseName].maxReps.value) {
          records[exerciseName].maxReps = { value: totalReps, date: workout.date };
        }
        if (volume > records[exerciseName].maxVolume.value) {
          records[exerciseName].maxVolume = { value: volume, date: workout.date };
        }
        if (estimated1RM > records[exerciseName].estimated1RM.value) {
          records[exerciseName].estimated1RM = { value: estimated1RM, date: workout.date };
        }
      }
    });
  });

  return records;
};

/**
 * Check if session B beat session A according to DC rules:
 * Higher max weight, OR same max weight with more total reps, OR higher estimated 1RM
 */
const didSessionBeatPrevious = (current, previous) => {
  if (current.maxWeight > previous.maxWeight) return true;
  if (current.maxWeight === previous.maxWeight && current.totalReps > previous.totalReps) return true;
  if (current.estimated1RM > previous.estimated1RM) return true;
  return false;
};

/**
 * Analyze Dog Crap (DC) progression, weight increases, plateaus, and Blast/Cruise recommendations
 */
export const getDCRecommendations = (workouts) => {
  const historyByExercise = {};

  [...workouts]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .forEach(workout => {
      workout.exercises?.forEach(exercise => {
        const name = exercise.exercise_name;
        if (!historyByExercise[name]) {
          historyByExercise[name] = {
            muscleGroup: exercise.muscle_group,
            sessions: []
          };
        }
        historyByExercise[name].sessions.push({
          date: workout.date,
          maxWeight: getMaxWeight(exercise.sets),
          totalReps: calculateTotalReps(exercise.sets),
          estimated1RM: getExerciseEstimated1RM(exercise.sets)
        });
      });
    });

  const exerciseResults = Object.entries(historyByExercise).map(([exercise, data]) => {
    const { muscleGroup, sessions } = data;
    const latest = sessions[sessions.length - 1];
    const registryEntry = findExerciseByName(exercise);
    const alternatives = registryEntry?.alternatives?.length
      ? registryEntry.alternatives
      : getSuggestedAlternatives(muscleGroup, exercise).slice(0, 3);

    let status = 'progressing';
    let recommendation = 'Beat your logbook weight or reps next session.';

    if (sessions.length === 1) {
      if (latest.totalReps >= 15) {
        status = 'increase_weight';
        recommendation = `Hit ${latest.totalReps} total reps (upper DC range). Add +2.5 to +5 kg next session!`;
      } else {
        status = 'progressing';
        recommendation = `Baseline logged (${latest.maxWeight} kg × ${latest.totalReps} reps). Beat ${latest.totalReps} reps next time!`;
      }
    } else {
      const prev1 = sessions[sessions.length - 2];
      const beatPrev1 = didSessionBeatPrevious(latest, prev1);

      if (beatPrev1) {
        if (latest.totalReps >= 15) {
          status = 'increase_weight';
          recommendation = `Progressed & reached ${latest.totalReps} total reps! Increase weight by +2.5 to +5 kg next workout.`;
        } else {
          status = 'progressing';
          recommendation = `Beat previous session (${prev1.maxWeight} kg × ${prev1.totalReps} reps → ${latest.maxWeight} kg × ${latest.totalReps} reps). Keep pushing to 15 reps!`;
        }
      } else if (sessions.length >= 3) {
        const prev2 = sessions[sessions.length - 3];
        const prev1BeatPrev2 = didSessionBeatPrevious(prev1, prev2);

        if (!prev1BeatPrev2) {
          status = 'rotate_exercise';
          recommendation = `Stalled for 2 consecutive sessions at ${latest.maxWeight} kg. DC Rule: Rotate to a new ${muscleGroup} exercise next cycle!`;
        } else {
          status = 'plateau_watch';
          recommendation = `Did not beat last session (${prev1.maxWeight} kg × ${prev1.totalReps} reps). Must beat logbook next session or rotate exercise!`;
        }
      } else {
        status = 'plateau_watch';
        recommendation = `Did not beat last session (${prev1.maxWeight} kg × ${prev1.totalReps} reps). Must beat logbook next session or rotate exercise!`;
      }
    }

    return {
      exercise,
      muscleGroup,
      sessionsCount: sessions.length,
      lastDate: latest.date,
      lastWeight: latest.maxWeight,
      lastReps: latest.totalReps,
      lastEstimated1RM: latest.estimated1RM,
      status,
      recommendation,
      alternatives
    };
  });

  // Sort: rotate_exercise first, then plateau_watch, then increase_weight, then progressing
  const priorityOrder = {
    rotate_exercise: 1,
    plateau_watch: 2,
    increase_weight: 3,
    progressing: 4
  };

  exerciseResults.sort((a, b) => (priorityOrder[a.status] || 99) - (priorityOrder[b.status] || 99));

  const stalledExercisesCount = exerciseResults.filter(r => r.status === 'rotate_exercise').length;
  const shouldCruise = stalledExercisesCount >= 2 || workouts.length >= 18;

  const blastCruiseStatus = {
    shouldCruise,
    totalWorkouts: workouts.length,
    stalledExercisesCount,
    message: shouldCruise
      ? `⚠️ Deload / Cruise Alert: ${
          stalledExercisesCount >= 2
            ? `${stalledExercisesCount} exercises have stalled for 2+ sessions.`
            : `${workouts.length} high-intensity Blast workouts logged.`
        } Consider a 10–14 day DC Cruise (recovery/deload) phase before starting your next Blast.`
      : `🔥 Blast Phase Active: Recovery and progression look solid (${stalledExercisesCount} stalled lifts). Keep beating the logbook!`
  };

  return {
    exerciseResults,
    blastCruiseStatus
  };
};

/**
 * Format date for display
 */
export const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('de-DE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
};

/**
 * Format date for chart display
 */
export const formatChartDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('de-DE', {
    month: 'short',
    day: 'numeric'
  });
};
