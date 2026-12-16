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
  Grid2 as Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Delete, GroupAdd, Recommend } from "@mui/icons-material";
import { govApi } from "../services/api";
import { FamilyMember } from "../types";

export const FamilyPage: React.FC = () => {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const [relation, setRelation] = useState<FamilyMember["relation"]>("PARENT");
  const [age, setAge] = useState("55");
  const [gender, setGender] = useState("FEMALE");
  const [occupation, setOccupation] = useState("Farmer");
  const [isStudent, setIsStudent] = useState(false);
  const [hasDisability, setHasDisability] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [selectedRecs, setSelectedRecs] = useState<{
    memberName: string;
    items: Array<{ scheme_id: string; scheme_name: string; eligibility_status: string; match_score: number }>;
  } | null>(null);

  const loadMembers = () => {
    setLoading(true);
    govApi
      .listFamilyMembers()
      .then((res) => {
        setMembers(res);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load family profiles from backend API."))
      .finally(() => setLoading(false));
  };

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
        full_name: fullName.trim(),
        relation,
        age: age ? Number(age) : null,
        gender,
        occupation,
        has_disability: hasDisability,
        is_student: isStudent,
        consent_granted: consent,
      });
      setFullName("");
      loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add family member.");
    }
  };

  const viewRecommendations = async (member: FamilyMember) => {
    setError("");
    try {
      const res = await govApi.getFamilyMemberRecommendations(member.id);
      setSelectedRecs({
        memberName: member.full_name,
        items: res.recommendations.filter((r) => r.eligibility_status !== "NOT_ELIGIBLE").slice(0, 8),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load member recommendations.");
    }
  };

  const removeMember = async (id: string) => {
    try {
      await govApi.deleteFamilyMember(id);
      loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete family member.");
    }
  };

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Consent-Based Family Welfare Profiles</Typography>
        <Typography variant="body2" color="text.secondary">
          Evaluate scheme eligibility per consenting household member under shared State/UT rules.
        </Typography>
      </div>

      {error && <Alert severity="error">{error}</Alert>}

      <Card component="form" onSubmit={handleAdd}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField label="Member Full Name / Label" value={fullName} onChange={(e) => setFullName(e.target.value)} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Relation"
                value={relation}
                onChange={(e) => setRelation(e.target.value as FamilyMember["relation"])}
                fullWidth
              >
                {["PARENT", "SPOUSE", "CHILD", "DEPENDENT", "SELF"].map((r) => (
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
                {["FEMALE", "MALE", "OTHER"].map((g) => (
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

      {loading ? (
        <CircularProgress />
      ) : (
        <Grid container spacing={2}>
          {members.map((m) => (
            <Grid key={m.id} size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <div>
                        <Typography variant="h6">{m.full_name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {m.relation} · Age {m.age ?? "N/A"} · {m.gender || "Any"} · {m.occupation || "Not specified"}
                        </Typography>
                      </div>
                      <Button color="error" size="small" startIcon={<Delete />} onClick={() => removeMember(m.id)}>
                        Remove
                      </Button>
                    </Stack>
                    <Button size="small" variant="outlined" startIcon={<Recommend />} onClick={() => viewRecommendations(m)}>
                      Evaluate Eligible Schemes
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {selectedRecs && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Scheme Matches for {selectedRecs.memberName}
            </Typography>
            <Stack spacing={1}>
              {selectedRecs.items.map((rec) => (
                <Stack key={rec.scheme_id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1, borderBottom: "1px solid #E2E8F0" }}>
                  <Typography variant="body2">{rec.scheme_name}</Typography>
                  <Chip
                    size="small"
                    color={rec.eligibility_status === "LIKELY_ELIGIBLE" ? "success" : "warning"}
                    label={`${rec.eligibility_status.replace(/_/g, " ")} (${rec.match_score}%)`}
                  />
                </Stack>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
};
