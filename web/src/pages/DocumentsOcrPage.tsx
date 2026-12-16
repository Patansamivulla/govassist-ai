import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Delete, DocumentScanner, Shield } from "@mui/icons-material";
import { govApi } from "../services/api";
import { ScannedDocument } from "../types";

const DOC_TYPES = [
  "INCOME_CERTIFICATE",
  "CASTE_CATEGORY_CERTIFICATE",
  "RATION_BPL_CARD",
  "STUDENT_BONAFIDE_ID",
  "DISABILITY_UDID_CERTIFICATE",
  "FARMER_LAND_RECORD",
];

export const DocumentsOcrPage: React.FC = () => {
  const [docType, setDocType] = useState("INCOME_CERTIFICATE");
  const [fileName, setFileName] = useState("income_certificate_sample.txt");
  const [rawText, setRawText] = useState("");
  const [consent, setConsent] = useState(false);
  const [docs, setDocs] = useState<ScannedDocument[]>([]);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");

  const loadDocs = () => {
    govApi.listScannedDocuments().then(setDocs);
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (file.type.startsWith("text/") || file.name.endsWith(".txt")) {
      const txt = await file.text();
      setRawText(txt);
    } else {
      setRawText(`OCR file reference: ${file.name}. Paste recognized certificate text here to verify fields without uploading Aadhaar.`);
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBanner("");
    if (!consent) {
      setError("Please confirm explicit consent before processing OCR text.");
      return;
    }
    try {
      const scanned = await govApi.scanDocumentOcr({
        doc_type: docType,
        file_name: fileName,
        raw_ocr_text: rawText,
        consent_granted: consent,
      });
      setBanner(
        `Scanned safely (${scanned.pii_redacted_count} sensitive 12-digit ID / bank patterns auto-redacted).`
      );
      setRawText("");
      loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse OCR document.");
    }
  };

  const applySuggestionsToProfile = async (updates: Record<string, unknown>) => {
    const profile = await govApi.getProfile();
    await govApi.saveProfile({ ...profile, ...updates });
    setBanner("Suggested eligibility attributes applied to your citizen profile.");
  };

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Consent-Based OCR Document Scanner</Typography>
        <Typography variant="body2" color="text.secondary">
          Extract eligibility fields (income, category, BPL, student, farmer, UDID) locally or via secured backend.
        </Typography>
      </div>

      <Alert severity="success" icon={<Shield />}>
        Privacy Guardrail: 12-digit Aadhaar-like numbers and bank/IFSC strings are automatically scrubbed and never stored.
      </Alert>

      {error && <Alert severity="error">{error}</Alert>}
      {banner && <Alert severity="info">{banner}</Alert>}

      <Card component="form" onSubmit={handleScan}>
        <CardContent>
          <Stack spacing={2}>
            <TextField select label="Document Type" value={docType} onChange={(e) => setDocType(e.target.value)} fullWidth>
              {DOC_TYPES.map((d) => (
                <MenuItem key={d} value={d}>
                  {d.replace(/_/g, " ")}
                </MenuItem>
              ))}
            </TextField>
            <Stack direction={{ xs: "column", sm: "row" }} gap={2} alignItems={{ sm: "center" }}>
              <TextField label="Document Label / File Name" value={fileName} onChange={(e) => setFileName(e.target.value)} fullWidth />
              <Button variant="outlined" component="label" sx={{ whiteSpace: "nowrap" }}>
                Load Text / File
                <input type="file" hidden accept=".txt,.json,.png,.jpg,.jpeg,.pdf" onChange={handleFileUpload} />
              </Button>
            </Stack>
            <TextField
              multiline
              minRows={4}
              label="Recognized OCR Text (Example: Annual Income Rs 120000 OBC Student Bonafide)"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              required
            />
            <FormControlLabel
              control={<Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />}
              label="I consent to automated extraction of eligibility attributes (no Aadhaar or bank details stored)."
            />
            <Button type="submit" variant="contained" startIcon={<DocumentScanner />}>
              Scan & Redact Sensitive Patterns
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Stack spacing={1.5}>
        <Typography variant="h6">Scanned Document Summaries</Typography>
        {docs.length === 0 ? (
          <Alert severity="info">No document summaries stored yet.</Alert>
        ) : (
          docs.map((doc) => (
            <Card key={doc.id}>
              <CardContent>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="subtitle1">
                      {doc.doc_type.replace(/_/g, " ")} — {doc.file_name}
                    </Typography>
                    <Chip size="small" color="secondary" label={`${doc.pii_redacted_count} PII Redacted`} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    Redacted Preview: {doc.redacted_preview}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Suggested Profile Updates: {JSON.stringify(doc.suggested_profile_updates)}
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    {Object.keys(doc.suggested_profile_updates).length > 0 && (
                      <Button size="small" variant="outlined" onClick={() => applySuggestionsToProfile(doc.suggested_profile_updates)}>
                        Apply to My Profile
                      </Button>
                    )}
                    <Button
                      size="small"
                      color="error"
                      startIcon={<Delete />}
                      onClick={() => govApi.deleteScannedDocument(doc.id).then(loadDocs)}
                    >
                      Delete Summary
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Stack>
  );
};
