import React, { useState } from "react";
import {
  AccessibilityNew,
  AccountBalanceWallet,
  AccountCircle,
  AdminPanelSettings,
  AssignmentTurnedIn,
  Bookmark,
  Dashboard,
  DocumentScanner,
  Explore,
  FamilyRestroom,
  Logout,
  Menu as MenuIcon,
  Notifications,
  Recommend,
  ReportProblem,
  School,
  Security,
  Settings,
  SmartToy,
  Translate,
} from "@mui/icons-material";
import {
  AppBar,
  Box,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
  Toolbar,
  Typography,
} from "@mui/material";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { LANGUAGE_LABELS } from "../../i18n/translations";
import { SupportedLanguage } from "../../types";

const DRAWER_WIDTH = 256;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { language, setLanguage, t, accessibleMode, setAccessibleMode } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { label: t("navDashboard"), to: "/dashboard", icon: <Dashboard /> },
    { label: t("navRecommendations"), to: "/recommendations", icon: <Recommend /> },
    { label: t("navExplorer"), to: "/schemes", icon: <Explore /> },
    { label: "AI Assistant", to: "/assistant", icon: <SmartToy /> },
    { label: "Benefits Estimator", to: "/benefits", icon: <AccountBalanceWallet /> },
    { label: "Application Tracker", to: "/tracking", icon: <AssignmentTurnedIn /> },
    { label: "OCR Documents", to: "/documents", icon: <DocumentScanner /> },
    { label: "Family Welfare", to: "/family", icon: <FamilyRestroom /> },
    { label: "Opportunities", to: "/opportunities", icon: <School /> },
    { label: "Grievances", to: "/grievances", icon: <ReportProblem /> },
    { label: "Privacy Centre", to: "/privacy", icon: <Security /> },
    { label: t("navSaved"), to: "/saved", icon: <Bookmark /> },
    { label: t("navProfile"), to: "/profile", icon: <AccountCircle /> },
    { label: t("navNotifications"), to: "/notifications", icon: <Notifications /> },
    { label: t("navSettings"), to: "/settings", icon: <Settings /> },
  ];

  if (user?.role === "ADMIN" || user?.role === "VERIFIER") {
    navItems.push({ label: t("navAdmin"), to: "/admin", icon: <AdminPanelSettings /> });
  }

  const drawerContent = (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", bgcolor: "#0B4F9C", color: "#fff" }}>
      <Box sx={{ p: 2.5, borderBottom: "1px solid rgba(255,255,255,0.14)" }}>
        <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
          {t("brand")}
        </Typography>
        <Typography variant="caption" sx={{ opacity: 0.85, display: "block", mt: 0.5 }}>
          {t("platformSub")}
        </Typography>
      </Box>
      <List sx={{ flex: 1, px: 1.5, py: 2, overflowY: "auto" }}>
        {navItems.map((item) => {
          const active = location.pathname.startsWith(item.to);
          return (
            <ListItemButton
              key={item.to}
              component={RouterLink}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                bgcolor: active ? "rgba(255,255,255,0.18)" : "transparent",
                "&:hover": { bgcolor: "rgba(255,255,255,0.1)" },
              }}
            >
              <ListItemIcon sx={{ color: "#fff", minWidth: 38 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14, fontWeight: active ? 700 : 500 }} />
            </ListItemButton>
          );
        })}
      </List>
      {user && (
        <Box sx={{ p: 2, borderTop: "1px solid rgba(255,255,255,0.14)" }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            {user.full_name}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.8 }} noWrap display="block">
            {user.email} ({user.role})
          </Typography>
          <ListItemButton
            onClick={() => {
              logout();
              navigate("/login");
            }}
            sx={{ mt: 1, borderRadius: 2, px: 1, py: 0.6, bgcolor: "rgba(255,255,255,0.1)" }}
          >
            <ListItemIcon sx={{ color: "#fff", minWidth: 32 }}>
              <Logout fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={t("signOut")} primaryTypographyProps={{ fontSize: 13 }} />
          </ListItemButton>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: "#FFFFFF",
          color: "text.primary",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        <Toolbar sx={{ gap: 1.5 }}>
          <IconButton edge="start" onClick={() => setMobileOpen(!mobileOpen)} sx={{ display: { md: "none" } }} aria-label="menu">
            <MenuIcon />
          </IconButton>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, flexGrow: 1 }} noWrap>
            {t("tagline")}
          </Typography>
          <IconButton
            size="small"
            color={accessibleMode ? "primary" : "default"}
            onClick={() => setAccessibleMode(!accessibleMode)}
            aria-label="Toggle Accessible Assisted Mode"
            sx={{ display: { xs: "none", sm: "inline-flex" } }}
          >
            <AccessibilityNew fontSize="small" />
          </IconButton>
          <Chip label={t("jurisdictionsBadge")} size="small" color="primary" variant="outlined" sx={{ display: { xs: "none", sm: "flex" } }} />
          <Translate fontSize="small" color="action" />
          <Select
            size="small"
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            aria-label="Language Selector"
            sx={{ minWidth: 135, fontSize: 13 }}
          >
            {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
              <MenuItem key={code} value={code}>
                {LANGUAGE_LABELS[code]}
              </MenuItem>
            ))}
          </Select>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { width: DRAWER_WIDTH } }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{ display: { xs: "none", md: "block" }, "& .MuiDrawer-paper": { width: DRAWER_WIDTH, border: "none" } }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 }, mt: 8, width: { md: `calc(100% - ${DRAWER_WIDTH}px)` } }}>
        {children}
      </Box>
    </Box>
  );
};
