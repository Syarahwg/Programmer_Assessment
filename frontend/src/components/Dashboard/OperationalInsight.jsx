import { useState, useEffect } from 'react';
import { getOperationalInsight } from '../../services/api';
import './OperationalInsight.css';

function OperationalInsight() {
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getOperationalInsight()
      .then((data) => {
        setInsight(data);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load operational insight.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const allNormal =
    insight &&
    insight.technicians.every((t) => t.status === 'normal');

  return (
    <div className="operational-insight">
      <h2 className="operational-insight__title">AI Operational Insight</h2>

      {loading && (
        <p className="operational-insight__loading">Loading insight…</p>
      )}

      {error && (
        <p className="operational-insight__error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && insight && (
        <>
          <p className="operational-insight__meta">
            Week: {insight.weekStart} – {insight.weekEnd} &nbsp;|&nbsp; Team
            average: <strong>{insight.teamAverage} jobs</strong>
          </p>

          {allNormal ? (
            <p className="operational-insight__balanced">
              Workload is balanced
            </p>
          ) : (
            <table className="operational-insight__table">
              <thead>
                <tr>
                  <th>Technician</th>
                  <th>Jobs This Week</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {insight.technicians.map((tech) => (
                  <tr
                    key={tech.name}
                    className={`operational-insight__row operational-insight__row--${tech.status}`}
                  >
                    <td>{tech.name}</td>
                    <td>{tech.jobCount}</td>
                    <td className="operational-insight__status-cell">
                      {tech.status === 'overloaded' && 'Overloaded'}
                      {tech.status === 'underutilised' && 'Underutilised'}
                      {tech.status === 'normal' && 'Normal'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}

export default OperationalInsight;
