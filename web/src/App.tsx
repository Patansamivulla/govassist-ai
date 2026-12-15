import React from "react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AllSchemesPage } from "./pages/AllSchemesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SavedSchemesPage } from "./pages/SavedSchemesPage";
import { SchemeDetailsPage } from "./pages/SchemeDetailsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { govAssistTheme } from "./theme";

const HomeEntry: React.FC = () => {
  const { user } = useAuth();
  if (user) return <Navigate to={user.role === "ADMIN" ? "/admin" : "/dashboard"} replace />;
  return <LoginPage initialTab="login" />;
};

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider theme={govAssistTheme}>
      <CssBaseline />
      <ErrorBoundary>
        <LanguageProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<HomeEntry />} />
                <Route path="/about" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage initialTab="login" />} />
                <Route path="/register" element={<LoginPage initialTab="signup" />} />

                <Route path="/dashboard" element={<ProtectedShell><DashboardPage /></ProtectedShell>} />
                <Route path="/profile" element={<ProtectedShell><ProfilePage /></ProtectedShell>} />
                <Route path="/recommendations" element={<ProtectedShell><RecommendationsPage /></ProtectedShell>} />
                <Route path="/schemes" element={<AppShell><AllSchemesPage /></AppShell>} />
                <Route path="/schemes/:id" element={<AppShell><SchemeDetailsPage /></AppShell>} />
                <Route path="/saved" element={<ProtectedShell><SavedSchemesPage /></ProtectedShell>} />
                <Route path="/notifications" element={<ProtectedShell><NotificationsPage /></ProtectedShell>} />
                <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />
                <Route path="/admin" element={<ProtectedShell><AdminDashboardPage /></ProtectedShell>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </LanguageProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
};

export default App;
