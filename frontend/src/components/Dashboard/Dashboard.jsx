import { useState, useEffect } from 'react';
import { getDashboard } from '../../services/api';
import SummaryCard from './SummaryCard';
import RecentOrdersTable from './RecentOrdersTable';
import AIQueryPanel from './AIQueryPanel';
import WorkflowSupervisor from './WorkflowSupervisor';
import OperationalInsight from './OperationalInsight';
import './Dashboard.css';

function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboard() {
      try {
        setLoading(true);
        setError(null);
        const result = await getDashboard();
        if (!cancelled) {
          setData(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to load dashboard data');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="dashboard">
        <div className="dashboard__loading">Loading dashboard…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard">
        <div className="dashboard__error">{error}</div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <h1 className="dashboard__title">Dashboard</h1>

      <div className="dashboard__cards">
        <SummaryCard label="Total Orders" count={data.totalOrders} />
        <SummaryCard label="Pending Orders" count={data.pendingOrders} />
        <SummaryCard label="In Progress Orders" count={data.inProgressOrders} />
        <SummaryCard label="Completed Orders" count={data.completedOrders} />
      </div>

      <div className="dashboard__recent">
        <RecentOrdersTable orders={data.recentOrders} />
      </div>

      <div className="dashboard__ai-section">
        <AIQueryPanel />
        <WorkflowSupervisor />
        <OperationalInsight />
      </div>
    </div>
  );
}

export default Dashboard;
