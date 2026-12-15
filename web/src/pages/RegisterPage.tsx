import React, { useState } from "react";
import { Alert, Box, Button, Card, CardContent, Container, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGE_LABELS } from "../i18n/translations";
import { SupportedLanguage } from "../types";

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { language, setLanguage } = useLanguage();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(fullName, email, password, language);
      navigate("/profile");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", bgcolor: "background.default", py: 4 }}>
      <Container maxWidth="sm">
        <Card>
          <CardContent sx={{ p: 4 }}>
            <Typography variant="h4" fontWeight={800} color="primary.main" gutterBottom>
              Citizen Registration
            </Typography>
            <Alert severity="info" sx={{ mb: 2.5 }}>
              Privacy Promise: GovAssist AI does NOT ask for Aadhaar numbers or bank account credentials.
            </Alert>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            <form onSubmit={handleSubmit}>
              <Stack spacing={2}>
                <TextField label="Full Name" required fullWidth value={fullName} onChange={(e) => setFullName(e.target.value)} />
                <TextField label="Email Address" type="email" required fullWidth value={email} onChange={(e) => setEmail(e.target.value)} />
                <TextField label="Password (min 6 characters)" type="password" required fullWidth value={password} onChange={(e) => setPassword(e.target.value)} />
                <TextField
                  select
                  label="Preferred Language"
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
                  {loading ? "Creating Account..." : "Register & Setup Profile"}
                </Button>
              </Stack>
            </form>
            <Typography variant="body2" sx={{ mt: 3, textAlign: "center" }}>
              Already registered? <RouterLink to="/login">Sign In</RouterLink>
            </Typography>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
};
