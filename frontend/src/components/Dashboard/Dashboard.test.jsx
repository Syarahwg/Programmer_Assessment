import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import Dashboard from './Dashboard';

// Mock the api service module
vi.mock('../../services/api', () => ({
  getDashboard: vi.fn(),
  postAIQuery: vi.fn(),
  getSupervisorAnomalies: vi.fn(),
  getOperationalInsight: vi.fn(),
}));

import { getDashboard, getSupervisorAnomalies, getOperationalInsight } from '../../services/api';

const mockDashboardData = {
  totalOrders: 42,
  pendingOrders: 10,
  inProgressOrders: 5,
  completedOrders: 27,
  recentOrders: [
    {
      id: 1,
      orderNo: 'ORDER0001',
      customerName: 'Ahmad Bin Ali',
      serviceType: 'Repair',
      assignedTechnician: 'Ali',
      status: 'Assigned',
    },
    {
      id: 2,
      orderNo: 'ORDER0002',
      customerName: 'Siti Binti Hassan',
      serviceType: 'Servicing',
      assignedTechnician: 'John',
      status: 'In Progress',
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  // Provide default resolved values for the new AI component API calls
  getSupervisorAnomalies.mockResolvedValue({ anomalies: [] });
  getOperationalInsight.mockResolvedValue({
    weekStart: '2025-01-06',
    weekEnd: '2025-01-12',
    teamAverage: 0,
    technicians: [],
  });
});

describe('Dashboard', () => {
  // ── Loading state ──────────────────────────────────────────────────────────

  it('shows loading state while fetching', () => {
    // Never resolves during this test
    getDashboard.mockReturnValue(new Promise(() => {}));
    render(<Dashboard />);
    expect(screen.getByText(/loading dashboard/i)).toBeInTheDocument();
  });

  // ── Error state ────────────────────────────────────────────────────────────

  it('shows error message when fetch fails', async () => {
    getDashboard.mockRejectedValue(new Error('Network error'));
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('shows fallback error message when error has no message', async () => {
    getDashboard.mockRejectedValue({});
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText(/failed to load dashboard data/i)).toBeInTheDocument();
    });
  });

  it('does not show loading state after fetch completes', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.queryByText(/loading dashboard/i)).not.toBeInTheDocument();
    });
  });

  // ── Summary cards ──────────────────────────────────────────────────────────

  it('renders all 4 summary card labels', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('Total Orders')).toBeInTheDocument();
      expect(screen.getByText('Pending Orders')).toBeInTheDocument();
      expect(screen.getByText('In Progress Orders')).toBeInTheDocument();
      expect(screen.getByText('Completed Orders')).toBeInTheDocument();
    });
  });

  it('renders correct count for Total Orders', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('42')).toBeInTheDocument();
    });
  });

  it('renders correct count for Pending Orders', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('10')).toBeInTheDocument();
    });
  });

  it('renders correct count for In Progress Orders', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });

  it('renders correct count for Completed Orders', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('27')).toBeInTheDocument();
    });
  });

  // ── Recent orders table ────────────────────────────────────────────────────

  it('renders the RecentOrdersTable with recent orders', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('ORDER0001')).toBeInTheDocument();
      expect(screen.getByText('ORDER0002')).toBeInTheDocument();
    });
  });

  it('renders the Recent Orders section title', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText('Recent Orders')).toBeInTheDocument();
    });
  });

  it('renders empty state in table when recentOrders is empty', async () => {
    getDashboard.mockResolvedValue({ ...mockDashboardData, recentOrders: [] });
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText(/no recent orders/i)).toBeInTheDocument();
    });
  });

  // ── API call ───────────────────────────────────────────────────────────────

  it('calls getDashboard once on mount', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(getDashboard).toHaveBeenCalledTimes(1);
    });
  });

  // ── Page title ─────────────────────────────────────────────────────────────

  it('renders the Dashboard page title', async () => {
    getDashboard.mockResolvedValue(mockDashboardData);
    render(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /dashboard/i, level: 1 })).toBeInTheDocument();
    });
  });
});
