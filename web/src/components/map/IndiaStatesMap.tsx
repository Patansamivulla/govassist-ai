import React from "react";
import { Box, Card, CardContent, Chip, Grid2 as Grid, Typography } from "@mui/material";
import { Public } from "@mui/icons-material";
import { useLanguage } from "../../context/LanguageContext";
import { StateUT } from "../../types";

interface Props {
  statesUTs: StateUT[];
  selectedStateId: string;
  onSelectState: (stateId: string) => void;
}

const REGIONS = ["North", "North-East", "East", "Central", "West", "South", "Islands"];

export const IndiaStatesMap: React.FC<Props> = ({ statesUTs, selectedStateId, onSelectState }) => {
  const { t } = useLanguage();
  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Public color="primary" />
            <Typography variant="h6">{t("indiaMapTitle")}</Typography>
          </Box>
          <Chip
            label={selectedStateId ? t("showAllIndia") : t("viewingAll36")}
            color={selectedStateId ? "primary" : "default"}
            variant={selectedStateId ? "filled" : "outlined"}
            onClick={() => onSelectState("")}
            size="small"
          />
        </Box>
        <Grid container spacing={1.5}>
          {REGIONS.map((region) => {
            const list = statesUTs.filter((s) => s.region === region);
            if (list.length === 0) return null;
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={region}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0", height: "100%" }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: "primary.main", textTransform: "uppercase" }}>
                    {region} India ({list.length})
                  </Typography>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 1 }}>
                    {list.map((st) => {
                      const active = selectedStateId === st.id;
                      return (
                        <Chip
                          key={st.id}
                          label={`${st.code} · ${st.name}`}
                          size="small"
                          onClick={() => onSelectState(active ? "" : st.id)}
                          color={active ? "primary" : st.jurisdiction_type === "UT" ? "secondary" : "default"}
                          variant={active ? "filled" : "outlined"}
                          sx={{ fontSize: 11.5, cursor: "pointer" }}
                        />
                      );
                    })}
                  </Box>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      </CardContent>
    </Card>
  );
};
