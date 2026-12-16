import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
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
  const [statusMsg, setStatusMsg] = useState("");

  const loadData = async () => {
    const data = await govApi.getPrivacyOverview();
    setOverview(data);
    setPendingSync(govApi.getPendingOfflineCount());
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleConsent = async (key: string, granted: boolean) => {
    const next: Record<string, boolean> = {};
    overview?.consents.forEach((c) => {
      next[c.consent_key] = c.consent_key === key ? granted : c.granted;
    });
    await govApi.updatePrivacyConsents(next);
    setStatusMsg(`Updated consent preference for ${key}.`);
    loadData();
  };

  const handleExport = async () => {
    const payload = await govApi.exportPrivacyData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `govassist-privacy-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Downloaded personal JSON data export.");
  };

  const handleSyncNow = async () => {
    try {
      const res = await govApi.syncOfflineChanges();
      setStatusMsg(`Synchronized ${res.flushed} offline updates (${res.conflicts} conflicts resolved).`);
      loadData();
    } catch {
      setStatusMsg("Backend unavailable right now; offline updates remain safely queued locally.");
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("Are you sure you want to permanently erase your account, profile, and consent logs?")) return;
    await govApi.deleteMyAccount();
    logout();
  };

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
        <div>
          <Typography variant="h4">Security, Privacy & Assisted Accessibility Centre</Typography>
          <Typography variant="body2" color="text.secondary">
            Control consents, active sessions, offline conflict-aware sync, JSON data portability, and account deletion.
          </Typography>
        </div>
        <Chip icon={<Security />} color="success" label="Zero Aadhaar & Bank Storage" />
      </Stack>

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

      <Card>
        <CardContent>
          <Typography variant="h6" mb={1}>
            Privacy Consent Controls
          </Typography>
          <Stack spacing={1}>
            {(overview?.consents || []).map((c) => (
              <FormControlLabel
                key={c.consent_key}
                control={<Switch checked={c.granted} onChange={(e) => toggleConsent(c.consent_key, e.target.checked)} />}
                label={`${c.consent_key.replace(/_/g, " ")} (Updated ${new Date(c.updated_at).toLocaleDateString()})`}
              />
            ))}
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" mb={1.5}>
            Active Sessions
          </Typography>
          <Stack spacing={1}>
            {(overview?.sessions || []).map((s) => (
              <Stack key={s.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1.5, border: "1px solid #E2E8F0", borderRadius: 2 }}>
                <div>
                  <Typography variant="subtitle2">{s.device_label}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {s.auth_method} · Last Active: {new Date(s.last_active_at).toLocaleString()}
                  </Typography>
                </div>
                <Button
                  size="small"
                  color="error"
                  disabled={s.is_revoked}
                  onClick={() => govApi.revokeSession(s.id).then(loadData)}
                >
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
            Recent Privacy Audit Log
          </Typography>
          <Stack spacing={1}>
            {(overview?.recent_audit_logs || []).map((log) => (
              <Typography key={log.id} variant="body2" color="text.secondary">
                • <strong>{log.event_type}</strong> — {log.detail || "Verified security event"} ({new Date(log.created_at).toLocaleString()})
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
    </Stack>
  );
};
