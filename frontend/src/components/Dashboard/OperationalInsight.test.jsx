import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import OperationalInsight from './OperationalInsight';

// Mock the api service module
vi.mock('../../services/api', () => ({
  getOperationalInsight: vi.fn(),
}));

import { getOperationalInsight } from '../../services/api';

beforeEach(() => {
  vi.clearAllMocks();
});

const mockInsightWithFlags = {
  weekStart: '2025-01-06',
  weekEnd: '2025-01-12',
  teamAverage: 3.25,
  technicians: [
    { name: 'Ali', jobCount: 6, status: 'overloaded' },
    { name: 'John', jobCount: 4, status: 'normal' },
    { name: 'Bala', jobCount: 3, status: 'normal' },
    { name: 'Yusoff', jobCount: 0, status: 'underutilised' },
  ],
};

const mockInsightAllNormal = {
  weekStart: '2025-01-06',
  weekEnd: '2025-01-12',
  teamAverage: 3.0,
  technicians: [
    { name: 'Ali', jobCount: 3, status: 'normal' },
    { name: 'John', jobCount: 3, status: 'normal' },
    { name: 'Bala', jobCount: 3, status: 'normal' },
    { name: 'Yusoff', jobCount: 3, status: 'normal' },
  ],
};

describe('OperationalInsight', () => {
  it('overloaded technician row has the correct highlight class', async () => {
    getOperationalInsight.mockResolvedValue(mockInsightWithFlags);

    render(<OperationalInsight />);

    await waitFor(() => {
      expect(screen.getByText('Ali')).toBeInTheDocument();
    });

    // Find the row containing Ali and check its class
    const aliCell = screen.getByText('Ali');
    const aliRow = aliCell.closest('tr');
    expect(aliRow).toHaveClass('operational-insight__row--overloaded');
  });

  it('underutilised technician row has the correct highlight class', async () => {
    getOperationalInsight.mockResolvedValue(mockInsightWithFlags);

    render(<OperationalInsight />);

    await waitFor(() => {
      expect(screen.getByText('Yusoff')).toBeInTheDocument();
    });

    const yusoffCell = screen.getByText('Yusoff');
    const yusoffRow = yusoffCell.closest('tr');
    expect(yusoffRow).toHaveClass('operational-insight__row--underutilised');
  });

  it('team average is displayed correctly', async () => {
    getOperationalInsight.mockResolvedValue(mockInsightWithFlags);

    render(<OperationalInsight />);

    await waitFor(() => {
      expect(screen.getByText(/3\.25 jobs/i)).toBeInTheDocument();
    });
  });

  it('"Workload is balanced" message shown when no flags (all technicians have status normal)', async () => {
    getOperationalInsight.mockResolvedValue(mockInsightAllNormal);

    render(<OperationalInsight />);

    await waitFor(() => {
      expect(screen.getByText('Workload is balanced')).toBeInTheDocument();
    });

    // Table should not be rendered
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders loading state initially', () => {
    getOperationalInsight.mockReturnValue(new Promise(() => {}));

    render(<OperationalInsight />);

    expect(screen.getByText(/loading insight/i)).toBeInTheDocument();
  });

  it('renders error message when API call fails', async () => {
    getOperationalInsight.mockRejectedValue(new Error('Network error'));

    render(<OperationalInsight />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });
});
