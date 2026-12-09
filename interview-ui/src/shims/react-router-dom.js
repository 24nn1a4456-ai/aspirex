import React from 'react';

export function useNavigate() {
  return (to) => {
    if (typeof to === 'string') {
      if (to.includes('dashboard') || to.includes('results')) window.location.hash = '#dashboard';
      else if (to.includes('course')) window.location.hash = '#courses';
      else window.location.hash = '#mockinterview';
    }
  };
}
export function useLocation() {
  return { pathname: window.location.pathname, hash: window.location.hash, search: window.location.search };
}
export function Link({ to, children, ...props }) {
  return React.createElement('a', { href: typeof to === 'string' ? to : '#', ...props }, children);
}
