import React, { useEffect } from 'react';
import { isAuthenticated } from '../utils/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, fallback }) => {
  const authed = isAuthenticated();

  useEffect(() => {
    if (!authed && window.location.pathname !== '/landlord-login') {
      window.history.replaceState({}, '', '/landlord-login');
    }
  }, [authed]);

  if (!authed) return <>{fallback}</>;
  return <>{children}</>;
};
