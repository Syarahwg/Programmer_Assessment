import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getTechnicianJob, startJob } from '../../services/api';
import CompletionForm from './CompletionForm';
import './TechnicianJobDetail.css';

/**
 * Format a date string for display.
 */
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

/**
 * DetailRow — a single read-only label/value pair.
 */
function DetailRow({ label, value }) {
  return (
    <div className="tech-job-detail__row">
      <span className="tech-job-detail__label">{label}</span>
      <span className="tech-job-detail__value">{value ?? '—'}</span>
    </div>
  );
}

/**
 * TechnicianJobDetail — full detail view for a single job.
 *
 * Reads the job id from the URL via useParams().
 * Conditionally renders:
 *   - "Start Job" button when status is Assigned
 *   - <CompletionForm> when status is In Progress
 *   - Read-only completion data when status is Job Done, Reviewed, or Closed
 */
function TechnicianJobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  // ── Fetch job detail ────────────────────────────────────────────────────────

  const fetchJob = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await getTechnicianJob(id);
      setJob(result);
    } catch (err) {
      setError(err.message || 'Failed to load job details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchJob();
  }, [fetchJob]);

  // ── Start Job handler ───────────────────────────────────────────────────────

  async function handleStartJob() {
    setStartError('');
    setStarting(true);
    try {
      const technicianName = localStorage.getItem('technicianName');
      await startJob(id, technicianName);
      // Refresh the detail view to show In Progress status + CompletionForm
      await fetchJob();
    } catch (err) {
      setStartError(err.message || 'Failed to start job. Please try again.');
    } finally {
      setStarting(false);
    }
  }

  // ── Render helpers ──────────────────────────────────────────────────────────

  const READONLY_DONE_STATUSES = ['Job Done', 'Reviewed', 'Closed'];

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="tech-job-detail">
      {/* Back navigation */}
      <div className="tech-job-detail__nav">
        <button
          className="tech-job-detail__back-btn"
          onClick={() => navigate('/technician')}
          aria-label="Back to job list"
        >
          ← Back to Jobs
        </button>
      </div>

      {loading && (
        <div className="tech-job-detail__loading">Loading job details…</div>
      )}

      {error && !loading && (
        <div className="tech-job-detail__error" role="alert">{error}</div>
      )}

      {!loading && !error && job && (
        <>
          {/* ── Job Info ── */}
          <div className="tech-job-detail__card">
            <div className="tech-job-detail__card-header">
              <h1 className="tech-job-detail__title">Job {job.orderNo}</h1>
              <span
                className={`status-badge status-badge--${job.status
                  .toLowerCase()
                  .replace(/\s+/g, '-')}`}
              >
                {job.status}
              </span>
            </div>

            <section className="tech-job-detail__section">
              <h2 className="tech-job-detail__section-title">Job Details</h2>
              <DetailRow label="Order No" value={job.orderNo} />
              <DetailRow label="Customer Name" value={job.customerName} />
              <DetailRow label="Address" value={job.address} />
              <DetailRow label="Service Type" value={job.serviceType} />
              <DetailRow
                label="Quoted Price"
                value={`RM ${Number(job.quotedPrice).toFixed(2)}`}
              />
              <DetailRow label="Problem Description" value={job.problemDescription} />
              <DetailRow label="Status" value={job.status} />
            </section>
          </div>

          {/* ── Start Job button (Assigned status only) ── */}
          {job.status === 'Assigned' && (
            <div className="tech-job-detail__actions">
              {startError && (
                <div className="tech-job-detail__start-error" role="alert">
                  {startError}
                </div>
              )}
              <button
                className="tech-job-detail__start-btn"
                onClick={handleStartJob}
                disabled={starting}
                aria-label="Start this job"
              >
                {starting ? 'Starting…' : 'Start Job'}
              </button>
            </div>
          )}

          {/* ── Completion Form (In Progress status only) ── */}
          {job.status === 'In Progress' && (
            <CompletionForm
              jobId={job.id}
              quotedPrice={job.quotedPrice}
            />
          )}

          {/* ── Read-only completion data (Job Done / Reviewed / Closed) ── */}
          {READONLY_DONE_STATUSES.includes(job.status) && job.completion && (
            <div className="tech-job-detail__card tech-job-detail__completion-card">
              <section className="tech-job-detail__section">
                <h2 className="tech-job-detail__section-title">Completion Record</h2>
                <DetailRow label="Work Done" value={job.completion.workDone} />
                <DetailRow
                  label="Extra Charges"
                  value={`RM ${Number(job.completion.extraCharges).toFixed(2)}`}
                />
                <DetailRow
                  label="Final Amount"
                  value={`RM ${Number(job.completion.finalAmount).toFixed(2)}`}
                />
                <DetailRow label="Remarks" value={job.completion.remarks || '—'} />
                <DetailRow label="Technician" value={job.completion.technicianName} />
                <DetailRow label="Completed At" value={formatDate(job.completion.completedAt)} />
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default TechnicianJobDetail;
