import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { SmartCombobox } from "@/components/site/SmartCombobox";
import { NIGERIA_STATES, STATE_NAMES, lgasForState } from "@/data/nigeria";
import { supabase } from "@/integrations/supabase/client";

export { NIGERIA_STATES, STATE_NAMES, lgasForState };

export function StatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor="state">State</Label>
      <SmartCombobox
        id="state"
        options={STATE_NAMES}
        value={value}
        onChange={onChange}
        placeholder="Search all 36 states + FCT"
        searchPlaceholder="Type a state name…"
      />
    </div>
  );
}

export function LgaPicker({
  state,
  value,
  onChange,
}: {
  state: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor="lga">Local government / town</Label>
      <SmartCombobox
        id="lga"
        options={lgasForState(state)}
        value={value}
        onChange={onChange}
        disabled={!state}
        placeholder={state ? "Search your area" : "Select a state first"}
        searchPlaceholder="Type your LGA or town…"
        allowCustom
      />
    </div>
  );
}

export function HospitalPicker({
  state,
  lga,
  value,
  onChange,
  label = "Hospital / facility",
}: {
  state: string;
  lga: string;
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  const [options, setOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!state) {
      setOptions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      let query = supabase.from("hospitals").select("name, lga").eq("state", state).limit(500);
      if (lga) query = query.or(`lga.eq.${lga},lga.is.null`);
      const { data } = await query;
      if (cancelled) return;
      const names = Array.from(new Set((data ?? []).map((h) => h.name as string))).sort();
      setOptions(names);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [state, lga]);

  return (
    <div className="grid gap-2">
      <Label htmlFor="hospital">{label}</Label>
      <SmartCombobox
        id="hospital"
        options={options}
        value={value}
        onChange={onChange}
        disabled={!state}
        placeholder={
          !state ? "Select a state first" : loading ? "Loading facilities…" : "Search hospitals in this area"
        }
        searchPlaceholder="Type a hospital name…"
        emptyText="No hospital matched — type the full name to add it"
        allowCustom
      />
    </div>
  );
}
