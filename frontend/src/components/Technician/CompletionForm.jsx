import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { completeJob } from '../../services/api';
import './CompletionForm.css';

/**
 * CompletionForm — service completion sub-form rendered inside TechnicianJobDetail
 * when a job is in "In Progress" status.
 *
 * Props:
 *   jobId       {number|string} — the order id
 *   quotedPrice {number}        — the quoted price used to compute Final Amount
 *   onSuccess   {function}      — optional callback after successful submission
 */
function CompletionForm({ jobId, quotedPrice, onSuccess }) {
  const navigate = useNavigate();

  // ── Form state ──────────────────────────────────────────────────────────────

  const [workDone, setWorkDone] = useState('');
  const [extraCharges, setExtraCharges] = useState(0);
  const [remarks, setRemarks] = useState('');
  const [workDoneError, setWorkDoneError] = useState('');
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // ── Derived ─────────────────────────────────────────────────────────────────

  const finalAmount = (Number(quotedPrice) || 0) + (Number(extraCharges) || 0);

  // ── Handlers ─────────────────────────────────────────────────────────────────

  function handleWorkDoneChange(e) {
    setWorkDone(e.target.value);
    // Clear inline error as the user types
    if (workDoneError) {
      setWorkDoneError('');
    }
  }

  function handleExtraChargesChange(e) {
    const raw = e.target.value;
    // Allow empty string while typing; treat as 0 for computation
    setExtraCharges(raw === '' ? '' : raw);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setApiError('');

    // Validate Work Done
    if (!workDone || workDone.trim() === '') {
      setWorkDoneError('Work Done is required');
      return;
    }

    const technicianName = localStorage.getItem('technicianName');

    const payload = {
      technicianName,
      workDone: workDone.trim(),
      extraCharges: Number(extraCharges) || 0,
      remarks: remarks.trim(),
    };

    setSubmitting(true);

    try {
      await completeJob(jobId, payload);
      if (onSuccess) onSuccess();
      navigate('/technician');
    } catch (err) {
      setApiError(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="completion-form__container">
      <h2 className="completion-form__title">Complete Job</h2>

      {apiError && (
        <div className="completion-form__api-error" role="alert">
          {apiError}
        </div>
      )}

      <form className="completion-form" onSubmit={handleSubmit} noValidate>
        {/* ── Work Done ── */}
        <div className={`completion-form__field${workDoneError ? ' completion-form__field--error' : ''}`}>
          <label className="completion-form__label" htmlFor="workDone">
            Work Done <span className="completion-form__required">*</span>
          </label>
          <textarea
            id="workDone"
            name="workDone"
            className={`completion-form__textarea${workDoneError ? ' completion-form__input--invalid' : ''}`}
            value={workDone}
            onChange={handleWorkDoneChange}
            placeholder="Describe the work performed…"
            rows={4}
            aria-required="true"
            aria-invalid={Boolean(workDoneError)}
            aria-describedby={workDoneError ? 'workDone-error' : undefined}
          />
          {workDoneError && (
            <span id="workDone-error" className="completion-form__error-msg" role="alert">
              {workDoneError}
            </span>
          )}
        </div>

        {/* ── Extra Charges ── */}
        <div className="completion-form__field">
          <label className="completion-form__label" htmlFor="extraCharges">
            Extra Charges (RM)
          </label>
          <input
            id="extraCharges"
            name="extraCharges"
            className="completion-form__input"
            type="number"
            min="0"
            step="0.01"
            value={extraCharges}
            onChange={handleExtraChargesChange}
            placeholder="0.00"
          />
        </div>

        {/* ── Final Amount (read-only, computed) ── */}
        <div className="completion-form__field">
          <label className="completion-form__label" htmlFor="finalAmount">
            Final Amount (RM)
          </label>
          <input
            id="finalAmount"
            className="completion-form__input completion-form__input--readonly"
            type="text"
            value={`RM ${finalAmount.toFixed(2)}`}
            readOnly
            aria-readonly="true"
            aria-label={`Final amount: RM ${finalAmount.toFixed(2)}`}
          />
          <span className="completion-form__hint">
            Quoted Price (RM {(Number(quotedPrice) || 0).toFixed(2)}) + Extra Charges
          </span>
        </div>

        {/* ── Remarks ── */}
        <div className="completion-form__field">
          <label className="completion-form__label" htmlFor="remarks">
            Remarks
          </label>
          <textarea
            id="remarks"
            name="remarks"
            className="completion-form__textarea"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Any additional notes or observations…"
            rows={3}
          />
        </div>

        {/* ── Submit ── */}
        <div className="completion-form__actions">
          <button
            type="submit"
            className="completion-form__submit-btn"
            disabled={submitting}
          >
            {submitting ? 'Submitting…' : 'Submit Completion'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CompletionForm;
