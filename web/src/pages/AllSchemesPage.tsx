import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  Grid2 as Grid,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Bookmark, CompareArrows, Mic, OpenInNew } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { IndiaStatesMap } from "../components/map/IndiaStatesMap";
import { SchemeComparisonModal } from "../components/schemes/SchemeComparisonModal";
import { useLanguage } from "../context/LanguageContext";
import { localizeCategory, localizeJurisdictionLabel, localizeSchemeBenefits, localizeSchemeName } from "../i18n/localizedContent";
import { CATEGORIES } from "../data/seedFallback";
import { govApi } from "../services/api";
import { startVoiceSearch } from "../services/speech";
import { SchemeDetail, SchemeSummary, StateUT } from "../types";

export const AllSchemesPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [statesUTs, setStatesUTs] = useState<StateUT[]>([]);
  const [schemes, setSchemes] = useState<SchemeSummary[]>([]);
  const [q, setQ] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [includeCentral, setIncludeCentral] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareDetails, setCompareDetails] = useState<SchemeDetail[]>([]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    govApi.getStatesUTs().then(setStatesUTs);
  }, []);

  useEffect(() => {
    govApi
      .listSchemes({
        q: q || undefined,
        state_ut_id: selectedState || undefined,
        category_slug: categorySlug || undefined,
        jurisdiction_level: jurisdiction || undefined,
        include_central: includeCentral,
      })
      .then((res) => setSchemes(res.items));
  }, [q, selectedState, categorySlug, jurisdiction, includeCentral]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev));
  };

  const openComparison = async () => {
    const details = await Promise.all(compareIds.map((id) => govApi.getSchemeDetail(id)));
    setCompareDetails(details);
    setCompareOpen(true);
  };

  return (
    <Stack spacing={2.5}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={1}>
        <Box>
          <Typography variant="h4">{t("explorerTitle")}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t("explorerSub")}
          </Typography>
        </Box>
        {compareIds.length >= 2 && (
          <Button variant="contained" color="secondary" startIcon={<CompareArrows />} onClick={openComparison}>
            {t("compareSelected")} ({compareIds.length})
          </Button>
        )}
      </Stack>

      <IndiaStatesMap statesUTs={statesUTs} selectedStateId={selectedState} onSelectState={setSelectedState} />

      <Card>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, md: 4 }}>
              <Stack direction="row" spacing={1}>
                <TextField size="small" fullWidth label={t("searchPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} />
                <Button variant="outlined" startIcon={<Mic />} onClick={() => startVoiceSearch(language, (text) => setQ(text))}>
                  {t("voiceSearch")}
                </Button>
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 3 }}>
              <TextField select size="small" fullWidth label={t("stateUtLabel")} value={selectedState} onChange={(e) => setSelectedState(e.target.value)}>
                <MenuItem value="">{t("all36Option")}</MenuItem>
                {statesUTs.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name} ({s.jurisdiction_type})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 3 }}>
              <TextField select size="small" fullWidth label={t("categoryLabel")} value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}>
                <MenuItem value="">{t("allCategories")}</MenuItem>
                {CATEGORIES.map((c) => (
                  <MenuItem key={c.slug} value={c.slug}>
                    {localizeCategory(c.name, language)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <TextField select size="small" fullWidth label={t("levelLabel")} value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
                <MenuItem value="">{t("centralAndState")}</MenuItem>
                <MenuItem value="CENTRAL">{t("centralOnly")}</MenuItem>
                <MenuItem value="STATE">{t("stateOnly")}</MenuItem>
                <MenuItem value="UT">{t("utOnly")}</MenuItem>
              </TextField>
            </Grid>
          </Grid>
          {selectedState && (
            <FormControlLabel
              sx={{ mt: 1 }}
              control={<Checkbox checked={includeCentral} onChange={(e) => setIncludeCentral(e.target.checked)} />}
              label={t("includeCentralChk")}
            />
          )}
        </CardContent>
      </Card>

      <Grid container spacing={2.5}>
        {schemes.map((s) => (
          <Grid size={{ xs: 12, md: 6 }} key={s.id}>
            <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
              <CardContent sx={{ flex: 1 }}>
                <Stack direction="row" spacing={1} flexWrap="wrap" mb={1}>
                  <Chip label={localizeJurisdictionLabel(s.state_ut_name || s.jurisdiction_level, language)} size="small" color="primary" />
                  <Chip label={localizeCategory(s.category_name || "Social Welfare", language)} size="small" variant="outlined" />
                  <Chip label={s.verification_status} size="small" color="success" variant="outlined" />
                </Stack>
                <Typography variant="h6" gutterBottom>
                  {localizeSchemeName(s, language)}
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={1.5}>
                  {localizeSchemeBenefits(s, language)}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {t("departmentLabel")}: {s.department_name || t("officialConfirmation")} · {t("lastVerifiedLabel")}: {s.last_verified_date || "N/A"}
                </Typography>
              </CardContent>
              <Box sx={{ px: 2, pb: 2, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                <Stack direction="row" spacing={1}>
                  <Button component={RouterLink} to={`/schemes/${s.id}`} variant="contained" size="small">
                    {t("detailsAndGuide")}
                  </Button>
                  <Button
                    size="small"
                    startIcon={<Bookmark />}
                    onClick={async () => {
                      await govApi.toggleSaveScheme(s.id, true);
                      setToast(`${t("schemeSavedMsg")} (${s.scheme_name})`);
                    }}
                  >
                    {t("save")}
                  </Button>
                  {s.official_application_url && (
                    <Button size="small" endIcon={<OpenInNew />} href={s.official_application_url} target="_blank" rel="noopener noreferrer">
                      {t("apply")}
                    </Button>
                  )}
                </Stack>
                <FormControlLabel
                  control={<Checkbox size="small" checked={compareIds.includes(s.id)} onChange={() => toggleCompare(s.id)} />}
                  label={<Typography variant="caption">{t("compare")}</Typography>}
                />
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      <SchemeComparisonModal open={compareOpen} schemes={compareDetails} onClose={() => setCompareOpen(false)} />
      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast("")} message={toast} />
    </Stack>
  );
};
