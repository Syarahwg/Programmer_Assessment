import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTechnicianJobs } from '../../services/api';
import './TechnicianJobList.css';

function TechnicianJobList() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    const technicianName = localStorage.getItem('technicianName');

    async function fetchJobs() {
      try {
        setLoading(true);
        setError(null);
        const result = await getTechnicianJobs(technicianName);
        if (!cancelled) {
          setJobs(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to load jobs');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchJobs();

    return () => {
      cancelled = true;
    };
  }, []);

  function handleJobClick(jobId) {
    navigate(`/technician/jobs/${jobId}`);
  }

  return (
    <div className="tech-job-list">
      <div className="tech-job-list__header">
        <h1 className="tech-job-list__title">My Jobs</h1>
      </div>

      {loading && (
        <div className="tech-job-list__loading">Loading jobs…</div>
      )}

      {error && !loading && (
        <div className="tech-job-list__error">{error}</div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div className="tech-job-list__empty">No jobs currently assigned to you.</div>
      )}

      {!loading && !error && jobs.length > 0 && (
        <>
          {/* Desktop table (>600px) */}
          <div className="tech-job-list__table-wrapper">
            <table className="tech-job-list__table">
              <thead>
                <tr>
                  <th>Order No</th>
                  <th>Customer Name</th>
                  <th>Address</th>
                  <th>Service Type</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="tech-job-list__row"
                    onClick={() => handleJobClick(job.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleJobClick(job.id);
                      }
                    }}
                    aria-label={`View details for job ${job.orderNo}`}
                  >
                    <td>{job.orderNo}</td>
                    <td>{job.customerName}</td>
                    <td>{job.address}</td>
                    <td>{job.serviceType}</td>
                    <td>
                      <span
                        className={`status-badge status-badge--${job.status
                          .toLowerCase()
                          .replace(/\s+/g, '-')}`}
                      >
                        {job.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards (≤600px) */}
          <ul className="tech-job-list__cards" aria-label="Job list">
            {jobs.map((job) => (
              <li key={job.id} className="tech-job-list__card-item">
                <button
                  className="tech-job-list__card"
                  onClick={() => handleJobClick(job.id)}
                  aria-label={`View details for job ${job.orderNo}`}
                >
                  <div className="tech-job-list__card-row">
                    <span className="tech-job-list__card-order-no">{job.orderNo}</span>
                    <span
                      className={`status-badge status-badge--${job.status
                        .toLowerCase()
                        .replace(/\s+/g, '-')}`}
                    >
                      {job.status}
                    </span>
                  </div>
                  <div className="tech-job-list__card-customer">{job.customerName}</div>
                  <div className="tech-job-list__card-address">{job.address}</div>
                  <div className="tech-job-list__card-service">{job.serviceType}</div>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default TechnicianJobList;
