import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2 as Grid,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { CloudUpload, Delete, Sync, VerifiedUser } from "@mui/icons-material";
import { ALL_36_STATES_UTS, CATEGORIES } from "../data/seedFallback";
import { govApi } from "../services/api";
import { GrievanceTicket, SchemeDetail } from "../types";

export const AdminDashboardPage: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [schemes, setSchemes] = useState<SchemeDetail[]>([]);
  const [analytics, setAnalytics] = useState<Awaited<ReturnType<typeof govApi.getAdminAnalytics>> | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; email: string; full_name: string; role: string; is_active: boolean }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actor_email: string; action: string; entity_type: string; created_at: string }>>([]);
  const [grievances, setGrievances] = useState<GrievanceTicket[]>([]);
  const [detailedAnalytics, setDetailedAnalytics] = useState<Awaited<ReturnType<typeof govApi.getAdminDetailedAnalytics>> | null>(null);
  const [errorBanner, setErrorBanner] = useState("");

  const [newName, setNewName] = useState("");
  const [newStateId, setNewStateId] = useState("");
  const [newCatSlug, setNewCatSlug] = useState("social-welfare");
  const [newSourceUrl, setNewSourceUrl] = useState("");
  const [newBenefits, setNewBenefits] = useState("");
  const [newEligibility, setNewEligibility] = useState("");
  const [newIncomeLimit, setNewIncomeLimit] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [statusBanner, setStatusBanner] = useState("");

  const loadAll = async () => {
    setErrorBanner("");
    try {
      const [an, sc, us, lg, gr, det] = await Promise.all([
        govApi.getAdminAnalytics(),
        govApi.getAdminSchemes(),
        govApi.getAdminUsers(),
        govApi.getAdminAuditLogs(),
        govApi.listAdminGrievances(),
        govApi.getAdminDetailedAnalytics(),
      ]);
      setAnalytics(an);
      setSchemes(sc);
      setUsers(us);
      setAuditLogs(lg);
      setGrievances(gr);
      setDetailedAnalytics(det);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Administrator backend API rejected request or is unreachable. Verify ADMIN session and FastAPI server."
      );
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const addScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSourceUrl.trim()) return;
    const st = ALL_36_STATES_UTS.find((s) => s.id === newStateId);
    await govApi.createAdminScheme({
      scheme_code: `ADM-${Date.now().toString().slice(-5)}`,
      scheme_name: newName.trim(),
      jurisdiction_level: st ? st.jurisdiction_type : "CENTRAL",
      state_ut_id: st ? st.id : null,
      category_slug: newCatSlug,
      department_name: "Verified Government Department",
      description: newBenefits.trim() || "Official scheme added by administrator.",
      target_beneficiaries: "Eligible citizens per official notification",
      benefits_summary: newBenefits.trim() || "Refer to official portal",
      application_procedure: "Apply via official source portal or authorized service centre.",
      official_source_url: newSourceUrl.trim(),
      annual_income_limit: newIncomeLimit ? Number(newIncomeLimit) : null,
      eligibility_summary: newEligibility.trim() || "Pending official eligibility verification.",
    });
    setNewName("");
    setNewSourceUrl("");
    setNewBenefits("");
    setNewEligibility("");
    setNewIncomeLimit("");
    setStatusBanner("Scheme staged for verification.");
    loadAll();
  };

  const handleVerify = async (id: string) => {
    await govApi.verifyAdminScheme(id);
    setStatusBanner("Scheme marked VERIFIED.");
    loadAll();
  };

  const handleSyncCatalogToFirestore = async () => {
    const res = await govApi.syncVerifiedCatalogToFirestore();
    setStatusBanner(res.message);
    loadAll();
  };

  const handleOutdated = async (id: string) => {
    await govApi.markSchemeOutdated(id);
    setStatusBanner("Scheme marked OUTDATED.");
    loadAll();
  };

  const handleDelete = async (id: string) => {
    await govApi.deleteAdminScheme(id);
    setStatusBanner("Scheme removed.");
    loadAll();
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorBanner("");
    try {
      const batch = await govApi.uploadAdminDataset(file);
      setImportMsg(`Imported "${file.name}": ${batch.staged_rows} staged rows (${batch.duplicate_rows} duplicates skipped).`);
      loadAll();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "CSV/JSON dataset import failed.");
    }
  };

  const coverageRows = ALL_36_STATES_UTS.map((st) => ({
    ...st,
    stateCount: schemes.filter((s) => s.state_ut_id === st.id && s.verification_status === "VERIFIED").length,
  }));

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" flexWrap="wrap">
        <Box>
          <Typography variant="h4">Admin Data Governance & Analytics Console</Typography>
          <Typography variant="body2" color="text.secondary">
            Manage official schemes, eligibility rules, 36-jurisdiction coverage gaps, CSV/JSON imports, user accounts, and audit logs
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Sync />} onClick={handleSyncCatalogToFirestore}>
          Sync All Schemes & 36 States/UTs to Firestore
        </Button>
      </Stack>

      {errorBanner && (
        <Alert severity="error" onClose={() => setErrorBanner("")}>
          {errorBanner}
        </Alert>
      )}
      {statusBanner && (
        <Alert severity="success" onClose={() => setStatusBanner("")}>
          {statusBanner}
        </Alert>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="h4">{analytics?.verified_schemes ?? 0}</Typography>
              <Typography variant="body2" color="text.secondary">Verified Schemes</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="h4">{analytics?.total_users ?? 0}</Typography>
              <Typography variant="body2" color="text.secondary">Registered Accounts</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="h4">{analytics?.total_recommendations ?? 0}</Typography>
              <Typography variant="body2" color="text.secondary">AI Recommendations Served</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="h4">{analytics?.total_journeys ?? 0}</Typography>
              <Typography variant="body2" color="text.secondary">Tracked Applications</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label="Schemes & Eligibility CRUD" />
        <Tab label="CSV/JSON Import & Coverage (36)" />
        <Tab label="User Accounts & Categories" />
        <Tab label="Audit Logs" />
        <Tab label="Grievances & 2.0 Freshness" />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Add Official Scheme & Eligibility Conditions
              </Typography>
              <form onSubmit={addScheme}>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField size="small" fullWidth required label="Official Scheme Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField size="small" fullWidth required label="Official Source URL (gov.in / nic.in)" value={newSourceUrl} onChange={(e) => setNewSourceUrl(e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField select size="small" fullWidth label="Jurisdiction" value={newStateId} onChange={(e) => setNewStateId(e.target.value)}>
                      <MenuItem value="">All India (Central)</MenuItem>
                      {ALL_36_STATES_UTS.map((s) => (
                        <MenuItem key={s.id} value={s.id}>{s.name} ({s.jurisdiction_type})</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField select size="small" fullWidth label="Category" value={newCatSlug} onChange={(e) => setNewCatSlug(e.target.value)}>
                      {CATEGORIES.map((c) => (
                        <MenuItem key={c.slug} value={c.slug}>{c.name}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField size="small" fullWidth type="number" label="Annual Income Limit (INR, optional)" value={newIncomeLimit} onChange={(e) => setNewIncomeLimit(e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField size="small" fullWidth label="Benefits Summary" value={newBenefits} onChange={(e) => setNewBenefits(e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField size="small" fullWidth label="Eligibility Summary" value={newEligibility} onChange={(e) => setNewEligibility(e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Button type="submit" variant="contained" startIcon={<VerifiedUser />}>
                      Stage Scheme for Verification
                    </Button>
                  </Grid>
                </Grid>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Scheme Lifecycle Management</Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Scheme</TableCell>
                    <TableCell>Jurisdiction</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {schemes.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>{s.scheme_name}</TableCell>
                      <TableCell>{s.state_ut_name || s.jurisdiction_level}</TableCell>
                      <TableCell>
                        <Chip size="small" label={s.verification_status} color={s.verification_status === "VERIFIED" ? "success" : "warning"} />
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1}>
                          <Button size="small" variant="outlined" color="success" onClick={() => handleVerify(s.id)}>Verify</Button>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() =>
                              govApi
                                .verifyAdminFreshness(s.id)
                                .then((r) => {
                                  setStatusBanner(`Freshness check: ${r.freshness_status} (${r.last_verified_date})`);
                                  loadAll();
                                })
                                .catch((err) => setErrorBanner(err instanceof Error ? err.message : "Freshness check failed."))
                            }
                          >
                            Freshness
                          </Button>
                          <Button size="small" variant="outlined" color="warning" onClick={() => handleOutdated(s.id)}>Outdated</Button>
                          <Button size="small" variant="outlined" color="error" startIcon={<Delete />} onClick={() => handleDelete(s.id)}>Delete</Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Bulk CSV / JSON Dataset Import</Typography>
              <Alert severity="info" sx={{ mb: 2 }}>
                myScheme APIs via API Setu require partner credentials (`MYSCHEME_API_KEY` + Client ID). Use verified CSV/JSON uploads when direct partner keys are unconfigured.
              </Alert>
              <Button variant="outlined" component="label" startIcon={<CloudUpload />}>
                Upload CSV / JSON File
                <input type="file" hidden accept=".csv,.json" onChange={handleBulkUpload} />
              </Button>
              {importMsg && <Alert severity="success" sx={{ mt: 2 }}>{importMsg}</Alert>}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>36-Jurisdiction Coverage Matrix</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.8}>
                {coverageRows.map((c) => (
                  <Chip
                    key={c.id}
                    size="small"
                    label={`${c.code}: ${c.stateCount} state`}
                    color={c.stateCount > 0 ? "success" : "default"}
                    variant={c.stateCount > 0 ? "filled" : "outlined"}
                  />
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      )}

      {tab === 2 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>User Accounts</Typography>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Email</TableCell>
                      <TableCell>Role</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>{u.full_name}</TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell><Chip label={u.role} size="small" /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Scheme Categories ({CATEGORIES.length})</Typography>
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {CATEGORIES.map((c) => (
                    <Chip key={c.slug} label={c.name} color="primary" variant="outlined" />
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 3 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Immutable Administrator Audit Logs</Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Timestamp</TableCell>
                  <TableCell>Actor</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Entity</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {auditLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>{new Date(log.created_at).toLocaleString()}</TableCell>
                    <TableCell>{log.actor_email}</TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell>{log.entity_type}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {tab === 4 && (
        <Stack spacing={3}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="h4">{detailedAnalytics?.family_profiles_count ?? 0}</Typography>
                  <Typography variant="body2" color="text.secondary">Family Welfare Profiles</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="h4">{detailedAnalytics?.scanned_docs_count ?? 0}</Typography>
                  <Typography variant="body2" color="text.secondary">Consent OCR Scans</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="h4">{detailedAnalytics?.open_grievances ?? 0}</Typography>
                  <Typography variant="body2" color="text.secondary">Open Grievances</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="h4">{detailedAnalytics?.freshness_checks_count ?? 0}</Typography>
                  <Typography variant="body2" color="text.secondary">Freshness Audits</Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Recent Source Freshness Logs</Typography>
              {(detailedAnalytics?.recent_freshness_logs || []).length === 0 ? (
                <Alert severity="info">No freshness checks logged yet. Click Freshness on any scheme row to audit its official URL.</Alert>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Checked At</TableCell>
                      <TableCell>Auditor</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(detailedAnalytics?.recent_freshness_logs || []).map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>{new Date(log.checked_at).toLocaleString()}</TableCell>
                        <TableCell>{log.checked_by_email}</TableCell>
                        <TableCell><Chip size="small" label={log.freshness_status} color="success" /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Citizen Grievance Queue ({grievances.length})</Typography>
              {grievances.length === 0 ? (
                <Alert severity="info">No pending citizen grievances.</Alert>
              ) : (
                <Stack spacing={1.5}>
                  {grievances.map((g) => (
                    <Card key={g.id} variant="outlined">
                      <CardContent>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <div>
                            <Typography variant="subtitle1">{g.subject}</Typography>
                            <Typography variant="body2" color="text.secondary">{g.description}</Typography>
                            {(g.admin_notes || g.resolution_note) && (
                              <Typography variant="caption" color="primary">
                                Admin Note: {g.admin_notes || g.resolution_note}
                              </Typography>
                            )}
                          </div>
                          <Stack direction="row" spacing={1}>
                            <Chip size="small" label={g.status} color={g.status === "RESOLVED" ? "success" : "warning"} />
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() =>
                                govApi
                                  .updateAdminGrievance(g.id, "RESOLVED", "Reviewed & verified by administrator.")
                                  .then(loadAll)
                                  .catch((err) => setErrorBanner(err instanceof Error ? err.message : "Failed to resolve grievance."))
                              }
                            >
                              Mark Resolved
                            </Button>
                          </Stack>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Stack>
      )}
    </Stack>
  );
};
