import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, Grid2 as Grid, Stack, Typography } from "@mui/material";
import { Bookmark, CheckCircle, Explore, Notifications, Recommend } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { localizeJurisdictionLabel, localizeSchemeBenefits, localizeSchemeName } from "../i18n/localizedContent";
import { govApi } from "../services/api";
import { NotificationItem, RecommendationResponse } from "../types";

export const DashboardPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [recs, setRecs] = useState<RecommendationResponse | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [trackedCount, setTrackedCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    govApi.getRecommendations(language).then(setRecs);
    govApi.getSavedSchemes().then((s) => setSavedCount(s.length));
    govApi.listNotifications().then(setNotifications);
    govApi.listApplications().then((r) => setTrackedCount(r.items.length)).catch(() => setTrackedCount(0));
  }, [language]);

  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={2}>
        <div>
          <Typography variant="h4">{t("dashboardTitle")}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t("jurisdictionScope")}: <strong>{localizeJurisdictionLabel(recs?.jurisdiction_scope, language) || "..."}</strong>
          </Typography>
        </div>
        <Stack direction="row" spacing={1.5}>
          <Button component={RouterLink} to="/profile" variant="outlined">
            {t("updateProfileBtn")}
          </Button>
          <Button component={RouterLink} to="/recommendations" variant="contained" startIcon={<Recommend />}>
            {t("viewMatchesBtn")}
          </Button>
        </Stack>
      </Stack>

      <Alert severity="info">{t("advisoryNotice")}</Alert>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, sm: 3 }}>
          <Card>
            <CardContent>
              <CheckCircle color="success" />
              <Typography variant="h4" sx={{ mt: 1 }}>
                {recs?.likely_eligible_count ?? 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("statLikelyEligible")}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <Card>
            <CardContent>
              <Bookmark color="primary" />
              <Typography variant="h4" sx={{ mt: 1 }}>
                {savedCount}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("statSaved")}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <Card>
            <CardContent>
              <Explore color="secondary" />
              <Typography variant="h4" sx={{ mt: 1 }}>
                {trackedCount}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("statTracked")}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <Card>
            <CardContent>
              <Notifications color="warning" />
              <Typography variant="h4" sx={{ mt: 1 }}>
                {unread}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("statUnread")}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6">{t("topMatches")}</Typography>
                <Button component={RouterLink} to="/recommendations" size="small">
                  {t("seeAll")}
                </Button>
              </Stack>
              <Stack spacing={1.5}>
                {recs?.recommendations.slice(0, 4).map((item) => (
                  <Card key={item.scheme.id} variant="outlined">
                    <CardContent sx={{ py: 1.5 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                        <Typography variant="subtitle1" fontWeight={700}>
                          {localizeSchemeName(item.scheme, language)}
                        </Typography>
                        <Chip
                          size="small"
                          label={`${item.status_label} (${item.match_score}%)`}
                          color={item.eligibility_status === "LIKELY_ELIGIBLE" ? "success" : item.eligibility_status === "MORE_INFO_REQUIRED" ? "warning" : "default"}
                        />
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {localizeSchemeBenefits(item.scheme, language)}
                      </Typography>
                      <Button component={RouterLink} to={`/schemes/${item.scheme.id}`} size="small" sx={{ mt: 1 }}>
                        {t("viewDetailsGuide")}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {t("explore36Title")}
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                {t("explore36Desc")}
              </Typography>
              <Button component={RouterLink} to="/schemes" variant="contained" startIcon={<Explore />} fullWidth>
                {t("openExplorerBtn")}
              </Button>
              <Stack spacing={1} sx={{ mt: 2 }}>
                <Button component={RouterLink} to="/assistant" variant="outlined" fullWidth>
                  AI Welfare & Voice Assistant (RAG)
                </Button>
                <Button component={RouterLink} to="/benefits" variant="outlined" fullWidth>
                  Welfare Benefits Estimator
                </Button>
                <Button component={RouterLink} to="/documents" variant="outlined" fullWidth>
                  Consent OCR Document Scanner
                </Button>
                <Button component={RouterLink} to="/privacy" variant="outlined" fullWidth>
                  Security, Privacy & Assisted Mode
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
};
