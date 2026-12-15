import React from "react";
import { Box, Card, CardContent, Checkbox, Chip, Divider, FormControlLabel, Link, Stack, Typography } from "@mui/material";
import { AssignmentInd, CheckCircle, Verified } from "@mui/icons-material";
import { useLanguage } from "../../context/LanguageContext";
import { ApplicationStep } from "../../types";

interface Props {
  steps: ApplicationStep[];
  onToggleStep: (stepId: string, completed: boolean) => void;
}

export const InteractiveTimeline: React.FC<Props> = ({ steps, onToggleStep }) => {
  const { t } = useLanguage();
  return (
    <Stack spacing={2}>
      {steps.map((step) => (
        <Card
          key={step.id}
          variant="outlined"
          sx={{
            borderLeft: step.is_completed ? "5px solid #0D7C66" : "5px solid #0B4F9C",
            bgcolor: step.is_completed ? "#F0FDF9" : "#FFFFFF",
          }}
        >
          <CardContent>
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip label={`Step ${step.step_number}`} color={step.is_completed ? "secondary" : "primary"} size="small" />
                <Typography variant="subtitle1" fontWeight={700}>
                  {step.title}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip icon={<Verified />} label={step.verification_status} size="small" color="success" variant="outlined" />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={step.is_completed}
                      onChange={(e) => onToggleStep(step.id, e.target.checked)}
                      icon={<CheckCircle color="disabled" />}
                      checkedIcon={<CheckCircle color="secondary" />}
                    />
                  }
                  label={step.is_completed ? t("completed") : t("markComplete")}
                />
              </Stack>
            </Stack>

            <Typography variant="body2" sx={{ mt: 1 }}>
              {step.instructions}
            </Typography>

            <Divider sx={{ my: 1.5 }} />

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
              <Typography variant="caption">
                <strong>{t("responsibleDept")}:</strong> {step.department_name || t("officialConfirmation")}
              </Typography>
              <Typography variant="caption">
                <AssignmentInd fontSize="inherit" /> <strong>{t("officerDesignation")}:</strong> {step.officer_designation}
              </Typography>
              <Typography variant="caption">
                <strong>{t("signatureApproval")}:</strong> {step.signature_required_label}
                {step.signature_requirement_note ? ` — ${step.signature_requirement_note}` : ""}
              </Typography>
              <Typography variant="caption">
                <strong>{t("officePortal")}:</strong> {step.office_type_hint || t("officialConfirmation")}
              </Typography>
              {step.required_documents_note && (
                <Typography variant="caption" sx={{ gridColumn: "1 / -1" }}>
                  <strong>{t("requiredDocuments")}:</strong> {step.required_documents_note}
                </Typography>
              )}
            </Box>

            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
              {t("officialSource")}:{" "}
              <Link href={step.official_source_url} target="_blank" rel="noopener noreferrer">
                {step.official_source_url}
              </Link>
            </Typography>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
};
