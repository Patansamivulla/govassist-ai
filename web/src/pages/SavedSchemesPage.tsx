import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, Grid2 as Grid, Stack, Typography } from "@mui/material";
import { Delete, OpenInNew } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { localizeJurisdictionLabel, localizeSchemeBenefits, localizeSchemeName } from "../i18n/localizedContent";
import { govApi } from "../services/api";
import { SchemeSummary } from "../types";

export const SavedSchemesPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [items, setItems] = useState<SchemeSummary[]>([]);

  const load = () => govApi.getSavedSchemes().then(setItems);

  useEffect(() => {
    load();
  }, []);

  const remove = async (id: string) => {
    await govApi.toggleSaveScheme(id, false);
    load();
  };

  return (
    <Stack spacing={2.5}>
      <Typography variant="h4">{t("savedTitle")}</Typography>
      {items.length === 0 ? (
        <Alert severity="info">{t("noSavedMsg")}</Alert>
      ) : (
        <Grid container spacing={2}>
          {items.map((s) => (
            <Grid size={{ xs: 12, md: 6 }} key={s.id}>
              <Card>
                <CardContent>
                  <Chip label={localizeJurisdictionLabel(s.state_ut_name || s.jurisdiction_level, language)} size="small" color="primary" sx={{ mb: 1 }} />
                  <Typography variant="h6">{localizeSchemeName(s, language)}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>
                    {localizeSchemeBenefits(s, language)}
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    <Button component={RouterLink} to={`/schemes/${s.id}`} variant="contained" size="small">
                      {t("openGuide")}
                    </Button>
                    {s.official_application_url && (
                      <Button size="small" endIcon={<OpenInNew />} href={s.official_application_url} target="_blank" rel="noopener noreferrer">
                        {t("officialPortal")}
                      </Button>
                    )}
                    <Button size="small" color="error" startIcon={<Delete />} onClick={() => remove(s.id)}>
                      {t("remove")}
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
};
