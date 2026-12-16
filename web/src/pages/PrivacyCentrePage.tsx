import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { DeleteForever, Download, Security, Sync } from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { govApi } from "../services/api";
import { PrivacyOverview } from "../types";

export const PrivacyCentrePage: React.FC = () => {
  const { logout } = useAuth();
  const { accessibleMode, setAccessibleMode } = useLanguage();
  const [overview, setOverview] = useState<PrivacyOverview | null>(null);
  const [pendingSync, setPendingSync] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await govApi.getPrivacyOverview();
      setOverview(data);
      setPendingSync(govApi.getPendingOfflineCount());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Privacy & Security Centre from backend API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleConsent = async (consentType: string, granted: boolean) => {
    setError("");
    try {
      await govApi.updatePrivacyConsents(consentType, granted);
      setStatusMsg(`Updated consent preference for ${consentType}.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update consent record.");
    }
  };

  const handleExport = async () => {
    setError("");
    try {
      const payload = await govApi.exportPrivacyData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `govassist-privacy-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("Downloaded live server-exported JSON privacy archive.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export personal data.");
    }
  };

  const handleSyncNow = async () => {
    setError("");
    try {
      const res = await govApi.syncOfflineChanges();
      setStatusMsg(`Synchronized ${res.flushed} offline updates (${res.conflicts} conflicts resolved).`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed; offline mutations remain queued locally.");
    }
  };

  const handleRevoke = async (sessionId: string) => {
    setError("");
    try {
      await govApi.revokeSession(sessionId);
      setStatusMsg("Session revoked on server.");
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke session.");
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("Are you sure you want to permanently erase your account, profile, and consent logs?")) return;
    setError("");
    try {
      await govApi.deleteMyAccount();
      logout();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account deletion rejected by server.");
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
        <div>
          <Typography variant="h4">Security, Privacy & Assisted Accessibility Centre</Typography>
          <Typography variant="body2" color="text.secondary">
            Manage DPDP consents, active server sessions, offline conflict-aware sync, JSON export, and permanent deletion.
          </Typography>
        </div>
        <Chip icon={<Security />} color="success" label="Zero Aadhaar & Bank Storage" />
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {statusMsg && <Alert severity="info">{statusMsg}</Alert>}

      <Card>
        <CardContent>
          <Typography variant="h6" mb={1}>
            Accessible Assisted Application Mode & Offline Sync
          </Typography>
          <Stack spacing={1.5}>
            <FormControlLabel
              control={<Switch checked={accessibleMode} onChange={(e) => setAccessibleMode(e.target.checked)} />}
              label="Enable High-Contrast + Large-Text Accessible Assisted Mode"
            />
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Chip label={`${pendingSync} Pending Offline Updates`} color={pendingSync > 0 ? "warning" : "default"} />
              <Button variant="outlined" startIcon={<Sync />} onClick={handleSyncNow}>
                Sync Offline Queue Now
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {loading ? (
        <CircularProgress />
      ) : (
        overview && (
          <>
            <Card>
              <CardContent>
                <Typography variant="h6" mb={1}>
                  Privacy Consent Controls ({overview.account.email} · {overview.account.role})
                </Typography>
                <Stack spacing={1}>
                  {overview.consents.map((c) => (
                    <FormControlLabel
                      key={c.consent_type}
                      control={
                        <Switch checked={c.granted} onChange={(e) => toggleConsent(c.consent_type, e.target.checked)} />
                      }
                      label={`${c.consent_type.replace(/_/g, " ")} — ${c.purpose || ""}`}
                    />
                  ))}
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" mb={1.5}>
                  Active Authentication Sessions ({overview.sessions.length})
                </Typography>
                <Stack spacing={1}>
                  {overview.sessions.map((s) => (
                    <Stack
                      key={s.id}
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ p: 1.5, border: "1px solid #E2E8F0", borderRadius: 2 }}
                    >
                      <div>
                        <Typography variant="subtitle2">
                          {s.device_label} {s.is_current ? "(Current)" : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {s.platform} · Last Active: {new Date(s.last_seen_at).toLocaleString()}
                        </Typography>
                      </div>
                      <Button size="small" color="error" disabled={s.is_revoked} onClick={() => handleRevoke(s.id)}>
                        {s.is_revoked ? "Revoked" : "Revoke"}
                      </Button>
                    </Stack>
                  ))}
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" mb={1.5}>
                  Privacy & Access Audit Log ({overview.audit_logs.length})
                </Typography>
                <Stack spacing={1}>
                  {overview.audit_logs.map((log) => (
                    <Typography key={log.id} variant="body2" color="text.secondary">
                      • <strong>{log.action}</strong> ({log.resource_type}) — {new Date(log.created_at).toLocaleString()}
                    </Typography>
                  ))}
                </Stack>
              </CardContent>
            </Card>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Button variant="contained" startIcon={<Download />} onClick={handleExport}>
                Export My Personal Data (JSON)
              </Button>
              <Button variant="outlined" color="error" startIcon={<DeleteForever />} onClick={handleDeleteAccount}>
                Delete Account & Erase Stored Data
              </Button>
            </Stack>
          </>
        )
      )}
    </Stack>
  );
};
