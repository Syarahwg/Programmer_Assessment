import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LoginPage.css';

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError('Invalid credentials');
        return;
      }

      // Store role in localStorage
      localStorage.setItem('role', data.role);

      // Store technicianName if present (Technician role)
      if (data.technicianName) {
        localStorage.setItem('technicianName', data.technicianName);
      }

      // Redirect based on role
      if (data.role === 'Admin') {
        navigate('/dashboard');
      } else if (data.role === 'Technician') {
        navigate('/technician');
      } else if (data.role === 'Manager') {
        navigate('/manager');
      } else {
        navigate('/dashboard');
      }
    } catch {
      setError('Invalid credentials');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <h1 className="login-title">Sejuk Sejuk Service</h1>
          <p className="login-subtitle">Admin Portal</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="username" className="form-label">
              Username
            </label>
            <input
              id="username"
              type="text"
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <input
              id="password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              disabled={loading}
            />
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="login-hint">
          <p>Demo credentials:</p>
          <ul>
            <li>admin / admin123</li>
            <li>technician / tech123</li>
            <li>manager / mgr123</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
