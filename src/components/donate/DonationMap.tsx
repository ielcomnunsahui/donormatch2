import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DonationCentre } from "@/lib/donateTypes";
import { TIER_META } from "@/lib/donateTypes";
import { STATE_CENTROID_MAP, formatDistanceLabel, haversineKm } from "@/data/nigeriaCentroids";

const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

interface DonationMapProps {
  state: string;
  centres: DonationCentre[];
  selectedCentreId: string | null;
  onSelectCentre: (centre: DonationCentre) => void;
  userCoords: { lat: number; lng: number } | null;
}

/**
 * Computes tiny visual offset (~180m spiral) for centres that share identical city-centroid coords
 * so every marker on Leaflet remains clickable without altering the true coords used for Haversine math.
 */
function spreadOverlappingMarkers(centres: DonationCentre[]): Map<string, [number, number]> {
  const buckets = new Map<string, DonationCentre[]>();
  for (const c of centres) {
    if (c.latitude == null || c.longitude == null) continue;
    const key = `${Number(c.latitude).toFixed(4)},${Number(c.longitude).toFixed(4)}`;
    const list = buckets.get(key) ?? [];
    list.push(c);
    buckets.set(key, list);
  }

  const out = new Map<string, [number, number]>();
  for (const list of buckets.values()) {
    if (list.length === 1) {
      const c = list[0];
      out.set(c.id, [Number(c.latitude), Number(c.longitude)]);
    } else {
      list.forEach((c, idx) => {
        const angle = (idx / list.length) * Math.PI * 2;
        const radius = 0.0022 * (1 + Math.floor(idx / 8) * 0.65);
        out.set(c.id, [
          Number(c.latitude) + Math.sin(angle) * radius,
          Number(c.longitude) + Math.cos(angle) * radius,
        ]);
      });
    }
  }
  return out;
}

function makePinIcon(color: string, selected: boolean): L.DivIcon {
  const size = selected ? 30 : 22;
  const ring = selected ? "box-shadow:0 0 0 4px rgba(185,28,28,0.28), 0 6px 14px rgba(0,0,0,0.32);" : "box-shadow:0 3px 10px rgba(0,0,0,0.28);";
  return L.divIcon({
    className: "dm-map-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #ffffff;${ring}display:flex;align-items:center;justify-content:center;transition:transform 0.15s ease;">
      <span style="width:${selected ? 9 : 6}px;height:${selected ? 9 : 6}px;border-radius:9999px;background:#ffffff;display:block;"></span>
    </div>`,
  });
}

function makeUserIcon(): L.DivIcon {
  return L.divIcon({
    className: "dm-user-pin",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
      <span class="dm-user-pulse"></span>
      <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.55);display:block;"></span>
    </div>`,
  });
}

function escapePopupHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function DonationMap({
  state,
  centres,
  selectedCentreId,
  onSelectCentre,
  userCoords,
}: DonationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectCentre);
  onSelectRef.current = onSelectCentre;

  // Initialize Leaflet safely under React 19 StrictMode
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter = state && STATE_CENTROID_MAP[state]
      ? [STATE_CENTROID_MAP[state].lat, STATE_CENTROID_MAP[state].lng] as [number, number]
      : [9.082, 8.6753] as [number, number];

    const map = L.map(el, {
      center: initialCenter,
      zoom: state ? 10 : 6,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render markers, dashed distance line, and viewport framing whenever filters/GPS/selection change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const positions = spreadOverlappingMarkers(centres);
    const boundsPoints: L.LatLngExpression[] = [];

    for (const c of centres) {
      const pos = positions.get(c.id);
      if (!pos) continue;
      const tier = TIER_META[c.access_tier];
      const isSelected = c.id === selectedCentreId;

      let distNote = "";
      if (userCoords && c.latitude != null && c.longitude != null) {
        const km = haversineKm(userCoords.lat, userCoords.lng, Number(c.latitude), Number(c.longitude));
        distNote = `<div style="margin-top:4px;font-weight:600;color:#b91c1c;">${formatDistanceLabel(km, c.geo_precision)} away</div>`;
      }

      const marker = L.marker(pos, {
        icon: makePinIcon(tier.pinColor, isSelected),
        zIndexOffset: isSelected ? 900 : 100 - tier.rank * 10,
      });

      marker.bindPopup(
        `<div style="font-family:system-ui,sans-serif;min-width:170px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:${tier.pinColor};">${escapePopupHtml(tier.shortLabel)}</div>
          <div style="font-weight:700;font-size:13px;margin-top:2px;color:#0f172a;">${escapePopupHtml(c.facility_name)}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">${escapePopupHtml(c.city)}</div>
          ${distNote}
        </div>`,
      );

      marker.on("click", () => {
        onSelectRef.current(c);
      });

      marker.addTo(group);
      boundsPoints.push(pos);
    }

    // Live user GPS marker + dashed geodesic line to selected centre
    if (userCoords) {
      const userLatLng: [number, number] = [userCoords.lat, userCoords.lng];
      L.marker(userLatLng, {
        icon: makeUserIcon(),
        zIndexOffset: 1000,
      })
        .bindPopup('<strong style="font-family:system-ui,sans-serif;">Your live location</strong>')
        .addTo(group);
      boundsPoints.push(userLatLng);

      const selectedCentre = centres.find((c) => c.id === selectedCentreId);
      if (selectedCentre && selectedCentre.latitude != null && selectedCentre.longitude != null) {
        const destPos = positions.get(selectedCentre.id) ?? [
          Number(selectedCentre.latitude),
          Number(selectedCentre.longitude),
        ];
        L.polyline([userLatLng, destPos], {
          color: "#b91c1c",
          weight: 3,
          dashArray: "8 8",
          opacity: 0.85,
        }).addTo(group);
      }
    }

    if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [38, 38], maxZoom: 13 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 12);
    } else if (state && STATE_CENTROID_MAP[state]) {
      const sc = STATE_CENTROID_MAP[state];
      map.setView([sc.lat, sc.lng], 10);
    } else {
      map.setView([9.082, 8.6753], 6);
    }
  }, [state, centres, selectedCentreId, userCoords]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-muted shadow-card">
      <div ref={containerRef} className="h-[320px] w-full sm:h-[380px]" aria-label="Interactive Nigeria blood donation centres map" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Verified Partner
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-600" /> Confirmed Site
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Confirm First
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> Info / Screening
        </span>
        {userCoords && (
          <span className="inline-flex items-center gap-1.5 font-medium text-blue-700">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> You
          </span>
        )}
      </div>
    </div>
  );
}
