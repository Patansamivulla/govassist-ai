import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { ReportProblem } from "@mui/icons-material";
import { govApi } from "../services/api";
import { GrievanceTicket } from "../types";

export const GrievancesPage: React.FC = () => {
  const [tickets, setTickets] = useState<GrievanceTicket[]>([]);
  const [category, setCategory] = useState("SCHEME_DATA_CORRECTION");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState("");

  const loadTickets = () => govApi.listGrievances().then(setTickets);

  useEffect(() => {
    loadTickets();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    await govApi.submitGrievance({ category, subject: subject.trim(), description: description.trim() });
    setSubject("");
    setDescription("");
    setMsg("Grievance submitted securely and queued for administrator verification.");
    loadTickets();
  };

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Citizen Grievance & Correction Desk</Typography>
        <Typography variant="body2" color="text.secondary">
          Report outdated scheme criteria, incorrect office addresses, eligibility disputes, or accessibility concerns.
        </Typography>
      </div>

      {msg && <Alert severity="success">{msg}</Alert>}

      <Card component="form" onSubmit={handleSubmit}>
        <CardContent>
          <Stack spacing={2}>
            <TextField select label="Grievance Category" value={category} onChange={(e) => setCategory(e.target.value)} fullWidth>
              <MenuItem value="SCHEME_DATA_CORRECTION">Scheme Data / Eligibility Correction</MenuItem>
              <MenuItem value="OFFICE_LOCATION_ISSUE">Government Office / Map Pin Issue</MenuItem>
              <MenuItem value="ELIGIBILITY_DISPUTE">Eligibility Rule Clarification</MenuItem>
              <MenuItem value="PRIVACY_OR_SECURITY">Privacy / Security Concern</MenuItem>
            </TextField>
            <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} required fullWidth />
            <TextField
              label="Detailed Description"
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
        {tickets.length === 0 ? (
          <Alert severity="info">No grievance tickets raised yet.</Alert>
        ) : (
          tickets.map((t) => (
            <Card key={t.id}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle1">{t.subject}</Typography>
                  <Chip size="small" label={t.status} color={t.status === "RESOLVED" ? "success" : "warning"} />
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {t.description}
                </Typography>
                {t.resolution_note && (
                  <Alert severity="info" sx={{ mt: 1 }}>
                    Admin Note: {t.resolution_note}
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
