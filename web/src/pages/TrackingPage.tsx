import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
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

  const loadJourneys = () => govApi.listApplications().then(setJourneys);

  useEffect(() => {
    loadJourneys();
  }, []);

  const handleStatusChange = async (schemeId: string, status: JourneyStatus) => {
    await govApi.updateApplicationStatus(schemeId, status);
    loadJourneys();
  };

  return (
    <Stack spacing={2.5}>
      <Typography variant="h4">{t("trackerTitle")}</Typography>
      <Alert severity="info">
        Honest Tracking Notice: Statuses marked <strong>USER SELF REPORTED</strong> track your personal checklist progress and do not claim live official government portal sync unless explicitly connected.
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
