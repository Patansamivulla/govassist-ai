import { GovernmentOffice } from "../types";

export interface NearbyPlaceMatch {
  id: string;
  name: string;
  address: string;
  office_type: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  eta_minutes: number;
  source_label: "Google Places" | "OpenStreetMap Directory";
  place_id?: string;
}

export interface ReverseGeoResult {
  label: string;
  city?: string;
  district?: string;
  state?: string;
}

declare global {
  interface Window {
    google?: {
      maps?: {
        LatLng: new (lat: number, lng: number) => unknown;
        Geocoder: new () => {
          geocode: (
            req: { location?: { lat: number; lng: number }; address?: string },
            cb: (results: GoogleGeoResult[] | null, status: string) => void
          ) => void;
        };
        places?: {
          PlacesService: new (attr: Element) => {
            textSearch: (
              req: { query: string; location: unknown; radius: number },
              cb: (results: GooglePlaceResult[] | null, status: string) => void
            ) => void;
          };
        };
      };
    };
    gm_authFailure?: () => void;
  }
}

interface GoogleGeoResult {
  formatted_address?: string;
  geometry?: { location: { lat: () => number; lng: () => number } };
  address_components?: Array<{ long_name: string; types: string[] }>;
}

interface GooglePlaceResult {
  place_id?: string;
  name?: string;
  formatted_address?: string;
  vicinity?: string;
  geometry?: { location: { lat: () => number; lng: () => number } };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

let mapsSdkPromise: Promise<boolean> | null = null;

function loadGoogleMapsPlacesSdk(): Promise<boolean> {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return Promise.resolve(false);
  if (window.google?.maps?.places) return Promise.resolve(true);
  if (mapsSdkPromise) return mapsSdkPromise;

  mapsSdkPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (!settled) {
        settled = true;
        resolve(ok);
      }
    };

    window.gm_authFailure = () => finish(false);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => finish(Boolean(window.google?.maps));
    script.onerror = () => finish(false);
    setTimeout(() => finish(false), 3500);
    document.head.appendChild(script);
  });

  return mapsSdkPromise;
}

export async function reverseGeocodeLocation(lat: number, lng: number): Promise<ReverseGeoResult | null> {
  // 1. Try OpenStreetMap Nominatim Reverse Geocoding first / fast (<1s) or in parallel with Google Geocoder
  const nominatimPromise = (async (): Promise<ReverseGeoResult | null> => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&accept-language=en`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!resp.ok) return null;
      const data = await resp.json();
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.village || addr.suburb || addr.neighbourhood || addr.county;
      const district = addr.state_district || addr.county;
      const state = addr.state;
      const parts = Array.from(new Set([city, district, state].filter(Boolean) as string[]));
      if (parts.length === 0 && !data.display_name) return null;
      return {
        label: parts.join(", ") || data.display_name,
        city,
        district,
        state,
      };
    } catch {
      return null;
    }
  })();

  const sdkOk = await loadGoogleMapsPlacesSdk();
  if (sdkOk && window.google?.maps?.Geocoder) {
    const googleRes = await new Promise<ReverseGeoResult | null>((resolve) => {
      const t = setTimeout(() => resolve(null), 2500);
      try {
        const geocoder = new window.google!.maps!.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          clearTimeout(t);
          if (status !== "OK" || !results?.length) return resolve(null);
          const comps = results[0].address_components || [];
          const city =
            comps.find((c) => c.types.includes("locality"))?.long_name ||
            comps.find((c) => c.types.includes("sublocality_level_1"))?.long_name;
          const district = comps.find((c) => c.types.includes("administrative_area_level_2"))?.long_name;
          const state = comps.find((c) => c.types.includes("administrative_area_level_1"))?.long_name;
          const parts = Array.from(new Set([city, district, state].filter(Boolean) as string[]));
          resolve({
            label: parts.join(", ") || results[0].formatted_address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            city,
            district,
            state,
          });
        });
      } catch {
        clearTimeout(t);
        resolve(null);
      }
    });
    if (googleRes) return googleRes;
  }

  return await nominatimPromise;
}

export async function geocodeLocationText(locationText: string): Promise<{ lat: number; lng: number } | null> {
  const q = locationText.trim();
  if (!q) return null;

  const sdkOk = await loadGoogleMapsPlacesSdk();
  if (sdkOk && window.google?.maps?.Geocoder) {
    const coords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
      const t = setTimeout(() => resolve(null), 2500);
      try {
        const geocoder = new window.google!.maps!.Geocoder();
        geocoder.geocode({ address: `${q}, India` }, (results, status) => {
          clearTimeout(t);
          if (status !== "OK" || !results?.length || !results[0].geometry) return resolve(null);
          const loc = results[0].geometry.location;
          resolve({ lat: loc.lat(), lng: loc.lng() });
        });
      } catch {
        clearTimeout(t);
        resolve(null);
      }
    });
    if (coords) return coords;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=1&q=${encodeURIComponent(q)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!resp.ok) return null;
    const items = await resp.json();
    if (Array.isArray(items) && items.length > 0) {
      return { lat: Number(items[0].lat), lng: Number(items[0].lon) };
    }
  } catch {
    // ignore network error
  }
  return null;
}

function getQueryTermsForOffice(office: GovernmentOffice): string[] {
  switch (office.id) {
    case "off-csc-all":
      return ["e-Seva", "Common Service Centre", "CSC"];
    case "off-panchayat-bdo":
      return ["Taluk Office", "Tahsildar Office", "Block Development Office", "Panchayat Office"];
    case "off-ulb-housing":
      return ["Municipal Corporation", "Municipality Office"];
    case "off-bank-branch":
      return ["State Bank of India", "Bank Branch"];
    case "off-indiapost":
      return ["Post Office", "India Post"];
    case "off-ayushman-mitra":
      return ["Government Hospital", "Hospital"];
    default:
      return [office.office_type];
  }
}

async function searchGooglePlacesNewApi(
  lat: number,
  lng: number,
  offices: GovernmentOffice[]
): Promise<NearbyPlaceMatch[]> {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return [];

  const collected: NearbyPlaceMatch[] = [];
  await Promise.all(
    offices.slice(0, 3).map(async (office) => {
      const terms = getQueryTermsForOffice(office);
      const textQuery = terms.slice(0, 2).join(" OR ");
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const resp = await fetch("https://places.googleapis.com/v1/places:searchText", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location",
          },
          body: JSON.stringify({
            textQuery,
            maxResultCount: 4,
            locationBias: {
              circle: {
                center: { latitude: lat, longitude: lng },
                radius: 15000.0,
              },
            },
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!resp.ok) return;
        const data = await resp.json();
        const places: Array<{
          id?: string;
          displayName?: { text?: string };
          formattedAddress?: string;
          location?: { latitude?: number; longitude?: number };
        }> = data.places || [];
        for (const p of places) {
          const pLat = p.location?.latitude;
          const pLng = p.location?.longitude;
          const name = p.displayName?.text;
          if (pLat == null || pLng == null || !name) continue;
          const dist = haversineKm(lat, lng, pLat, pLng);
          if (dist > 45) continue;
          collected.push({
            id: `gpnew-${p.id || `${pLat}-${pLng}`}`,
            name,
            address: p.formattedAddress || "Address on Google Maps",
            office_type: office.office_type,
            latitude: pLat,
            longitude: pLng,
            distance_km: dist,
            eta_minutes: Math.max(3, Math.round((dist / 25) * 60)),
            source_label: "Google Places",
            place_id: p.id,
          });
        }
      } catch {
        // fallback handled below
      }
    })
  );

  return collected;
}

async function searchGooglePlacesLegacySdk(
  lat: number,
  lng: number,
  offices: GovernmentOffice[]
): Promise<NearbyPlaceMatch[]> {
  const sdkOk = await loadGoogleMapsPlacesSdk();
  if (!sdkOk || !window.google?.maps?.places?.PlacesService || !window.google.maps.LatLng) {
    return [];
  }

  const dummyDiv = document.createElement("div");
  const service = new window.google.maps.places.PlacesService(dummyDiv);
  const center = new window.google.maps.LatLng(lat, lng);

  const collected: NearbyPlaceMatch[] = [];
  await Promise.all(
    offices.slice(0, 3).map(
      (office) =>
        new Promise<void>((resolve) => {
          const t = setTimeout(() => resolve(), 3500);
          const terms = getQueryTermsForOffice(office);
          const query = terms.slice(0, 2).join(" OR ");
          try {
            service.textSearch({ query, location: center, radius: 15000 }, (results, status) => {
              clearTimeout(t);
              if (status === "OK" && Array.isArray(results)) {
                for (const r of results.slice(0, 3)) {
                  if (!r.geometry?.location || !r.name) continue;
                  const pLat = r.geometry.location.lat();
                  const pLng = r.geometry.location.lng();
                  const dist = haversineKm(lat, lng, pLat, pLng);
                  if (dist > 45) continue;
                  collected.push({
                    id: `gp-${r.place_id || `${pLat}-${pLng}`}`,
                    name: r.name,
                    address: r.formatted_address || r.vicinity || "Address on Google Maps",
                    office_type: office.office_type,
                    latitude: pLat,
                    longitude: pLng,
                    distance_km: dist,
                    eta_minutes: Math.max(3, Math.round((dist / 25) * 60)),
                    source_label: "Google Places",
                    place_id: r.place_id,
                  });
                }
              }
              resolve();
            });
          } catch {
            clearTimeout(t);
            resolve();
          }
        })
    )
  );

  return collected;
}

async function searchOsmOverpassFast(
  lat: number,
  lng: number,
  offices: GovernmentOffice[]
): Promise<NearbyPlaceMatch[]> {
  // Use indexed OSM tag filters only (no regex scans) so Overpass responds quickly even in dense metros
  const clauses: string[] = [];
  const hasCscOrBlock = offices.some(
    (o) => o.id === "off-csc-all" || o.id === "off-panchayat-bdo" || o.id === "off-ulb-housing"
  );
  if (hasCscOrBlock) {
    clauses.push(`nwr(around:12000,${lat},${lng})["office"="government"];`);
    clauses.push(`nwr(around:12000,${lat},${lng})["amenity"="townhall"];`);
    clauses.push(`nwr(around:8000,${lat},${lng})["amenity"="post_office"];`);
  }
  if (offices.some((o) => o.id === "off-indiapost")) {
    clauses.push(`nwr(around:8000,${lat},${lng})["amenity"="post_office"];`);
  }
  if (offices.some((o) => o.id === "off-bank-branch")) {
    clauses.push(`node(around:5000,${lat},${lng})["amenity"="bank"];`);
  }
  if (offices.some((o) => o.id === "off-ayushman-mitra")) {
    clauses.push(`nwr(around:10000,${lat},${lng})["amenity"="hospital"];`);
  }

  if (clauses.length === 0) return [];
  const queryBody = `[out:json][timeout:8];(${clauses.join("")});out center 25;`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(queryBody)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const json = await resp.json();
    const elements: Array<{
      id: number;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    }> = json.elements || [];

    const matches: NearbyPlaceMatch[] = [];
    for (const el of elements) {
      const pLat = el.lat ?? el.center?.lat;
      const pLon = el.lon ?? el.center?.lon;
      const tags = el.tags || {};
      const name = tags.name || tags["name:en"];
      if (pLat == null || pLon == null || !name) continue;

      const dist = haversineKm(lat, lng, pLat, pLon);
      let inferredType = offices[0]?.office_type || "Government Office";
      if (tags.amenity === "post_office") inferredType = "India Post Office";
      else if (tags.amenity === "bank") inferredType = "Scheduled Commercial Bank";
      else if (tags.amenity === "hospital") inferredType = "Hospital / Health Centre";
      else if (/eseva|e-seva|csc|meeseva|common service/i.test(name)) inferredType = "Common Service Centre (CSC)";
      else if (tags.office === "government" || tags.amenity === "townhall") inferredType = "Government / Taluk / Municipal Office";

      const addrParts = [tags["addr:street"], tags["addr:suburb"], tags["addr:city"], tags["addr:postcode"]].filter(Boolean);
      matches.push({
        id: `osm-${el.id}`,
        name,
        address: addrParts.join(", ") || "Verified OpenStreetMap pin",
        office_type: inferredType,
        latitude: pLat,
        longitude: pLon,
        distance_km: dist,
        eta_minutes: Math.max(3, Math.round((dist / 25) * 60)),
        source_label: "OpenStreetMap Directory",
      });
    }
    return matches;
  } catch {
    return [];
  }
}

async function searchNominatimBounded(
  lat: number,
  lng: number,
  offices: GovernmentOffice[]
): Promise<NearbyPlaceMatch[]> {
  // ~18km bounding box around user GPS coordinates
  const dLat = 0.16;
  const dLon = 0.18;
  const viewbox = `${(lng - dLon).toFixed(4)},${(lat + dLat).toFixed(4)},${(lng + dLon).toFixed(4)},${(lat - dLat).toFixed(4)}`;

  const querySpecs: Array<{ q: string; type: string }> = [];
  if (offices.some((o) => o.id === "off-csc-all" || o.id === "off-panchayat-bdo" || o.id === "off-ulb-housing")) {
    querySpecs.push({ q: "Taluk Office", type: "Taluk / Block Office" });
    querySpecs.push({ q: "[townhall]", type: "Municipal / Taluk / Panchayat Office" });
    querySpecs.push({ q: "[post_office]", type: "India Post / Citizen Facilitation" });
  } else if (offices.some((o) => o.id === "off-indiapost")) {
    querySpecs.push({ q: "[post_office]", type: "India Post Office" });
  } else if (offices.some((o) => o.id === "off-bank-branch")) {
    querySpecs.push({ q: "[bank]", type: "Scheduled Commercial Bank" });
  } else if (offices.some((o) => o.id === "off-ayushman-mitra")) {
    querySpecs.push({ q: "[hospital]", type: "Hospital / Health Centre" });
  }

  const collected: NearbyPlaceMatch[] = [];
  for (const spec of querySpecs.slice(0, 3)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&bounded=1&limit=4&viewbox=${encodeURIComponent(viewbox)}&q=${encodeURIComponent(spec.q)}`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) continue;
      const items: Array<{
        place_id: number;
        lat: string;
        lon: string;
        name?: string;
        display_name?: string;
      }> = await resp.json();
      for (const item of items) {
        const pLat = Number(item.lat);
        const pLng = Number(item.lon);
        const name = item.name || item.display_name?.split(",")[0];
        if (!Number.isFinite(pLat) || !Number.isFinite(pLng) || !name) continue;
        const dist = haversineKm(lat, lng, pLat, pLng);
        collected.push({
          id: `nom-${item.place_id}`,
          name,
          address: item.display_name || "Verified OpenStreetMap location",
          office_type: spec.type,
          latitude: pLat,
          longitude: pLng,
          distance_km: dist,
          eta_minutes: Math.max(3, Math.round((dist / 25) * 60)),
          source_label: "OpenStreetMap Directory",
        });
      }
    } catch {
      // continue to next spec
    }
  }
  return collected;
}

export async function findNearestPlacesForOffices(
  lat: number,
  lng: number,
  offices: GovernmentOffice[]
): Promise<NearbyPlaceMatch[]> {
  if (offices.length === 0) return [];

  let raw = await searchGooglePlacesNewApi(lat, lng, offices);
  if (raw.length === 0) {
    raw = await searchGooglePlacesLegacySdk(lat, lng, offices);
  }
  if (raw.length === 0) {
    raw = await searchOsmOverpassFast(lat, lng, offices);
  }
  if (raw.length === 0) {
    raw = await searchNominatimBounded(lat, lng, offices);
  }

  // Deduplicate by lowercase name and return closest locations sorted by distance
  const seen = new Set<string>();
  const deduped: NearbyPlaceMatch[] = [];
  raw.sort((a, b) => a.distance_km - b.distance_km);

  for (const item of raw) {
    const key = item.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 6) break;
  }
  return deduped;
}
