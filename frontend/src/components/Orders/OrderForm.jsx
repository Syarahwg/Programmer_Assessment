import { useState, useEffect, useCallback } from 'react';
import { createOrder, updateOrder } from '../../services/api';
import './OrderForm.css';

const SERVICE_TYPES = ['Installation', 'Servicing', 'Repair', 'Gas Refill', 'Cleaning'];
const TECHNICIANS = ['Ali', 'John', 'Bala', 'Yusoff'];

const REQUIRED_FIELDS = [
  'customerName',
  'phone',
  'address',
  'problemDescription',
  'serviceType',
  'quotedPrice',
];

const FIELD_LABELS = {
  customerName: 'Customer Name',
  phone: 'Phone',
  address: 'Address',
  problemDescription: 'Problem Description',
  serviceType: 'Service Type',
  quotedPrice: 'Quoted Price',
};

/**
 * Status transition map — only the immediate next status is valid.
 */
const VALID_TRANSITIONS = {
  New: ['Assigned'],
  Assigned: ['In Progress'],
  'In Progress': ['Job Done'],
  'Job Done': ['Reviewed'],
  Reviewed: ['Closed'],
  Closed: [],
};

/**
 * OrderForm — create or edit a service order.
 *
 * Props:
 *   order     {Object|undefined} — if provided, renders in edit mode pre-populated with this order
 *   onSuccess {function|undefined} — called with the created/updated order on success
 */
function OrderForm({ order, onSuccess }) {
  const isEditMode = Boolean(order);

  // ── Form state ──────────────────────────────────────────────────────────────

  const [formData, setFormData] = useState(() => buildInitialState(order));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null); // replaces successMessage
  const [apiError, setApiError] = useState('');

  // Re-populate when the order prop changes (e.g. parent re-renders with new data)
  useEffect(() => {
    setFormData(buildInitialState(order));
    setErrors({});
    setCreatedOrder(null);
    setApiError('');
  }, [order]);

  // ── Helpers ─────────────────────────────────────────────────────────────────

  function buildInitialState(ord) {
    if (ord) {
      return {
        customerName: ord.customerName ?? '',
        phone: ord.phone ?? '',
        address: ord.address ?? '',
        problemDescription: ord.problemDescription ?? '',
        serviceType: ord.serviceType ?? '',
        quotedPrice: ord.quotedPrice != null ? String(ord.quotedPrice) : '',
        assignedTechnician: ord.assignedTechnician ?? '',
        adminNotes: ord.adminNotes ?? '',
        status: ord.status ?? '',
      };
    }
    return {
      customerName: '',
      phone: '',
      address: '',
      problemDescription: '',
      serviceType: '',
      quotedPrice: '',
      assignedTechnician: '',
      adminNotes: '',
      status: '',
    };
  }

  function getNextStatuses(currentStatus) {
    return VALID_TRANSITIONS[currentStatus] ?? [];
  }

  // ── Validation ───────────────────────────────────────────────────────────────

  function validate() {
    const newErrors = {};

    if (!isEditMode) {
      // Create mode: validate all required fields
      for (const field of REQUIRED_FIELDS) {
        const value = formData[field];
        if (!value || String(value).trim() === '') {
          newErrors[field] = `${FIELD_LABELS[field]} is required`;
        }
      }
      // Quoted price must be a positive number
      if (formData.quotedPrice && isNaN(Number(formData.quotedPrice))) {
        newErrors.quotedPrice = 'Quoted Price must be a valid number';
      }
    } else {
      // Edit mode: only validate editable fields
      // Status must be a valid next status if changed
      if (formData.status && formData.status !== order.status) {
        const allowed = getNextStatuses(order.status);
        if (!allowed.includes(formData.status)) {
          newErrors.status = `Invalid status transition from ${order.status}`;
        }
      }
    }

    return newErrors;
  }

  // ── Handlers ─────────────────────────────────────────────────────────────────

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear the error for this field as the user types
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setCreatedOrder(null);
    setApiError('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);

    try {
      if (isEditMode) {
        // Only send editable fields
        const updates = {
          assignedTechnician: formData.assignedTechnician || null,
          adminNotes: formData.adminNotes,
          status: formData.status,
        };
        const updated = await updateOrder(order.id, updates);
        if (onSuccess) onSuccess(updated);
      } else {
        // Create mode — send all fields
        const payload = {
          customerName: formData.customerName.trim(),
          phone: formData.phone.trim(),
          address: formData.address.trim(),
          problemDescription: formData.problemDescription.trim(),
          serviceType: formData.serviceType,
          quotedPrice: Number(formData.quotedPrice),
          assignedTechnician: formData.assignedTechnician || null,
          adminNotes: formData.adminNotes.trim(),
        };
        const created = await createOrder(payload);
        setCreatedOrder(created);
        // Reset form after successful creation
        setFormData(buildInitialState(null));
        setErrors({});
        if (onSuccess) onSuccess(created);
      }
    } catch (err) {
      setApiError(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render helpers ────────────────────────────────────────────────────────────

  const nextStatuses = isEditMode ? getNextStatuses(order.status) : [];

  // Close the success popup
  const handleClosePopup = useCallback(() => setCreatedOrder(null), []);

  useEffect(() => {
    if (!createdOrder) return;
    function onKey(e) { if (e.key === 'Escape') handleClosePopup(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [createdOrder, handleClosePopup]);

  return (
    <div className="order-form__container">
      <h2 className="order-form__title">
        {isEditMode ? `Edit Order — ${order.orderNo}` : 'New Service Order'}
      </h2>

      {/* ── Success popup modal ── */}
      {createdOrder && (
        <div
          className="order-form__popup-backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) handleClosePopup(); }}
          role="dialog"
          aria-modal="true"
          aria-label="Order created"
        >
          <div className="order-form__popup">
            <div className="order-form__popup-header">
              <span className="order-form__popup-icon">✓</span>
              <h3 className="order-form__popup-title">Order Created</h3>
              <button
                className="order-form__popup-close"
                onClick={handleClosePopup}
                aria-label="Close"
              >✕</button>
            </div>
            <div className="order-form__popup-body">
              <div className="order-form__popup-row">
                <span className="order-form__popup-label">Order No</span>
                <span className="order-form__popup-value">{createdOrder.orderNo}</span>
              </div>
              <div className="order-form__popup-row">
                <span className="order-form__popup-label">Customer</span>
                <span className="order-form__popup-value">{createdOrder.customerName}</span>
              </div>
              <div className="order-form__popup-row">
                <span className="order-form__popup-label">Service Type</span>
                <span className="order-form__popup-value">{createdOrder.serviceType}</span>
              </div>
              <div className="order-form__popup-row">
                <span className="order-form__popup-label">Quoted Price</span>
                <span className="order-form__popup-value">RM {Number(createdOrder.quotedPrice).toFixed(2)}</span>
              </div>
              <div className="order-form__popup-row">
                <span className="order-form__popup-label">Technician</span>
                <span className="order-form__popup-value">{createdOrder.assignedTechnician || '—'}</span>
              </div>
              <div className="order-form__popup-row">
                <span className="order-form__popup-label">Status</span>
                <span className="order-form__popup-value">{createdOrder.status}</span>
              </div>
            </div>
            <div className="order-form__popup-actions">
              <button className="order-form__popup-btn order-form__popup-btn--primary" onClick={handleClosePopup}>
                Done
              </button>
              <button className="order-form__popup-btn order-form__popup-btn--secondary" onClick={handleClosePopup}>
                Create Another
              </button>
            </div>
          </div>
        </div>
      )}

      {apiError && (
        <div className="order-form__api-error" role="alert">
          {apiError}
        </div>
      )}

      <form className="order-form" onSubmit={handleSubmit} noValidate>
        {/* ── Order No (always read-only) ── */}
        <div className="order-form__field">
          <label className="order-form__label" htmlFor="orderNo">
            Order No
          </label>
          <input
            id="orderNo"
            className="order-form__input order-form__input--readonly"
            type="text"
            value={isEditMode ? order.orderNo : 'Auto-generated'}
            readOnly
            aria-readonly="true"
          />
        </div>

        {/* ── Customer Name ── */}
        <div className={`order-form__field${errors.customerName ? ' order-form__field--error' : ''}`}>
          <label className="order-form__label" htmlFor="customerName">
            Customer Name <span className="order-form__required">*</span>
          </label>
          {isEditMode ? (
            <input
              id="customerName"
              className="order-form__input order-form__input--readonly"
              type="text"
              value={formData.customerName}
              readOnly
              aria-readonly="true"
            />
          ) : (
            <input
              id="customerName"
              name="customerName"
              className={`order-form__input${errors.customerName ? ' order-form__input--invalid' : ''}`}
              type="text"
              value={formData.customerName}
              onChange={handleChange}
              placeholder="e.g. Ahmad Bin Ali"
              aria-required="true"
              aria-invalid={Boolean(errors.customerName)}
              aria-describedby={errors.customerName ? 'customerName-error' : undefined}
            />
          )}
          {errors.customerName && (
            <span id="customerName-error" className="order-form__error-msg" role="alert">
              {errors.customerName}
            </span>
          )}
        </div>

        {/* ── Phone ── */}
        <div className={`order-form__field${errors.phone ? ' order-form__field--error' : ''}`}>
          <label className="order-form__label" htmlFor="phone">
            Phone <span className="order-form__required">*</span>
          </label>
          {isEditMode ? (
            <input
              id="phone"
              className="order-form__input order-form__input--readonly"
              type="text"
              value={formData.phone}
              readOnly
              aria-readonly="true"
            />
          ) : (
            <input
              id="phone"
              name="phone"
              className={`order-form__input${errors.phone ? ' order-form__input--invalid' : ''}`}
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              placeholder="e.g. 0123456789"
              aria-required="true"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'phone-error' : undefined}
            />
          )}
          {errors.phone && (
            <span id="phone-error" className="order-form__error-msg" role="alert">
              {errors.phone}
            </span>
          )}
        </div>

        {/* ── Address ── */}
        <div className={`order-form__field${errors.address ? ' order-form__field--error' : ''}`}>
          <label className="order-form__label" htmlFor="address">
            Address <span className="order-form__required">*</span>
          </label>
          {isEditMode ? (
            <textarea
              id="address"
              className="order-form__textarea order-form__input--readonly"
              value={formData.address}
              readOnly
              aria-readonly="true"
              rows={2}
            />
          ) : (
            <textarea
              id="address"
              name="address"
              className={`order-form__textarea${errors.address ? ' order-form__input--invalid' : ''}`}
              value={formData.address}
              onChange={handleChange}
              placeholder="e.g. No. 12, Jalan Sejuk, Shah Alam"
              rows={2}
              aria-required="true"
              aria-invalid={Boolean(errors.address)}
              aria-describedby={errors.address ? 'address-error' : undefined}
            />
          )}
          {errors.address && (
            <span id="address-error" className="order-form__error-msg" role="alert">
              {errors.address}
            </span>
          )}
        </div>

        {/* ── Problem Description ── */}
        <div className={`order-form__field${errors.problemDescription ? ' order-form__field--error' : ''}`}>
          <label className="order-form__label" htmlFor="problemDescription">
            Problem Description <span className="order-form__required">*</span>
          </label>
          {isEditMode ? (
            <textarea
              id="problemDescription"
              className="order-form__textarea order-form__input--readonly"
              value={formData.problemDescription}
              readOnly
              aria-readonly="true"
              rows={3}
            />
          ) : (
            <textarea
              id="problemDescription"
              name="problemDescription"
              className={`order-form__textarea${errors.problemDescription ? ' order-form__input--invalid' : ''}`}
              value={formData.problemDescription}
              onChange={handleChange}
              placeholder="Describe the issue…"
              rows={3}
              aria-required="true"
              aria-invalid={Boolean(errors.problemDescription)}
              aria-describedby={errors.problemDescription ? 'problemDescription-error' : undefined}
            />
          )}
          {errors.problemDescription && (
            <span id="problemDescription-error" className="order-form__error-msg" role="alert">
              {errors.problemDescription}
            </span>
          )}
        </div>

        {/* ── Service Type ── */}
        <div className={`order-form__field${errors.serviceType ? ' order-form__field--error' : ''}`}>
          <label className="order-form__label" htmlFor="serviceType">
            Service Type <span className="order-form__required">*</span>
          </label>
          {isEditMode ? (
            <input
              id="serviceType"
              className="order-form__input order-form__input--readonly"
              type="text"
              value={formData.serviceType}
              readOnly
              aria-readonly="true"
            />
          ) : (
            <select
              id="serviceType"
              name="serviceType"
              className={`order-form__select${errors.serviceType ? ' order-form__input--invalid' : ''}`}
              value={formData.serviceType}
              onChange={handleChange}
              aria-required="true"
              aria-invalid={Boolean(errors.serviceType)}
              aria-describedby={errors.serviceType ? 'serviceType-error' : undefined}
            >
              <option value="">— Select service type —</option>
              {SERVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
          {errors.serviceType && (
            <span id="serviceType-error" className="order-form__error-msg" role="alert">
              {errors.serviceType}
            </span>
          )}
        </div>

        {/* ── Quoted Price ── */}
        <div className={`order-form__field${errors.quotedPrice ? ' order-form__field--error' : ''}`}>
          <label className="order-form__label" htmlFor="quotedPrice">
            Quoted Price (RM) <span className="order-form__required">*</span>
          </label>
          {isEditMode ? (
            <input
              id="quotedPrice"
              className="order-form__input order-form__input--readonly"
              type="text"
              value={`RM ${Number(formData.quotedPrice).toFixed(2)}`}
              readOnly
              aria-readonly="true"
            />
          ) : (
            <input
              id="quotedPrice"
              name="quotedPrice"
              className={`order-form__input${errors.quotedPrice ? ' order-form__input--invalid' : ''}`}
              type="number"
              min="0"
              step="0.01"
              value={formData.quotedPrice}
              onChange={handleChange}
              placeholder="e.g. 150.00"
              aria-required="true"
              aria-invalid={Boolean(errors.quotedPrice)}
              aria-describedby={errors.quotedPrice ? 'quotedPrice-error' : undefined}
            />
          )}
          {errors.quotedPrice && (
            <span id="quotedPrice-error" className="order-form__error-msg" role="alert">
              {errors.quotedPrice}
            </span>
          )}
        </div>

        {/* ── Assigned Technician (editable in both modes) ── */}
        <div className="order-form__field">
          <label className="order-form__label" htmlFor="assignedTechnician">
            Assigned Technician
          </label>
          <select
            id="assignedTechnician"
            name="assignedTechnician"
            className="order-form__select"
            value={formData.assignedTechnician}
            onChange={handleChange}
          >
            <option value="">— Unassigned —</option>
            {TECHNICIANS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {/* ── Status (edit mode only, constrained to valid next statuses) ── */}
        {isEditMode && (
          <div className={`order-form__field${errors.status ? ' order-form__field--error' : ''}`}>
            <label className="order-form__label" htmlFor="status">
              Status
            </label>
            <select
              id="status"
              name="status"
              className={`order-form__select${errors.status ? ' order-form__input--invalid' : ''}`}
              value={formData.status}
              onChange={handleChange}
              aria-describedby={errors.status ? 'status-error' : undefined}
            >
              {/* Current status is always shown as the default option */}
              <option value={order.status}>{order.status} (current)</option>
              {nextStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {nextStatuses.length === 0 && (
              <span className="order-form__hint">
                This order is closed — no further status changes are allowed.
              </span>
            )}
            {errors.status && (
              <span id="status-error" className="order-form__error-msg" role="alert">
                {errors.status}
              </span>
            )}
          </div>
        )}

        {/* ── Admin Notes (editable in both modes) ── */}
        <div className="order-form__field">
          <label className="order-form__label" htmlFor="adminNotes">
            Admin Notes
          </label>
          <textarea
            id="adminNotes"
            name="adminNotes"
            className="order-form__textarea"
            value={formData.adminNotes}
            onChange={handleChange}
            placeholder="Internal notes for this order…"
            rows={3}
          />
        </div>

        {/* ── Submit ── */}
        <div className="order-form__actions">
          <button
            type="submit"
            className="order-form__submit-btn"
            disabled={submitting}
          >
            {submitting
              ? isEditMode
                ? 'Saving…'
                : 'Creating…'
              : isEditMode
              ? 'Save Changes'
              : 'Create Order'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default OrderForm;
