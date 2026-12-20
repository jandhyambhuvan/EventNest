import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import OrganizerDashboard from './pages/OrganizerDashboard';
import EventDetail from './pages/EventDetail';
import Organizer from './pages/Organizer';
import Layout from './components/Layout';
import QRScanner from './pages/QRScanner';
import Landing from './pages/Landing';
import Reminders from './pages/Reminders';
import Profile from './pages/Profile';
import PerformanceTracker from './pages/PerformanceTracker';
import Feedback from './pages/Feedback';

function Guard({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading EventNest…</div>;
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading EventNest…</div>;
  return user ? <Layout>{user.role === 'student' ? <Dashboard /> : <OrganizerDashboard />}</Layout> : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/events" element={<Guard roles={['student']}><Layout><Dashboard /></Layout></Guard>} />
      <Route path="/reminders" element={<Guard roles={['student', 'club', 'department', 'admin']}><Layout><Reminders /></Layout></Guard>} />
      <Route path="/profile" element={<Guard roles={['student', 'club', 'department', 'admin']}><Layout><Profile /></Layout></Guard>} />
      <Route path="/performance-tracker" element={<Guard roles={['club', 'department', 'admin']}><Layout><PerformanceTracker /></Layout></Guard>} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/scan-qr" element={<Guard roles={['student']}><Layout><QRScanner /></Layout></Guard>} />
      <Route path="/feedback" element={<Guard roles={['student']}><Layout><Feedback /></Layout></Guard>} />
      <Route path="/events/:id" element={<Guard roles={['student']}><Layout><EventDetail /></Layout></Guard>} />
      <Route path="/organizer" element={<Guard roles={['club', 'department', 'admin']}><Layout><Organizer /></Layout></Guard>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
