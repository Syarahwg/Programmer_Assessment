import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar';

function renderSidebar(initialPath = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Sidebar />
    </MemoryRouter>
  );
}

describe('Sidebar', () => {
  // ── Link rendering ─────────────────────────────────────────────────────────

  it('renders a Dashboard link pointing to /dashboard', () => {
    renderSidebar();
    const link = screen.getByRole('link', { name: /dashboard/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/dashboard');
  });

  it('renders an Orders link pointing to /orders', () => {
    renderSidebar();
    const link = screen.getByRole('link', { name: /^orders$/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/orders');
  });

  it('renders a New Order link pointing to /orders/new', () => {
    renderSidebar();
    const link = screen.getByRole('link', { name: /new order/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/orders/new');
  });

  it('renders all three navigation links', () => {
    renderSidebar();
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(3);
  });

  // ── Active link styling ────────────────────────────────────────────────────

  it('applies active class to Dashboard link when on /dashboard', () => {
    renderSidebar('/dashboard');
    const link = screen.getByRole('link', { name: /dashboard/i });
    expect(link).toHaveClass('sidebar__nav-link--active');
  });

  it('does not apply active class to Orders link when on /dashboard', () => {
    renderSidebar('/dashboard');
    const link = screen.getByRole('link', { name: /^orders$/i });
    expect(link).not.toHaveClass('sidebar__nav-link--active');
  });

  it('applies active class to Orders link when on /orders', () => {
    renderSidebar('/orders');
    const link = screen.getByRole('link', { name: /^orders$/i });
    expect(link).toHaveClass('sidebar__nav-link--active');
  });

  it('applies active class to New Order link when on /orders/new', () => {
    renderSidebar('/orders/new');
    const link = screen.getByRole('link', { name: /new order/i });
    expect(link).toHaveClass('sidebar__nav-link--active');
  });

  it('does not apply active class to Orders link when on /orders/new', () => {
    renderSidebar('/orders/new');
    const link = screen.getByRole('link', { name: /^orders$/i });
    expect(link).not.toHaveClass('sidebar__nav-link--active');
  });

  // ── Accessibility ──────────────────────────────────────────────────────────

  it('renders a nav element with an accessible label', () => {
    renderSidebar();
    expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
  });
});
