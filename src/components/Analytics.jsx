import { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  getExerciseProgression,
  getVolumeProgression,
  getUniqueExercises,
  formatChartDate,
  getPersonalRecords,
  getDCRecommendations
} from '../utils/calculations';

const STATUS_BADGE = {
  rotate_exercise: {
    label: '🔄 Rotate Exercise',
    classes: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300 border-red-300 dark:border-red-700'
  },
  plateau_watch: {
    label: '⚠️ Plateau Watch',
    classes: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700'
  },
  increase_weight: {
    label: '⬆️ Increase Weight',
    classes: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 border-green-300 dark:border-green-700'
  },
  progressing: {
    label: '📈 Progressing',
    classes: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-700'
  }
};

const Analytics = () => {
  const { workouts } = useApp();
  const [selectedExercise, setSelectedExercise] = useState('');

  const uniqueExercises = getUniqueExercises(workouts);
  const volumeData = getVolumeProgression(workouts);
  const personalRecords = getPersonalRecords(workouts);
  const dcRecommendations = getDCRecommendations(workouts);

  const exerciseProgressionData = selectedExercise
    ? getExerciseProgression(workouts, selectedExercise)
    : [];

  // Format data for charts
  const volumeChartData = volumeData.map((d) => ({
    ...d,
    date: formatChartDate(d.date),
    planA: d.plan === 'A' ? d.volume : 0,
    planB: d.plan === 'B' ? d.volume : 0
  }));

  const strengthChartData = exerciseProgressionData.map((d) => ({
    ...d,
    date: formatChartDate(d.date)
  }));

  return (
    <div className="container mx-auto px-4 py-6">
      <h2 className="text-3xl font-bold text-gray-800 dark:text-white mb-6">Analytics & Progress</h2>

      {workouts.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-12 text-center">
          <div className="text-6xl mb-4">📊</div>
          <p className="text-gray-600 dark:text-gray-400">
            No workout data yet. Start tracking to see your progress!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* DC Coach: Blast / Cruise & Exercise Rotation Advisor */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
              <div>
                <h3 className="text-xl font-bold text-gray-800 dark:text-white">
                  🧠 DC Coach: Progression & Rotation Advisor
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Based on Dante Trudel&apos;s Dog Crap rules: Beat the logbook, add weight at 15+ reps, or rotate stalled lifts
                </p>
              </div>
            </div>

            {/* Blast / Cruise Banner */}
            <div
              className={`p-4 rounded-lg border mb-5 text-sm font-medium ${
                dcRecommendations.blastCruiseStatus.shouldCruise
                  ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  : 'bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700 text-green-900 dark:text-green-200'
              }`}
            >
              {dcRecommendations.blastCruiseStatus.message}
            </div>

            {/* Exercise Recommendations Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
              {dcRecommendations.exerciseResults.map((item) => {
                const badge = STATUS_BADGE[item.status] || STATUS_BADGE.progressing;
                return (
                  <div
                    key={item.exercise}
                    onClick={() => setSelectedExercise(item.exercise)}
                    className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer transition"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="font-semibold text-gray-800 dark:text-white">
                          {item.exercise}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {item.muscleGroup} • {item.sessionsCount} session{item.sessionsCount === 1 ? '' : 's'} • Est. 1RM: {item.lastEstimated1RM} kg
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${badge.classes}`}>
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                      {item.recommendation}
                    </p>

                    {(item.status === 'rotate_exercise' || item.status === 'plateau_watch') &&
                      item.alternatives?.length > 0 && (
                        <div className="text-xs text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/20 px-2.5 py-1.5 rounded">
                          <strong>Suggested Rotation:</strong> {item.alternatives.join(', ')}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Personal Records (with Estimated 1RM) */}
          {Object.keys(personalRecords).length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
                🏆 Personal Records & Estimated 1RM
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto">
                {Object.entries(personalRecords).map(([exercise, records]) => (
                  <div
                    key={exercise}
                    onClick={() => setSelectedExercise(exercise)}
                    className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer transition"
                  >
                    <div className="font-semibold text-gray-800 dark:text-white mb-2">
                      {exercise}
                    </div>
                    <div className="space-y-1 text-sm text-gray-800 dark:text-gray-200">
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Est. 1RM (Epley):</span>
                        <span className="font-bold text-purple-600 dark:text-purple-400">
                          {records.estimated1RM?.value || 0} kg
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Max Weight:</span>
                        <span className="font-medium">
                          {records.maxWeight.value} kg
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Max Reps (Rest-Pause):</span>
                        <span className="font-medium">
                          {records.maxReps.value}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Max Volume:</span>
                        <span className="font-medium">
                          {Math.round(records.maxVolume.value)} kg
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Volume Progression */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
              Volume Progression Over Time
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={volumeChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis label={{ value: 'Volume (kg)', angle: -90, position: 'insideLeft' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="planA" fill="#3b82f6" name="Plan A" stackId="a" />
                <Bar dataKey="planB" fill="#22c55e" name="Plan B" stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Strength & 1RM Progression */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
              Strength & Estimated 1RM Progression by Exercise
            </h3>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Select Exercise
              </label>
              <select
                value={selectedExercise}
                onChange={(e) => setSelectedExercise(e.target.value)}
                className="w-full md:w-96 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
              >
                <option value="">Choose an exercise...</option>
                {uniqueExercises.map((exercise) => (
                  <option key={exercise} value={exercise}>
                    {exercise}
                  </option>
                ))}
              </select>
            </div>

            {selectedExercise ? (
              exerciseProgressionData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={strengthChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis
                      yAxisId="left"
                      label={{ value: 'Weight / 1RM (kg)', angle: -90, position: 'insideLeft' }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      label={{ value: 'Total Reps', angle: 90, position: 'insideRight' }}
                    />
                    <Tooltip />
                    <Legend />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="estimated1RM"
                      stroke="#9333ea"
                      strokeWidth={2}
                      name="Est. 1RM (kg)"
                      dot={{ r: 4 }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="maxWeight"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      name="Max Weight (kg)"
                      dot={{ r: 4 }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="totalReps"
                      stroke="#22c55e"
                      strokeWidth={2}
                      name="Total Reps"
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-12 text-gray-400">
                  No data for this exercise
                </div>
              )
            ) : (
              <div className="text-center py-12 text-gray-400">
                Select an exercise (or click any card above) to view progression
              </div>
            )}
          </div>

          {/* Volume by Exercise Chart */}
          {selectedExercise && exerciseProgressionData.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
                {selectedExercise} - Volume Over Time
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={strengthChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis label={{ value: 'Volume (kg)', angle: -90, position: 'insideLeft' }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="volume"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    name="Volume (kg)"
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Analytics;
