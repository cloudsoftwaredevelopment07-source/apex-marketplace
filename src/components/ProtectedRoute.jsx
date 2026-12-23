import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="page-loading">Cargando...</div>;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/?auth=login&next=${encodeURIComponent(next)}`} replace />;
  }
  return children;
}
