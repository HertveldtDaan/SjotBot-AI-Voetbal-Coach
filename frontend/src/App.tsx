import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { ChatbotPage } from './pages/ChatbotPage';
import { GuestChatbotPage } from './pages/GuestChatbotPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export function App() {
  const { coach } = useAuth();
  const homePath = coach ? (coach.isAdmin ? '/admin' : '/chatbot') : '/login';

  return (
    <Routes>
      <Route path="/" element={<Navigate to={homePath} replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/chatbot"
        element={
          <ProtectedRoute requireCoach>
            <ChatbotPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdmin>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route path="/guest" element={<GuestChatbotPage />} />
      <Route path="*" element={<Navigate to={homePath} replace />} />
    </Routes>
  );
}