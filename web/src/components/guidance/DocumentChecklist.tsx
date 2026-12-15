import React from "react";
import { Card, CardContent, Checkbox, Chip, Link, List, ListItem, ListItemIcon, ListItemText, Stack, Typography } from "@mui/material";
import { useLanguage } from "../../context/LanguageContext";
import { SchemeDocument } from "../../types";

interface Props {
  documents: SchemeDocument[];
  readiness: Record<string, boolean>;
  onToggleDocument: (docId: string, ready: boolean) => void;
}

export const DocumentChecklist: React.FC<Props> = ({ documents, readiness, onToggleDocument }) => {
  const { t } = useLanguage();
  const readyCount = documents.filter((d) => readiness[d.id]).length;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="h6">{t("docsChecklistTitle")}</Typography>
          <Chip label={`${readyCount} / ${documents.length}`} color={readyCount === documents.length ? "success" : "primary"} size="small" />
        </Stack>
        <List dense>
          {documents.map((doc) => {
            const checked = Boolean(readiness[doc.id]);
            return (
              <ListItem key={doc.id} divider alignItems="flex-start">
                <ListItemIcon sx={{ mt: 0.5 }}>
                  <Checkbox checked={checked} onChange={(e) => onToggleDocument(doc.id, e.target.checked)} />
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Typography variant="subtitle2" fontWeight={700}>
                        {doc.document_name}
                      </Typography>
                      <Chip
                        label={doc.is_mandatory ? t("mandatory") : t("optional")}
                        size="small"
                        color={doc.is_mandatory ? "error" : "default"}
                        variant="outlined"
                      />
                      <Chip label={doc.copy_requirement} size="small" variant="outlined" />
                    </Stack>
                  }
                  secondary={
                    <>
                      {doc.where_to_obtain && (
                        <Typography variant="caption" display="block">
                          <strong>{t("whereToObtain")}:</strong> {doc.where_to_obtain}
                        </Typography>
                      )}
                      {doc.official_instructions && (
                        <Typography variant="caption" display="block">
                          <strong>{t("instructionsLabel")}:</strong> {doc.official_instructions}
                        </Typography>
                      )}
                      {doc.official_source_url && (
                        <Link href={doc.official_source_url} target="_blank" rel="noopener noreferrer" variant="caption">
                          {t("officialSource")}
                        </Link>
                      )}
                    </>
                  }
                />
              </ListItem>
            );
          })}
        </List>
      </CardContent>
    </Card>
  );
};
