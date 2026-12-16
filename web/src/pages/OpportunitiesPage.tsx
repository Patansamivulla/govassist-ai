import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, CircularProgress, Grid2 as Grid, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { OpenInNew, School } from "@mui/icons-material";
import { govApi } from "../services/api";
import { OpportunityItem } from "../types";

export const OpportunitiesPage: React.FC = () => {
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [opType, setOpType] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    govApi
      .listOpportunities({ opportunity_type: opType || undefined, q: query || undefined })
      .then((r) => {
        setItems(r.items);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to fetch opportunities from backend API."))
      .finally(() => setLoading(false));
  }, [opType, query]);

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Education & Career Opportunity Finder</Typography>
        <Typography variant="body2" color="text.secondary">
          Verified scholarships, apprenticeships, skill certifications, and national career portals served live from the database.
        </Typography>
      </div>

      <Alert severity="info">
        All listings link directly to official `.gov.in` portals so citizens never pay middlemen or unofficial portals.
      </Alert>

      {error && <Alert severity="error">{error}</Alert>}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField select label="Opportunity Type" value={opType} onChange={(e) => setOpType(e.target.value)} fullWidth>
            <MenuItem value="">All Opportunities</MenuItem>
            <MenuItem value="SCHOLARSHIP">Scholarships</MenuItem>
            <MenuItem value="APPRENTICESHIP">Apprenticeships</MenuItem>
            <MenuItem value="SKILL_TRAINING">Skill Training</MenuItem>
            <MenuItem value="JOB_PORTAL">Job Portals</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 8 }}>
          <TextField label="Search scholarships, skills, apprenticeships..." value={query} onChange={(e) => setQuery(e.target.value)} fullWidth />
        </Grid>
      </Grid>

      {loading ? (
        <CircularProgress />
      ) : (
        <Grid container spacing={2.5}>
          {items.map((item) => {
            const provider = item.provider_name || item.provider || "Government Portal";
            const qualification = item.min_education || item.qualification_required || "See official notification";
            const stipend = item.stipend_or_grant || item.benefits_or_stipend || "Refer to official portal";
            const portalUrl = item.official_portal_url || item.official_source_url || item.official_url || "#";
            return (
              <Grid key={item.id} size={{ xs: 12, md: 6 }}>
                <Card sx={{ height: "100%" }}>
                  <CardContent>
                    <Stack spacing={1.2}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Chip icon={<School />} size="small" color="primary" label={item.opportunity_type.replace(/_/g, " ")} />
                        <Typography variant="caption" color="text.secondary">
                          Verified: {item.last_verified_date || "Official confirmation required."}
                        </Typography>
                      </Stack>
                      <Typography variant="h6">{item.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Provider: {provider} {item.jurisdiction_level ? `(${item.jurisdiction_level})` : ""}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Eligibility:</strong> {qualification}
                      </Typography>
                      <Typography variant="body2" color="secondary.main">
                        <strong>Benefits / Stipend:</strong> {stipend}
                      </Typography>
                      <Button
                        href={portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="contained"
                        size="small"
                        endIcon={<OpenInNew />}
                        sx={{ alignSelf: "flex-start" }}
                      >
                        Visit Official Portal
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Stack>
  );
};
