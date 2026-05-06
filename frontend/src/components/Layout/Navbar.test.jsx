import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';

// useLogout uses useNavigate, so we need a Router context.
// We also mock useLogout to capture the logout call.
vi.mock('../../hooks/useLogout', () => ({
  default: vi.fn(),
}));

import useLogout from '../../hooks/useLogout';

function renderNavbar() {
  return render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>
  );
}

describe('Navbar', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ── App name ───────────────────────────────────────────────────────────────

  it('displays the app name "Sejuk Sejuk Service"', () => {
    useLogout.mockReturnValue(vi.fn());
    renderNavbar();
    expect(screen.getByText('Sejuk Sejuk Service')).toBeInTheDocument();
  });

  // ── Role display ───────────────────────────────────────────────────────────

  it('displays the current role from localStorage', () => {
    localStorage.setItem('role', 'Admin');
    useLogout.mockReturnValue(vi.fn());
    renderNavbar();
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('displays "Technician" role when stored in localStorage', () => {
    localStorage.setItem('role', 'Technician');
    useLogout.mockReturnValue(vi.fn());
    renderNavbar();
    expect(screen.getByText('Technician')).toBeInTheDocument();
  });

  it('displays "Manager" role when stored in localStorage', () => {
    localStorage.setItem('role', 'Manager');
    useLogout.mockReturnValue(vi.fn());
    renderNavbar();
    expect(screen.getByText('Manager')).toBeInTheDocument();
  });

  it('does not render a role badge when localStorage has no role', () => {
    useLogout.mockReturnValue(vi.fn());
    renderNavbar();
    // Role badge should not be present
    expect(screen.queryByLabelText(/current role/i)).not.toBeInTheDocument();
  });

  // ── Logout button ──────────────────────────────────────────────────────────

  it('renders a logout button', () => {
    useLogout.mockReturnValue(vi.fn());
    renderNavbar();
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
  });

  it('calls the logout function when the logout button is clicked', async () => {
    const mockLogout = vi.fn();
    useLogout.mockReturnValue(mockLogout);

    renderNavbar();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /logout/i }));

    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
