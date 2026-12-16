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
import { Save } from "@mui/icons-material";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGE_LABELS } from "../i18n/translations";
import { govApi } from "../services/api";
import { District, StateUT, SupportedLanguage, UserProfile } from "../types";

export const ProfilePage: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const [states, setStates] = useState<StateUT[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [saved, setSaved] = useState(false);
  const [profile, setProfile] = useState<UserProfile>({
    state_ut_id: null,
    district_id: null,
    city_village: "",
    residence_type: "RURAL",
    age: null,
    gender: "MALE",
    annual_income: null,
    occupation: "",
    education_level: "",
    family_size: null,
    social_category: "GENERAL",
    is_bpl: false,
    has_disability: false,
    is_student: false,
    is_farmer: false,
    is_artisan: false,
    is_pregnant_or_lactating: false,
    owns_pucca_house: false,
    preferred_language: language,
  });

  useEffect(() => {
    govApi.getStatesUTs().then(setStates);
    govApi.getProfile().then((p) => {
      setProfile((prev) => ({
        ...p,
        state_ut_id: prev.state_ut_id || p.state_ut_id,
        district_id: prev.district_id || p.district_id,
        residence_type: prev.residence_type && prev.state_ut_id ? prev.residence_type : p.residence_type || "RURAL",
        gender: prev.gender && prev.state_ut_id ? prev.gender : p.gender || "MALE",
        social_category: prev.social_category && prev.state_ut_id ? prev.social_category : p.social_category || "GENERAL",
        preferred_language: language,
      }));
      if (p.state_ut_id) govApi.getDistricts(p.state_ut_id).then(setDistricts);
    });
  }, []);

  useEffect(() => {
    setProfile((prev) => ({ ...prev, preferred_language: language }));
  }, [language]);

  const handleStateChange = (stateId: string) => {
    setProfile((prev) => ({ ...prev, state_ut_id: stateId, district_id: null }));
    govApi.getDistricts(stateId).then(setDistricts);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await govApi.saveProfile(profile);
    setProfile(updated);
    setLanguage(updated.preferred_language);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>
          {t("profileTitle")}
        </Typography>
        <Alert severity="info" sx={{ mb: 3 }}>
          {t("profilePrivacyInfo")}
        </Alert>
        {saved && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {t("profileSavedAlert")}
          </Alert>
        )}

        <form onSubmit={handleSave}>
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                fullWidth
                required
                label={t("stateUtLabel")}
                value={profile.state_ut_id || ""}
                onChange={(e) => handleStateChange(e.target.value)}
              >
                {states.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name} ({s.jurisdiction_type})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                fullWidth
                label={t("districtLabel")}
                value={profile.district_id || ""}
                onChange={(e) => setProfile({ ...profile, district_id: e.target.value || null })}
              >
                <MenuItem value="">{t("selectDistrictOpt")}</MenuItem>
                {districts.map((d) => (
                  <MenuItem key={d.id} value={d.id}>
                    {d.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                label={t("cityVillageLabel")}
                value={profile.city_village || ""}
                onChange={(e) => setProfile({ ...profile, city_village: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                select
                fullWidth
                label={t("residenceLabel")}
                value={profile.residence_type || "RURAL"}
                onChange={(e) => setProfile({ ...profile, residence_type: e.target.value as "RURAL" | "URBAN" })}
              >
                <MenuItem value="RURAL">{t("rural")}</MenuItem>
                <MenuItem value="URBAN">{t("urban")}</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                type="number"
                fullWidth
                label={t("ageLabel")}
                value={profile.age ?? ""}
                onChange={(e) => setProfile({ ...profile, age: e.target.value ? Number(e.target.value) : null })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                select
                fullWidth
                label={t("genderLabel")}
                value={profile.gender || "MALE"}
                onChange={(e) => setProfile({ ...profile, gender: e.target.value as "MALE" | "FEMALE" | "OTHER" })}
              >
                <MenuItem value="MALE">{t("male")}</MenuItem>
                <MenuItem value="FEMALE">{t("female")}</MenuItem>
                <MenuItem value="OTHER">{t("other")}</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                type="number"
                fullWidth
                label={t("incomeLabel")}
                value={profile.annual_income ?? ""}
                onChange={(e) => setProfile({ ...profile, annual_income: e.target.value ? Number(e.target.value) : null })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                select
                fullWidth
                label={t("socialCategoryLabel")}
                value={profile.social_category || "GENERAL"}
                onChange={(e) => setProfile({ ...profile, social_category: e.target.value as UserProfile["social_category"] })}
              >
                {["GENERAL", "OBC", "SC", "ST", "EWS", "MINORITY"].map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                label={t("occupationLabel")}
                value={profile.occupation || ""}
                onChange={(e) => setProfile({ ...profile, occupation: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                fullWidth
                label={t("educationLabel")}
                value={profile.education_level || ""}
                onChange={(e) => setProfile({ ...profile, education_level: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                type="number"
                fullWidth
                label={t("familySizeLabel")}
                value={profile.family_size ?? ""}
                onChange={(e) => setProfile({ ...profile, family_size: e.target.value ? Number(e.target.value) : null })}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Stack direction="row" flexWrap="wrap" gap={2}>
                <FormControlLabel
                  control={<Checkbox checked={Boolean(profile.is_bpl)} onChange={(e) => setProfile({ ...profile, is_bpl: e.target.checked })} />}
                  label={t("chkBpl")}
                />
                <FormControlLabel
                  control={<Checkbox checked={Boolean(profile.is_farmer)} onChange={(e) => setProfile({ ...profile, is_farmer: e.target.checked })} />}
                  label={t("chkFarmer")}
                />
                <FormControlLabel
                  control={<Checkbox checked={Boolean(profile.is_student)} onChange={(e) => setProfile({ ...profile, is_student: e.target.checked })} />}
                  label={t("chkStudent")}
                />
                <FormControlLabel
                  control={<Checkbox checked={Boolean(profile.is_artisan)} onChange={(e) => setProfile({ ...profile, is_artisan: e.target.checked })} />}
                  label={t("chkArtisan")}
                />
                <FormControlLabel
                  control={<Checkbox checked={Boolean(profile.has_disability)} onChange={(e) => setProfile({ ...profile, has_disability: e.target.checked })} />}
                  label={t("chkDisability")}
                />
                <FormControlLabel
                  control={<Checkbox checked={Boolean(profile.owns_pucca_house)} onChange={(e) => setProfile({ ...profile, owns_pucca_house: e.target.checked })} />}
                  label={t("chkPucca")}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={Boolean(profile.is_pregnant_or_lactating)}
                      onChange={(e) => setProfile({ ...profile, is_pregnant_or_lactating: e.target.checked })}
                    />
                  }
                  label={t("chkPregnant")}
                />
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                select
                fullWidth
                label={t("preferredLanguage")}
                value={profile.preferred_language}
                onChange={(e) => {
                  const nextLang = e.target.value as SupportedLanguage;
                  setProfile({ ...profile, preferred_language: nextLang });
                  setLanguage(nextLang);
                }}
              >
                {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                  <MenuItem key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Button type="submit" variant="contained" size="large" startIcon={<Save />}>
                {t("saveProfileBtn")}
              </Button>
            </Grid>
          </Grid>
        </form>
      </CardContent>
    </Card>
  );
};
