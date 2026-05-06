import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import LoginPage from './components/Auth/LoginPage';
import Layout from './components/Layout/Layout';
import Dashboard from './components/Dashboard/Dashboard';
import OrderList from './components/Orders/OrderList';
import OrderForm from './components/Orders/OrderForm';
import TechnicianJobList from './components/Technician/TechnicianJobList';
import TechnicianJobDetail from './components/Technician/TechnicianJobDetail';

// Paths restricted to Admin only
const ADMIN_ONLY_PATHS = ['/orders', '/orders/new'];
// Paths restricted to Admin/Manager (not Technician)
const NO_TECHNICIAN_PATHS = ['/dashboard', '/orders', '/orders/new', '/manager'];

function PrivateRoute({ children }) {
  const role = localStorage.getItem('role');
  const location = useLocation();

  if (!role) {
    return <Navigate to="/login" replace />;
  }

  if (role === 'Technician' && NO_TECHNICIAN_PATHS.includes(location.pathname)) {
    return <Navigate to="/technician" replace />;
  }

  if (role === 'Manager' && ADMIN_ONLY_PATHS.includes(location.pathname)) {
    return <Navigate to="/manager" replace />;
  }

  return children;
}



function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected routes wrapped in Layout */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Layout>
                <Dashboard />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <PrivateRoute>
              <Layout>
                <OrderList />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/orders/new"
          element={
            <PrivateRoute>
              <Layout>
                <OrderForm />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/technician"
          element={
            <PrivateRoute>
              <Layout hideSidebar>
                <TechnicianJobList />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/technician/jobs/:id"
          element={
            <PrivateRoute>
              <Layout hideSidebar>
                <TechnicianJobDetail />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/manager"
          element={
            <PrivateRoute>
              <Layout>
                <Dashboard />
              </Layout>
            </PrivateRoute>
          }
        />

        {/* Default: redirect / to /dashboard (PrivateRoute will handle auth check) */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Catch-all: redirect unknown paths to /dashboard */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
