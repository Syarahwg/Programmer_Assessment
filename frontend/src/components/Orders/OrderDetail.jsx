import { useState, useEffect, useCallback } from 'react';
import { getOrder, updateOrder } from '../../services/api';
import './OrderDetail.css';

const TECHNICIANS = ['Ali', 'John', 'Bala', 'Yusoff'];
const STATUSES = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed'];

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-MY', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DetailRow({ label, value }) {
  return (
    <div className="order-detail__row">
      <span className="order-detail__label">{label}</span>
      <span className="order-detail__value">{value ?? '—'}</span>
    </div>
  );
}

/**
 * OrderDetail — slide-in panel showing all fields of a single order.
 * Admins can switch to edit mode to update assignedTechnician, status, and adminNotes.
 *
 * Props:
 *   orderId  {number|string} — ID of the order to fetch and display
 *   onClose  {function}      — called when the user closes the panel
 *   onSaved  {function}      — optional, called after a successful save
 */
function OrderDetail({ orderId, onClose, onSaved }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [editFields, setEditFields] = useState({ assignedTechnician: '', status: '', adminNotes: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchOrder() {
      try {
        setLoading(true);
        setError(null);
        const result = await getOrder(orderId);
        if (!cancelled) {
          setOrder(result);
          setEditFields({
            assignedTechnician: result.assignedTechnician || '',
            status: result.status || '',
            adminNotes: result.adminNotes || '',
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to load order details');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchOrder();
    return () => { cancelled = true; };
  }, [orderId]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  function handleBackdropClick(e) {
    if (e.target === e.currentTarget) onClose();
  }

  function handleEditClick() {
    setSaveError(null);
    setEditing(true);
  }

  function handleCancelEdit() {
    // Reset fields back to current order values
    setEditFields({
      assignedTechnician: order.assignedTechnician || '',
      status: order.status || '',
      adminNotes: order.adminNotes || '',
    });
    setSaveError(null);
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateOrder(orderId, {
        assignedTechnician: editFields.assignedTechnician || null,
        status: editFields.status,
        adminNotes: editFields.adminNotes || null,
      });
      setOrder(updated);
      setEditing(false);
      if (onSaved) onSaved(updated);
    } catch (err) {
      setSaveError(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="order-detail__backdrop"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Order detail"
    >
      <div className="order-detail__panel">
        <div className="order-detail__panel-header">
          <h2 className="order-detail__panel-title">
            {order ? `Order ${order.orderNo}` : 'Order Detail'}
          </h2>
          <div className="order-detail__header-actions">
            {!loading && !error && order && !editing && (
              <button
                className="order-detail__edit-btn"
                onClick={handleEditClick}
                type="button"
              >
                Edit
              </button>
            )}
            <button
              className="order-detail__close-btn"
              onClick={onClose}
              aria-label="Close order detail"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="order-detail__panel-body">
          {loading && <div className="order-detail__loading">Loading order details…</div>}
          {error && !loading && <div className="order-detail__error">{error}</div>}

          {!loading && !error && order && !editing && (
            <>
              <section className="order-detail__section">
                <h3 className="order-detail__section-title">Order Info</h3>
                <DetailRow label="Order No" value={order.orderNo} />
                <DetailRow label="Status" value={order.status} />
                <DetailRow label="Service Type" value={order.serviceType} />
                <DetailRow label="Quoted Price" value={`RM ${Number(order.quotedPrice).toFixed(2)}`} />
                <DetailRow label="Assigned Technician" value={order.assignedTechnician || '—'} />
                <DetailRow label="Admin Notes" value={order.adminNotes || '—'} />
              </section>
              <section className="order-detail__section">
                <h3 className="order-detail__section-title">Customer Info</h3>
                <DetailRow label="Customer Name" value={order.customerName} />
                <DetailRow label="Phone" value={order.phone} />
                <DetailRow label="Address" value={order.address} />
                <DetailRow label="Problem Description" value={order.problemDescription} />
              </section>
              <section className="order-detail__section">
                <h3 className="order-detail__section-title">Timestamps</h3>
                <DetailRow label="Created Date" value={formatDate(order.createdAt)} />
                <DetailRow label="Updated Date" value={formatDate(order.updatedAt)} />
              </section>
            </>
          )}

          {!loading && !error && order && editing && (
            <div className="order-detail__edit-form">
              {saveError && (
                <div className="order-detail__error" style={{ marginBottom: '16px' }}>
                  {saveError}
                </div>
              )}

              {/* Read-only info */}
              <section className="order-detail__section">
                <h3 className="order-detail__section-title">Order Info</h3>
                <DetailRow label="Order No" value={order.orderNo} />
                <DetailRow label="Service Type" value={order.serviceType} />
                <DetailRow label="Quoted Price" value={`RM ${Number(order.quotedPrice).toFixed(2)}`} />
              </section>

              {/* Editable fields */}
              <section className="order-detail__section">
                <h3 className="order-detail__section-title">Edit Assignment</h3>

                <div className="order-detail__field">
                  <label className="order-detail__field-label" htmlFor="edit-technician">
                    Assigned Technician
                  </label>
                  <select
                    id="edit-technician"
                    className="order-detail__field-input"
                    value={editFields.assignedTechnician}
                    onChange={(e) => setEditFields((f) => ({ ...f, assignedTechnician: e.target.value }))}
                  >
                    <option value="">— Unassigned —</option>
                    {TECHNICIANS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="order-detail__field">
                  <label className="order-detail__field-label" htmlFor="edit-status">
                    Status
                  </label>
                  <select
                    id="edit-status"
                    className="order-detail__field-input"
                    value={editFields.status}
                    onChange={(e) => setEditFields((f) => ({ ...f, status: e.target.value }))}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="order-detail__field">
                  <label className="order-detail__field-label" htmlFor="edit-notes">
                    Admin Notes
                  </label>
                  <textarea
                    id="edit-notes"
                    className="order-detail__field-input order-detail__field-textarea"
                    value={editFields.adminNotes}
                    onChange={(e) => setEditFields((f) => ({ ...f, adminNotes: e.target.value }))}
                    rows={3}
                    placeholder="Optional notes…"
                  />
                </div>
              </section>

              <section className="order-detail__section">
                <h3 className="order-detail__section-title">Customer Info</h3>
                <DetailRow label="Customer Name" value={order.customerName} />
                <DetailRow label="Phone" value={order.phone} />
                <DetailRow label="Address" value={order.address} />
                <DetailRow label="Problem Description" value={order.problemDescription} />
              </section>

              <div className="order-detail__edit-actions">
                <button
                  className="order-detail__save-btn"
                  onClick={handleSave}
                  disabled={saving}
                  type="button"
                >
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
                <button
                  className="order-detail__cancel-btn"
                  onClick={handleCancelEdit}
                  disabled={saving}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default OrderDetail;
