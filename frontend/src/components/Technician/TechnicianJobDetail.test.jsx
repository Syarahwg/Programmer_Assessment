import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TechnicianJobDetail from './TechnicianJobDetail';

// ── Mock API service ──────────────────────────────────────────────────────────

vi.mock('../../services/api', () => ({
  getTechnicianJob: vi.fn(),
  startJob: vi.fn(),
}));

import { getTechnicianJob, startJob } from '../../services/api';

// ── Mock CompletionForm to keep tests focused ─────────────────────────────────

vi.mock('./CompletionForm', () => ({
  default: ({ jobId, quotedPrice }) => (
    <div data-testid="completion-form">
      CompletionForm jobId={jobId} quotedPrice={quotedPrice}
    </div>
  ),
}));

// ── Mock useNavigate ──────────────────────────────────────────────────────────

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// ── Sample job fixtures ───────────────────────────────────────────────────────

const baseJob = {
  id: 1,
  orderNo: 'ORDER1001',
  customerName: 'Ahmad Bin Ali',
  address: 'No. 12, Jalan Sejuk, Shah Alam',
  serviceType: 'Repair',
  quotedPrice: 150,
  problemDescription: 'Unit not cooling',
  assignedTechnician: 'Ali',
  status: 'Assigned',
  createdAt: '2025-01-01T10:00:00Z',
  updatedAt: '2025-01-01T11:00:00Z',
  completion: null,
};

const completionData = {
  id: 1,
  workDone: 'Replaced capacitor and recharged gas',
  extraCharges: 30,
  finalAmount: 180,
  remarks: 'Service annually',
  technicianName: 'Ali',
  completedAt: '2025-01-01T14:00:00Z',
};

// ── Render helper ─────────────────────────────────────────────────────────────

/**
 * Renders TechnicianJobDetail inside a MemoryRouter with the job id param set to "1".
 */
function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/technician/jobs/1']}>
      <Routes>
        <Route path="/technician/jobs/:id" element={<TechnicianJobDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('technicianName', 'Ali');
  mockNavigate.mockReset();
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('TechnicianJobDetail', () => {
  // ── Loading / error states ─────────────────────────────────────────────────

  it('shows loading state while fetching', () => {
    getTechnicianJob.mockReturnValue(new Promise(() => {}));
    renderDetail();
    expect(screen.getByText(/loading job details/i)).toBeInTheDocument();
  });

  it('shows error message when fetch fails', async () => {
    getTechnicianJob.mockRejectedValue(new Error('Job not found'));
    renderDetail();
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Job not found');
    });
  });

  // ── Read-only fields (Requirement 3.1) ─────────────────────────────────────

  it('renders all read-only fields for any job', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'Assigned' });
    renderDetail();

    await waitFor(() => {
      // Order No
      expect(screen.getByText('Order No')).toBeInTheDocument();
      expect(screen.getAllByText('ORDER1001').length).toBeGreaterThan(0);

      // Customer Name
      expect(screen.getByText('Customer Name')).toBeInTheDocument();
      expect(screen.getByText('Ahmad Bin Ali')).toBeInTheDocument();

      // Address
      expect(screen.getByText('Address')).toBeInTheDocument();
      expect(screen.getByText('No. 12, Jalan Sejuk, Shah Alam')).toBeInTheDocument();

      // Service Type
      expect(screen.getByText('Service Type')).toBeInTheDocument();
      expect(screen.getByText('Repair')).toBeInTheDocument();

      // Quoted Price
      expect(screen.getByText('Quoted Price')).toBeInTheDocument();
      expect(screen.getByText('RM 150.00')).toBeInTheDocument();

      // Problem Description
      expect(screen.getByText('Problem Description')).toBeInTheDocument();
      expect(screen.getByText('Unit not cooling')).toBeInTheDocument();

      // Status
      expect(screen.getByText('Status')).toBeInTheDocument();
    });
  });

  it('renders the job title with the order number', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /ORDER1001/i, level: 1 })).toBeInTheDocument();
    });
  });

  // ── Start Job button (Requirement 3.3, 4.1) ───────────────────────────────

  it('shows "Start Job" button when status is Assigned', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'Assigned' });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /start this job/i })).toBeInTheDocument();
    });
  });

  it('does NOT show "Start Job" button when status is In Progress', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'In Progress' });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
    });
  });

  it('does NOT show "Start Job" button when status is Job Done', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Job Done',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
    });
  });

  it('does NOT show "Start Job" button when status is Reviewed', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Reviewed',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
    });
  });

  it('does NOT show "Start Job" button when status is Closed', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Closed',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
    });
  });

  // ── CompletionForm (Requirement 3.4) ──────────────────────────────────────

  it('shows CompletionForm when status is In Progress', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'In Progress' });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByTestId('completion-form')).toBeInTheDocument();
    });
  });

  it('does NOT show CompletionForm when status is Assigned', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'Assigned' });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByTestId('completion-form')).not.toBeInTheDocument();
    });
  });

  it('does NOT show CompletionForm when status is Job Done', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Job Done',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByTestId('completion-form')).not.toBeInTheDocument();
    });
  });

  // ── No action buttons for terminal statuses (Requirement 3.5) ─────────────

  it('shows no action buttons when status is Job Done', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Job Done',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
      expect(screen.queryByTestId('completion-form')).not.toBeInTheDocument();
    });
  });

  it('shows no action buttons when status is Reviewed', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Reviewed',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
      expect(screen.queryByTestId('completion-form')).not.toBeInTheDocument();
    });
  });

  it('shows no action buttons when status is Closed', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Closed',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /start this job/i })).not.toBeInTheDocument();
      expect(screen.queryByTestId('completion-form')).not.toBeInTheDocument();
    });
  });

  // ── Read-only completion data (Requirement 3.2) ───────────────────────────

  it('shows existing completion data when status is Job Done', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Job Done',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('Completion Record')).toBeInTheDocument();
      expect(screen.getByText('Replaced capacitor and recharged gas')).toBeInTheDocument();
      expect(screen.getByText('RM 30.00')).toBeInTheDocument();
      expect(screen.getByText('RM 180.00')).toBeInTheDocument();
      expect(screen.getByText('Service annually')).toBeInTheDocument();
    });
  });

  it('shows completion data when status is Reviewed', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Reviewed',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('Completion Record')).toBeInTheDocument();
      expect(screen.getByText('Replaced capacitor and recharged gas')).toBeInTheDocument();
    });
  });

  it('shows completion data when status is Closed', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Closed',
      completion: completionData,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('Completion Record')).toBeInTheDocument();
    });
  });

  it('does NOT show completion section when job has no completion record', async () => {
    getTechnicianJob.mockResolvedValue({
      ...baseJob,
      status: 'Job Done',
      completion: null,
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.queryByText('Completion Record')).not.toBeInTheDocument();
    });
  });

  // ── Start Job action (Requirement 4.1, 4.2) ───────────────────────────────

  it('calls startJob with id and technicianName from localStorage when Start Job is clicked', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'Assigned' });
    startJob.mockResolvedValue({ id: 1, status: 'In Progress' });
    // After start, re-fetch returns In Progress
    getTechnicianJob
      .mockResolvedValueOnce({ ...baseJob, status: 'Assigned' })
      .mockResolvedValueOnce({ ...baseJob, status: 'In Progress' });

    renderDetail();

    await waitFor(() => screen.getByRole('button', { name: /start this job/i }));
    await userEvent.click(screen.getByRole('button', { name: /start this job/i }));

    await waitFor(() => {
      expect(startJob).toHaveBeenCalledWith('1', 'Ali');
    });
  });

  it('refreshes the detail view after Start Job succeeds', async () => {
    getTechnicianJob
      .mockResolvedValueOnce({ ...baseJob, status: 'Assigned' })
      .mockResolvedValueOnce({ ...baseJob, status: 'In Progress' });
    startJob.mockResolvedValue({ id: 1, status: 'In Progress' });

    renderDetail();

    await waitFor(() => screen.getByRole('button', { name: /start this job/i }));
    await userEvent.click(screen.getByRole('button', { name: /start this job/i }));

    // After refresh, CompletionForm should appear
    await waitFor(() => {
      expect(screen.getByTestId('completion-form')).toBeInTheDocument();
    });
  });

  it('shows error banner when startJob fails', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'Assigned' });
    startJob.mockRejectedValue(new Error('Forbidden: job is not assigned to you'));

    renderDetail();

    await waitFor(() => screen.getByRole('button', { name: /start this job/i }));
    await userEvent.click(screen.getByRole('button', { name: /start this job/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Forbidden: job is not assigned to you'
      );
    });
  });

  it('disables Start Job button while starting', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob, status: 'Assigned' });
    // Never resolves — keeps the button in disabled state
    startJob.mockReturnValue(new Promise(() => {}));

    renderDetail();

    await waitFor(() => screen.getByRole('button', { name: /start this job/i }));
    await userEvent.click(screen.getByRole('button', { name: /start this job/i }));

    await waitFor(() => {
      // The button text changes to "Starting…" while the aria-label stays "Start this job"
      // Query by the visible text content to verify the disabled state
      const btn = screen.getByRole('button', { name: /start this job/i });
      expect(btn).toBeDisabled();
      expect(btn).toHaveTextContent(/starting/i);
    });
  });

  // ── Back navigation ────────────────────────────────────────────────────────

  it('navigates back to /technician when Back button is clicked', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob });
    renderDetail();

    await waitFor(() => screen.getByRole('button', { name: /back to job list/i }));
    await userEvent.click(screen.getByRole('button', { name: /back to job list/i }));

    expect(mockNavigate).toHaveBeenCalledWith('/technician');
  });

  // ── API call ───────────────────────────────────────────────────────────────

  it('calls getTechnicianJob with the id from URL params on mount', async () => {
    getTechnicianJob.mockResolvedValue({ ...baseJob });
    renderDetail();
    await waitFor(() => {
      expect(getTechnicianJob).toHaveBeenCalledWith('1');
    });
  });
});
