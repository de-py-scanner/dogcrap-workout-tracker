# 📝 GEMINI.md - Dog Crap Workout Tracker

This document provides foundational mandates and instructional context for the Dog Crap Workout Tracker project.

## 🚀 Project Overview

The **Dog Crap Workout Tracker** is a professional React-based web application designed for tracking **Rest-Pause (Dog Crap) training sessions**. It allows users (specifically Chris & Denis) to systematically log high-intensity workouts, track progression through analytics, and manage workout templates.

### Core Technologies
- **Framework**: React 19 (Functional Components & Hooks)
- **Build Tool**: Vite
- **Styling**: Tailwind CSS (with Dark Mode support)
- **State Management**: React Context API (`AppContext`, `ThemeContext`)
- **Data Storage**: Browser `LocalStorage` via custom utility (`storage.js`)
- **Charts**: Recharts for progression analytics
- **Testing**: Vitest with React Testing Library and `jsdom`

### Architecture
- **Single Page Application (SPA)**: Uses a state-based view system (`view` in `AppContext`) instead of a traditional router.
- **Local-First Data**: All workout data is persisted in `localStorage`.
- **Utility-Centric**: Logic for storage, calculations, and exercise registries is decoupled into `src/utils/`.
- **Component-Based UI**: Functional components organized in `src/components/`.

---

## 🛠️ Building and Running

### Development
```bash
# Install dependencies
npm install

# Start Vite development server
npm run dev

# Run ESLint
npm run lint
```

### Testing
```bash
# Run all tests
npm test

# Run tests with UI
npm run test:ui

# Generate coverage report
npm run test:coverage
```

### Production
```bash
# Build for production (output in /dist)
npm run build

# Preview production build
npm run preview
```

---

## 📐 Development Conventions

### Coding Style
- **Functional Components**: Use functional components with hooks (`useState`, `useEffect`, `useContext`, `useMemo`).
- **Tailwind CSS**: Use Tailwind utility classes for all styling. Adhere to the `dark:` variant for dark mode support.
- **State Management**:
    - Use `AppContext` for global application state (workouts, current user, view switching).
    - Use `ThemeContext` for theme-related state.
    - Local component state is preferred for UI-only logic (e.g., form inputs).
- **Data Logic**: Keep data persistence and transformation logic in `src/utils/`. Avoid putting heavy logic inside components.

### Testing Practices
- **Vitest**: Use Vitest for unit and integration tests.
- **React Testing Library**: Prefer testing behavior over implementation details.
- **Setup**: Global test setup is located in `src/tests/setup.js`.
- **Naming**: Test files should be named `*.test.jsx` or located within a `tests/` directory.

### UI/UX Standards
- **Dark Mode**: Always ensure new components look good in both light and dark themes. Use `bg-gray-100 dark:bg-gray-900` for main backgrounds.
- **Responsive Design**: Ensure the layout is mobile-friendly (as it is used in the gym).
- **Interactive Feedback**: Provide clear visual feedback for actions like saving an exercise or finishing a workout.

### Data Integrity
- **Storage**: Always use the functions in `src/utils/storage.js` to interact with `localStorage`.
- **Validation**: Ensure data (especially CSV/JSON imports) is validated before being saved to storage.
- **Backup**: Encourage or automate data exports (CSV/JSON) to prevent data loss due to cleared browser storage.

---

## 📁 Key Files and Directories
- `src/App.jsx`: Main entry point and view routing logic.
- `src/context/AppContext.jsx`: Central hub for application state and actions.
- `src/utils/storage.js`: Primary interface for data persistence.
- `src/utils/exerciseRegistry.js`: Centralized database of exercises and muscle groups.
- `src/components/WorkoutSession.jsx`: Logic for recording an active workout.
- `src/components/Analytics.jsx`: Data visualization logic using Recharts.
