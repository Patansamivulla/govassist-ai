import React from "react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AllSchemesPage } from "./pages/AllSchemesPage";
import { AssistantPage } from "./pages/AssistantPage";
import { BenefitsPage } from "./pages/BenefitsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DocumentsOcrPage } from "./pages/DocumentsOcrPage";
import { FamilyPage } from "./pages/FamilyPage";
import { GrievancesPage } from "./pages/GrievancesPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { OpportunitiesPage } from "./pages/OpportunitiesPage";
import { PrivacyCentrePage } from "./pages/PrivacyCentrePage";
import { ProfilePage } from "./pages/ProfilePage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { SavedSchemesPage } from "./pages/SavedSchemesPage";
import { SchemeDetailsPage } from "./pages/SchemeDetailsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TrackingPage } from "./pages/TrackingPage";
import { useLanguage } from "./context/LanguageContext";
import { createGovAssistTheme } from "./theme";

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

const ThemedAppContent: React.FC = () => {
  const { accessibleMode } = useLanguage();
  const theme = React.useMemo(() => createGovAssistTheme(accessibleMode), [accessibleMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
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
            <Route path="/tracking" element={<ProtectedShell><TrackingPage /></ProtectedShell>} />
            <Route path="/assistant" element={<ProtectedShell><AssistantPage /></ProtectedShell>} />
            <Route path="/benefits" element={<ProtectedShell><BenefitsPage /></ProtectedShell>} />
            <Route path="/documents" element={<ProtectedShell><DocumentsOcrPage /></ProtectedShell>} />
            <Route path="/family" element={<ProtectedShell><FamilyPage /></ProtectedShell>} />
            <Route path="/opportunities" element={<ProtectedShell><OpportunitiesPage /></ProtectedShell>} />
            <Route path="/grievances" element={<ProtectedShell><GrievancesPage /></ProtectedShell>} />
            <Route path="/privacy" element={<ProtectedShell><PrivacyCentrePage /></ProtectedShell>} />
            <Route path="/notifications" element={<ProtectedShell><NotificationsPage /></ProtectedShell>} />
            <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />
            <Route path="/admin" element={<ProtectedShell><AdminDashboardPage /></ProtectedShell>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <ThemedAppContent />
      </LanguageProvider>
    </ErrorBoundary>
  );
};

export default App;
