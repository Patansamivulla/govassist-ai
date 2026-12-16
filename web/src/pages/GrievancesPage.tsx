import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, CircularProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { ReportProblem } from "@mui/icons-material";
import { govApi } from "../services/api";
import { GrievanceTicket } from "../types";

export const GrievancesPage: React.FC = () => {
  const [tickets, setTickets] = useState<GrievanceTicket[]>([]);
  const [category, setCategory] = useState("ELIGIBILITY_DISPUTE");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadTickets = () => {
    setLoading(true);
    govApi
      .listGrievances()
      .then((res) => {
        setTickets(res);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load grievance tickets."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMsg("");
    if (subject.trim().length < 4 || description.trim().length < 10) {
      setError("Subject must be at least 4 characters and description at least 10 characters.");
      return;
    }
    try {
      await govApi.submitGrievance({ category, subject: subject.trim(), description: description.trim() });
      setSubject("");
      setDescription("");
      setMsg("Grievance submitted securely to the backend administration queue.");
      loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit grievance ticket.");
    }
  };

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Citizen Grievance & Correction Desk</Typography>
        <Typography variant="body2" color="text.secondary">
          Report outdated scheme criteria, office delays, eligibility disputes, or accessibility concerns.
        </Typography>
      </div>

      {error && <Alert severity="error">{error}</Alert>}
      {msg && <Alert severity="success">{msg}</Alert>}

      <Card component="form" onSubmit={handleSubmit}>
        <CardContent>
          <Stack spacing={2}>
            <TextField select label="Grievance Category" value={category} onChange={(e) => setCategory(e.target.value)} fullWidth>
              <MenuItem value="ELIGIBILITY_DISPUTE">Eligibility Rule Dispute / Clarification</MenuItem>
              <MenuItem value="OUTDATED_INFO">Outdated Scheme / Source Info</MenuItem>
              <MenuItem value="OFFICE_DELAY">Government Office Delay</MenuItem>
              <MenuItem value="MISSING_BENEFIT">Missing Benefit Disbursement</MenuItem>
              <MenuItem value="PORTAL_ERROR">Official Portal Error</MenuItem>
              <MenuItem value="ACCESSIBILITY">Accessibility Issue</MenuItem>
            </TextField>
            <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} required fullWidth />
            <TextField
              label="Detailed Description (min 10 chars)"
              multiline
              minRows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              fullWidth
            />
            <Button type="submit" variant="contained" startIcon={<ReportProblem />} sx={{ alignSelf: "flex-start" }}>
              Submit Grievance Ticket
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Stack spacing={1.5}>
        <Typography variant="h6">My Submitted Tickets</Typography>
        {loading ? (
          <CircularProgress />
        ) : tickets.length === 0 ? (
          <Alert severity="info">No grievance tickets raised yet.</Alert>
        ) : (
          tickets.map((t) => (
            <Card key={t.id}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle1">{t.subject}</Typography>
                  <Chip size="small" label={t.status} color={t.status === "RESOLVED" ? "success" : "warning"} />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {t.category} · {new Date(t.created_at).toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {t.description}
                </Typography>
                {(t.admin_notes || t.resolution_note) && (
                  <Alert severity="info" sx={{ mt: 1 }}>
                    Admin Note: {t.admin_notes || t.resolution_note}
                  </Alert>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Stack>
  );
};
