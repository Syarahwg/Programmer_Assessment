import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import WorkflowSupervisor from './WorkflowSupervisor';

// Mock the api service module
vi.mock('../../services/api', () => ({
  getSupervisorAnomalies: vi.fn(),
}));

import { getSupervisorAnomalies } from '../../services/api';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('WorkflowSupervisor', () => {
  it('renders anomaly list with correct fields from mock data', async () => {
    getSupervisorAnomalies.mockResolvedValue({
      anomalies: [
        {
          orderNo: 'ORDER1234',
          technicianName: 'Ali',
          type: 'price_anomaly',
          description: 'Final amount RM350 exceeds quoted price RM200 by 75%',
        },
        {
          orderNo: 'ORDER1237',
          technicianName: 'Bala',
          type: 'missing_documentation',
          description: 'Job marked done but no photos uploaded',
        },
      ],
    });

    render(<WorkflowSupervisor />);

    await waitFor(() => {
      // First anomaly
      expect(screen.getByText('ORDER1234')).toBeInTheDocument();
      expect(screen.getByText('Ali')).toBeInTheDocument();
      expect(screen.getByText('Price Anomaly')).toBeInTheDocument();
      expect(
        screen.getByText('Final amount RM350 exceeds quoted price RM200 by 75%')
      ).toBeInTheDocument();

      // Second anomaly
      expect(screen.getByText('ORDER1237')).toBeInTheDocument();
      expect(screen.getByText('Bala')).toBeInTheDocument();
      expect(screen.getByText('Missing Documentation')).toBeInTheDocument();
      expect(
        screen.getByText('Job marked done but no photos uploaded')
      ).toBeInTheDocument();
    });
  });

  it('renders "No anomalies detected" when anomalies array is empty', async () => {
    getSupervisorAnomalies.mockResolvedValue({ anomalies: [] });

    render(<WorkflowSupervisor />);

    await waitFor(() => {
      expect(screen.getByText('No anomalies detected')).toBeInTheDocument();
    });
  });

  it('renders loading state initially', () => {
    // Never resolves during this test
    getSupervisorAnomalies.mockReturnValue(new Promise(() => {}));

    render(<WorkflowSupervisor />);

    expect(screen.getByText(/loading anomalies/i)).toBeInTheDocument();
  });

  it('renders error message when API call fails', async () => {
    getSupervisorAnomalies.mockRejectedValue(new Error('Network error'));

    render(<WorkflowSupervisor />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });
});
