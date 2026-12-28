import { CheckCircle2, MapPin, Navigation, Phone, AlertCircle, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DonationCentre } from "@/lib/donateTypes";
import { TIER_META } from "@/lib/donateTypes";
import { parsePhoneList } from "@/lib/phone";
import { formatDistanceLabel, googleMapsDirectionsUrl } from "@/data/nigeriaCentroids";

interface CentreCardProps {
  centre: DonationCentre;
  selected: boolean;
  distanceKm: number | null;
  userCoords: { lat: number; lng: number } | null;
  onSelect: () => void;
}

export function CentreCard({ centre, selected, distanceKm, userCoords, onSelect }: CentreCardProps) {
  const tier = TIER_META[centre.access_tier];
  const phones = parsePhoneList(centre.phone);
  const mapsUrl = googleMapsDirectionsUrl(
    {
      lat: centre.latitude,
      lng: centre.longitude,
      address: centre.street_address,
      name: centre.facility_name,
      city: centre.city,
      state: centre.state,
    },
    userCoords,
  );

  return (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group cursor-pointer rounded-2xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        selected
          ? "border-primary bg-accent/60 shadow-soft"
          : "border-border bg-card hover:border-primary/40 hover:shadow-card"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={`border text-[11px] font-semibold ${tier.badgeClass}`}>
            {centre.access_tier === "verified_partner" ? (
              <CheckCircle2 className="mr-1 h-3 w-3" />
            ) : centre.access_tier === "info_only" ? (
              <Info className="mr-1 h-3 w-3" />
            ) : (
              <AlertCircle className="mr-1 h-3 w-3" />
            )}
            {tier.shortLabel}
          </Badge>
          {distanceKm != null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
              <Navigation className="h-3 w-3" />
              {formatDistanceLabel(distanceKm, centre.geo_precision)}
            </span>
          )}
        </div>

        <span
          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
            selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"
          }`}
          aria-hidden
        >
          {selected && <span className="h-2 w-2 rounded-full bg-white" />}
        </span>
      </div>

      <h3 className="mt-2.5 text-sm font-bold leading-snug text-foreground sm:text-[15px]">
        {centre.facility_name}
      </h3>

      <div className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/80" />
        <span>
          {centre.street_address ? `${centre.street_address} · ` : ""}
          {centre.city}
          {centre.geo_precision === "city_approx" && (
            <span className="ml-1 text-[11px] italic">(approx. town pin)</span>
          )}
        </span>
      </div>

      {centre.access_tier !== "verified_partner" && (
        <p className="mt-2 rounded-lg bg-muted/70 px-2.5 py-1.5 text-[11px] text-muted-foreground">
          {tier.hint}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3 pt-2 border-t border-border/60 text-xs">
        {phones.slice(0, 2).map((p) => (
          <a
            key={p.telHref}
            href={p.telHref}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
          >
            <Phone className="h-3.5 w-3.5 text-primary" />
            {p.display}
          </a>
        ))}
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="ml-auto inline-flex items-center gap-1 font-semibold text-accent-blue hover:underline"
        >
          <Navigation className="h-3.5 w-3.5" />
          Directions
        </a>
      </div>
    </div>
  );
}
