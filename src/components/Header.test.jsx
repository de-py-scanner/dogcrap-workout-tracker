import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Deterministisch im Lokal-Modus testen, unabhängig davon ob eine .env
// mit Supabase-Keys existiert (Vitest lädt .env-Dateien mit)
vi.mock('../utils/supabaseClient', () => ({
  supabase: null,
  isCloudEnabled: () => false
}));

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
