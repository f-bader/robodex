import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { type ReactNode, useEffect, useState } from 'react';
import { authApi } from '@/lib/api';
import SetupPage from '@/pages/SetupPage';
import LoginPage from '@/pages/LoginPage';
import HomePage from '@/pages/HomePage';
import ContactsPage from '@/pages/ContactsPage';
import ContactDetailPage from '@/pages/ContactDetailPage';
import SettingsPage from '@/pages/SettingsPage';
import RecycleBinPage from '@/pages/RecycleBinPage';
import EventsPage from '@/pages/EventsPage';
import EventDetailPage from '@/pages/EventDetailPage';
import InsightsPage from '@/pages/InsightsPage';
import ImportContactsPage from '@/pages/ImportContactsPage';
import NetworkPage from '@/pages/NetworkPage';
import DemoBanner from '@/components/DemoBanner';

const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === 'true';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected route wrapper
function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (AUTH_BYPASS) return <>{children}</>;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// Setup check wrapper
function SetupCheckWrapper({ children }: { children: ReactNode }) {
  const [isChecking, setIsChecking] = useState(!AUTH_BYPASS);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    if (AUTH_BYPASS) return;
    const checkSetup = async () => {
      try {
        const status = await authApi.getSetupStatus();
        setNeedsSetup(!status.setup_complete);
      } catch (error) {
        console.error('Setup check error:', error);
      } finally {
        setIsChecking(false);
      }
    };
    checkSetup();
  }, []);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (needsSetup) {
    return <Navigate to="/setup" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <DemoBanner />
          <Routes>
            <Route path="/setup" element={<SetupPage />} />
            <Route
              path="/login"
              element={
                <SetupCheckWrapper>
                  <LoginPage />
                </SetupCheckWrapper>
              }
            />
            <Route
              path="/"
              element={
                <SetupCheckWrapper>
                  <ProtectedRoute>
                    <HomePage />
                  </ProtectedRoute>
                </SetupCheckWrapper>
              }
            />
            <Route
              path="/contacts"
              element={
                <ProtectedRoute>
                  <ContactsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/contacts/import"
              element={
                <ProtectedRoute>
                  <ImportContactsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/contacts/:id"
              element={
                <ProtectedRoute>
                  <ContactDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/network"
              element={
                <ProtectedRoute>
                  <NetworkPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/events"
              element={
                <ProtectedRoute>
                  <EventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/events/:id"
              element={
                <ProtectedRoute>
                  <EventDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recycle-bin"
              element={
                <ProtectedRoute>
                  <RecycleBinPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/insights"
              element={
                <ProtectedRoute>
                  <InsightsPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
