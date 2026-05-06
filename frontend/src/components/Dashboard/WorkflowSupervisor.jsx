import { useState, useEffect } from 'react';
import { getSupervisorAnomalies } from '../../services/api';
import './WorkflowSupervisor.css';

function WorkflowSupervisor() {
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getSupervisorAnomalies()
      .then((data) => {
        setAnomalies(data.anomalies);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load anomalies.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <div className="workflow-supervisor">
      <h2 className="workflow-supervisor__title">AI Workflow Supervisor</h2>

      {loading && (
        <p className="workflow-supervisor__loading">Loading anomalies…</p>
      )}

      {error && (
        <p className="workflow-supervisor__error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && anomalies.length === 0 && (
        <p className="workflow-supervisor__no-anomalies">
          No anomalies detected
        </p>
      )}

      {!loading && !error && anomalies.length > 0 && (
        <ul className="workflow-supervisor__list">
          {anomalies.map((flag, index) => (
            <li key={index} className="workflow-supervisor__item">
              <div className="workflow-supervisor__item-header">
                <span className="workflow-supervisor__order-no">{flag.orderNo}</span>
                <span className={`workflow-supervisor__badge workflow-supervisor__badge--${flag.type}`}>
                  {flag.type === 'price_anomaly' ? 'Price Anomaly' : 'Missing Documentation'}
                </span>
              </div>
              <div className="workflow-supervisor__item-body">
                <span className="workflow-supervisor__technician">{flag.technicianName}</span>
                <p className="workflow-supervisor__description">{flag.description}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default WorkflowSupervisor;
