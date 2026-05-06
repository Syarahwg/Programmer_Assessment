import useLogout from '../../hooks/useLogout';
import './Navbar.css';

function Navbar() {
  const logout = useLogout();
  const role = localStorage.getItem('role') || '';

  return (
    <header className="navbar">
      <div className="navbar__brand">
        <span className="navbar__app-name">Sejuk Sejuk Service</span>
      </div>
      <div className="navbar__right">
        {role && (
          <span className="navbar__role" aria-label={`Current role: ${role}`}>
            {role}
          </span>
        )}
        <button
          className="navbar__logout-btn"
          onClick={logout}
          type="button"
        >
          Logout
        </button>
      </div>
    </header>
  );
}

export default Navbar;
