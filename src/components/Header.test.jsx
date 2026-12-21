import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import Header from './Header';

describe('Header', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders inside AppProvider and shows local mode without per-user Google Drive config', () => {
    render(
      <AppProvider>
        <Header />
      </AppProvider>
    );

    expect(screen.getByText('Dog Crap Tracker')).toBeInTheDocument();
    expect(screen.getByText('Chris')).toBeInTheDocument();
    expect(screen.getByText('Denis')).toBeInTheDocument();
    expect(screen.getByText('Lokal')).toBeInTheDocument();
  });
});
