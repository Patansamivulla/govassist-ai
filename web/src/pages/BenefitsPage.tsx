import React, { useEffect, useState } from "react";
import { Alert, Card, CardContent, Chip, CircularProgress, Grid2 as Grid, Link, Stack, Typography } from "@mui/material";
import { AccountBalanceWallet, FamilyRestroom, Verified } from "@mui/icons-material";
import { govApi } from "../services/api";
import { BenefitEstimateResponse } from "../types";

export const BenefitsPage: React.FC = () => {
  const [estimate, setEstimate] = useState<BenefitEstimateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    govApi
      .getBenefitsEstimate()
      .then((res) => {
        setEstimate(res);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load benefits estimate from backend API."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <CircularProgress />;

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Transparent Welfare Benefits Estimator</Typography>
        <Typography variant="body2" color="text.secondary">
          Conservative annual and milestone welfare estimate computed server-side across your eligible schemes and family members.
        </Typography>
      </div>

      {error && <Alert severity="error">{error}</Alert>}

      {estimate && (
        <>
          <Alert severity="info">{estimate.advisory_disclaimer}</Alert>

          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card>
                <CardContent>
                  <AccountBalanceWallet color="primary" />
                  <Typography variant="h4" sx={{ mt: 1 }}>
                    Rs {(estimate.estimated_annual_direct_inr ?? 0).toLocaleString("en-IN")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Estimated Annual Recurring Benefit
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card>
                <CardContent>
                  <Verified color="success" />
                  <Typography variant="h4" sx={{ mt: 1 }}>
                    Rs {(estimate.estimated_onetime_or_milestone_inr ?? 0).toLocaleString("en-IN")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    One-Time / Milestone Support
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card>
                <CardContent>
                  <FamilyRestroom color="secondary" />
                  <Typography variant="h4" sx={{ mt: 1 }}>
                    {estimate.likely_eligible_count ?? 0} Schemes
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Likely Eligible ({estimate.more_info_count ?? 0} need more info)
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {estimate.family_member_estimates.length > 0 && (
            <Card>
              <CardContent>
                <Typography variant="h6" mb={1.5}>
                  Household Family Estimates
                </Typography>
                <Stack spacing={1}>
                  {estimate.family_member_estimates.map((fm) => (
                    <Stack
                      key={fm.member_id}
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ p: 1.5, border: "1px solid #E2E8F0", borderRadius: 2 }}
                    >
                      <div>
                        <Typography variant="subtitle1">{fm.full_name || fm.member_label}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {fm.relation || fm.relationship} · {fm.likely_eligible_count} likely eligible schemes
                        </Typography>
                      </div>
                      <Chip
                        color="primary"
                        label={`Rs ${(fm.estimated_annual_direct_inr ?? fm.estimated_annual_inr ?? 0).toLocaleString("en-IN")} / yr`}
                      />
                    </Stack>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>
                Scheme-by-Scheme Breakdown
              </Typography>
              <Stack spacing={1.5}>
                {estimate.items.map((item) => (
                  <Card key={item.scheme_id} variant="outlined">
                    <CardContent>
                      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                        <div>
                          <Typography variant="subtitle1">{item.scheme_name}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {item.benefits_summary}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Classification: {item.estimate_classification || item.benefit_basis || "VERIFIED"} ·{" "}
                            <Link href={item.official_source_url} target="_blank" rel="noopener noreferrer">
                              Official Source
                            </Link>
                          </Typography>
                        </div>
                        <Stack alignItems={{ sm: "flex-end" }} spacing={0.5}>
                          <Chip
                            size="small"
                            color={item.eligibility_status === "LIKELY_ELIGIBLE" ? "success" : "warning"}
                            label={item.eligibility_status.replace(/_/g, " ")}
                          />
                          <Typography variant="subtitle2">
                            {item.estimated_annual_inr
                              ? `Rs ${item.estimated_annual_inr.toLocaleString("en-IN")}/yr`
                              : item.estimated_onetime_inr
                                ? `Rs ${item.estimated_onetime_inr.toLocaleString("en-IN")} one-time`
                                : "Coverage / Service"}
                          </Typography>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </>
      )}
    </Stack>
  );
};
