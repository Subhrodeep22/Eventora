import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider, THEME_STORAGE_KEY, useTheme } from './theme.context';
import { ThemeToggle } from '@/components/ThemeToggle';

function ThemeHarness() {
  const { theme } = useTheme();
  return (
    <>
      <ThemeToggle />
      <output aria-label="Current theme">{theme}</output>
    </>
  );
}

describe('theme system', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to dark mode on first visit', () => {
    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Current theme')).toHaveTextContent('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('switches themes and persists the selection', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    await user.click(
      screen.getByRole('button', { name: 'Switch to light theme' }),
    );

    expect(screen.getByLabelText('Current theme')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('restores a persisted theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Current theme')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('can switch back to dark without an OS override', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    await act(async () => {
      await user.click(
        screen.getByRole('button', { name: 'Switch to dark theme' }),
      );
    });

    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
