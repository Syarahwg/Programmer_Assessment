import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import useLogout from './useLogout';

// Wrapper that provides the router context required by useNavigate
function wrapper({ children }) {
  return <MemoryRouter initialEntries={['/dashboard']}>{children}</MemoryRouter>;
}

describe('useLogout', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns a function', () => {
    const { result } = renderHook(() => useLogout(), { wrapper });
    expect(typeof result.current).toBe('function');
  });

  it('removes "role" from localStorage when called', () => {
    localStorage.setItem('role', 'Admin');

    const { result } = renderHook(() => useLogout(), { wrapper });

    act(() => {
      result.current();
    });

    expect(localStorage.getItem('role')).toBeNull();
  });

  it('does not throw when localStorage has no role set', () => {
    const { result } = renderHook(() => useLogout(), { wrapper });

    expect(() => {
      act(() => {
        result.current();
      });
    }).not.toThrow();
  });

  it('clears role regardless of which role was stored', () => {
    for (const role of ['Admin', 'Technician', 'Manager']) {
      localStorage.setItem('role', role);

      const { result } = renderHook(() => useLogout(), { wrapper });

      act(() => {
        result.current();
      });

      expect(localStorage.getItem('role')).toBeNull();
    }
  });
});
