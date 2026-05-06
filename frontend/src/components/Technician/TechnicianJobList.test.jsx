import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TechnicianJobList from './TechnicianJobList';

// Mock the api service module
vi.mock('../../services/api', () => ({
  getTechnicianJobs: vi.fn(),
}));

import { getTechnicianJobs } from '../../services/api';

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const sampleJobs = [
  {
    id: 1,
    orderNo: 'ORDER1001',
    customerName: 'Ahmad Bin Ali',
    address: 'No. 12, Jalan Sejuk, Shah Alam',
    serviceType: 'Repair',
    status: 'Assigned',
    createdAt: '2025-01-01T10:00:00Z',
  },
  {
    id: 2,
    orderNo: 'ORDER1002',
    customerName: 'Siti Binti Hassan',
    address: 'No. 5, Jalan Dingin, Petaling Jaya',
    serviceType: 'Servicing',
    status: 'In Progress',
    createdAt: '2025-01-02T09:00:00Z',
  },
];

function renderJobList() {
  return render(
    <MemoryRouter>
      <TechnicianJobList />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('technicianName', 'Ali');
  mockNavigate.mockReset();
});

describe('TechnicianJobList', () => {
  // ── Loading state ──────────────────────────────────────────────────────────

  it('shows loading state while fetching', () => {
    getTechnicianJobs.mockReturnValue(new Promise(() => {}));
    renderJobList();
    expect(screen.getByText(/loading jobs/i)).toBeInTheDocument();
  });

  it('hides loading state after fetch completes', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();
    await waitFor(() => {
      expect(screen.queryByText(/loading jobs/i)).not.toBeInTheDocument();
    });
  });

  // ── Error state ────────────────────────────────────────────────────────────

  it('shows error message when fetch fails', async () => {
    getTechnicianJobs.mockRejectedValue(new Error('Network error'));
    renderJobList();
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  // ── Empty state ────────────────────────────────────────────────────────────

  it('shows empty state message when no jobs are assigned', async () => {
    getTechnicianJobs.mockResolvedValue([]);
    renderJobList();
    await waitFor(() => {
      expect(
        screen.getByText('No jobs currently assigned to you.')
      ).toBeInTheDocument();
    });
  });

  // ── Job fields ─────────────────────────────────────────────────────────────

  it('renders job cards with correct fields', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();
    await waitFor(() => {
      expect(screen.getAllByText('ORDER1001').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Ahmad Bin Ali').length).toBeGreaterThan(0);
      expect(screen.getAllByText('No. 12, Jalan Sejuk, Shah Alam').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Repair').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Assigned').length).toBeGreaterThan(0);
    });
  });

  it('renders all required column headers in the table', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();
    await waitFor(() => {
      expect(screen.getByText('Order No')).toBeInTheDocument();
      expect(screen.getByText('Customer Name')).toBeInTheDocument();
      expect(screen.getByText('Address')).toBeInTheDocument();
      expect(screen.getByText('Service Type')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
    });
  });

  it('renders the page title', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /my jobs/i, level: 1 })).toBeInTheDocument();
    });
  });

  // ── API call ───────────────────────────────────────────────────────────────

  it('calls getTechnicianJobs with technicianName from localStorage on mount', async () => {
    getTechnicianJobs.mockResolvedValue([]);
    renderJobList();
    await waitFor(() => {
      expect(getTechnicianJobs).toHaveBeenCalledWith('Ali');
    });
  });

  // ── Navigation ─────────────────────────────────────────────────────────────

  it('navigates to /technician/jobs/:id when a table row is clicked', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();

    await waitFor(() => screen.getAllByText('ORDER1001'));

    // The table row has role="button"; the card is a <button> — both share the same aria-label.
    // getAllByRole returns both; click the first one (table row).
    const rows = screen.getAllByRole('button', { name: /view details for job ORDER1001/i });
    await userEvent.click(rows[0]);

    expect(mockNavigate).toHaveBeenCalledWith('/technician/jobs/1');
  });

  it('navigates to /technician/jobs/:id when a mobile card is clicked', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();

    await waitFor(() => screen.getAllByRole('button', { name: /view details for job ORDER1002/i }));

    const buttons = screen.getAllByRole('button', { name: /view details for job ORDER1002/i });
    await userEvent.click(buttons[0]);

    expect(mockNavigate).toHaveBeenCalledWith('/technician/jobs/2');
  });

  it('navigates on Enter key press on a table row', async () => {
    getTechnicianJobs.mockResolvedValue(sampleJobs);
    renderJobList();

    await waitFor(() => screen.getAllByText('ORDER1001'));

    // Focus the table row (tr[role="button"]) specifically — it's the first match
    const rows = screen.getAllByRole('button', { name: /view details for job ORDER1001/i });
    rows[0].focus();
    await userEvent.keyboard('{Enter}');

    expect(mockNavigate).toHaveBeenCalledWith('/technician/jobs/1');
  });
});
