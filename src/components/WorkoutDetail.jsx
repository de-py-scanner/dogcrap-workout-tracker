import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getWorkoutStats, formatDate, calculateTotalReps } from '../utils/calculations';

const WorkoutDetail = ({ workout, onBack }) => {
  const {
    users,
    workouts,
    removeWorkout,
    updateSetInExercise,
    addSetToExercise,
    deleteSetFromExercise,
    deleteExerciseFromWorkout,
    setActiveWorkout,
    setView,
    reassignWorkoutUser
  } = useApp();

  // Always use latest workout state from context so edits reflect immediately
  const liveWorkout = workouts.find((w) => w.id === workout.id) || workout;
  const stats = getWorkoutStats(liveWorkout);

  const [editingSet, setEditingSet] = useState(null); // { exerciseId, setIdx, weight_kg, reps }
  const [addingSetForExerciseId, setAddingSetForExerciseId] = useState(null);
  const [newSetValues, setNewSetValues] = useState({ weight_kg: '', reps: '' });

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this workout?')) {
      removeWorkout(liveWorkout.id);
      onBack();
    }
  };

  const handleResumeSession = () => {
    setActiveWorkout({ ...liveWorkout, isResumed: true });
    setView('new-workout');
  };

  const handleStartEditSet = (exerciseId, setIdx, set) => {
    setEditingSet({
      exerciseId,
      setIdx,
      weight_kg: String(set.weight_kg),
      reps: String(set.reps)
    });
  };

  const handleSaveEditSet = () => {
    if (!editingSet) return;
    const weight = parseFloat(editingSet.weight_kg);
    const reps = parseInt(editingSet.reps, 10);
    if (isNaN(weight) || isNaN(reps) || weight < 0 || reps <= 0) {
      alert('Please enter valid weight and reps');
      return;
    }

    updateSetInExercise(
      liveWorkout.id,
      editingSet.exerciseId,
      editingSet.setIdx,
      { weight_kg: weight, reps }
    );
    setEditingSet(null);
  };

  const handleToggleAddSet = (exercise) => {
    if (addingSetForExerciseId === exercise.id) {
      setAddingSetForExerciseId(null);
    } else {
      setAddingSetForExerciseId(exercise.id);
      const lastWeight = exercise.sets?.[exercise.sets.length - 1]?.weight_kg ?? '';
      setNewSetValues({ weight_kg: String(lastWeight), reps: '' });
    }
  };

  const handleAddSet = (exerciseId) => {
    const weight = parseFloat(newSetValues.weight_kg);
    const reps = parseInt(newSetValues.reps, 10);
    if (isNaN(weight) || isNaN(reps) || weight < 0 || reps <= 0) {
      alert('Please enter valid weight and reps');
      return;
    }

    addSetToExercise(liveWorkout.id, exerciseId, {
      weight_kg: weight,
      reps
    });
    setNewSetValues({ weight_kg: String(weight), reps: '' });
    setAddingSetForExerciseId(null);
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      <button
        onClick={onBack}
        className="mb-4 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium flex items-center gap-2"
      >
        ← Back
      </button>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center font-bold text-white text-2xl ${
                  liveWorkout.plan === 'A' ? 'bg-blue-500' : 'bg-green-500'
                }`}
              >
                {liveWorkout.plan}
              </div>
              <div>
                <h2 className="text-3xl font-bold text-gray-800 dark:text-white">
                  Plan {liveWorkout.plan} Workout
                </h2>
                <div className="flex items-center gap-3 flex-wrap mt-1">
                  <p className="text-gray-600 dark:text-gray-400">{formatDate(liveWorkout.date)}</p>
                  <div className="flex items-center gap-1.5 text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Athlete:</span>
                    <select
                      aria-label="Workout Athlete"
                      value={liveWorkout.user_id}
                      onChange={(e) => reassignWorkoutUser(liveWorkout.id, e.target.value)}
                      className="px-2.5 py-1 border border-gray-300 dark:border-gray-600 rounded-md font-semibold text-gray-800 dark:text-white bg-gray-50 dark:bg-gray-700"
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
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResumeSession}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition"
            >
              ✏️ Edit in Session
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="text-red-500 hover:text-red-700 font-medium text-sm"
            >
              Delete Workout
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-800 dark:text-white">{stats.exerciseCount}</div>
            <div className="text-xs text-gray-600 dark:text-gray-400">Exercises</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-800 dark:text-white">{stats.totalSets}</div>
            <div className="text-xs text-gray-600 dark:text-gray-400">Total Sets</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-800 dark:text-white">{stats.totalReps}</div>
            <div className="text-xs text-gray-600 dark:text-gray-400">Total Reps</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-800 dark:text-white">
              {stats.totalVolume.toLocaleString()}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400">Volume (kg)</div>
          </div>
        </div>

        {/* Notes */}
        {liveWorkout.notes && (
          <div className="mb-6 p-4 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700 rounded-lg">
            <div className="font-medium text-yellow-800 dark:text-yellow-300 mb-1">Notes</div>
            <div className="text-yellow-700 dark:text-yellow-400">{liveWorkout.notes}</div>
          </div>
        )}

        {/* Exercises */}
        <div>
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Exercises</h3>

          {liveWorkout.exercises && liveWorkout.exercises.length > 0 ? (
            <div className="space-y-4">
              {liveWorkout.exercises.map((exercise, idx) => (
                <div
                  key={exercise.id}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-5"
                >
                  <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
                    <div>
                      <div className="font-semibold text-lg text-gray-800 dark:text-white">
                        {idx + 1}. {exercise.exercise_name}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        {exercise.muscle_group}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleToggleAddSet(exercise)}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {addingSetForExerciseId === exercise.id ? 'Cancel Add Set' : '+ Add Mini-Set'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteExerciseFromWorkout(liveWorkout.id, exercise.id)}
                        className="text-xs font-medium text-red-500 hover:text-red-700"
                      >
                        Delete Exercise
                      </button>
                      <div className="text-right">
                        <div className="text-sm text-gray-600 dark:text-gray-400">Total Reps</div>
                        <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                          {calculateTotalReps(exercise.sets)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Sets Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-gray-800 dark:text-gray-200">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-700 text-left text-xs text-gray-600 dark:text-gray-300">
                          <th className="px-3 py-2 rounded-tl">Mini-Set</th>
                          <th className="px-3 py-2">Weight (kg)</th>
                          <th className="px-3 py-2">Reps</th>
                          <th className="px-3 py-2">Volume (kg)</th>
                          <th className="px-3 py-2 rounded-tr text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exercise.sets?.map((set, setIdx) => {
                          const isEditingThisSet =
                            editingSet?.exerciseId === exercise.id &&
                            editingSet?.setIdx === setIdx;

                          return (
                            <tr key={setIdx} className="border-t border-gray-100 dark:border-gray-700">
                              <td className="px-3 py-2 font-medium text-gray-700 dark:text-gray-300">
                                Set {set.set_number || setIdx + 1}
                              </td>
                              <td className="px-3 py-2">
                                {isEditingThisSet ? (
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={editingSet.weight_kg}
                                    onChange={(e) =>
                                      setEditingSet({ ...editingSet, weight_kg: e.target.value })
                                    }
                                    aria-label="Edit set weight"
                                    className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
                                  />
                                ) : (
                                  set.weight_kg
                                )}
                              </td>
                              <td className="px-3 py-2">
                                {isEditingThisSet ? (
                                  <input
                                    type="number"
                                    value={editingSet.reps}
                                    onChange={(e) =>
                                      setEditingSet({ ...editingSet, reps: e.target.value })
                                    }
                                    aria-label="Edit set reps"
                                    className="w-16 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
                                  />
                                ) : (
                                  set.reps
                                )}
                              </td>
                              <td className="px-3 py-2 font-medium">
                                {(set.weight_kg * set.reps).toFixed(0)}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {isEditingThisSet ? (
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={handleSaveEditSet}
                                      className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSet(null)}
                                      className="px-2 py-1 text-xs bg-gray-300 dark:bg-gray-600 text-gray-700 dark:text-gray-200 rounded"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex justify-end gap-3">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditSet(exercise.id, setIdx, set)}
                                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                                    >
                                      Edit
                                    </button>
                                    {exercise.sets.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          deleteSetFromExercise(liveWorkout.id, exercise.id, setIdx)
                                        }
                                        className="text-xs text-red-500 hover:text-red-700 font-medium"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="border-t-2 border-gray-300 dark:border-gray-600 font-bold bg-gray-50 dark:bg-gray-700">
                          <td className="px-3 py-2" colSpan="2">Total</td>
                          <td className="px-3 py-2">{calculateTotalReps(exercise.sets)}</td>
                          <td className="px-3 py-2" colSpan="2">
                            {exercise.sets
                              ?.reduce((sum, s) => sum + s.weight_kg * s.reps, 0)
                              .toFixed(0)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Inline Add Mini-Set Form */}
                  {addingSetForExerciseId === exercise.id && (
                    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center gap-2">
                      <input
                        type="number"
                        step="0.5"
                        placeholder="Weight (kg)"
                        value={newSetValues.weight_kg}
                        onChange={(e) =>
                          setNewSetValues({ ...newSetValues, weight_kg: e.target.value })
                        }
                        className="w-28 px-2.5 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
                      />
                      <input
                        type="number"
                        placeholder="Reps"
                        value={newSetValues.reps}
                        onChange={(e) =>
                          setNewSetValues({ ...newSetValues, reps: e.target.value })
                        }
                        className="w-24 px-2.5 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSet(exercise.id)}
                        className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                      >
                        Save Mini-Set
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400">
              No exercises recorded for this workout
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WorkoutDetail;
