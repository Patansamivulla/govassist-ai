import React, { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, Chip, Divider, Link, Stack, Typography } from "@mui/material";
import { Bookmark, Map, OpenInNew, ReportProblem, VolumeUp } from "@mui/icons-material";
import { useParams } from "react-router-dom";
import { ApplicationGuideModal } from "../components/guidance/ApplicationGuideModal";
import { useLanguage } from "../context/LanguageContext";
import { localizeCategory, localizeJurisdictionLabel, localizeSchemeBenefits, localizeSchemeName } from "../i18n/localizedContent";
import { govApi } from "../services/api";
import { speakText } from "../services/speech";
import { SchemeDetail } from "../types";

export const SchemeDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { language, t } = useLanguage();
  const [scheme, setScheme] = useState<SchemeDetail | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [voiceWarn, setVoiceWarn] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState(false);

  useEffect(() => {
    if (id) govApi.getSchemeDetail(id).then(setScheme);
  }, [id]);

  if (!scheme) return <Typography>Loading...</Typography>;

  return (
    <Stack spacing={3}>
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" mb={1.5}>
            <Chip label={localizeJurisdictionLabel(scheme.state_ut_name || scheme.jurisdiction_level, language)} color="primary" />
            <Chip label={localizeCategory(scheme.category_name || "Social Welfare", language)} variant="outlined" />
            <Chip label={scheme.application_mode} variant="outlined" />
            <Chip label={`${t("lastVerifiedLabel")}: ${scheme.last_verified_date || "Official"}`} color="success" />
          </Stack>

          <Typography variant="h4" gutterBottom>
            {localizeSchemeName(scheme, language)}
          </Typography>
          <Typography variant="body1" color="text.secondary" mb={2}>
            {scheme.description}
          </Typography>

          <Stack direction="row" spacing={1.5} flexWrap="wrap">
            <Button variant="contained" color="secondary" size="large" startIcon={<Map />} onClick={() => setGuideOpen(true)}>
              {t("howToApply")}
            </Button>
            {scheme.official_application_url && (
              <Button variant="contained" endIcon={<OpenInNew />} href={scheme.official_application_url} target="_blank" rel="noopener noreferrer">
                {t("openOfficialPortal")}
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={<Bookmark />}
              onClick={async () => {
                await govApi.toggleSaveScheme(scheme.id, true);
                setSavedMsg(true);
              }}
            >
              {t("saveScheme")}
            </Button>
            <Button
              variant="outlined"
              startIcon={<VolumeUp />}
              onClick={() => {
                setVoiceWarn("");
                const spokenName = localizeSchemeName(scheme, language);
                const spokenBenefits = localizeSchemeBenefits(scheme, language);
                const spokenText =
                  language === "en"
                    ? `${spokenName}. ${spokenBenefits}. ${scheme.application_procedure}`
                    : `${spokenName}. ${t("benefits")}: ${spokenBenefits}`;
                speakText(spokenText, language, (msg) => setVoiceWarn(msg));
              }}
            >
              {t("readAloud")}
            </Button>
          </Stack>
          {voiceWarn && (
            <Alert severity="info" sx={{ mt: 2 }}>
              {voiceWarn}
            </Alert>
          )}
          {savedMsg && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {t("schemeSavedMsg")}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            {t("benefitsEligibilityTitle")}
          </Typography>
          <Typography variant="body2" paragraph>
            <strong>{t("benefits")}:</strong> {localizeSchemeBenefits(scheme, language)}
          </Typography>
          <Typography variant="body2" paragraph>
            <strong>{t("targetBeneficiaries")}:</strong> {scheme.target_beneficiaries}
          </Typography>
          <Typography variant="body2" paragraph>
            <strong>{t("eligibilityCriteria")}:</strong> {scheme.eligibility_rule?.eligibility_summary || t("officialConfirmation")}
          </Typography>
          {scheme.eligibility_rule?.exclusions_text && (
            <Typography variant="body2" color="error.main" paragraph>
              <strong>{t("exclusions")}:</strong> {scheme.eligibility_rule.exclusions_text}
            </Typography>
          )}
          <Divider sx={{ my: 2 }} />
          <Typography variant="body2" paragraph>
            <strong>{t("applicationProcedure")}:</strong> {scheme.application_procedure}
          </Typography>
          <Typography variant="body2" paragraph>
            <strong>{t("requiredDocuments")}:</strong> {scheme.required_documents.map((d) => `${d.document_name} (${d.copy_requirement})`).join(", ")}
          </Typography>
          <Box sx={{ mt: 1 }}>
            <Typography variant="caption" display="block">
              <strong>{t("ministryDepartment")}:</strong> {scheme.ministry_name} — {scheme.department_name}
            </Typography>
            <Typography variant="caption" display="block">
              <strong>{t("officialSource")}:</strong>{" "}
              <Link href={scheme.official_source_url} target="_blank" rel="noopener noreferrer">
                {scheme.official_source_url}
              </Link>
            </Typography>
            <Button
              size="small"
              startIcon={<ReportProblem />}
              sx={{ mt: 1 }}
              onClick={async () => {
                await govApi.submitFeedback({
                  scheme_id: scheme.id,
                  issue_type: "OUTDATED_OR_INCORRECT",
                  description: "Flagged by citizen for verification review.",
                });
                setFeedbackMsg(true);
              }}
            >
              {t("reportOutdated")}
            </Button>
            {feedbackMsg && (
              <Alert severity="success" sx={{ mt: 1 }}>
                {t("reportLogged")}
              </Alert>
            )}
          </Box>
        </CardContent>
      </Card>

      <ApplicationGuideModal open={guideOpen} schemeId={scheme.id} onClose={() => setGuideOpen(false)} />
    </Stack>
  );
};
