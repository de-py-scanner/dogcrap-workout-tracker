import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import Header from './Header';

describe('Header', () => {
  it('renders inside AppProvider and shows local mode without Supabase config', () => {
    render(
      <AppProvider>
        <Header />
      </AppProvider>
    );

    expect(screen.getByText('Dog Crap Tracker')).toBeInTheDocument();
    expect(screen.getByText('Chris')).toBeInTheDocument();
    expect(screen.getByText('Denis')).toBeInTheDocument();
    // No VITE_SUPABASE_* in tests → sync badge shows local mode
    expect(screen.getByText('Lokal')).toBeInTheDocument();
  });
});
