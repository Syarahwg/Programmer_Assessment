import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const ALL_NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', roles: ['Admin'] },
  { to: '/orders', label: 'Orders', roles: ['Admin'] },
  { to: '/orders/new', label: 'New Order', roles: ['Admin'] },
  { to: '/manager', label: 'Dashboard', roles: ['Manager'] },
];

function Sidebar() {
  const role = localStorage.getItem('role') || '';
  const links = ALL_NAV_LINKS.filter((l) => l.roles.includes(role));

  return (
    <nav className="sidebar" aria-label="Main navigation">
      <ul className="sidebar__nav-list">
        {links.map(({ to, label }) => (
          <li key={to} className="sidebar__nav-item">
            <NavLink
              to={to}
              end
              className={({ isActive }) =>
                isActive
                  ? 'sidebar__nav-link sidebar__nav-link--active'
                  : 'sidebar__nav-link'
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default Sidebar;
