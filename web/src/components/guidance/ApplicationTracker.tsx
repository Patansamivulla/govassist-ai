import React, { useState } from "react";
import { Alert, Button, Card, CardContent, Chip, MenuItem, Select, Stack, TextField, Typography } from "@mui/material";
import { useLanguage } from "../../context/LanguageContext";
import { JourneyStatus } from "../../types";

const STATUSES: Array<{ value: JourneyStatus; label: string }> = [
  { value: "NOT_STARTED", label: "Not Started" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "DOCUMENTS_READY", label: "Documents Ready" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "AWAITING_VERIFICATION", label: "Awaiting Verification" },
  { value: "COMPLETED", label: "Completed" },
  { value: "REJECTED", label: "Rejected" },
];

interface Props {
  status: JourneyStatus;
  statusSource: "USER_SELF_REPORTED" | "OFFICIAL_API_SYNC";
  trackingGuide: string;
  onSaveStatus: (status: JourneyStatus, notes: string) => Promise<void>;
}

export const ApplicationTracker: React.FC<Props> = ({ status, statusSource, trackingGuide, onSaveStatus }) => {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<JourneyStatus>(status);
  const [notes, setNotes] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = async () => {
    await onSaveStatus(selected, notes);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} mb={1.5}>
          <Typography variant="h6">{t("trackerTitle")}</Typography>
          <Chip
            label={statusSource === "OFFICIAL_API_SYNC" ? "Official API Synced Status" : "User-Updated Status (Self-Reported)"}
            color={statusSource === "OFFICIAL_API_SYNC" ? "success" : "info"}
            size="small"
          />
        </Stack>
        <Alert severity="info" sx={{ mb: 2 }}>
          {trackingGuide}
        </Alert>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
          <Select size="small" value={selected} onChange={(e) => setSelected(e.target.value as JourneyStatus)} sx={{ minWidth: 220 }}>
            {STATUSES.map((s) => (
              <MenuItem key={s.value} value={s.value}>
                {s.label}
              </MenuItem>
            ))}
          </Select>
          <TextField size="small" fullWidth value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Receipt # / Notes..." />
          <Button variant="contained" onClick={handleSave}>
            {t("saveProgress")}
          </Button>
        </Stack>
        {savedBanner && (
          <Alert severity="success" sx={{ mt: 1.5 }}>
            {t("progressSavedMsg")}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
};
