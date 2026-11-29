import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import RestPauseTimer from './RestPauseTimer';
import { AppProvider } from '../context/AppContext';
import WorkoutDetail from './WorkoutDetail';
import { addWorkout } from '../utils/storage';

describe('RestPauseTimer Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders default 45s DC preset and estimated breaths', () => {
    render(<RestPauseTimer defaultSeconds={45} />);
    expect(screen.getByTestId('timer-display')).toHaveTextContent('00:45');
    expect(screen.getByText(/~15 deep breaths left/i)).toBeInTheDocument();
  });

  it('starts countdown manually, adjusts seconds, and completes', () => {
    render(<RestPauseTimer defaultSeconds={45} />);

    // Select 30s preset
    fireEvent.click(screen.getByText('30s (10 Breaths)'));
    expect(screen.getByTestId('timer-display')).toHaveTextContent('00:30');

    // Start countdown
    fireEvent.click(screen.getByText('Start'));
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getByTestId('timer-display')).toHaveTextContent('00:20');

    // Adjust -15s
    fireEvent.click(screen.getByText('-15s'));
    expect(screen.getByTestId('timer-display')).toHaveTextContent('00:05');

    // Finish countdown
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('timer-display')).toHaveTextContent('00:00');
    expect(screen.getByText(/GO! Next Mini-Set!/i)).toBeInTheDocument();
  });

  it('auto-starts when triggerKey increments', () => {
    const { rerender } = render(<RestPauseTimer triggerKey={0} defaultSeconds={45} />);
    expect(screen.queryByText('Resting...')).not.toBeInTheDocument();

    rerender(<RestPauseTimer triggerKey={1} defaultSeconds={45} />);
    expect(screen.getByText('Resting...')).toBeInTheDocument();
  });
});

describe('WorkoutDetail Set Editing', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('allows editing an existing mini-set weight and reps inline', () => {
    const saved = addWorkout({
      user_id: 'chris',
      date: '2026-11-29',
      plan: 'A',
      exercises: [
        {
          id: 'ex-1',
          muscle_group: 'Chest',
          exercise_name: 'Flat Barbell Bench Press',
          sets: [
            { set_number: 1, weight_kg: 100, reps: 10 },
            { set_number: 2, weight_kg: 100, reps: 4 }
          ]
        }
      ]
    });

    render(
      <AppProvider>
        <WorkoutDetail workout={saved} onBack={() => {}} />
      </AppProvider>
    );

    expect(screen.getAllByText('14').length).toBeGreaterThan(0); // Total reps 10 + 4

    // Click Edit on first set
    const editButtons = screen.getAllByText('Edit');
    fireEvent.click(editButtons[0]);

    const weightInput = screen.getByLabelText('Edit set weight');
    const repsInput = screen.getByLabelText('Edit set reps');

    fireEvent.change(weightInput, { target: { value: '102.5' } });
    fireEvent.change(repsInput, { target: { value: '12' } });
    fireEvent.click(screen.getByText('Save'));

    expect(screen.getByText('102.5')).toBeInTheDocument();
    expect(screen.getAllByText('16').length).toBeGreaterThan(0); // Updated total reps 12 + 4
  });
});
