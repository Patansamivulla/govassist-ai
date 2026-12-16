import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  Grid2 as Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Delete, GroupAdd } from "@mui/icons-material";
import { govApi } from "../services/api";
import { FamilyMember } from "../types";

export const FamilyPage: React.FC = () => {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [label, setLabel] = useState("");
  const [relationship, setRelationship] = useState("Parent");
  const [age, setAge] = useState("55");
  const [gender, setGender] = useState("Female");
  const [occupation, setOccupation] = useState("Farmer");
  const [isStudent, setIsStudent] = useState(false);
  const [hasDisability, setHasDisability] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");

  const loadMembers = () => govApi.listFamilyMembers().then(setMembers);

  useEffect(() => {
    loadMembers();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!consent) {
      setError("Explicit household member consent confirmation is required.");
      return;
    }
    try {
      await govApi.addFamilyMember({
        member_label: label.trim() || `${relationship} Member`,
        relationship,
        age: age ? Number(age) : null,
        gender,
        occupation,
        education_level: null,
        annual_income: null,
        has_disability: hasDisability,
        is_student: isStudent,
        consent_confirmed: consent,
      });
      setLabel("");
      loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add family member.");
    }
  };

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Consent-Based Family Welfare Profiles</Typography>
        <Typography variant="body2" color="text.secondary">
          Discover scholarships, pensions, maternal aid, and health benefits for household members under shared jurisdiction rules.
        </Typography>
      </div>

      {error && <Alert severity="error">{error}</Alert>}

      <Card component="form" onSubmit={handleAdd}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField label="Member Nickname / Label" value={label} onChange={(e) => setLabel(e.target.value)} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField select label="Relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)} fullWidth>
                {["Parent", "Spouse", "Child", "Grandparent", "Sibling"].map((r) => (
                  <MenuItem key={r} value={r}>
                    {r}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6, sm: 2 }}>
              <TextField label="Age" type="number" value={age} onChange={(e) => setAge(e.target.value)} fullWidth />
            </Grid>
            <Grid size={{ xs: 6, sm: 2 }}>
              <TextField select label="Gender" value={gender} onChange={(e) => setGender(e.target.value)} fullWidth>
                {["Female", "Male", "Other"].map((g) => (
                  <MenuItem key={g} value={g}>
                    {g}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField label="Occupation" value={occupation} onChange={(e) => setOccupation(e.target.value)} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 8 }}>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <FormControlLabel control={<Checkbox checked={isStudent} onChange={(e) => setIsStudent(e.target.checked)} />} label="Student" />
                <FormControlLabel
                  control={<Checkbox checked={hasDisability} onChange={(e) => setHasDisability(e.target.checked)} />}
                  label="Has Disability (PwD)"
                />
                <FormControlLabel
                  control={<Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />}
                  label="Family Member Consent Confirmed"
                />
              </Stack>
            </Grid>
          </Grid>
          <Button type="submit" variant="contained" startIcon={<GroupAdd />} sx={{ mt: 2 }}>
            Add Family Member
          </Button>
        </CardContent>
      </Card>

      <Grid container spacing={2}>
        {members.map((m) => (
          <Grid key={m.id} size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <div>
                    <Typography variant="h6">{m.member_label}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {m.relationship} · Age {m.age ?? "N/A"} · {m.gender || "Any"} · {m.occupation || "Not specified"}
                    </Typography>
                  </div>
                  <Button color="error" size="small" startIcon={<Delete />} onClick={() => govApi.deleteFamilyMember(m.id).then(loadMembers)}>
                    Remove
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
};
