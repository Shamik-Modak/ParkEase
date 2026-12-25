import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { SocketProvider } from './context/SocketContext';
import { AssistedModeProvider } from './context/AssistedModeContext';
import MainLayout from './layouts/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import DiscoverPage from './pages/DiscoverPage';
import ParkingDetailPage from './pages/ParkingDetailPage';
import ScanQrPage from './pages/ScanQrPage';
import MyParkingPage from './pages/MyParkingPage';
import ReportPage from './pages/ReportPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PartnerDashboard from './pages/PartnerDashboard';
import AdminDashboard from './pages/AdminDashboard';

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SocketProvider>
          <AssistedModeProvider>
            <BrowserRouter>
            <MainLayout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/parking/:id" element={<ParkingDetailPage />} />
                <Route path="/scan" element={<ScanQrPage />} />
                <Route path="/my-parking" element={<MyParkingPage />} />
                <Route path="/report" element={<ReportPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  path="/partner"
                  element={
                    <ProtectedRoute allowedRoles={['partner', 'admin']}>
                      <PartnerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </MainLayout>
            </BrowserRouter>
          </AssistedModeProvider>
        </SocketProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
