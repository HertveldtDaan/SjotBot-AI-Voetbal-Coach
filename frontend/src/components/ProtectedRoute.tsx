import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { ReactNode } from 'react';

export function ProtectedRoute({
  children,
  requireAdmin = false,
  requireCoach = false,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
  requireCoach?: boolean;
}) {
  const { coach, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-radial-grid px-6 text-slate-600">
        Checking access...
      </div>
    );
  }

  if (!coach) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requireAdmin && !coach.isAdmin) {
    return <Navigate to="/chatbot" replace />;
  }

  if (requireCoach && coach.isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}