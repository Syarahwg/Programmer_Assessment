import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SummaryCard from './SummaryCard';

describe('SummaryCard', () => {
  // ── Rendering ──────────────────────────────────────────────────────────────

  it('renders the label text', () => {
    render(<SummaryCard label="Total Orders" count={42} />);
    expect(screen.getByText('Total Orders')).toBeInTheDocument();
  });

  it('renders the count value', () => {
    render(<SummaryCard label="Total Orders" count={42} />);
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('renders both label and count together', () => {
    render(<SummaryCard label="Pending Orders" count={7} />);
    expect(screen.getByText('Pending Orders')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  // ── Edge cases ─────────────────────────────────────────────────────────────

  it('renders a count of zero', () => {
    render(<SummaryCard label="In Progress Orders" count={0} />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('renders a large count correctly', () => {
    render(<SummaryCard label="Completed Orders" count={9999} />);
    expect(screen.getByText('9999')).toBeInTheDocument();
  });

  it('renders different labels for each card instance', () => {
    const { rerender } = render(<SummaryCard label="Total Orders" count={10} />);
    expect(screen.getByText('Total Orders')).toBeInTheDocument();

    rerender(<SummaryCard label="Completed Orders" count={5} />);
    expect(screen.getByText('Completed Orders')).toBeInTheDocument();
    expect(screen.queryByText('Total Orders')).not.toBeInTheDocument();
  });

  // ── Structure ──────────────────────────────────────────────────────────────

  it('applies the summary-card CSS class to the root element', () => {
    const { container } = render(<SummaryCard label="Total Orders" count={1} />);
    expect(container.firstChild).toHaveClass('summary-card');
  });

  it('applies the summary-card__count CSS class to the count element', () => {
    render(<SummaryCard label="Total Orders" count={5} />);
    expect(screen.getByText('5')).toHaveClass('summary-card__count');
  });

  it('applies the summary-card__label CSS class to the label element', () => {
    render(<SummaryCard label="Total Orders" count={5} />);
    expect(screen.getByText('Total Orders')).toHaveClass('summary-card__label');
  });
});
