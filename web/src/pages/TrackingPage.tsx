import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, CircularProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { govApi } from "../services/api";
import { JourneyStatus, JourneySummary } from "../types";

const STATUS_OPTIONS: JourneyStatus[] = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "DOCUMENTS_READY",
  "SUBMITTED",
  "AWAITING_VERIFICATION",
  "COMPLETED",
  "REJECTED",
];

export const TrackingPage: React.FC = () => {
  const { t } = useLanguage();
  const [journeys, setJourneys] = useState<JourneySummary[]>([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadJourneys = () => {
    setLoading(true);
    govApi
      .listApplications()
      .then((res) => {
        setJourneys(res.items);
        setNotice(res.status_source_notice);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load application tracker."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadJourneys();
  }, []);

  const handleStatusChange = async (schemeId: string, status: JourneyStatus) => {
    setError("");
    try {
      await govApi.updateApplicationStatus(schemeId, status);
      loadJourneys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update application status.");
    }
  };

  if (loading) return <CircularProgress />;

  return (
    <Stack spacing={2.5}>
      <Typography variant="h4">{t("trackerTitle")}</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Alert severity="info">
        {notice ||
          "Manual self-reported statuses (USER_SELF_REPORTED) are separated from official portal API feeds (OFFICIAL_API_SYNC)."}
      </Alert>
      {journeys.length === 0 ? (
        <Alert severity="warning">{t("noTrackedMsg")}</Alert>
      ) : (
        journeys.map((j) => (
          <Card key={j.id}>
            <CardContent>
              <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={2}>
                <div>
                  <Typography variant="h6">{j.scheme_name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(j.updated_at).toLocaleString()} · {j.status_source.replace(/_/g, " ")}
                  </Typography>
                  {j.notes && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {j.notes}
                    </Typography>
                  )}
                </div>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                  <Chip label={j.status.replace(/_/g, " ")} color="primary" size="small" />
                  <TextField
                    select
                    size="small"
                    label="Update Status"
                    value={j.status}
                    onChange={(e) => handleStatusChange(j.scheme_id, e.target.value as JourneyStatus)}
                    sx={{ minWidth: 190 }}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <MenuItem key={opt} value={opt}>
                        {opt.replace(/_/g, " ")}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Button component={RouterLink} to={`/schemes/${j.scheme_id}`} size="small" variant="outlined">
                    {t("openGuide")}
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ))
      )}
    </Stack>
  );
};
