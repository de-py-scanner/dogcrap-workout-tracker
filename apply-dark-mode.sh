#!/bin/bash

# Script to apply dark mode classes to remaining components

cd "$(dirname "$0")/src/components"

echo "Applying dark mode to WorkoutHistory.jsx..."
sed -i 's/bg-white rounded/bg-white dark:bg-gray-800 rounded/g' WorkoutHistory.jsx
sed -i 's/text-gray-800 mb/text-gray-800 dark:text-white mb/g' WorkoutHistory.jsx
sed -i 's/text-gray-600/text-gray-600 dark:text-gray-400/g' WorkoutHistory.jsx
sed -i 's/border-gray-200/border-gray-200 dark:border-gray-700/g' WorkoutHistory.jsx

echo "Applying dark mode to WorkoutDetail.jsx..."
sed -i 's/bg-white rounded/bg-white dark:bg-gray-800 rounded/g' WorkoutDetail.jsx
sed -i 's/text-gray-800 mb/text-gray-800 dark:text-white mb/g' WorkoutDetail.jsx
sed -i 's/text-gray-600/text-gray-600 dark:text-gray-400/g' WorkoutDetail.jsx
sed -i 's/border-gray-200/border-gray-200 dark:border-gray-700/g' WorkoutDetail.jsx

echo "Applying dark mode to Analytics.jsx..."
sed -i 's/bg-white rounded/bg-white dark:bg-gray-800 rounded/g' Analytics.jsx
sed -i 's/text-gray-800 mb/text-gray-800 dark:text-white mb/g' Analytics.jsx
sed -i 's/text-gray-600/text-gray-600 dark:text-gray-400/g' Analytics.jsx
sed -i 's/border-gray-200/border-gray-200 dark:border-gray-700/g' Analytics.jsx

echo "Applying dark mode to Competition.jsx..."
sed -i 's/bg-white rounded/bg-white dark:bg-gray-800 rounded/g' Competition.jsx
sed -i 's/text-gray-800 mb/text-gray-800 dark:text-white mb/g' Competition.jsx
sed -i 's/text-gray-600/text-gray-600 dark:text-gray-400/g' Competition.jsx
sed -i 's/border-gray-200/border-gray-200 dark:border-gray-700/g' Competition.jsx

echo "Dark mode applied to all components!"
