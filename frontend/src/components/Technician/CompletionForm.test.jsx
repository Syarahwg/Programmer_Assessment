import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CompletionForm from './CompletionForm';

// Mock the api service module
vi.mock('../../services/api', () => ({
  completeJob: vi.fn(),
}));

import { completeJob } from '../../services/api';

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderForm(props = {}) {
  const defaults = { jobId: 1, quotedPrice: 150 };
  return render(
    <MemoryRouter>
      <CompletionForm {...defaults} {...props} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('technicianName', 'Ali');
  mockNavigate.mockReset();
});

describe('CompletionForm', () => {
  // ── Rendering ──────────────────────────────────────────────────────────────

  it('renders all form fields', () => {
    renderForm();
    expect(screen.getByLabelText(/work done/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/extra charges/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/final amount/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/remarks/i)).toBeInTheDocument();
  });

  it('renders the submit button', () => {
    renderForm();
    expect(screen.getByRole('button', { name: /submit completion/i })).toBeInTheDocument();
  });

  it('shows the form title', () => {
    renderForm();
    expect(screen.getByRole('heading', { name: /complete job/i })).toBeInTheDocument();
  });

  // ── Final Amount real-time calculation ─────────────────────────────────────

  it('displays initial Final Amount as quotedPrice + 0 extra charges', () => {
    renderForm({ quotedPrice: 150 });
    expect(screen.getByLabelText(/final amount/i)).toHaveValue('RM 150.00');
  });

  it('updates Final Amount in real time when Extra Charges changes', async () => {
    renderForm({ quotedPrice: 150 });

    const extraChargesInput = screen.getByLabelText(/extra charges/i);
    await userEvent.clear(extraChargesInput);
    await userEvent.type(extraChargesInput, '30');

    expect(screen.getByLabelText(/final amount/i)).toHaveValue('RM 180.00');
  });

  it('handles decimal extra charges correctly', async () => {
    renderForm({ quotedPrice: 100 });

    const extraChargesInput = screen.getByLabelText(/extra charges/i);
    await userEvent.clear(extraChargesInput);
    await userEvent.type(extraChargesInput, '25.50');

    expect(screen.getByLabelText(/final amount/i)).toHaveValue('RM 125.50');
  });

  it('shows RM 0.00 extra charges when field is cleared', async () => {
    renderForm({ quotedPrice: 200 });

    const extraChargesInput = screen.getByLabelText(/extra charges/i);
    await userEvent.clear(extraChargesInput);

    expect(screen.getByLabelText(/final amount/i)).toHaveValue('RM 200.00');
  });

  // ── Validation ─────────────────────────────────────────────────────────────

  it('shows validation error when Work Done is empty on submit', async () => {
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/work done is required/i);
    expect(completeJob).not.toHaveBeenCalled();
  });

  it('shows validation error when Work Done is whitespace-only on submit', async () => {
    renderForm();

    await userEvent.type(screen.getByLabelText(/work done/i), '   ');
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/work done is required/i);
    expect(completeJob).not.toHaveBeenCalled();
  });

  it('clears the Work Done validation error when user starts typing', async () => {
    renderForm();

    // Trigger the error
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Start typing — error should clear
    await userEvent.type(screen.getByLabelText(/work done/i), 'R');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  // ── Successful submission ──────────────────────────────────────────────────

  it('calls completeJob with correct payload on valid submit', async () => {
    completeJob.mockResolvedValue({ success: true });
    renderForm({ jobId: 42, quotedPrice: 150 });

    await userEvent.type(screen.getByLabelText(/work done/i), 'Replaced capacitor');
    await userEvent.clear(screen.getByLabelText(/extra charges/i));
    await userEvent.type(screen.getByLabelText(/extra charges/i), '30');
    await userEvent.type(screen.getByLabelText(/remarks/i), 'Service annually');

    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    await waitFor(() => {
      expect(completeJob).toHaveBeenCalledWith(42, {
        technicianName: 'Ali',
        workDone: 'Replaced capacitor',
        extraCharges: 30,
        remarks: 'Service annually',
      });
    });
  });

  it('navigates to /technician on successful submission', async () => {
    completeJob.mockResolvedValue({ success: true });
    renderForm();

    await userEvent.type(screen.getByLabelText(/work done/i), 'Fixed the unit');
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/technician');
    });
  });

  it('calls onSuccess callback after successful submission', async () => {
    completeJob.mockResolvedValue({ success: true });
    const onSuccess = vi.fn();
    renderForm({ onSuccess });

    await userEvent.type(screen.getByLabelText(/work done/i), 'Fixed the unit');
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('reads technicianName from localStorage', async () => {
    localStorage.setItem('technicianName', 'Bala');
    completeJob.mockResolvedValue({ success: true });
    renderForm();

    await userEvent.type(screen.getByLabelText(/work done/i), 'Cleaned filters');
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    await waitFor(() => {
      expect(completeJob).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ technicianName: 'Bala' })
      );
    });
  });

  // ── API error handling ─────────────────────────────────────────────────────

  it('shows API error banner when completeJob rejects', async () => {
    completeJob.mockRejectedValue(new Error('Server error'));
    renderForm();

    await userEvent.type(screen.getByLabelText(/work done/i), 'Fixed the unit');
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Server error');
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('disables submit button while submitting', async () => {
    // Never resolves — keeps the form in submitting state
    completeJob.mockReturnValue(new Promise(() => {}));
    renderForm();

    await userEvent.type(screen.getByLabelText(/work done/i), 'Fixed the unit');
    await userEvent.click(screen.getByRole('button', { name: /submit completion/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /submitting/i })).toBeDisabled();
    });
  });

  // ── Final Amount is read-only ──────────────────────────────────────────────

  it('Final Amount field is read-only', () => {
    renderForm();
    expect(screen.getByLabelText(/final amount/i)).toHaveAttribute('readonly');
  });
});
