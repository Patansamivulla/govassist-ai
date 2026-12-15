import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { govApi } from "../services/api";
import { JourneySummary } from "../types";

export const TrackingPage: React.FC = () => {
  const { t } = useLanguage();
  const [journeys, setJourneys] = useState<JourneySummary[]>([]);

  useEffect(() => {
    govApi.listJourneys().then(setJourneys);
  }, []);

  return (
    <Stack spacing={2.5}>
      <Typography variant="h4">{t("trackerTitle")}</Typography>
      {journeys.length === 0 ? (
        <Alert severity="warning">{t("noTrackedMsg")}</Alert>
      ) : (
        journeys.map((j) => (
          <Card key={j.id}>
            <CardContent>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
                <div>
                  <Typography variant="h6">{j.scheme_name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(j.updated_at).toLocaleString()} · {j.status_source}
                  </Typography>
                  {j.notes && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {j.notes}
                    </Typography>
                  )}
                </div>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip label={j.status.replace(/_/g, " ")} color="primary" />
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
