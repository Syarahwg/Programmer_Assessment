import { useNavigate } from 'react-router-dom';

/**
 * useLogout — returns a logout function that clears the stored role
 * from localStorage and redirects the user to the login page.
 *
 * Usage:
 *   const logout = useLogout();
 *   <button onClick={logout}>Logout</button>
 */
function useLogout() {
  const navigate = useNavigate();

  function logout() {
    localStorage.removeItem('role');
    navigate('/login');
  }

  return logout;
}

export default useLogout;
