import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, Grid2 as Grid, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { OpenInNew, School } from "@mui/icons-material";
import { govApi } from "../services/api";
import { OpportunityItem } from "../types";

export const OpportunitiesPage: React.FC = () => {
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [opType, setOpType] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    govApi.listOpportunities({ opportunity_type: opType || undefined, q: query || undefined }).then((r) => setItems(r.items));
  }, [opType, query]);

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Education & Career Opportunity Finder</Typography>
        <Typography variant="body2" color="text.secondary">
          Verified scholarships, apprenticeships, skill certifications, and national career portals.
        </Typography>
      </div>

      <Alert severity="info">
        All listings link directly to official `.gov.in` portals so citizens never pay middlemen or unofficial portals.
      </Alert>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField select label="Opportunity Type" value={opType} onChange={(e) => setOpType(e.target.value)} fullWidth>
            <MenuItem value="">All Opportunities</MenuItem>
            <MenuItem value="SCHOLARSHIP">Scholarships</MenuItem>
            <MenuItem value="APPRENTICESHIP">Apprenticeships</MenuItem>
            <MenuItem value="SKILL_TRAINING">Skill Training</MenuItem>
            <MenuItem value="JOB_PORTAL">Job Portals</MenuItem>
            <MenuItem value="FELLOWSHIP_AND_COURSE">Courses & Fellowships</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 8 }}>
          <TextField label="Search scholarships, skills, apprenticeships..." value={query} onChange={(e) => setQuery(e.target.value)} fullWidth />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        {items.map((item) => (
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
                    Provider: {item.provider}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Eligibility:</strong> {item.qualification_required}
                  </Typography>
                  <Typography variant="body2" color="secondary.main">
                    <strong>Benefits / Stipend:</strong> {item.benefits_or_stipend}
                  </Typography>
                  <Button
                    href={item.official_url}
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
        ))}
      </Grid>
    </Stack>
  );
};
