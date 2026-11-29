import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getMusclesForPlan, getExercisesForMuscleWithCustom, addCustomExercise } from '../utils/exercises';
import { calculateTotalReps, getWorkoutStats, getExerciseEstimated1RM } from '../utils/calculations';
import { getTemplate } from '../utils/workoutTemplates';
import { loadSyncConfig, performCloudSync } from '../utils/cloudSync';
import RestPauseTimer from './RestPauseTimer';

const WorkoutSession = () => {
  const {
    users,
    activeWorkout,
    setActiveWorkout,
    setView,
    addExerciseToWorkout,
    addSetToExercise,
    updateSetInExercise,
    deleteSetFromExercise,
    deleteExerciseFromWorkout,
    getLastExercise,
    refreshWorkouts,
    reassignWorkoutUser
  } = useApp();

  const [currentExercise, setCurrentExercise] = useState({
    muscle_group: '',
    exercise_name: '',
    sets: []
  });

  const [currentSet, setCurrentSet] = useState({
    weight_kg: '',
    reps: ''
  });

  // Inline editing state for unsaved mini-sets
  const [editingDraftSetIdx, setEditingDraftSetIdx] = useState(null);
  const [draftSetEditValues, setDraftSetEditValues] = useState({ weight_kg: '', reps: '' });

  // Inline editing state for completed exercises
  const [editingExerciseId, setEditingExerciseId] = useState(null);
  const [editingCompletedSet, setEditingCompletedSet] = useState(null); // { exerciseId, setIdx, weight_kg, reps }
  const [newCompletedSet, setNewCompletedSet] = useState({ weight_kg: '', reps: '' });

  // Rest-Pause timer trigger counter
  const [timerTrigger, setTimerTrigger] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncConfig = loadSyncConfig();

  const [showAddExerciseModal, setShowAddExerciseModal] = useState(false);
  const [newExerciseName, setNewExerciseName] = useState('');
  const [exercisesKey, setExercisesKey] = useState(0);
  const [showTemplateGuide, setShowTemplateGuide] = useState(true);

  const muscles = getMusclesForPlan(activeWorkout.plan);
  const template = activeWorkout.template ? getTemplate(activeWorkout.template) : null;
  const exercises = currentExercise.muscle_group
    ? getExercisesForMuscleWithCustom(currentExercise.muscle_group)
    : [];

  // Get last workout data for the selected exercise
  const lastExerciseData = currentExercise.exercise_name
    ? getLastExercise(currentExercise.exercise_name)
    : null;

  const handleSelectTemplateExercise = (templateExercise) => {
    setCurrentExercise({
      muscle_group: templateExercise.muscle_group,
      exercise_name: templateExercise.exercise_name,
      sets: []
    });
    setCurrentSet({ weight_kg: '', reps: '' });
    setEditingDraftSetIdx(null);
  };

  const handleAddSet = () => {
    if (!currentSet.weight_kg || !currentSet.reps) {
      alert('Please enter both weight and reps');
      return;
    }

    const newSet = {
      weight_kg: parseFloat(currentSet.weight_kg),
      reps: parseInt(currentSet.reps, 10)
    };

    setCurrentExercise({
      ...currentExercise,
      sets: [...currentExercise.sets, newSet]
    });

    setCurrentSet({ weight_kg: currentSet.weight_kg, reps: '' });
    setTimerTrigger((prev) => prev + 1);
  };

  const handleStartEditDraftSet = (index, set) => {
    setEditingDraftSetIdx(index);
    setDraftSetEditValues({
      weight_kg: String(set.weight_kg),
      reps: String(set.reps)
    });
  };

  const handleSaveDraftSetEdit = (index) => {
    const weight = parseFloat(draftSetEditValues.weight_kg);
    const reps = parseInt(draftSetEditValues.reps, 10);
    if (isNaN(weight) || isNaN(reps) || weight < 0 || reps <= 0) {
      alert('Please enter valid weight and reps');
      return;
    }

    const updatedSets = currentExercise.sets.map((s, idx) =>
      idx === index ? { ...s, weight_kg: weight, reps } : s
    );
    setCurrentExercise({
      ...currentExercise,
      sets: updatedSets
    });
    setEditingDraftSetIdx(null);
  };

  const handleRemoveSet = (index) => {
    setCurrentExercise({
      ...currentExercise,
      sets: currentExercise.sets.filter((_, i) => i !== index)
    });
    if (editingDraftSetIdx === index) {
      setEditingDraftSetIdx(null);
    }
  };

  const handleSaveExercise = () => {
    if (!currentExercise.muscle_group || !currentExercise.exercise_name) {
      alert('Please select muscle group and exercise');
      return;
    }

    if (currentExercise.sets.length === 0) {
      alert('Please add at least one set');
      return;
    }

    const formattedSets = currentExercise.sets.map((set, idx) => ({
      set_number: idx + 1,
      weight_kg: set.weight_kg,
      reps: set.reps
    }));

    addExerciseToWorkout(activeWorkout.id, {
      ...currentExercise,
      sets: formattedSets
    });

    // Reset form
    setCurrentExercise({
      muscle_group: '',
      exercise_name: '',
      sets: []
    });
    setCurrentSet({ weight_kg: '', reps: '' });
    setEditingDraftSetIdx(null);
  };

  // Completed exercise editing handlers
  const handleToggleEditCompletedExercise = (exercise) => {
    if (editingExerciseId === exercise.id) {
      setEditingExerciseId(null);
      setEditingCompletedSet(null);
    } else {
      setEditingExerciseId(exercise.id);
      setEditingCompletedSet(null);
      const lastWeight = exercise.sets?.[exercise.sets.length - 1]?.weight_kg ?? '';
      setNewCompletedSet({ weight_kg: String(lastWeight), reps: '' });
    }
  };

  const handleStartEditCompletedSet = (exerciseId, setIdx, set) => {
    setEditingCompletedSet({
      exerciseId,
      setIdx,
      weight_kg: String(set.weight_kg),
      reps: String(set.reps)
    });
  };

  const handleSaveCompletedSetEdit = () => {
    if (!editingCompletedSet) return;
    const weight = parseFloat(editingCompletedSet.weight_kg);
    const reps = parseInt(editingCompletedSet.reps, 10);
    if (isNaN(weight) || isNaN(reps) || weight < 0 || reps <= 0) {
      alert('Please enter valid weight and reps');
      return;
    }

    updateSetInExercise(
      activeWorkout.id,
      editingCompletedSet.exerciseId,
      editingCompletedSet.setIdx,
      { weight_kg: weight, reps }
    );
    setEditingCompletedSet(null);
  };

  const handleAddSetToCompletedExercise = (exerciseId) => {
    const weight = parseFloat(newCompletedSet.weight_kg);
    const reps = parseInt(newCompletedSet.reps, 10);
    if (isNaN(weight) || isNaN(reps) || weight < 0 || reps <= 0) {
      alert('Please enter valid weight and reps');
      return;
    }

    addSetToExercise(activeWorkout.id, exerciseId, {
      weight_kg: weight,
      reps
    });
    setNewCompletedSet({ weight_kg: String(weight), reps: '' });
    setTimerTrigger((prev) => prev + 1);
  };

  const handleFinishWorkout = async (forceSync = false) => {
    if (activeWorkout.exercises?.length === 0) {
      const confirm = window.confirm('No exercises added. Finish anyway?');
      if (!confirm) return;
    }

    if (forceSync || (syncConfig.enabled && syncConfig.autoSyncOnFinish)) {
      setIsSyncing(true);
      const syncResult = await performCloudSync();
      setIsSyncing(false);

      if (syncResult.success) {
        refreshWorkouts();
      } else {
        alert(
          `Workout saved locally, but Cloud Sync reported:\n${syncResult.error}\n\nYou can configure or retry Cloud Sync in Settings.`
        );
      }
    }

    setActiveWorkout(null);
    setView('dashboard');
  };

  const handleAddCustomExercise = () => {
    if (!currentExercise.muscle_group) {
      alert('Please select a muscle group first');
      return;
    }

    if (!newExerciseName.trim()) {
      alert('Please enter an exercise name');
      return;
    }

    const success = addCustomExercise(currentExercise.muscle_group, newExerciseName.trim());

    if (success) {
      setCurrentExercise({
        ...currentExercise,
        exercise_name: newExerciseName.trim()
      });
      setNewExerciseName('');
      setShowAddExerciseModal(false);
      setExercisesKey(prev => prev + 1);
      alert(`✅ "${newExerciseName.trim()}" added to ${currentExercise.muscle_group}!`);
    } else {
      alert('This exercise already exists in this muscle group');
    }
  };

  const stats = getWorkoutStats(activeWorkout);

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header Stats */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg shadow-lg p-6 mb-6">
        <div className="flex justify-between items-center flex-wrap gap-4">
          <div>
            <h2 className="text-2xl font-bold mb-1">
              Plan {activeWorkout.plan} - {new Date(activeWorkout.date).toLocaleDateString('de-DE')}
            </h2>
            <div className="flex items-center gap-3 flex-wrap mt-1">
              <p className="text-blue-100">Rest-Pause Training Session</p>
              <div className="flex items-center gap-2 bg-white/15 px-3 py-1 rounded-lg">
                <label htmlFor="session-athlete-select" className="text-xs font-semibold text-blue-100">
                  Athlete:
                </label>
                <select
                  id="session-athlete-select"
                  value={activeWorkout.user_id}
                  onChange={(e) => reassignWorkoutUser(activeWorkout.id, e.target.value)}
                  className="bg-blue-800 text-white text-sm font-semibold rounded px-2 py-0.5 border border-blue-400 focus:outline-none focus:ring-2 focus:ring-white"
                >
                  {Object.values(users || {}).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div className="flex gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold">{stats.exerciseCount}</div>
              <div className="text-xs text-blue-100">Exercises</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold">{stats.totalSets}</div>
              <div className="text-xs text-blue-100">Total Sets</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold">{stats.totalReps}</div>
              <div className="text-xs text-blue-100">Total Reps</div>
            </div>
          </div>
        </div>
      </div>

      {/* Rest-Pause Timer */}
      <RestPauseTimer triggerKey={timerTrigger} />

      {/* Template Guide */}
      {template && showTemplateGuide && (
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-2 border-purple-200 dark:border-purple-700 rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl">📋</span>
              <div>
                <div className="font-bold text-purple-800 dark:text-purple-300">{template.name}</div>
                <div className="text-sm text-purple-600 dark:text-purple-400">{template.description}</div>
              </div>
            </div>
            <button
              onClick={() => setShowTemplateGuide(false)}
              className="text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-200"
            >
              ✕ Hide
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium text-purple-800 dark:text-purple-300 mb-2">
              Recommended Exercises (click to select):
            </div>
            {template.exercises.map((exercise, idx) => {
              const isCompleted = activeWorkout.exercises?.some(
                ex => ex.exercise_name.toLowerCase() === exercise.exercise_name.toLowerCase()
              );
              const isSelected =
                currentExercise.muscle_group === exercise.muscle_group &&
                currentExercise.exercise_name === exercise.exercise_name;

              return (
                <div
                  key={idx}
                  onClick={() => handleSelectTemplateExercise(exercise)}
                  className={`flex items-start justify-between gap-2 p-3 rounded text-sm cursor-pointer transition border ${
                    isSelected
                      ? 'bg-purple-100 dark:bg-purple-800/50 border-purple-400 dark:border-purple-500'
                      : isCompleted
                      ? 'bg-green-50/80 dark:bg-green-900/20 border-green-300 dark:border-green-700'
                      : 'bg-white/70 dark:bg-gray-800/60 border-transparent hover:border-purple-300 dark:hover:border-purple-600'
                  }`}
                >
                  <div className="flex items-start gap-2 flex-1">
                    <span className="font-semibold text-purple-700 dark:text-purple-300 min-w-[30px]">
                      {idx + 1}.
                    </span>
                    <div className="flex-1">
                      <div className="font-medium text-gray-800 dark:text-white">
                        {exercise.muscle_group}: {exercise.exercise_name}
                      </div>
                      <div className="text-xs text-purple-600 dark:text-purple-400">
                        {exercise.technique} • {exercise.target_reps}
                      </div>
                      {exercise.alternatives && exercise.alternatives.length > 0 && (
                        <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                          Alternatives: {exercise.alternatives.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center">
                    {isCompleted ? (
                      <span className="px-2 py-1 text-xs font-semibold bg-green-100 dark:bg-green-800/50 text-green-700 dark:text-green-300 rounded">
                        ✓ Done
                      </span>
                    ) : (
                      <span className="px-2 py-1 text-xs font-medium bg-purple-100 dark:bg-purple-800/40 text-purple-700 dark:text-purple-300 rounded">
                        Select →
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 p-3 bg-purple-100 dark:bg-purple-900/30 border border-purple-300 dark:border-purple-700 rounded text-xs text-purple-800 dark:text-purple-300">
            💡 <strong>Tip:</strong> Click any recommended exercise above to load it directly into the logger!
          </div>
        </div>
      )}

      {template && !showTemplateGuide && (
        <button
          onClick={() => setShowTemplateGuide(true)}
          className="mb-6 text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-200 text-sm font-medium"
        >
          📋 Show Template Guide
        </button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Add New Exercise */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Add Exercise</h3>

          {/* Muscle Group Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Muscle Group
            </label>
            <select
              value={currentExercise.muscle_group}
              onChange={(e) =>
                setCurrentExercise({
                  ...currentExercise,
                  muscle_group: e.target.value,
                  exercise_name: ''
                })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            >
              <option value="">Select muscle group...</option>
              {muscles.map((muscle) => (
                <option key={muscle} value={muscle}>
                  {muscle}
                </option>
              ))}
            </select>
          </div>

          {/* Exercise Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Exercise
            </label>
            <div className="flex gap-2">
              <select
                key={exercisesKey}
                value={currentExercise.exercise_name}
                onChange={(e) =>
                  setCurrentExercise({
                    ...currentExercise,
                    exercise_name: e.target.value
                  })
                }
                disabled={!currentExercise.muscle_group}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white disabled:bg-gray-100 dark:disabled:bg-gray-800 dark:disabled:text-gray-500"
              >
                <option value="">Select exercise...</option>
                {exercises.map((exercise) => (
                  <option key={exercise} value={exercise}>
                    {exercise}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setShowAddExerciseModal(true)}
                disabled={!currentExercise.muscle_group}
                className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed"
                title="Add custom exercise"
              >
                + New
              </button>
            </div>
          </div>

          {/* Last Workout Reference */}
          {lastExerciseData && (
            <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/30 border-2 border-blue-300 dark:border-blue-700 rounded-lg">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-start gap-2">
                  <span className="text-2xl">📊</span>
                  <div>
                    <div className="font-bold text-blue-800 dark:text-blue-300 mb-1">
                      Last Time You Did This Exercise
                    </div>
                    <div className="text-sm text-blue-700 dark:text-blue-400">
                      {new Date(lastExerciseData.date).toLocaleDateString('de-DE')} - Plan {lastExerciseData.plan}
                    </div>
                  </div>
                </div>
                {lastExerciseData.sets?.[0]?.weight_kg && (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentSet((prev) => ({
                        ...prev,
                        weight_kg: String(lastExerciseData.sets[0].weight_kg)
                      }))
                    }
                    className="px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                  >
                    Use {lastExerciseData.sets[0].weight_kg} kg
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {lastExerciseData.sets.map((set, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 text-sm p-2 bg-blue-100 dark:bg-blue-800/40 rounded"
                  >
                    <span className="text-blue-600 dark:text-blue-400 font-medium w-12">Set {set.set_number}</span>
                    <span className="font-bold text-blue-800 dark:text-blue-200">
                      {set.weight_kg} kg × {set.reps} reps
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between text-sm font-bold text-blue-600 dark:text-blue-400">
                <span>Total: {calculateTotalReps(lastExerciseData.sets)} reps</span>
                <span>Est. 1RM: {getExerciseEstimated1RM(lastExerciseData.sets)} kg</span>
              </div>
              <div className="mt-2 pt-2 border-t border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-300">
                🎯 <strong>DC Target Today:</strong>{' '}
                {calculateTotalReps(lastExerciseData.sets) >= 15
                  ? `You hit ${calculateTotalReps(lastExerciseData.sets)} reps last time — increase weight by +2.5 to +5 kg!`
                  : `Beat ${calculateTotalReps(lastExerciseData.sets)} total reps at ${lastExerciseData.sets[0]?.weight_kg || 0} kg!`}
              </div>
            </div>
          )}

          {/* Mini-Sets Entry */}
          {currentExercise.exercise_name && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
              <h4 className="font-medium text-gray-800 dark:text-white mb-3">
                Mini-Sets (Rest-Pause)
              </h4>

              {/* Current Sets List with Inline Editing */}
              {currentExercise.sets.length > 0 && (
                <div className="mb-4 space-y-2">
                  {currentExercise.sets.map((set, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
                    >
                      <div className="font-semibold text-gray-700 dark:text-gray-200 w-16">
                        Set {index + 1}
                      </div>

                      {editingDraftSetIdx === index ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="number"
                            step="0.5"
                            value={draftSetEditValues.weight_kg}
                            onChange={(e) =>
                              setDraftSetEditValues({ ...draftSetEditValues, weight_kg: e.target.value })
                            }
                            aria-label="Edit draft weight"
                            className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-800 dark:text-white"
                          />
                          <span className="text-xs text-gray-500">kg ×</span>
                          <input
                            type="number"
                            value={draftSetEditValues.reps}
                            onChange={(e) =>
                              setDraftSetEditValues({ ...draftSetEditValues, reps: e.target.value })
                            }
                            aria-label="Edit draft reps"
                            className="w-16 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-800 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveDraftSetEdit(index)}
                            className="px-2 py-1 text-xs bg-green-600 text-white rounded font-medium hover:bg-green-700"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDraftSetIdx(null)}
                            className="px-2 py-1 text-xs bg-gray-300 dark:bg-gray-600 text-gray-700 dark:text-gray-200 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex-1 flex gap-2 text-sm text-gray-800 dark:text-gray-100">
                            <span className="font-medium">{set.weight_kg} kg</span>
                            <span className="text-gray-400">×</span>
                            <span className="font-medium">{set.reps} reps</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStartEditDraftSet(index, set)}
                            className="text-blue-600 dark:text-blue-400 hover:underline text-xs font-medium mr-1"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSet(index)}
                            className="text-red-500 hover:text-red-700 font-bold"
                            title="Remove mini-set"
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  <div className="text-sm font-medium text-blue-600 dark:text-blue-400">
                    Total Reps: {calculateTotalReps(currentExercise.sets)}
                  </div>
                </div>
              )}

              {/* Add Set Form */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={currentSet.weight_kg}
                    onChange={(e) =>
                      setCurrentSet({ ...currentSet, weight_kg: e.target.value })
                    }
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        document.getElementById('reps-input')?.focus();
                      }
                    }}
                    placeholder="87.5"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    Reps
                  </label>
                  <input
                    id="reps-input"
                    type="number"
                    value={currentSet.reps}
                    onChange={(e) =>
                      setCurrentSet({ ...currentSet, reps: e.target.value })
                    }
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSet();
                      }
                    }}
                    placeholder="10"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>
              </div>

              <button
                onClick={handleAddSet}
                className="w-full bg-blue-500 text-white py-2 rounded-lg font-medium hover:bg-blue-600 transition mb-3"
              >
                + Add Mini-Set
              </button>

              <button
                onClick={handleSaveExercise}
                disabled={currentExercise.sets.length === 0}
                className="w-full bg-green-600 text-white py-2 rounded-lg font-medium hover:bg-green-700 transition disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed"
              >
                ✓ Save Exercise
              </button>
            </div>
          )}
        </div>

        {/* Right: Completed Exercises (with Inline Set Editing) */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 transition-colors duration-200">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
            Completed Exercises
          </h3>

          {activeWorkout.exercises?.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <div className="text-4xl mb-2">📝</div>
              <p>No exercises added yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeWorkout.exercises?.map((exercise) => {
                const isEditingExercise = editingExerciseId === exercise.id;

                return (
                  <div
                    key={exercise.id}
                    className={`border rounded-lg p-4 transition ${
                      isEditingExercise
                        ? 'border-blue-400 dark:border-blue-500 bg-blue-50/20 dark:bg-blue-900/10'
                        : 'border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="font-semibold text-gray-800 dark:text-white">
                          {exercise.exercise_name}
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          {exercise.muscle_group}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleEditCompletedExercise(exercise)}
                          className="text-blue-600 dark:text-blue-400 hover:underline text-sm font-medium"
                        >
                          {isEditingExercise ? 'Done' : 'Edit Sets'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            deleteExerciseFromWorkout(activeWorkout.id, exercise.id)
                          }
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {exercise.sets?.map((set, setIdx) => {
                        const isEditingThisSet =
                          editingCompletedSet?.exerciseId === exercise.id &&
                          editingCompletedSet?.setIdx === setIdx;

                        return (
                          <div
                            key={setIdx}
                            className="flex items-center justify-between gap-2 text-sm p-2 bg-gray-50 dark:bg-gray-700 rounded"
                          >
                            <span className="text-gray-600 dark:text-gray-300 w-12">
                              #{set.set_number || setIdx + 1}
                            </span>

                            {isEditingThisSet ? (
                              <div className="flex-1 flex items-center gap-2">
                                <input
                                  type="number"
                                  step="0.5"
                                  value={editingCompletedSet.weight_kg}
                                  onChange={(e) =>
                                    setEditingCompletedSet({
                                      ...editingCompletedSet,
                                      weight_kg: e.target.value
                                    })
                                  }
                                  aria-label="Edit completed set weight"
                                  className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-800 dark:text-white"
                                />
                                <span className="text-xs text-gray-500">kg ×</span>
                                <input
                                  type="number"
                                  value={editingCompletedSet.reps}
                                  onChange={(e) =>
                                    setEditingCompletedSet({
                                      ...editingCompletedSet,
                                      reps: e.target.value
                                    })
                                  }
                                  aria-label="Edit completed set reps"
                                  className="w-16 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-800 dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={handleSaveCompletedSetEdit}
                                  className="px-2 py-1 text-xs bg-green-600 text-white rounded font-medium hover:bg-green-700"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCompletedSet(null)}
                                  className="px-2 py-1 text-xs bg-gray-300 dark:bg-gray-600 text-gray-700 dark:text-gray-200 rounded"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="flex-1 font-medium text-gray-800 dark:text-gray-100">
                                  {set.weight_kg} kg × {set.reps} reps
                                </span>
                                {isEditingExercise && (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStartEditCompletedSet(exercise.id, setIdx, set)
                                      }
                                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                                    >
                                      Edit
                                    </button>
                                    {exercise.sets.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          deleteSetFromExercise(activeWorkout.id, exercise.id, setIdx)
                                        }
                                        className="text-xs text-red-500 hover:text-red-700 font-medium"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Add Set to Completed Exercise */}
                    {isEditingExercise && (
                      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-600 flex items-center gap-2">
                        <input
                          type="number"
                          step="0.5"
                          placeholder="Weight (kg)"
                          value={newCompletedSet.weight_kg}
                          onChange={(e) =>
                            setNewCompletedSet({ ...newCompletedSet, weight_kg: e.target.value })
                          }
                          className="w-24 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
                        />
                        <input
                          type="number"
                          placeholder="Reps"
                          value={newCompletedSet.reps}
                          onChange={(e) =>
                            setNewCompletedSet({ ...newCompletedSet, reps: e.target.value })
                          }
                          className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSetToCompletedExercise(exercise.id)}
                          className="px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                        >
                          + Add Set
                        </button>
                      </div>
                    )}

                    <div className="mt-2 text-sm font-medium text-blue-600 dark:text-blue-400">
                      Total: {calculateTotalReps(exercise.sets)} reps
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Finish Workout Button */}
          <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700 space-y-2">
            <button
              onClick={() => handleFinishWorkout(false)}
              disabled={isSyncing}
              className="w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-3 rounded-lg font-semibold hover:shadow-lg transition disabled:opacity-60"
            >
              {isSyncing
                ? '☁️ Syncing Workout...'
                : syncConfig.enabled && syncConfig.autoSyncOnFinish
                ? '✓ Finish & Auto-Sync Workout'
                : '✓ Finish Workout'}
            </button>
            {!(syncConfig.enabled && syncConfig.autoSyncOnFinish) && (
              <button
                type="button"
                onClick={() => handleFinishWorkout(true)}
                disabled={isSyncing}
                className="w-full bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition disabled:opacity-60"
              >
                ☁️ Finish & Sync to Google Drive / Backup
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Add Custom Exercise Modal */}
      {showAddExerciseModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
              Add Custom Exercise
            </h3>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Muscle Group
              </label>
              <input
                type="text"
                value={currentExercise.muscle_group}
                disabled
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-100 dark:bg-gray-700 dark:text-gray-300"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Exercise Name
              </label>
              <input
                type="text"
                value={newExerciseName}
                onChange={(e) => setNewExerciseName(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomExercise();
                  }
                }}
                placeholder="e.g., Cable Chest Flyes"
                autoFocus
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 dark:bg-gray-700 dark:text-white"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                This will be saved for future workouts
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddExerciseModal(false);
                  setNewExerciseName('');
                }}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleAddCustomExercise}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition"
              >
                Add Exercise
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkoutSession;
