import React, { useState } from "react";
import { Alert, Box, Button, Card, CardContent, Chip, Link, Stack, TextField, Typography } from "@mui/material";
import { Send, SmartToy, VolumeUp } from "@mui/icons-material";
import { useLanguage } from "../../context/LanguageContext";
import { govApi } from "../../services/api";
import { speakText } from "../../services/speech";

const SAMPLE_QUESTIONS = [
  "Where should I apply?",
  "Which officer should I meet?",
  "Which documents should I carry?",
  "Is an official signature required?",
  "Can I apply online?",
  "What should I do next?",
];

export const ApplicationAssistantChat: React.FC<{ schemeId: string; schemeName: string }> = ({ schemeId, schemeName }) => {
  const { language, t } = useLanguage();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ q: string; answer: string; citations: string[]; missing: boolean }>>([]);

  const sendQuestion = async (text: string) => {
    if (!text.trim()) return;
    setLoading(true);
    try {
      const res = await govApi.askAssistant(schemeId, text, language);
      setMessages((prev) => [...prev, { q: text, answer: res.answer, citations: res.citations, missing: res.missing_information_fallback }]);
      setQuestion("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction="row" spacing={1} alignItems="center" mb={1}>
          <SmartToy color="primary" />
          <Typography variant="h6">
            {t("assistantTitle")} — {schemeName}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
          {t("assistantSub")}
        </Typography>

        <Stack direction="row" flexWrap="wrap" gap={0.8} mb={2}>
          {SAMPLE_QUESTIONS.map((q) => (
            <Chip key={q} label={q} size="small" variant="outlined" onClick={() => sendQuestion(q)} sx={{ cursor: "pointer" }} />
          ))}
        </Stack>

        <Stack spacing={1.5} mb={2}>
          {messages.map((m, idx) => (
            <Box key={idx} sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
              <Typography variant="subtitle2" fontWeight={700} color="primary.main">
                Q: {m.q}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {m.answer}
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mt={1}>
                <Button size="small" startIcon={<VolumeUp />} onClick={() => speakText(m.answer, language)}>
                  {t("readAloud")}
                </Button>
                {m.citations.map((c) => (
                  <Link key={c} href={c} target="_blank" rel="noopener noreferrer" variant="caption">
                    Official Source
                  </Link>
                ))}
              </Stack>
              {m.missing && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  Some details were not explicitly specified in the verified portal record. Please confirm with the concerned department.
                </Alert>
              )}
            </Box>
          ))}
        </Stack>

        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            fullWidth
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("askPlaceholder")}
            onKeyDown={(e) => e.key === "Enter" && sendQuestion(question)}
          />
          <Button variant="contained" endIcon={<Send />} disabled={loading} onClick={() => sendQuestion(question)}>
            {t("askBtn")}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
};
