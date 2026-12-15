import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  Directions,
  LocationOn,
  Map as MapIcon,
  MyLocation,
  NearMe,
  OpenInNew,
  Search,
  Verified,
} from "@mui/icons-material";
import { ALL_36_STATES_UTS, DISTRICTS_BY_STATE } from "../../data/seedFallback";
import { useLanguage } from "../../context/LanguageContext";
import {
  findNearestPlacesForOffices,
  geocodeLocationText,
  NearbyPlaceMatch,
  reverseGeocodeLocation,
} from "../../services/locationFinder";
import { GovernmentOffice } from "../../types";

interface Props {
  offices: GovernmentOffice[];
  schemeName: string;
  defaultLocationText?: string;
}

const SEARCH_KEYWORD_BY_OFFICE_ID: Record<string, string> = {
  "off-csc-all": "Common Service Centre CSC Digital Seva Kendra",
  "off-panchayat-bdo": "Taluk Office Block Development Office Gram Panchayat",
  "off-ulb-housing": "Municipal Corporation Office",
  "off-bank-branch": "Nationalized Bank Branch",
  "off-indiapost": "India Post Office",
  "off-ayushman-mitra": "Ayushman Bharat Empanelled Hospital",
};

function inferStateIdFromLocation(locationText: string): string | null {
  const norm = locationText.trim().toLowerCase();
  if (!norm) return null;

  for (const st of ALL_36_STATES_UTS) {
    if (norm.includes(st.name.toLowerCase())) {
      return st.id;
    }
  }
  for (const [stateId, districts] of Object.entries(DISTRICTS_BY_STATE)) {
    for (const d of districts) {
      if (d.name.length >= 4 && norm.includes(d.name.toLowerCase())) {
        return stateId;
      }
    }
  }
  return null;
}

export const GoogleOfficeFinderMap: React.FC<Props> = ({ offices, schemeName, defaultLocationText = "" }) => {
  const { t } = useLanguage();
  const [manualLocation, setManualLocation] = useState(defaultLocationText);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string>("");
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlaceMatch[]>([]);
  const [searchingNearby, setSearchingNearby] = useState<boolean>(false);

  useEffect(() => {
    if (defaultLocationText && !manualLocation) {
      setManualLocation(defaultLocationText);
    }
  }, [defaultLocationText]);

  const detectedStateId = useMemo(() => inferStateIdFromLocation(manualLocation), [manualLocation]);

  // Filter out state-specific offices belonging to a different state than the user's location
  const relevantOffices = useMemo(() => {
    const isStateOnlyList = offices.length > 0 && offices.every((x) => x.jurisdiction_level !== "CENTRAL");
    return offices.filter((o) => {
      if (o.jurisdiction_level === "CENTRAL") return true;
      if (detectedStateId) return o.state_ut_id === detectedStateId;
      return isStateOnlyList;
    });
  }, [offices, detectedStateId]);

  const lookupNearestAtCoords = useCallback(
    async (lat: number, lng: number, targetOffices: GovernmentOffice[]) => {
      setSearchingNearby(true);
      try {
        const matches = await findNearestPlacesForOffices(lat, lng, targetOffices);
        setNearbyPlaces(matches);
      } finally {
        setSearchingNearby(false);
      }
    },
    []
  );

  const handleRequestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoStatus("Browser geolocation is unavailable. Enter your city, district, or state manually below.");
      return;
    }
    setGeoStatus("Detecting your current location...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);

        const resolved = await reverseGeocodeLocation(coords.lat, coords.lng);
        const label = resolved?.label || "";
        if (label) {
          setManualLocation(label);
          setGeoStatus(`Detected Location: ${label} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
        } else {
          setGeoStatus(
            `Detected GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}). Searching nearest offices around your coordinates...`
          );
        }

        const nextStateId = inferStateIdFromLocation(label || manualLocation);
        const isStateOnly = offices.length > 0 && offices.every((x) => x.jurisdiction_level !== "CENTRAL");
        const scopedOffices = offices.filter((o) => {
          if (o.jurisdiction_level === "CENTRAL") return true;
          if (nextStateId) return o.state_ut_id === nextStateId;
          return isStateOnly;
        });

        await lookupNearestAtCoords(coords.lat, coords.lng, scopedOffices);
      },
      () => {
        setGeoStatus("Location permission denied. Enter your city, district, or state manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [lookupNearestAtCoords, manualLocation, offices]);

  // If the user already granted geolocation permission previously, detect nearest offices automatically
  useEffect(() => {
    let active = true;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((res) => {
          if (active && res.state === "granted" && !userCoords) {
            handleRequestLocation();
          }
        })
        .catch(() => {
          /* ignore unsupported permissions API */
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const handleSearchManualLocation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!manualLocation.trim()) return;
    setGeoStatus(`Finding nearest authorized centres around "${manualLocation.trim()}"...`);
    setSearchingNearby(true);
    try {
      const coords = await geocodeLocationText(manualLocation);
      if (coords) {
        setUserCoords(coords);
        setGeoStatus(`Location resolved: ${manualLocation.trim()} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
        await lookupNearestAtCoords(coords.lat, coords.lng, relevantOffices);
      } else {
        setGeoStatus(
          `Using "${manualLocation.trim()}" for Google Maps search links below.`
        );
        setSearchingNearby(false);
      }
    } catch {
      setSearchingNearby(false);
    }
  };

  const getSearchKeyword = (office: GovernmentOffice) =>
    SEARCH_KEYWORD_BY_OFFICE_ID[office.id] || office.office_type;

  const getLocationAnchor = (office: GovernmentOffice) => {
    if (manualLocation.trim()) return manualLocation.trim();
    if (userCoords) return `${userCoords.lat},${userCoords.lng}`;
    if (office.jurisdiction_level !== "CENTRAL" && office.city_village) return office.city_village;
    return "India";
  };

  const buildNearbySearchUrl = (office: GovernmentOffice) => {
    const keyword = getSearchKeyword(office);
    const anchor = getLocationAnchor(office);
    const query = anchor === "India" ? `${keyword} near me` : `${keyword} near ${anchor}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  };

  const buildGoogleMapsDirectionsUrl = (office: GovernmentOffice) => {
    const origin = userCoords ? `${userCoords.lat},${userCoords.lng}` : manualLocation.trim();
    const keyword = getSearchKeyword(office);
    const anchor = getLocationAnchor(office);
    const dest =
      office.latitude != null && office.longitude != null
        ? `${office.latitude},${office.longitude}`
        : anchor === "India"
          ? keyword
          : `${keyword} near ${anchor}`;
    const base = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
    return origin ? `${base}&origin=${encodeURIComponent(origin)}` : base;
  };

  const buildPlaceDirectionsUrl = (place: NearbyPlaceMatch) => {
    const origin = userCoords ? `${userCoords.lat},${userCoords.lng}` : manualLocation.trim();
    const dest = `${place.latitude},${place.longitude}`;
    const base = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
    const withPlace = place.place_id ? `${base}&destination_place_id=${encodeURIComponent(place.place_id)}` : base;
    return origin ? `${withPlace}&origin=${encodeURIComponent(origin)}` : withPlace;
  };

  return (
    <Card variant="outlined" sx={{ mt: 2 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          {t("whereNeedToGoTitle")}
        </Typography>

        <Box component="form" onSubmit={handleSearchManualLocation} sx={{ mb: 2 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2}>
            <TextField
              size="small"
              fullWidth
              label={t("yourLocationLabel")}
              placeholder="e.g., Chennai, Tamil Nadu or your Village / District / State"
              value={manualLocation}
              onChange={(e) => setManualLocation(e.target.value)}
            />
            <Button
              type="submit"
              variant="outlined"
              startIcon={<Search />}
              disabled={!manualLocation.trim() || searchingNearby}
              sx={{ whiteSpace: "nowrap" }}
            >
              Find Nearest
            </Button>
            <Button
              variant="contained"
              startIcon={<MyLocation />}
              onClick={handleRequestLocation}
              disabled={searchingNearby}
              sx={{ whiteSpace: "nowrap" }}
            >
              {t("useMyLocation")}
            </Button>
          </Stack>
        </Box>

        {geoStatus && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {geoStatus}
          </Alert>
        )}

        {searchingNearby && (
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2, p: 1.5, bgcolor: "#F8FAFC", borderRadius: 1 }}>
            <CircularProgress size={18} />
            <Typography variant="body2">Searching nearest physical offices and service centres around your location...</Typography>
          </Stack>
        )}

        {!searchingNearby && userCoords && nearbyPlaces.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }}>
            No live directory pins returned at your exact GPS right now. Click{" "}
            <strong>Find Nearby on Google Maps</strong> below to open all nearby CSC / Government offices around your coordinates in Google Maps.
          </Alert>
        )}

        {!searchingNearby && nearbyPlaces.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" mb={1}>
              <NearMe color="primary" fontSize="small" />
              <Typography variant="subtitle1" fontWeight={700}>
                Nearest Offices Found Around You ({nearbyPlaces.length})
              </Typography>
            </Stack>
            <Stack spacing={1.5}>
              {nearbyPlaces.map((place, index) => (
                <Box
                  key={place.id}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: index === 0 ? "2px solid #1E40AF" : "1px solid #CBD5E1",
                    bgcolor: index === 0 ? "#EFF6FF" : "#FFFFFF",
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" mb={0.75} flexWrap="wrap">
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      {index === 0 && <Chip label="CLOSEST TO YOU" size="small" color="primary" />}
                      <Chip label={place.office_type} size="small" variant="outlined" />
                      <Chip label={`${place.distance_km} km away (~${place.eta_minutes} min)`} size="small" color="success" />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Source: {place.source_label}
                    </Typography>
                  </Stack>
                  <Typography variant="subtitle2" fontWeight={700}>
                    {place.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                    <LocationOn fontSize="inherit" /> {place.address}
                  </Typography>
                  <Stack direction="row" spacing={1.5} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<Directions />}
                      href={buildPlaceDirectionsUrl(place)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t("openGoogleMapsDirections")}
                    </Button>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<MapIcon />}
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.latitude},${place.longitude}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Pin on Map
                    </Button>
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Box>
        )}

        <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
          Authorized Government Desk Types for {schemeName} ({relevantOffices.length})
        </Typography>

        {relevantOffices.length === 0 ? (
          <Alert severity="info">
            No physical office visit is specified for <strong>{schemeName}</strong> in{" "}
            <strong>{manualLocation.trim() || "your location"}</strong>. Refer to the official portal link above.
          </Alert>
        ) : (
          <Stack spacing={2}>
            {relevantOffices.map((office) => (
              <Box
                key={office.id}
                sx={{ p: 2, borderRadius: 2, border: "1px solid #CBD5E1", bgcolor: "#F8FAFC" }}
              >
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" mb={1} flexWrap="wrap">
                  <Chip label={office.office_type} size="small" color="primary" />
                  <Chip icon={<Verified />} label={office.verification_status} size="small" color="success" />
                </Stack>
                <Typography variant="subtitle1" fontWeight={700}>
                  {office.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  <LocationOn fontSize="inherit" />{" "}
                  {office.jurisdiction_level === "CENTRAL" && manualLocation.trim()
                    ? `Nearest branch in ${manualLocation.trim()} — ${office.address_line}`
                    : office.address_line}
                </Typography>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" display="block">
                  <strong>{t("officialContact")}:</strong> {office.official_contact}
                </Typography>
                {office.working_hours && (
                  <Typography variant="caption" display="block">
                    <strong>{t("workingHours")}:</strong> {office.working_hours}
                  </Typography>
                )}
                <Stack direction="row" spacing={1.5} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
                  <Button
                    variant="contained"
                    size="medium"
                    startIcon={<MapIcon />}
                    href={buildNearbySearchUrl(office)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {manualLocation.trim() ? `Show All Nearby (${manualLocation.trim()})` : "Find Nearby on Google Maps"}
                  </Button>
                  <Button
                    variant="outlined"
                    size="medium"
                    startIcon={<Directions />}
                    href={buildGoogleMapsDirectionsUrl(office)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("openGoogleMapsDirections")}
                  </Button>
                  {office.official_website && (
                    <Button
                      variant="outlined"
                      size="medium"
                      endIcon={<OpenInNew />}
                      href={office.official_website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t("officialPortal")}
                    </Button>
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
                  {t("officialSource")}:{" "}
                  <Link href={office.official_source_url} target="_blank" rel="noopener noreferrer">
                    {office.official_source_url}
                  </Link>
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
};
