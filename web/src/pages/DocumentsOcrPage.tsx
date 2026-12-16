import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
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
  "CASTE_CERTIFICATE",
  "RATION_CARD",
  "BONAFIDE_STUDENT",
  "DISABILITY_CERTIFICATE",
  "LAND_RECORD",
];

export const DocumentsOcrPage: React.FC = () => {
  const [docType, setDocType] = useState("INCOME_CERTIFICATE");
  const [fileName, setFileName] = useState("income_certificate.txt");
  const [rawText, setRawText] = useState("");
  const [consent, setConsent] = useState(false);
  const [docs, setDocs] = useState<ScannedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");

  const loadDocs = () => {
    setLoading(true);
    govApi
      .listScannedDocuments()
      .then((res) => {
        setDocs(res);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load scanned documents from backend API."))
      .finally(() => setLoading(false));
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
      setRawText(`OCR file reference: ${file.name}. Paste recognized certificate text here to verify fields without storing Aadhaar.`);
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBanner("");
    if (!consent) {
      setError("Explicit citizen consent is required before submitting OCR text.");
      return;
    }
    setSubmitting(true);
    try {
      const scanned = await govApi.scanDocumentOcr({
        doc_type: docType,
        file_name: fileName,
        raw_ocr_text: rawText,
        consent_granted: consent,
      });
      const count = scanned.pii_redacted_count ?? 0;
      setBanner(`Scanned via backend API (${count} sensitive ID/bank patterns auto-redacted).`);
      if (scanned.suggested_profile_updates && Object.keys(scanned.suggested_profile_updates).length > 0) {
        const profile = await govApi.getProfile();
        await govApi.saveProfile({ ...profile, ...scanned.suggested_profile_updates });
        setBanner((prev) => `${prev} Suggested eligibility attributes applied to your profile.`);
      }
      setRawText("");
      loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse OCR document.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await govApi.deleteScannedDocument(id);
      loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete document summary.");
    }
  };

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Consent-Based OCR Document Scanner</Typography>
        <Typography variant="body2" color="text.secondary">
          Server-verified document attribute parser with automatic 12-digit ID and banking/IFSC redaction.
        </Typography>
      </div>

      <Alert severity="success" icon={<Shield />}>
        Privacy Guardrail: 12-digit Aadhaar-like numbers and bank/IFSC strings are automatically scrubbed before database storage.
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
            <Button type="submit" variant="contained" disabled={submitting} startIcon={<DocumentScanner />}>
              {submitting ? "Scanning & Redacting..." : "Scan, Redact & Apply to Profile"}
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Stack spacing={1.5}>
        <Typography variant="h6">Stored Document Summaries</Typography>
        {loading ? (
          <CircularProgress />
        ) : docs.length === 0 ? (
          <Alert severity="info">No document summaries stored yet.</Alert>
        ) : (
          docs.map((doc) => {
            const fields = doc.extracted_fields || doc.extracted_summary || {};
            const redactedCount =
              doc.pii_redacted_count ?? (typeof fields.pii_redacted_count === "number" ? fields.pii_redacted_count : 0);
            return (
              <Card key={doc.id}>
                <CardContent>
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="subtitle1">
                        {doc.doc_type.replace(/_/g, " ")} — {doc.file_name}
                      </Typography>
                      <Chip size="small" color="secondary" label={`${redactedCount} PII Redacted`} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {doc.sanitized_preview || doc.redacted_preview || doc.redacted_summary}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Extracted Attributes: {JSON.stringify(fields)}
                    </Typography>
                    <Button size="small" color="error" startIcon={<Delete />} onClick={() => handleDelete(doc.id)} sx={{ alignSelf: "flex-start" }}>
                      Delete Summary
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            );
          })
        )}
      </Stack>
    </Stack>
  );
};
