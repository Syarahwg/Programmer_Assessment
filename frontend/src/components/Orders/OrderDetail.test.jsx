import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OrderDetail from './OrderDetail';

// Mock the api service module
vi.mock('../../services/api', () => ({
  getOrders: vi.fn(),
  getOrder: vi.fn(),
}));

import { getOrder } from '../../services/api';

const sampleOrder = {
  id: 1,
  orderNo: 'ORDER0001',
  customerName: 'Ahmad Bin Ali',
  phone: '0123456789',
  address: 'No. 12, Jalan Sejuk, Shah Alam',
  problemDescription: 'Unit not cooling',
  serviceType: 'Repair',
  quotedPrice: 150.0,
  assignedTechnician: 'Ali',
  adminNotes: 'Check compressor',
  status: 'Assigned',
  createdAt: '2025-01-01T10:00:00Z',
  updatedAt: '2025-01-01T11:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('OrderDetail', () => {
  // ── Loading state ──────────────────────────────────────────────────────────

  it('shows loading state while fetching', () => {
    getOrder.mockReturnValue(new Promise(() => {}));
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    expect(screen.getByText(/loading order details/i)).toBeInTheDocument();
  });

  it('hides loading state after fetch completes', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.queryByText(/loading order details/i)).not.toBeInTheDocument();
    });
  });

  // ── Error state ────────────────────────────────────────────────────────────

  it('shows error message when fetch fails', async () => {
    getOrder.mockRejectedValue(new Error('Order not found'));
    render(<OrderDetail orderId={999} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Order not found')).toBeInTheDocument();
    });
  });

  it('shows fallback error message when error has no message', async () => {
    getOrder.mockRejectedValue({});
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText(/failed to load order details/i)).toBeInTheDocument();
    });
  });

  // ── API call ───────────────────────────────────────────────────────────────

  it('calls getOrder with the provided orderId', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(getOrder).toHaveBeenCalledWith(1);
    });
  });

  it('calls getOrder once on mount', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(getOrder).toHaveBeenCalledTimes(1);
    });
  });

  // ── Dialog structure ───────────────────────────────────────────────────────

  it('renders as a dialog', () => {
    getOrder.mockReturnValue(new Promise(() => {}));
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renders the panel title with order number after loading', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Order ORDER0001')).toBeInTheDocument();
    });
  });

  it('renders a close button', () => {
    getOrder.mockReturnValue(new Promise(() => {}));
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: /close order detail/i })).toBeInTheDocument();
  });

  // ── Order fields displayed ─────────────────────────────────────────────────

  it('displays Order No', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('ORDER0001')).toBeInTheDocument();
    });
  });

  it('displays Customer Name', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Ahmad Bin Ali')).toBeInTheDocument();
    });
  });

  it('displays Phone', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('0123456789')).toBeInTheDocument();
    });
  });

  it('displays Address', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('No. 12, Jalan Sejuk, Shah Alam')).toBeInTheDocument();
    });
  });

  it('displays Problem Description', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Unit not cooling')).toBeInTheDocument();
    });
  });

  it('displays Service Type', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Repair')).toBeInTheDocument();
    });
  });

  it('displays Quoted Price formatted as RM', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('RM 150.00')).toBeInTheDocument();
    });
  });

  it('displays Assigned Technician', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Ali')).toBeInTheDocument();
    });
  });

  it('displays Admin Notes', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Check compressor')).toBeInTheDocument();
    });
  });

  it('displays Status', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Assigned')).toBeInTheDocument();
    });
  });

  it('displays Created Date label', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Created Date')).toBeInTheDocument();
    });
  });

  it('displays Updated Date label', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Updated Date')).toBeInTheDocument();
    });
  });

  it('shows dash for missing assigned technician', async () => {
    getOrder.mockResolvedValue({ ...sampleOrder, assignedTechnician: null });
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Assigned Technician')).toBeInTheDocument();
      // The value cell for technician should show '—'
      const labels = screen.getAllByText('—');
      expect(labels.length).toBeGreaterThan(0);
    });
  });

  it('shows dash for empty admin notes', async () => {
    getOrder.mockResolvedValue({ ...sampleOrder, adminNotes: '' });
    render(<OrderDetail orderId={1} onClose={vi.fn()} />);
    await waitFor(() => {
      const dashes = screen.getAllByText('—');
      expect(dashes.length).toBeGreaterThan(0);
    });
  });

  // ── Close behaviour ────────────────────────────────────────────────────────

  it('calls onClose when the close button is clicked', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    const onClose = vi.fn();
    render(<OrderDetail orderId={1} onClose={onClose} />);

    const closeBtn = screen.getByRole('button', { name: /close order detail/i });
    await userEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when Escape key is pressed', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    const onClose = vi.fn();
    render(<OrderDetail orderId={1} onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when backdrop is clicked', async () => {
    getOrder.mockResolvedValue(sampleOrder);
    const onClose = vi.fn();
    render(<OrderDetail orderId={1} onClose={onClose} />);

    const backdrop = screen.getByRole('dialog');
    // Click directly on the backdrop (not the panel inside it)
    fireEvent.click(backdrop);

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
