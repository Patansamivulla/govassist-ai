import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGE_LABELS } from "../i18n/translations";
import { SupportedLanguage } from "../types";

export const LoginPage: React.FC<{ initialTab?: "login" | "signup" }> = ({ initialTab = "login" }) => {
  const [mode, setMode] = useState<"login" | "signup">(initialTab);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { user, login, register } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    setMode(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (user) {
      navigate(user.role === "ADMIN" ? "/admin" : "/dashboard", { replace: true });
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const loggedIn = await login(email, password);
      navigate(loggedIn.role === "ADMIN" ? "/admin" : "/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const created = await register(fullName, email, password, language);
      navigate(created.role === "ADMIN" ? "/admin" : "/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        background: "linear-gradient(135deg, #F4F7FB 0%, #E0ECFF 100%)",
        py: 4,
      }}
    >
      <Container maxWidth="sm">
        <Card>
          <CardContent sx={{ p: 4 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
              <div>
                <Typography variant="h4" fontWeight={800} color="primary.main" gutterBottom>
                  {t("brand")}
                </Typography>
              </div>
              <TextField
                select
                size="small"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                sx={{ minWidth: 130 }}
              >
                {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                  <MenuItem key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <Typography variant="body2" color="text.secondary" mb={2.5}>
              {t("tagline")}
            </Typography>

            <Tabs
              value={mode}
              onChange={(_, v) => {
                setError("");
                setMode(v);
              }}
              variant="fullWidth"
              sx={{ mb: 3, borderBottom: "1px solid #E2E8F0" }}
            >
              <Tab value="login" label={t("loginTab")} />
              <Tab value="signup" label={t("signupTab")} />
            </Tabs>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            {mode === "login" ? (
              <form onSubmit={handleLogin}>
                <Stack spacing={2}>
                  <TextField label={t("emailAddress")} type="email" required fullWidth value={email} onChange={(e) => setEmail(e.target.value)} />
                  <TextField label={t("password")} type="password" required fullWidth value={password} onChange={(e) => setPassword(e.target.value)} />
                  <Button type="submit" variant="contained" size="large" disabled={loading}>
                    {loading ? t("signingIn") : t("loginBtn")}
                  </Button>
                </Stack>
              </form>
            ) : (
              <form onSubmit={handleSignup}>
                <Stack spacing={2}>
                  <Alert severity="info">
                    {t("privacyPromise")}
                  </Alert>
                  <TextField label={t("fullName")} required fullWidth value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  <TextField label={t("emailAddress")} type="email" required fullWidth value={email} onChange={(e) => setEmail(e.target.value)} />
                  <TextField label={t("passwordMin")} type="password" required fullWidth value={password} onChange={(e) => setPassword(e.target.value)} />
                  <TextField
                    select
                    label={t("preferredLanguage")}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  >
                    {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                      <MenuItem key={code} value={code}>
                        {LANGUAGE_LABELS[code]}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Button type="submit" variant="contained" size="large" disabled={loading}>
                    {loading ? t("creatingAccount") : t("signupBtn")}
                  </Button>
                </Stack>
              </form>
            )}
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
};
