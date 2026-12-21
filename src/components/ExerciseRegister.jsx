import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  MUSCLE_GROUPS,
  getAllExercises,
  addCustomExercise,
  deleteCustomExercise,
  updateExerciseInRegistry,
  resetBuiltInExerciseOverride
} from '../utils/exerciseRegistry';
import { updateExerciseInWorkouts } from '../utils/storage';
import { isUserCloudEnabled } from '../utils/cloudSync';

const ExerciseRegister = () => {
  const { currentUser, refreshWorkouts, runSync } = useApp();

  const [revision, setRevision] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL'); // ALL | CUSTOM | BUILTIN

  // Add new exercise form
  const [newMuscleGroup, setNewMuscleGroup] = useState(MUSCLE_GROUPS[0] || 'Chest');
  const [newExerciseName, setNewExerciseName] = useState('');

  // Inline edit state (rename + move muscle group)
  const [editingKey, setEditingKey] = useState(null);
  const [editValues, setEditValues] = useState({
    exercise_name: '',
    muscle_group: ''
  });

  // Feedback & sync status
  const [statusMessage, setStatusMessage] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const allExercises = useMemo(() => {
    void revision;
    return getAllExercises();
  }, [revision]);

  const filteredExercises = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return allExercises
      .filter((ex) => {
        if (selectedGroup !== 'ALL' && ex.muscle_group !== selectedGroup) return false;
        if (typeFilter === 'CUSTOM' && ex.isBuiltIn) return false;
        if (typeFilter === 'BUILTIN' && !ex.isBuiltIn) return false;
        if (query) {
          const nameMatch = ex.exercise_name.toLowerCase().includes(query);
          const groupMatch = ex.muscle_group.toLowerCase().includes(query);
          return nameMatch || groupMatch;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.muscle_group !== b.muscle_group) {
          return MUSCLE_GROUPS.indexOf(a.muscle_group) - MUSCLE_GROUPS.indexOf(b.muscle_group);
        }
        return a.exercise_name.localeCompare(b.exercise_name);
      });
  }, [allExercises, searchTerm, selectedGroup, typeFilter]);

  const groupedExercises = useMemo(() => {
    const groups = {};
    filteredExercises.forEach((ex) => {
      if (!groups[ex.muscle_group]) {
        groups[ex.muscle_group] = [];
      }
      groups[ex.muscle_group].push(ex);
    });
    return groups;
  }, [filteredExercises]);

  const customCount = allExercises.filter((ex) => !ex.isBuiltIn).length;
  const modifiedCount = allExercises.filter((ex) => ex.isModified).length;

  const triggerAutoSync = async (feedbackPrefix) => {
    if (!isUserCloudEnabled(currentUser)) {
      setStatusMessage({ type: 'success', text: feedbackPrefix });
      return;
    }

    setIsSyncing(true);
    setStatusMessage({ type: 'info', text: `${feedbackPrefix} — Syncing to Google Drive...` });
    const res = await runSync(currentUser);
    setIsSyncing(false);

    if (res?.success) {
      setRevision((r) => r + 1);
      setStatusMessage({ type: 'success', text: `${feedbackPrefix} & synced to Google Drive!` });
    } else {
      setStatusMessage({
        type: 'warning',
        text: `${feedbackPrefix} locally (Cloud Sync: ${res?.error || 'failed'})`
      });
    }
  };

  const handleManualSync = async () => {
    if (!isUserCloudEnabled(currentUser)) {
      refreshWorkouts();
      setRevision((r) => r + 1);
      setStatusMessage({
        type: 'info',
        text: 'Local mode active (configure Google Drive Sync for this athlete in Settings).'
      });
      return;
    }
    setIsSyncing(true);
    const res = await runSync(currentUser);
    setIsSyncing(false);
    if (res?.success) {
      setRevision((r) => r + 1);
      setStatusMessage({
        type: 'success',
        text: `Synced (${res.totalWorkouts} workouts & exercise register updated)!`
      });
    } else {
      setStatusMessage({ type: 'error', text: `Sync error: ${res?.error || 'failed'}` });
    }
  };

  const handleAddExercise = async (e) => {
    e.preventDefault();
    const cleanName = newExerciseName.trim();
    if (!cleanName) {
      setStatusMessage({ type: 'error', text: 'Please enter an exercise name.' });
      return;
    }

    try {
      addCustomExercise({
        muscle_group: newMuscleGroup,
        exercise_name: cleanName
      });
      setNewExerciseName('');
      setRevision((r) => r + 1);
      await triggerAutoSync(`Added "${cleanName}" to ${newMuscleGroup}`);
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message });
    }
  };

  const getRowKey = (ex) => `${ex.muscle_group}|${ex.exercise_name}`.toLowerCase();

  const handleStartEdit = (ex) => {
    setEditingKey(getRowKey(ex));
    setEditValues({
      exercise_name: ex.exercise_name,
      muscle_group: ex.muscle_group
    });
    setStatusMessage(null);
  };

  const handleCancelEdit = () => {
    setEditingKey(null);
    setEditValues({ exercise_name: '', muscle_group: '' });
  };

  const handleSaveEdit = async (ex) => {
    const cleanNewName = editValues.exercise_name.trim();
    const cleanNewGroup = editValues.muscle_group;

    if (!cleanNewName) {
      setStatusMessage({ type: 'error', text: 'Exercise name cannot be empty.' });
      return;
    }

    const noChanges =
      cleanNewName === ex.exercise_name && cleanNewGroup === ex.muscle_group;
    if (noChanges) {
      handleCancelEdit();
      return;
    }

    try {
      updateExerciseInRegistry({
        oldMuscleGroup: ex.muscle_group,
        oldExerciseName: ex.exercise_name,
        newMuscleGroup: cleanNewGroup,
        newExerciseName: cleanNewName,
        originalMuscleGroup: ex.original_muscle_group,
        originalExerciseName: ex.original_exercise_name
      });

      const updatedWorkoutsCount = updateExerciseInWorkouts(
        ex.muscle_group,
        ex.exercise_name,
        cleanNewGroup,
        cleanNewName
      );

      setEditingKey(null);
      refreshWorkouts();
      setRevision((r) => r + 1);

      const moveNote =
        cleanNewGroup !== ex.muscle_group
          ? ` (moved to ${cleanNewGroup})`
          : '';
      const workoutNote =
        updatedWorkoutsCount > 0
          ? ` • updated in ${updatedWorkoutsCount} logged entry/entries`
          : '';

      await triggerAutoSync(`Saved "${cleanNewName}"${moveNote}${workoutNote}`);
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message });
    }
  };

  const handleDeleteCustom = async (ex) => {
    if (!window.confirm(`Delete custom exercise "${ex.exercise_name}" from ${ex.muscle_group}?`)) {
      return;
    }
    const removed = deleteCustomExercise(ex.exercise_name, ex.muscle_group);
    if (removed) {
      setRevision((r) => r + 1);
      await triggerAutoSync(`Deleted "${ex.exercise_name}"`);
    }
  };

  const handleResetBuiltIn = async (ex) => {
    if (
      !window.confirm(
        `Reset "${ex.exercise_name}" back to "${ex.original_exercise_name}" (${ex.original_muscle_group})?`
      )
    ) {
      return;
    }
    const reset = resetBuiltInExerciseOverride(
      ex.original_muscle_group,
      ex.original_exercise_name
    );
    if (reset) {
      updateExerciseInWorkouts(
        ex.muscle_group,
        ex.exercise_name,
        ex.original_muscle_group,
        ex.original_exercise_name
      );
      refreshWorkouts();
      setRevision((r) => r + 1);
      await triggerAutoSync(
        `Reset to "${ex.original_exercise_name}" (${ex.original_muscle_group})`
      );
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header Banner */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6 transition-colors duration-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <span>📚</span>
              <span>Exercise Register</span>
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              View, add, rename, or move exercises between muscle groups. Changes automatically update past workouts and sync with Cloud.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex gap-2 text-xs font-semibold">
              <span className="px-3 py-1.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                {allExercises.length} Total
              </span>
              <span className="px-3 py-1.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                {customCount} Custom
              </span>
              {modifiedCount > 0 && (
                <span className="px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  {modifiedCount} Edited
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition disabled:opacity-50"
            >
              {isSyncing ? '🔄 Syncing...' : '☁️ Sync Register'}
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-lg text-sm font-medium ${
              statusMessage.type === 'error'
                ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
                : statusMessage.type === 'warning'
                  ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                  : statusMessage.type === 'info'
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                    : 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>

      {/* Add New Exercise Form */}
      <form
        onSubmit={handleAddExercise}
        className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-5 mb-6 transition-colors duration-200"
      >
        <h3 className="text-base font-bold text-gray-800 dark:text-white mb-3">
          + Add New Exercise to Register
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <select
              aria-label="New exercise muscle group"
              value={newMuscleGroup}
              onChange={(e) => setNewMuscleGroup(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
            >
              {MUSCLE_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-6">
            <input
              type="text"
              value={newExerciseName}
              onChange={(e) => setNewExerciseName(e.target.value)}
              placeholder="Exercise name (e.g. Cable Overhead Tricep Extension)"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition"
            >
              + Add
            </button>
          </div>
        </div>
      </form>

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 mb-6 transition-colors duration-200">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="🔍 Search exercises..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="md:col-span-4">
            <select
              aria-label="Filter by muscle group"
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Muscle Groups</option>
              {MUSCLE_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              aria-label="Filter by exercise type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Types</option>
              <option value="CUSTOM">Custom Only</option>
              <option value="BUILTIN">Built-in Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Grouped Exercise Lists */}
      {Object.keys(groupedExercises).length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-8 text-center text-gray-500 dark:text-gray-400">
          No exercises match your current filter.
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedExercises).map(([muscleGroup, list]) => (
            <div
              key={muscleGroup}
              className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden transition-colors duration-200"
            >
              <div className="bg-gray-50 dark:bg-gray-700/70 px-5 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                  {muscleGroup}
                </h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                  {list.length} {list.length === 1 ? 'exercise' : 'exercises'}
                </span>
              </div>

              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {list.map((ex) => {
                  const rowKey = getRowKey(ex);
                  const isEditing = editingKey === rowKey;

                  return (
                    <div
                      key={rowKey}
                      className="px-5 py-3.5 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                    >
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                            <div className="md:col-span-6">
                              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                                Exercise Name
                              </label>
                              <input
                                type="text"
                                value={editValues.exercise_name}
                                onChange={(e) =>
                                  setEditValues({ ...editValues, exercise_name: e.target.value })
                                }
                                className="w-full px-3 py-1.5 border border-blue-400 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                            <div className="md:col-span-4">
                              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                                Muscle Group (Move)
                              </label>
                              <select
                                value={editValues.muscle_group}
                                onChange={(e) =>
                                  setEditValues({ ...editValues, muscle_group: e.target.value })
                                }
                                className="w-full px-3 py-1.5 border border-blue-400 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                              >
                                {MUSCLE_GROUPS.map((group) => (
                                  <option key={group} value={group}>
                                    {group}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="md:col-span-2 flex items-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(ex)}
                                className="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="px-3 py-1.5 bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500 text-gray-800 dark:text-white text-sm font-medium rounded-lg transition"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-medium text-gray-800 dark:text-white">
                              {ex.exercise_name}
                            </span>
                            {!ex.isBuiltIn ? (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-medium">
                                Custom
                              </span>
                            ) : ex.isModified ? (
                              <span
                                title={`Original: ${ex.original_exercise_name} (${ex.original_muscle_group})`}
                                className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-medium"
                              >
                                Edited
                              </span>
                            ) : (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
                                Built-in
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(ex)}
                              className="px-2.5 py-1 text-xs font-medium rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition"
                            >
                              ✏️ Rename / Move
                            </button>
                            {!ex.isBuiltIn && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustom(ex)}
                                className="px-2.5 py-1 text-xs font-medium rounded-md bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition"
                              >
                                🗑️ Delete
                              </button>
                            )}
                            {ex.isBuiltIn && ex.isModified && (
                              <button
                                type="button"
                                onClick={() => handleResetBuiltIn(ex)}
                                className="px-2.5 py-1 text-xs font-medium rounded-md bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
                              >
                                ↩️ Reset
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExerciseRegister;
