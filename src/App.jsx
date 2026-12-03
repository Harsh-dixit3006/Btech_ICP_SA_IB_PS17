import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { WizardProvider } from './context/WizardContext.jsx';
import AdminPage from './pages/AdminPage.jsx';
import BuilderWizardPage from './pages/BuilderWizardPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ReviewPage from './pages/ReviewPage.jsx';
import SignupPage from './pages/SignupPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WizardProvider>
          <div className="min-h-screen flex flex-col bg-[#0B1020] text-[#E5E9F5]">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/build"
                  element={
                    <ProtectedRoute>
                      <BuilderWizardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/build/review"
                  element={
                    <ProtectedRoute>
                      <ReviewPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <footer className="border-t border-[#27304A] py-6">
              <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#8A93AD]">
                <span>ForgeCart — Autonomous E-Commerce Builder</span>
                <span>MERN Stack Code Generation Platform</span>
              </div>
            </footer>
          </div>
        </WizardProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
