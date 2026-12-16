import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Mic, Send, SmartToy, VolumeUp } from "@mui/icons-material";
import { useLanguage } from "../context/LanguageContext";
import { govApi } from "../services/api";
import { RagResponse, SupportedLanguage } from "../types";

const TTS_LOCALE: Partial<Record<SupportedLanguage, string>> = {
  en: "en-IN",
  hi: "hi-IN",
  te: "te-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  bn: "bn-IN",
  pa: "pa-IN",
  or: "or-IN",
  as: "as-IN",
  ur: "ur-IN",
  ne: "ne-IN",
};

export const AssistantPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [error, setError] = useState("");
  const [response, setResponse] = useState<RagResponse | null>(null);

  const askQuestion = async (qOverride?: string, voiceMode = false) => {
    const query = (qOverride ?? question).trim();
    if (!query) return;
    setLoading(true);
    setError("");
    try {
      const res = await govApi.ragChat(query, language, undefined, voiceMode);
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach RAG Assistant API.");
      setResponse(null);
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceStatus("Browser SpeechRecognition is unavailable here. Type your welfare query above.");
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec = new (SpeechRec as any)();
      rec.lang = TTS_LOCALE[language] || "en-IN";
      rec.interimResults = false;
      setListening(true);
      setVoiceStatus(`Listening in ${rec.lang}...`);
      rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
        const transcript = event.results[0][0].transcript;
        setQuestion(transcript);
        setListening(false);
        setVoiceStatus(`Captured voice query: "${transcript}"`);
        askQuestion(transcript, true);
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceStatus("Voice recognition could not capture audio. Try typing instead.");
      };
      rec.start();
    } catch {
      setListening(false);
      setVoiceStatus("Voice recognition failed to start.");
    }
  };

  const handleReadAloud = () => {
    if (!response || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(response.tts_speech_text || response.answer);
    utter.lang = response.voice_locale || TTS_LOCALE[language] || "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const quickPrompts = [
    "Where should I apply for PM-KISAN and which documents do I need?",
    "Am I eligible for Ayushman Bharat health cover?",
    "What documents are needed for Post-Matric Scholarships?",
    "How do I apply for PM Vishwakarma artisan support?",
  ];

  const matchedCount = response
    ? Array.isArray(response.matched_records)
      ? response.matched_records.length
      : response.matched_records || response.citations.length
    : 0;

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} gap={2}>
        <div>
          <Typography variant="h4">AI Welfare & Voice Assistant (RAG)</Typography>
          <Typography variant="body2" color="text.secondary">
            Connected live to verified PostgreSQL records with official source citations.
          </Typography>
        </div>
        <Chip icon={<SmartToy />} label="Zero Fabrication Policy" color="primary" variant="outlined" />
      </Stack>

      <Alert severity="info">
        {t("advisoryNotice")} Unverified queries explicitly return <strong>Official confirmation required.</strong>
      </Alert>

      {error && <Alert severity="error">{error}</Alert>}

      <Card>
        <CardContent>
          <Stack spacing={2}>
            <TextField
              fullWidth
              multiline
              minRows={2}
              label="Ask about scheme eligibility, documents, offices, or benefits"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button
                variant="contained"
                startIcon={<Send />}
                disabled={loading || !question.trim()}
                onClick={() => askQuestion()}
              >
                {loading ? "Retrieving Verified Sources..." : "Ask Grounded AI"}
              </Button>
              <Button variant="outlined" startIcon={<Mic />} onClick={handleVoiceInput} disabled={listening}>
                {listening ? "Listening..." : t("voiceSearch")}
              </Button>
              {response && (
                <Button variant="outlined" color="secondary" startIcon={<VolumeUp />} onClick={handleReadAloud}>
                  {t("readAloud")}
                </Button>
              )}
            </Stack>
            {voiceStatus && <Typography variant="caption" color="text.secondary">{voiceStatus}</Typography>}
            <Box>
              <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                Suggested citizen questions:
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {quickPrompts.map((p) => (
                  <Chip
                    key={p}
                    label={p}
                    size="small"
                    onClick={() => {
                      setQuestion(p);
                      askQuestion(p);
                    }}
                  />
                ))}
              </Stack>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      {response && (
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="h6">Grounded Answer</Typography>
                <Chip
                  size="small"
                  color={response.grounded_in_verified_data ? "success" : "warning"}
                  label={response.grounded_in_verified_data ? `${matchedCount} Verified Sources` : "Fallback Required"}
                />
              </Stack>
              <Typography variant="body1" sx={{ whiteSpace: "pre-line" }}>
                {response.answer}
              </Typography>
              {response.eligibility_summary && (
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#EFF6FF", border: "1px solid #BFDBFE" }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                    <Typography variant="subtitle2">
                      Eligibility: {response.eligibility_summary.localized_status || response.eligibility_summary.eligibility_status} ({response.eligibility_summary.match_score}%)
                    </Typography>
                    {response.benefits_estimate && (
                      <Chip
                        size="small"
                        color="secondary"
                        label={
                          response.benefits_estimate.estimated_inr
                            ? `Est. Rs ${response.benefits_estimate.estimated_inr.toLocaleString("en-IN")}`
                            : response.benefits_estimate.estimate_classification.replace(/_/g, " ")
                        }
                      />
                    )}
                  </Stack>
                  {response.eligibility_summary.missing_fields.length > 0 && (
                    <Typography variant="caption" color="warning.dark" display="block" sx={{ mt: 0.5 }}>
                      Missing profile criteria: {response.eligibility_summary.missing_fields.join(", ")}
                    </Typography>
                  )}
                </Box>
              )}
              {response.document_readiness && (
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F0FDF4", border: "1px solid #BBF7D0" }}>
                  <Typography variant="subtitle2">
                    Document Readiness: {response.document_readiness.readiness_percent}% (
                    {response.document_readiness.mandatory_ready}/{response.document_readiness.mandatory_total} mandatory ready)
                  </Typography>
                  {response.document_readiness.missing_mandatory_documents.length > 0 && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      Still needed: {response.document_readiness.missing_mandatory_documents.join(", ")}
                    </Typography>
                  )}
                </Box>
              )}
              {response.missing_information_fallback && (
                <Alert severity="warning">
                  {typeof response.missing_information_fallback === "string"
                    ? response.missing_information_fallback
                    : "Please confirm missing details with the concerned government department."}
                </Alert>
              )}
              {response.citations.length > 0 && (
                <Stack spacing={1}>
                  <Typography variant="subtitle2">Verified Source Citations</Typography>
                  {response.citations.map((c, idx) => (
                    <Box key={c.scheme_id || `${idx}`} sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                      <Typography variant="subtitle2">
                        {c.scheme_name || c.title} {c.jurisdiction_level ? `(${c.jurisdiction_level})` : ""}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Last Verified: {c.last_verified_date || "Official confirmation required."} ·{" "}
                        <Link href={c.official_source_url || c.url || "#"} target="_blank" rel="noopener noreferrer">
                          Official Portal
                        </Link>
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
};
