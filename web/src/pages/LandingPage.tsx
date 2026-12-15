import React from "react";
import {
  AccountBalance,
  ArrowForward,
  CheckCircleOutline,
  Map,
  Psychology,
  Public,
  Security,
  Translate,
} from "@mui/icons-material";
import { Box, Button, Card, CardContent, Chip, Container, Grid2 as Grid, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export const LandingPage: React.FC = () => {
  const highlights = [
    { icon: <Public color="primary" />, title: "All 28 States & 8 UTs", desc: "Strict state-isolated matching across Central Government and all 36 regional jurisdictions." },
    { icon: <Psychology color="primary" />, title: "Explainable AI Matching", desc: "Transparent rule-based evaluation showing Likely Eligible, Missing Info, and Not Eligible reasons." },
    { icon: <Map color="primary" />, title: "Step-by-Step Guide & Maps", desc: "Interactive timelines, verified officer designations, document checklists, and Google Maps office finder." },
    { icon: <Translate color="primary" />, title: "Multilingual & Voice", desc: "Full English, Telugu, Hindi, and Tamil support with voice search and read-aloud responses." },
    { icon: <Security color="primary" />, title: "Privacy & Zero Fabrication", desc: "No Aadhaar or bank details collected. Every scheme displays its official government portal source." },
    { icon: <AccountBalance color="primary" />, title: "Web & Flutter Android Sync", desc: "Single FastAPI + PostgreSQL backend synchronizing profiles, bookmarks, and progress." },
  ];

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box sx={{ background: "linear-gradient(135deg, #07346B 0%, #0B4F9C 55%, #0D7C66 100%)", color: "#fff", py: { xs: 7, md: 11 } }}>
        <Container maxWidth="lg">
          <Chip label="National Welfare Discovery & Application Guidance Platform" sx={{ bgcolor: "rgba(255,255,255,0.16)", color: "#fff", mb: 2 }} />
          <Typography variant="h2" sx={{ fontSize: { xs: "2.1rem", md: "3.2rem" }, maxWidth: 820 }}>
            GovAssist AI — Discover Eligible Government Schemes & Apply Step-by-Step
          </Typography>
          <Typography variant="h6" sx={{ mt: 2, maxWidth: 740, fontWeight: 400, opacity: 0.92 }}>
            Personalized Central, State, and Union Territory welfare scheme recommendations with verified application steps, required documents, officer designations, and authorized office navigation.
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 4 }}>
            <Button component={RouterLink} to="/register" variant="contained" size="large" sx={{ bgcolor: "#fff", color: "#0B4F9C", "&:hover": { bgcolor: "#E2E8F0" } }} endIcon={<ArrowForward />}>
              Get Personalized Recommendations
            </Button>
            <Button component={RouterLink} to="/schemes" variant="outlined" size="large" sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.65)" }}>
              Explore All India Schemes
            </Button>
            <Button component={RouterLink} to="/login" variant="text" size="large" sx={{ color: "#fff" }}>
              Sign In
            </Button>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 7 }}>
        <Grid container spacing={3}>
          {highlights.map((h) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={h.title}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Box sx={{ mb: 1.5 }}>{h.icon}</Box>
                  <Typography variant="h6" gutterBottom>
                    {h.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {h.desc}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Card sx={{ mt: 5, p: 2, bgcolor: "#EFF6FF", borderColor: "#BFDBFE" }}>
          <CardContent>
            <Stack direction={{ xs: "column", md: "row" }} alignItems="center" justifyContent="space-between" spacing={2}>
              <Box>
                <Typography variant="h6" color="primary.dark">
                  <CheckCircleOutline fontSize="small" sx={{ mr: 1, verticalAlign: "middle" }} />
                  Official Source Transparency
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  GovAssist AI references official portals (myscheme.gov.in, pmkisan.gov.in, pmaymis.gov.in, scholarships.gov.in, AP GSWS) and clearly indicates when official confirmation is required. AI matches never guarantee government approval.
                </Typography>
              </Box>
              <Button component={RouterLink} to="/login" variant="contained" sx={{ whiteSpace: "nowrap" }}>
                Launch Citizen / Admin Demo
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
};
