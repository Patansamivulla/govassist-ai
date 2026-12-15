import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  LinearProgress,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { Bookmark, Map, OpenInNew, VolumeUp } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { ApplicationGuideModal } from "../components/guidance/ApplicationGuideModal";
import { useLanguage } from "../context/LanguageContext";
import {
  localizeCategory,
  localizeFieldName,
  localizeJurisdictionLabel,
  localizeSchemeBenefits,
  localizeSchemeName,
} from "../i18n/localizedContent";
import { govApi } from "../services/api";
import { speakText } from "../services/speech";
import { RecommendationResponse } from "../types";

export const RecommendationsPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState(0);
  const [guideSchemeId, setGuideSchemeId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    govApi
      .getRecommendations(language)
      .then((res) => setData(res))
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Unable to load recommendations."))
      .finally(() => setLoading(false));
  }, [language]);

  const filterStatus = tab === 0 ? "ALL" : tab === 1 ? "LIKELY_ELIGIBLE" : tab === 2 ? "MORE_INFO_REQUIRED" : "NOT_ELIGIBLE";
  const list = (data?.recommendations || []).filter((r) => (filterStatus === "ALL" ? true : r.eligibility_status === filterStatus));

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">{t("recsTitle")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t("evaluatedScope")}: <strong>{localizeJurisdictionLabel(data?.jurisdiction_scope, language)}</strong> · {t("transparentScoring")}
        </Typography>
      </Box>

      <Alert severity="warning">{data?.advisory_notice || t("advisoryNotice")}</Alert>

      {loadError && <Alert severity="error">{loadError}</Alert>}
      {loading && (
        <Box sx={{ py: 4, textAlign: "center" }}>
          <CircularProgress />
        </Box>
      )}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label={`${t("tabAllEvaluated")} (${data?.total_evaluated ?? 0})`} />
        <Tab label={`${t("tabLikelyEligible")} (${data?.likely_eligible_count ?? 0})`} />
        <Tab label={`${t("tabMoreInfo")} (${data?.more_info_required_count ?? 0})`} />
        <Tab label={`${t("tabNotEligible")} (${data?.not_eligible_count ?? 0})`} />
      </Tabs>

      <Stack spacing={2}>
        {list.map((item) => (
          <Card key={item.scheme.id}>
            <CardContent>
              <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "center" }} gap={1.5}>
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mb={0.5}>
                    <Chip label={localizeJurisdictionLabel(item.scheme.state_ut_name || item.scheme.jurisdiction_level, language)} size="small" color="primary" variant="outlined" />
                    <Chip label={localizeCategory(item.scheme.category_name || "Social Welfare", language)} size="small" />
                    <Chip
                      label={item.status_label}
                      size="small"
                      color={
                        item.eligibility_status === "LIKELY_ELIGIBLE"
                          ? "success"
                          : item.eligibility_status === "MORE_INFO_REQUIRED"
                            ? "warning"
                            : "error"
                      }
                    />
                  </Stack>
                  <Typography variant="h6">{localizeSchemeName(item.scheme, language)}</Typography>
                </Box>
                <Box sx={{ minWidth: 190 }}>
                  <Typography variant="caption" fontWeight={700}>
                    {t("weightedMatch")}: {item.match_score}% ({t("notApprovalGuarantee")})
                  </Typography>
                  <LinearProgress variant="determinate" value={item.match_score} sx={{ height: 8, borderRadius: 4, mt: 0.5 }} />
                </Box>
              </Stack>

              <Typography variant="body2" sx={{ mt: 1.5 }}>
                <strong>{t("benefits")}:</strong> {localizeSchemeBenefits(item.scheme, language)}
              </Typography>

              {item.explanation_reasons.length > 0 && (
                <Typography variant="body2" color="success.dark" sx={{ mt: 1 }}>
                  <strong>{t("whyMatched")}:</strong> {item.explanation_reasons.join(" · ")}
                </Typography>
              )}

              {item.missing_fields.length > 0 && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  <strong>{t("incompleteProfile")}:</strong> {t("missingLabel")}{" "}
                  {item.missing_fields.map((f) => localizeFieldName(f, language)).join(", ")}.{" "}
                  <RouterLink to="/profile">{t("completeProfileLink")}</RouterLink> {t("beforeRelying")}
                </Alert>
              )}

              {item.failed_criteria.length > 0 && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  <strong>{t("whyNotEligible")}:</strong> {item.failed_criteria.join(" · ")}
                </Alert>
              )}

              {item.alternative_schemes.length > 0 && (
                <Typography variant="body2" color="primary.main" sx={{ mt: 1 }}>
                  <strong>{t("suggestedAlternatives")}:</strong> {item.alternative_schemes.map((a) => a.scheme_name).join(", ")}
                </Typography>
              )}

              <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ mt: 2 }}>
                {item.eligibility_status === "LIKELY_ELIGIBLE" && (
                  <Button variant="contained" color="secondary" startIcon={<Map />} onClick={() => setGuideSchemeId(item.scheme.id)}>
                    {t("howToApply")}
                  </Button>
                )}
                {item.eligibility_status === "MORE_INFO_REQUIRED" && (
                  <Button variant="outlined" color="warning" onClick={() => setGuideSchemeId(item.scheme.id)}>
                    {t("previewIncomplete")}
                  </Button>
                )}
                <Button component={RouterLink} to={`/schemes/${item.scheme.id}`} variant="outlined">
                  {t("fullDetails")}
                </Button>
                <Button
                  variant="text"
                  startIcon={<Bookmark />}
                  onClick={async () => {
                    await govApi.toggleSaveScheme(item.scheme.id, true);
                    setToast(`${t("schemeSavedMsg")} (${localizeSchemeName(item.scheme, language)})`);
                  }}
                >
                  {t("save")}
                </Button>
                <Button
                  variant="text"
                  startIcon={<VolumeUp />}
                  onClick={() => {
                    const spokenName = localizeSchemeName(item.scheme, language);
                    const spokenBenefits = localizeSchemeBenefits(item.scheme, language);
                    speakText(
                      `${spokenName}. ${item.status_label}. ${t("benefits")}: ${spokenBenefits}`,
                      language,
                      (msg) => setToast(msg)
                    );
                  }}
                >
                  {t("readAloud")}
                </Button>
                {item.scheme.official_application_url && (
                  <Button
                    variant="text"
                    endIcon={<OpenInNew />}
                    href={item.scheme.official_application_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("officialPortal")}
                  </Button>
                )}
              </Stack>
            </CardContent>
          </Card>
        ))}
      </Stack>

      <ApplicationGuideModal open={Boolean(guideSchemeId)} schemeId={guideSchemeId} onClose={() => setGuideSchemeId(null)} />
      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast("")} message={toast} />
    </Stack>
  );
};
