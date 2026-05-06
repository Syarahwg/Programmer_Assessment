import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OrderForm from './OrderForm';

// ── Mock API ──────────────────────────────────────────────────────────────────

vi.mock('../../services/api', () => ({
  createOrder: vi.fn(),
  updateOrder: vi.fn(),
}));

import { createOrder, updateOrder } from '../../services/api';

// ── Sample data ───────────────────────────────────────────────────────────────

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
};

beforeEach(() => {
  vi.clearAllMocks();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fillCreateForm(user, overrides = {}) {
  const fields = {
    customerName: 'Test Customer',
    phone: '0111234567',
    address: '123 Test Street',
    problemDescription: 'AC not working',
    quotedPrice: '200',
    ...overrides,
  };

  if (fields.customerName !== undefined) {
    await user.clear(screen.getByLabelText(/customer name/i));
    await user.type(screen.getByLabelText(/customer name/i), fields.customerName);
  }
  if (fields.phone !== undefined) {
    await user.clear(screen.getByLabelText(/phone/i));
    await user.type(screen.getByLabelText(/phone/i), fields.phone);
  }
  if (fields.address !== undefined) {
    await user.clear(screen.getByLabelText(/address/i));
    await user.type(screen.getByLabelText(/address/i), fields.address);
  }
  if (fields.problemDescription !== undefined) {
    await user.clear(screen.getByLabelText(/problem description/i));
    await user.type(screen.getByLabelText(/problem description/i), fields.problemDescription);
  }
  if (fields.quotedPrice !== undefined) {
    await user.clear(screen.getByLabelText(/quoted price/i));
    await user.type(screen.getByLabelText(/quoted price/i), fields.quotedPrice);
  }
}

// =============================================================================
// CREATE MODE
// =============================================================================

describe('OrderForm — create mode', () => {
  // ── Rendering ───────────────────────────────────────────────────────────────

  it('renders the "New Service Order" heading', () => {
    render(<OrderForm />);
    expect(screen.getByText('New Service Order')).toBeInTheDocument();
  });

  it('shows Order No field as read-only with "Auto-generated" value', () => {
    render(<OrderForm />);
    const orderNoInput = screen.getByLabelText(/order no/i);
    expect(orderNoInput).toHaveValue('Auto-generated');
    expect(orderNoInput).toHaveAttribute('readonly');
  });

  it('renders all required fields', () => {
    render(<OrderForm />);
    expect(screen.getByLabelText(/customer name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/problem description/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/service type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quoted price/i)).toBeInTheDocument();
  });

  it('renders Assigned Technician dropdown', () => {
    render(<OrderForm />);
    expect(screen.getByLabelText(/assigned technician/i)).toBeInTheDocument();
  });

  it('renders Admin Notes textarea', () => {
    render(<OrderForm />);
    expect(screen.getByLabelText(/admin notes/i)).toBeInTheDocument();
  });

  it('renders the Create Order submit button', () => {
    render(<OrderForm />);
    expect(screen.getByRole('button', { name: /create order/i })).toBeInTheDocument();
  });

  it('does not render Status field in create mode', () => {
    render(<OrderForm />);
    expect(screen.queryByLabelText(/^status$/i)).not.toBeInTheDocument();
  });

  // ── Service Type dropdown options ────────────────────────────────────────────

  it('Service Type dropdown contains all valid options', () => {
    render(<OrderForm />);
    const select = screen.getByLabelText(/service type/i);
    const options = within(select).getAllByRole('option');
    const optionValues = options.map((o) => o.value).filter(Boolean);
    expect(optionValues).toEqual(
      expect.arrayContaining(['Installation', 'Servicing', 'Repair', 'Gas Refill', 'Cleaning'])
    );
  });

  // ── Technician dropdown options ──────────────────────────────────────────────

  it('Assigned Technician dropdown contains all valid technicians', () => {
    render(<OrderForm />);
    const select = screen.getByLabelText(/assigned technician/i);
    const options = within(select).getAllByRole('option');
    const optionValues = options.map((o) => o.value).filter(Boolean);
    expect(optionValues).toEqual(expect.arrayContaining(['Ali', 'John', 'Bala', 'Yusoff']));
  });

  // ── Validation ───────────────────────────────────────────────────────────────

  it('shows validation errors when submitting empty form', async () => {
    const user = userEvent.setup();
    render(<OrderForm />);
    await user.click(screen.getByRole('button', { name: /create order/i }));

    expect(screen.getByText(/customer name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/phone is required/i)).toBeInTheDocument();
    expect(screen.getByText(/address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/problem description is required/i)).toBeInTheDocument();
    expect(screen.getByText(/service type is required/i)).toBeInTheDocument();
    expect(screen.getByText(/quoted price is required/i)).toBeInTheDocument();
  });

  it('does not call createOrder when required fields are missing', async () => {
    const user = userEvent.setup();
    render(<OrderForm />);
    await user.click(screen.getByRole('button', { name: /create order/i }));
    expect(createOrder).not.toHaveBeenCalled();
  });

  it('highlights the Customer Name field when it is missing', async () => {
    const user = userEvent.setup();
    render(<OrderForm />);
    await user.click(screen.getByRole('button', { name: /create order/i }));
    const input = screen.getByLabelText(/customer name/i);
    expect(input).toHaveClass('order-form__input--invalid');
  });

  it('clears a field error once the user starts typing', async () => {
    const user = userEvent.setup();
    render(<OrderForm />);
    await user.click(screen.getByRole('button', { name: /create order/i }));
    expect(screen.getByText(/customer name is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/customer name/i), 'A');
    expect(screen.queryByText(/customer name is required/i)).not.toBeInTheDocument();
  });

  // ── Successful submission ────────────────────────────────────────────────────

  it('calls createOrder with correct payload on valid submission', async () => {
    const user = userEvent.setup();
    createOrder.mockResolvedValue({ orderNo: 'ORDER0042', id: 42 });
    render(<OrderForm />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          customerName: 'Test Customer',
          phone: '0111234567',
          address: '123 Test Street',
          problemDescription: 'AC not working',
          serviceType: 'Repair',
          quotedPrice: 200,
        })
      );
    });
  });

  it('shows success message after order is created', async () => {
    const user = userEvent.setup();
    createOrder.mockResolvedValue({ orderNo: 'ORDER0042', id: 42 });
    render(<OrderForm />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(screen.getByText(/ORDER0042 created successfully/i)).toBeInTheDocument();
    });
  });

  it('resets the form after successful creation', async () => {
    const user = userEvent.setup();
    createOrder.mockResolvedValue({ orderNo: 'ORDER0042', id: 42 });
    render(<OrderForm />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(screen.getByText(/ORDER0042 created successfully/i)).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/customer name/i)).toHaveValue('');
    expect(screen.getByLabelText(/phone/i)).toHaveValue('');
  });

  it('calls onSuccess callback with the created order', async () => {
    const user = userEvent.setup();
    const createdOrder = { orderNo: 'ORDER0042', id: 42 };
    createOrder.mockResolvedValue(createdOrder);
    const onSuccess = vi.fn();
    render(<OrderForm onSuccess={onSuccess} />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(createdOrder);
    });
  });

  // ── API error ────────────────────────────────────────────────────────────────

  it('shows API error message when createOrder fails', async () => {
    const user = userEvent.setup();
    createOrder.mockRejectedValue(new Error('Server error'));
    render(<OrderForm />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(screen.getByText('Server error')).toBeInTheDocument();
    });
  });

  it('shows fallback error message when API error has no message', async () => {
    const user = userEvent.setup();
    createOrder.mockRejectedValue({});
    render(<OrderForm />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(screen.getByText(/unexpected error/i)).toBeInTheDocument();
    });
  });

  // ── Technician optional ──────────────────────────────────────────────────────

  it('allows submitting without selecting a technician', async () => {
    const user = userEvent.setup();
    createOrder.mockResolvedValue({ orderNo: 'ORDER0001', id: 1 });
    render(<OrderForm />);

    await fillCreateForm(user);
    await user.selectOptions(screen.getByLabelText(/service type/i), 'Repair');
    // Leave technician unselected
    await user.click(screen.getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(createOrder).toHaveBeenCalledWith(
        expect.objectContaining({ assignedTechnician: null })
      );
    });
  });
});

// =============================================================================
// EDIT MODE
// =============================================================================

describe('OrderForm — edit mode', () => {
  // ── Rendering ───────────────────────────────────────────────────────────────

  it('renders the edit heading with order number', () => {
    render(<OrderForm order={sampleOrder} />);
    expect(screen.getByText(/edit order — ORDER0001/i)).toBeInTheDocument();
  });

  it('shows Order No as read-only with the actual order number', () => {
    render(<OrderForm order={sampleOrder} />);
    const orderNoInput = screen.getByLabelText(/order no/i);
    expect(orderNoInput).toHaveValue('ORDER0001');
    expect(orderNoInput).toHaveAttribute('readonly');
  });

  it('pre-populates Customer Name as read-only', () => {
    render(<OrderForm order={sampleOrder} />);
    const input = screen.getByLabelText(/customer name/i);
    expect(input).toHaveValue('Ahmad Bin Ali');
    expect(input).toHaveAttribute('readonly');
  });

  it('pre-populates Phone as read-only', () => {
    render(<OrderForm order={sampleOrder} />);
    const input = screen.getByLabelText(/phone/i);
    expect(input).toHaveValue('0123456789');
    expect(input).toHaveAttribute('readonly');
  });

  it('pre-populates Address as read-only', () => {
    render(<OrderForm order={sampleOrder} />);
    const textarea = screen.getByLabelText(/address/i);
    expect(textarea).toHaveValue('No. 12, Jalan Sejuk, Shah Alam');
    expect(textarea).toHaveAttribute('readonly');
  });

  it('pre-populates Problem Description as read-only', () => {
    render(<OrderForm order={sampleOrder} />);
    const textarea = screen.getByLabelText(/problem description/i);
    expect(textarea).toHaveValue('Unit not cooling');
    expect(textarea).toHaveAttribute('readonly');
  });

  it('pre-populates Service Type as read-only', () => {
    render(<OrderForm order={sampleOrder} />);
    const input = screen.getByLabelText(/service type/i);
    expect(input).toHaveValue('Repair');
    expect(input).toHaveAttribute('readonly');
  });

  it('pre-populates Quoted Price as read-only', () => {
    render(<OrderForm order={sampleOrder} />);
    const input = screen.getByLabelText(/quoted price/i);
    expect(input).toHaveValue('RM 150.00');
    expect(input).toHaveAttribute('readonly');
  });

  it('pre-populates Assigned Technician as editable dropdown', () => {
    render(<OrderForm order={sampleOrder} />);
    const select = screen.getByLabelText(/assigned technician/i);
    expect(select).toHaveValue('Ali');
    expect(select).not.toHaveAttribute('readonly');
  });

  it('pre-populates Admin Notes as editable textarea', () => {
    render(<OrderForm order={sampleOrder} />);
    const textarea = screen.getByLabelText(/admin notes/i);
    expect(textarea).toHaveValue('Check compressor');
    expect(textarea).not.toHaveAttribute('readonly');
  });

  it('renders the Status dropdown in edit mode', () => {
    render(<OrderForm order={sampleOrder} />);
    expect(screen.getByLabelText(/^status$/i)).toBeInTheDocument();
  });

  it('renders the Save Changes submit button', () => {
    render(<OrderForm order={sampleOrder} />);
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });

  // ── Status transitions ───────────────────────────────────────────────────────

  it('Status dropdown shows current status and only the valid next status', () => {
    // sampleOrder.status = 'Assigned' → next is 'In Progress'
    render(<OrderForm order={sampleOrder} />);
    const select = screen.getByLabelText(/^status$/i);
    const options = within(select).getAllByRole('option');
    const optionValues = options.map((o) => o.value);
    expect(optionValues).toContain('Assigned');
    expect(optionValues).toContain('In Progress');
    // Should NOT contain statuses that skip steps
    expect(optionValues).not.toContain('Job Done');
    expect(optionValues).not.toContain('Reviewed');
    expect(optionValues).not.toContain('Closed');
    expect(optionValues).not.toContain('New');
  });

  it('shows hint when order is Closed (no further transitions)', () => {
    render(<OrderForm order={{ ...sampleOrder, status: 'Closed' }} />);
    expect(screen.getByText(/no further status changes/i)).toBeInTheDocument();
  });

  it('Status dropdown for New order shows Assigned as next option', () => {
    render(<OrderForm order={{ ...sampleOrder, status: 'New', assignedTechnician: null }} />);
    const select = screen.getByLabelText(/^status$/i);
    const options = within(select).getAllByRole('option');
    const optionValues = options.map((o) => o.value);
    expect(optionValues).toContain('Assigned');
    expect(optionValues).not.toContain('In Progress');
  });

  // ── Successful save ──────────────────────────────────────────────────────────

  it('calls updateOrder with correct id and payload on save', async () => {
    const user = userEvent.setup();
    updateOrder.mockResolvedValue({ ...sampleOrder, status: 'In Progress' });
    render(<OrderForm order={sampleOrder} />);

    await user.selectOptions(screen.getByLabelText(/^status$/i), 'In Progress');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateOrder).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          status: 'In Progress',
          assignedTechnician: 'Ali',
          adminNotes: 'Check compressor',
        })
      );
    });
  });

  it('shows success message after saving', async () => {
    const user = userEvent.setup();
    updateOrder.mockResolvedValue({ ...sampleOrder, status: 'In Progress' });
    render(<OrderForm order={sampleOrder} />);

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText(/order updated successfully/i)).toBeInTheDocument();
    });
  });

  it('calls onSuccess callback with the updated order', async () => {
    const user = userEvent.setup();
    const updatedOrder = { ...sampleOrder, status: 'In Progress' };
    updateOrder.mockResolvedValue(updatedOrder);
    const onSuccess = vi.fn();
    render(<OrderForm order={sampleOrder} onSuccess={onSuccess} />);

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(updatedOrder);
    });
  });

  // ── API error ────────────────────────────────────────────────────────────────

  it('shows API error message when updateOrder fails', async () => {
    const user = userEvent.setup();
    updateOrder.mockRejectedValue(new Error('Invalid status transition'));
    render(<OrderForm order={sampleOrder} />);

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid status transition')).toBeInTheDocument();
    });
  });

  // ── Technician change ────────────────────────────────────────────────────────

  it('allows changing the assigned technician', async () => {
    const user = userEvent.setup();
    updateOrder.mockResolvedValue({ ...sampleOrder, assignedTechnician: 'John' });
    render(<OrderForm order={sampleOrder} />);

    await user.selectOptions(screen.getByLabelText(/assigned technician/i), 'John');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateOrder).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ assignedTechnician: 'John' })
      );
    });
  });

  it('allows clearing the assigned technician', async () => {
    const user = userEvent.setup();
    updateOrder.mockResolvedValue({ ...sampleOrder, assignedTechnician: null });
    render(<OrderForm order={sampleOrder} />);

    await user.selectOptions(screen.getByLabelText(/assigned technician/i), '');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateOrder).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ assignedTechnician: null })
      );
    });
  });
});
