import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LoaderCircle, RefreshCw, Wifi } from "lucide-react";
import type { DonationCentre } from "@/lib/donateTypes";
import { TIER_META } from "@/lib/donateTypes";
import { STATE_CENTROID_MAP, formatDistanceLabel, haversineKm } from "@/data/nigeriaCentroids";

// Fast, free, watermark-free tile layers (CARTO now returns "API KEY REQUIRED" placeholders!)
// Benchmarks on Lagos z13:
//   - Esri Light Gray Base: ~17 KB / ~365 ms (default for weak 2G/3G/Data-Saver)
//   - Esri World Topo Map:  ~26 KB / ~533 ms (default for standard networks — 4x faster than OSM)
//   - OpenStreetMap PNG:    ~40 KB / ~2300 ms (last-resort fallback only)
const TILE_LAYERS = {
  street: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Esri, OpenStreetMap contributors",
    maxZoom: 18,
    label: "Standard",
  },
  lite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Esri, OpenStreetMap contributors",
    maxZoom: 16,
    label: "Lite (Low Data)",
  },
  fallback: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 18,
    label: "Fallback",
  },
} as const;

type MapQualityMode = "street" | "lite";

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function detectWeakConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === "slow-2g" || conn.effectiveType === "2g" || conn.effectiveType === "3g";
}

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
  const ring = selected
    ? "box-shadow:0 0 0 4px rgba(185,28,28,0.28), 0 6px 14px rgba(0,0,0,0.32);"
    : "box-shadow:0 3px 10px rgba(0,0,0,0.28);";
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
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const fallbackLayerRef = useRef<L.TileLayer | null>(null);
  const markerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectCentre);
  onSelectRef.current = onSelectCentre;

  const [mode, setMode] = useState<MapQualityMode>(() => (detectWeakConnection() ? "lite" : "street"));
  const [tilesLoading, setTilesLoading] = useState<boolean>(true);
  const [tileErrors, setTileErrors] = useState<number>(0);
  const [retryTick, setRetryTick] = useState<number>(0);

  // Initialize Leaflet safely under React 19 StrictMode
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter =
      state && STATE_CENTROID_MAP[state]
        ? ([STATE_CENTROID_MAP[state].lat, STATE_CENTROID_MAP[state].lng] as [number, number])
        : ([9.082, 8.6753] as [number, number]);

    const map = L.map(el, {
      center: initialCenter,
      zoom: state ? 10 : 6,
      zoomControl: true,
      scrollWheelZoom: false,
      fadeAnimation: true,
    });

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    markerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    resizeObserver?.observe(el);

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      fallbackLayerRef.current = null;
      markerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach / swap weak-network-optimized tile layer with automatic per-tile retry & OSM fallback
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (fallbackLayerRef.current) {
      map.removeLayer(fallbackLayerRef.current);
      fallbackLayerRef.current = null;
    }

    const spec = TILE_LAYERS[mode];
    setTilesLoading(true);
    setTileErrors(0);

    let active = true;
    let errorCount = 0;
    let fallbackAdded = false;
    const retriedSrc = new Map<string, number>();

    const layer = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
      detectRetina: false, // Never pull 4x heavy @2x tiles on weak mobile connections
      updateWhenIdle: true, // Finish visible tiles before fetching panned regions
      updateWhenZooming: false,
      keepBuffer: 1, // Minimal off-screen tile pre-fetch to save bandwidth
      crossOrigin: true,
    }).addTo(map);

    layer.on("loading", () => {
      if (active) setTilesLoading(true);
    });
    layer.on("load", () => {
      if (active) setTilesLoading(false);
    });
    layer.on("tileerror", (ev: L.TileErrorEvent) => {
      if (!active) return;
      const img = ev.tile as HTMLImageElement | undefined;
      const baseSrc = img?.getAttribute("data-orig-src") || img?.src || "";
      const attempts = retriedSrc.get(baseSrc) ?? 0;

      // Retry dropped tiles twice with gentle backoff for flaky 2G/3G networks
      if (img && baseSrc && attempts < 2) {
        retriedSrc.set(baseSrc, attempts + 1);
        img.setAttribute("data-orig-src", baseSrc);
        const delay = attempts === 0 ? 1200 : 2800;
        window.setTimeout(() => {
          if (!active) return;
          const sep = baseSrc.includes("?") ? "&" : "?";
          img.src = `${baseSrc}${sep}dmr=${attempts + 1}`;
        }, delay);
        return;
      }

      errorCount += 1;
      setTileErrors(errorCount);

      // If Esri keeps failing on an unusual ISP, layer OpenStreetMap automatically
      if (!fallbackAdded && errorCount >= 3) {
        fallbackAdded = true;
        fallbackLayerRef.current = L.tileLayer(TILE_LAYERS.fallback.url, {
          attribution: TILE_LAYERS.fallback.attribution,
          maxZoom: TILE_LAYERS.fallback.maxZoom,
          detectRetina: false,
          updateWhenIdle: true,
          updateWhenZooming: false,
          keepBuffer: 1,
          crossOrigin: true,
        }).addTo(map);
      }
    });

    tileLayerRef.current = layer;

    // Auto-clear loading pill after 8s so UI never spins forever on offline networks
    const stallTimer = window.setTimeout(() => {
      if (active) setTilesLoading(false);
    }, 8000);

    return () => {
      active = false;
      window.clearTimeout(stallTimer);
      layer.off();
    };
  }, [mode, retryTick]);

  // Re-render markers, dashed distance line, and viewport framing whenever filters/GPS/selection change
  useEffect(() => {
    const map = mapRef.current;
    const group = markerGroupRef.current;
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
    <div className="relative overflow-hidden rounded-2xl border border-border bg-[#eef2f7] shadow-card">
      {/* Lightweight Low-Data Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3.5 py-2 text-xs">
        <div className="inline-flex items-center gap-1.5 text-muted-foreground">
          {tilesLoading ? (
            <>
              <LoaderCircle className="h-3.5 w-3.5 animate-spin text-primary" />
              <span>Loading map tiles…</span>
            </>
          ) : tileErrors > 0 ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-amber-600" />
              <span>Weak signal — pins &amp; distances still active</span>
            </>
          ) : (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-600" />
              <span className="font-medium text-foreground">Live Map</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode((prev) => (prev === "lite" ? "street" : "lite"))}
            className="rounded-full border border-border bg-secondary/70 px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-primary/50"
            title="Switch between ultra-light (~17 KB/tile) and detailed (~26 KB/tile) map layers"
          >
            {mode === "lite" ? "Lite mode (On)" : "Low-data mode"}
          </button>
          {tileErrors > 0 && (
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-primary hover:border-primary"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          )}
        </div>
      </div>

      {/* Map canvas with subtle architectural grid so container never looks blank while fetching */}
      <div
        ref={containerRef}
        className="dm-map-surface h-[320px] w-full sm:h-[380px]"
        aria-label="Interactive Nigeria blood donation centres map"
      />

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
