import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  loadData,
  getUsers,
  addUserProfile,
  deleteUserProfile,
  getCurrentUser,
  setCurrentUser as saveCurrentUser,
  getUserWorkouts,
  addWorkout,
  updateWorkout,
  deleteWorkout,
  getLastWorkoutForPlan,
  getLastExerciseData
} from '../utils/storage';
import { syncWorkoutExercisesToRegistry } from '../utils/exerciseRegistry';
import {
  initSyncFromUrlParams,
  isUserCloudEnabled,
  performCloudSync
} from '../utils/cloudSync';

const AppContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
};

export const AppProvider = ({ children }) => {
  const [users, setUsers] = useState(() => getUsers());
  const [currentUser, setCurrentUserState] = useState(() => getCurrentUser());
  const [workouts, setWorkouts] = useState(() => getUserWorkouts(getCurrentUser()));
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [view, setView] = useState('dashboard'); // dashboard, new-workout, workout-detail
  // 'local' = no Google Drive sync configured for current user, otherwise: syncing | synced | offline | error
  const [syncStatus, setSyncStatus] = useState(() =>
    isUserCloudEnabled(getCurrentUser()) ? 'syncing' : 'local'
  );
  const currentUserRef = useRef(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const refreshWorkouts = useCallback((userOverride) => {
    const targetUser = userOverride || currentUserRef.current || getCurrentUser();
    setUsers(getUsers());
    setWorkouts(getUserWorkouts(targetUser));
  }, []);

  const addNewUser = (displayName) => {
    const created = addUserProfile(displayName);
    if (created) {
      setUsers(getUsers());
      setCurrentUserState(created.id);
      setWorkouts(getUserWorkouts(created.id));
      setActiveWorkout(null);
      setView('dashboard');
    }
    return created;
  };

  const removeUser = (userId, deleteWorkoutsToo = false) => {
    const success = deleteUserProfile(userId, deleteWorkoutsToo);
    if (success) {
      const nextUser = getCurrentUser();
      setUsers(getUsers());
      setCurrentUserState(nextUser);
      setWorkouts(getUserWorkouts(nextUser));
      if (activeWorkout?.user_id === userId) {
        setActiveWorkout(null);
      }
    }
    return success;
  };

  const reassignWorkoutUser = (workoutId, newUserId) => {
    const updated = updateWorkout(workoutId, { user_id: newUserId });
    if (updated) {
      saveCurrentUser(newUserId);
      setCurrentUserState(newUserId);
      setWorkouts(getUserWorkouts(newUserId));
      if (activeWorkout?.id === workoutId) {
        setActiveWorkout((prev) => ({ ...prev, ...updated, isResumed: prev?.isResumed }));
      }
    }
    return updated;
  };

  // Pull & push only the active athlete's Google Drive data
  const runSync = useCallback(async (userOverride) => {
    const targetUser = userOverride || currentUserRef.current || getCurrentUser();
    syncWorkoutExercisesToRegistry(loadData().workouts || []);
    if (!isUserCloudEnabled(targetUser)) {
      setSyncStatus('local');
      return { success: false, localOnly: true };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline');
      return { success: false, offline: true };
    }
    setSyncStatus('syncing');
    const result = await performCloudSync(targetUser);
    if (result.success) {
      syncWorkoutExercisesToRegistry(loadData().workouts || []);
      setSyncStatus('synced');
      setUsers(getUsers());
      setWorkouts(getUserWorkouts(targetUser));
    } else {
      console.warn('Cloud sync failed:', result.error);
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      setSyncStatus(offline ? 'offline' : 'error');
    }
    return result;
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const urlInit = initSyncFromUrlParams();
      if (urlInit?.userId) {
        setUsers(getUsers());
        setCurrentUserState(urlInit.userId);
        currentUserRef.current = urlInit.userId;
        setWorkouts(getUserWorkouts(urlInit.userId));
        runSync(urlInit.userId);
      } else {
        runSync();
      }
    }, 0);
    const onOnline = () => runSync();
    const onVisible = () => {
      if (document.visibilityState === 'visible') runSync();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [runSync]);

  const switchUser = (userId) => {
    setCurrentUserState(userId);
    currentUserRef.current = userId;
    saveCurrentUser(userId);
    setWorkouts(getUserWorkouts(userId));
    setActiveWorkout(null);
    setView('dashboard');
    if (isUserCloudEnabled(userId)) {
      runSync(userId);
    } else {
      setSyncStatus('local');
    }
  };

  const createWorkout = (workoutData) => {
    const newWorkout = addWorkout({
      ...workoutData,
      user_id: currentUser,
      exercises: []
    });
    setActiveWorkout(newWorkout);
    refreshWorkouts();
    return newWorkout;
  };

  const saveWorkout = (workoutId, updates) => {
    const updated = updateWorkout(workoutId, updates);
    if (updated) {
      refreshWorkouts();
      if (activeWorkout?.id === workoutId) {
        setActiveWorkout(updated);
      }
    }
    return updated;
  };

  const removeWorkout = (workoutId) => {
    deleteWorkout(workoutId);
    refreshWorkouts();
    if (activeWorkout?.id === workoutId) {
      setActiveWorkout(null);
      setView('dashboard');
    }
  };

  const addExerciseToWorkout = (workoutId, exercise) => {
    const workout = workouts.find(w => w.id === workoutId) || activeWorkout;
    if (!workout) return null;

    const newExercise = {
      id: generateId(),
      ...exercise,
      sets: exercise.sets || []
    };

    const updatedExercises = [...(workout.exercises || []), newExercise];
    return saveWorkout(workoutId, { exercises: updatedExercises });
  };

  const updateExerciseInWorkout = (workoutId, exerciseId, updates) => {
    const workout = workouts.find(w => w.id === workoutId) || activeWorkout;
    if (!workout) return null;

    const updatedExercises = (workout.exercises || []).map(ex =>
      ex.id === exerciseId ? { ...ex, ...updates } : ex
    );

    return saveWorkout(workoutId, { exercises: updatedExercises });
  };

  const deleteExerciseFromWorkout = (workoutId, exerciseId) => {
    const workout = workouts.find(w => w.id === workoutId) || activeWorkout;
    if (!workout) return null;

    const updatedExercises = (workout.exercises || []).filter(ex => ex.id !== exerciseId);
    return saveWorkout(workoutId, { exercises: updatedExercises });
  };

  const addSetToExercise = (workoutId, exerciseId, setData) => {
    const workout = workouts.find(w => w.id === workoutId) || activeWorkout;
    if (!workout) return null;

    const exercise = workout.exercises?.find(ex => ex.id === exerciseId);
    if (!exercise) return null;

    const newSet = {
      set_number: (exercise.sets?.length || 0) + 1,
      ...setData,
      created_at: new Date().toISOString()
    };

    const updatedSets = [...(exercise.sets || []), newSet];
    return updateExerciseInWorkout(workoutId, exerciseId, { sets: updatedSets });
  };

  const updateSetInExercise = (workoutId, exerciseId, setIndex, updates) => {
    const workout = workouts.find(w => w.id === workoutId) || activeWorkout;
    if (!workout) return null;

    const exercise = workout.exercises?.find(ex => ex.id === exerciseId);
    if (!exercise) return null;

    const updatedSets = (exercise.sets || []).map((set, idx) =>
      idx === setIndex ? { ...set, ...updates } : set
    );

    return updateExerciseInWorkout(workoutId, exerciseId, { sets: updatedSets });
  };

  const deleteSetFromExercise = (workoutId, exerciseId, setIndex) => {
    const workout = workouts.find(w => w.id === workoutId) || activeWorkout;
    if (!workout) return null;

    const exercise = workout.exercises?.find(ex => ex.id === exerciseId);
    if (!exercise) return null;

    const updatedSets = (exercise.sets || [])
      .filter((_, idx) => idx !== setIndex)
      .map((set, idx) => ({ ...set, set_number: idx + 1 }));

    return updateExerciseInWorkout(workoutId, exerciseId, { sets: updatedSets });
  };

  const getLastWorkout = (plan) => {
    return getLastWorkoutForPlan(currentUser, plan);
  };

  const getLastExercise = (exerciseName) => {
    return getLastExerciseData(currentUser, exerciseName);
  };

  const value = {
    // State
    users,
    currentUser,
    workouts,
    activeWorkout,
    view,
    syncStatus,
    runSync,

    // Actions
    switchUser,
    addNewUser,
    removeUser,
    reassignWorkoutUser,
    setView,
    createWorkout,
    saveWorkout,
    removeWorkout,
    setActiveWorkout,

    // Exercise actions
    addExerciseToWorkout,
    updateExerciseInWorkout,
    deleteExerciseFromWorkout,

    // Set actions
    addSetToExercise,
    updateSetInExercise,
    deleteSetFromExercise,

    // Utilities
    refreshWorkouts,
    getLastWorkout,
    getLastExercise
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// Helper function
const generateId = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};
