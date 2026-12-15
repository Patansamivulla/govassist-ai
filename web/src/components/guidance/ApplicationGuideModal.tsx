import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { Close, OpenInNew } from "@mui/icons-material";
import { ALL_36_STATES_UTS, DISTRICTS_BY_STATE } from "../../data/seedFallback";
import { useLanguage } from "../../context/LanguageContext";
import { localizeSchemeName } from "../../i18n/localizedContent";
import { govApi } from "../../services/api";
import { ApplicationGuide } from "../../types";
import { GoogleOfficeFinderMap } from "../map/GoogleOfficeFinderMap";
import { ApplicationAssistantChat } from "./ApplicationAssistantChat";
import { DocumentChecklist } from "./DocumentChecklist";
import { InteractiveTimeline } from "./InteractiveTimeline";

interface Props {
  open: boolean;
  schemeId: string | null;
  onClose: () => void;
}

export const ApplicationGuideModal: React.FC<Props> = ({ open, schemeId, onClose }) => {
  const { language, t } = useLanguage();
  const [guide, setGuide] = useState<ApplicationGuide | null>(null);
  const [defaultLoc, setDefaultLoc] = useState("");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (!open || !schemeId) return;
    setLoading(true);
    Promise.all([
      govApi.getApplicationGuide(schemeId, language),
      govApi.getProfile().catch(() => null),
    ])
      .then(([res, prof]) => {
        setGuide(res);
        if (prof) {
          const stName = ALL_36_STATES_UTS.find((s) => s.id === prof.state_ut_id)?.name;
          const distName = prof.state_ut_id
            ? DISTRICTS_BY_STATE[prof.state_ut_id]?.find((d) => d.id === prof.district_id)?.name
            : undefined;
          const parts = [prof.city_village, distName, stName].filter(Boolean);
          setDefaultLoc(parts.join(", "));
        } else if (res.scheme.state_ut_id) {
          setDefaultLoc(res.scheme.state_ut_name || "");
        } else {
          setDefaultLoc("");
        }
      })
      .finally(() => setLoading(false));
  }, [open, schemeId, language]);

  const handleToggleStep = async (stepId: string, completed: boolean) => {
    if (!guide) return;
    await govApi.toggleStepProgress(guide.scheme.id, stepId, completed);
    setGuide({
      ...guide,
      steps: guide.steps.map((s) => (s.id === stepId ? { ...s, is_completed: completed } : s)),
    });
  };

  const handleToggleDoc = async (docId: string, ready: boolean) => {
    if (!guide) return;
    await govApi.toggleDocumentReadiness(guide.scheme.id, docId, ready);
    setGuide({
      ...guide,
      document_readiness: { ...guide.document_readiness, [docId]: ready },
    });
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth scroll="paper">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Box>
          <Typography variant="h6" fontWeight={800}>
            {guide ? localizeSchemeName(guide.scheme, language) : t("howToApply")}
          </Typography>
          {guide && (
            <Stack direction="row" spacing={1} mt={0.5} flexWrap="wrap">
              <Chip label={`Mode: ${guide.application_mode}`} size="small" color="primary" />
              <Chip label={guide.department_name || "Government Department"} size="small" variant="outlined" />
              <Chip label={`Eligibility: ${guide.eligibility_status}`} size="small" color={guide.eligibility_status === "LIKELY_ELIGIBLE" ? "success" : "warning"} />
            </Stack>
          )}
        </Box>
        <IconButton onClick={onClose} aria-label="Close guide">
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        {loading && (
          <Box sx={{ py: 6, textAlign: "center" }}>
            <CircularProgress />
          </Box>
        )}

        {!loading && guide && (
          <Stack spacing={2}>
            {guide.eligibility_warning && <Alert severity="warning">{guide.eligibility_warning}</Alert>}

            <Alert severity="info">
              <strong>{t("whereToApply")}:</strong> {guide.where_to_apply}{" "}
              {guide.scheme.official_application_url && (
                <Link
                  href={guide.scheme.official_application_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ ml: 1, fontWeight: 700 }}
                >
                  {t("openOfficialAppPortal")} <OpenInNew fontSize="inherit" />
                </Link>
              )}
            </Alert>

            <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
              <Tab label={`${t("tabTimeline")} (${guide.steps.length})`} />
              <Tab label={`${t("tabDocs")} (${guide.documents.length})`} />
              <Tab label={`${t("tabOffices")} (${guide.responsible_offices.length})`} />
              <Tab label={t("tabAssistant")} />
            </Tabs>

            {tab === 0 && <InteractiveTimeline steps={guide.steps} onToggleStep={handleToggleStep} />}
            {tab === 1 && (
              <DocumentChecklist
                documents={guide.documents}
                readiness={guide.document_readiness}
                onToggleDocument={handleToggleDoc}
              />
            )}
            {tab === 2 && (
              <GoogleOfficeFinderMap
                offices={guide.responsible_offices}
                schemeName={guide.scheme.scheme_name}
                defaultLocationText={defaultLoc}
              />
            )}
            {tab === 3 && <ApplicationAssistantChat schemeId={guide.scheme.id} schemeName={guide.scheme.scheme_name} />}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
};
