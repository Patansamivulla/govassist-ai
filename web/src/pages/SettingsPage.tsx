import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { CloudDone, CloudOff, Sync } from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGE_LABELS } from "../i18n/translations";
import { govApi } from "../services/api";
import { firestoreSync } from "../services/firestoreSync";
import { SupportedLanguage } from "../types";

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [issueType, setIssueType] = useState("INCORRECT_ELIGIBILITY");
  const [description, setDescription] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [syncInfo, setSyncInfo] = useState<{
    firebaseConfigured: boolean;
    firebaseUid: string | null;
    lastSyncOk: boolean | null;
    lastSyncMessage: string;
  } | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const [catalogMsg, setCatalogMsg] = useState("");

  const refreshSyncInfo = () => {
    void firestoreSync.getStatus().then(setSyncInfo);
  };

  useEffect(() => {
    if (user?.role === "ADMIN") {
      refreshSyncInfo();
    }
  }, [user?.role]);

  const handleSyncNow = async () => {
    setSyncingNow(true);
    setCatalogMsg("");
    try {
      if (user) {
        await firestoreSync.saveUserAccount(user);
        const prof = await govApi.getProfile();
        await firestoreSync.saveUserProfile(prof, user.email);
      }
      refreshSyncInfo();
    } finally {
      setSyncingNow(false);
    }
  };

  const handleSyncCatalog = async () => {
    setSyncingNow(true);
    setCatalogMsg("");
    try {
      const res = await govApi.syncVerifiedCatalogToFirestore();
      setCatalogMsg(res.message);
      refreshSyncInfo();
    } finally {
      setSyncingNow(false);
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    await govApi.submitFeedback({ issue_type: issueType, description });
    setDescription("");
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h4">{t("settingsTitle")}</Typography>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            {t("langPrefsTitle")}
          </Typography>
          <TextField
            select
            label={t("appLangLabel")}
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            sx={{ minWidth: 260 }}
          >
            {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
              <MenuItem key={code} value={code}>
                {LANGUAGE_LABELS[code]}
              </MenuItem>
            ))}
          </TextField>
        </CardContent>
      </Card>

      {user?.role === "ADMIN" && (
        <Card>
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" mb={1.5} flexWrap="wrap">
              <Typography variant="h6">Firebase & Cloud Firestore Status</Typography>
              <Chip
                icon={syncInfo?.lastSyncOk ? <CloudDone /> : <CloudOff />}
                label={
                  syncInfo?.lastSyncOk === true
                    ? "Firestore Connected"
                    : syncInfo?.lastSyncOk === false
                      ? "Firestore Write Blocked"
                      : "Not Synced Yet"
                }
                color={syncInfo?.lastSyncOk === true ? "success" : syncInfo?.lastSyncOk === false ? "error" : "default"}
                size="small"
              />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              <strong>Firebase Env Loaded:</strong> {syncInfo?.firebaseConfigured ? "Yes" : "No (restart npm.cmd run dev)"} •{" "}
              <strong>Signed-In UID:</strong> {syncInfo?.firebaseUid || "Not signed into Firebase session (Sign Out and log in again)"}
            </Typography>
            {syncInfo && !syncInfo.firebaseUid && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                Your browser is not signed into an active Firebase Auth session (`request.auth == null`), so Firestore Rules reject writes. Click <strong>Sign Out</strong> in the left sidebar and sign back in (or Sign Up) to start a Firebase session.
              </Alert>
            )}
            {syncInfo && (
              <Alert severity={syncInfo.lastSyncOk === false ? "error" : "info"} sx={{ mb: 2 }}>
                {syncInfo.lastSyncMessage}
              </Alert>
            )}
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" startIcon={<Sync />} onClick={handleSyncNow} disabled={syncingNow}>
                {syncingNow ? "Syncing..." : "Test & Sync My Data to Firestore Now"}
              </Button>
              <Button variant="contained" startIcon={<Sync />} onClick={handleSyncCatalog} disabled={syncingNow}>
                Sync All Schemes & 36 States/UTs to Firestore
              </Button>
            </Stack>
            {catalogMsg && (
              <Alert severity={syncInfo?.lastSyncOk ? "success" : "error"} sx={{ mt: 2 }}>
                {catalogMsg}
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            {t("reportFormTitle")}
          </Typography>
          {submitted && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {t("reportThanks")}
            </Alert>
          )}
          <form onSubmit={handleFeedback}>
            <Stack spacing={2}>
              <TextField select label={t("issueTypeLabel")} value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                <MenuItem value="INCORRECT_ELIGIBILITY">{t("eligibilityCriteria")}</MenuItem>
                <MenuItem value="BROKEN_PORTAL_URL">{t("officialPortal")}</MenuItem>
                <MenuItem value="OFFICE_ADDRESS_CHANGE">{t("whereNeedToGoTitle")}</MenuItem>
                <MenuItem value="GENERAL_FEEDBACK">{t("settingsTitle")}</MenuItem>
              </TextField>
              <TextField
                multiline
                rows={3}
                required
                label={t("detailsRefLabel")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
                {t("submitReport")}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Stack>
  );
};
