import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { PersonAvatar } from "./common";

export interface PickedPerson { name: string; userId: string | null }

/** Free-text name with optional match to an existing account. */
export function PersonPicker({ value, onChange, placeholder, id }: { value: PickedPerson; onChange: (v: PickedPerson) => void; placeholder?: string; id?: string }) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<{ id: string; legal_name: string; nickname: string; avatar_url: string }[]>([]);
  useEffect(() => {
    const q = value.name.trim();
    if (q.length < 2 || value.userId) return setResults([]);
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc("search_people", { _q: q });
      setResults(data ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [value.name, value.userId]);
  return (
    <div className="relative">
      <Input
        id={id}
        required
        value={value.name}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => onChange({ name: e.target.value, userId: null })}
      />
      {value.userId && <Check className="absolute right-3 top-2.5 size-4 text-success" />}
      {open && results.length > 0 && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border bg-popover shadow-md">
          {results.map((r) => (
            <button
              type="button"
              key={r.id}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { onChange({ name: r.legal_name, userId: r.id }); setOpen(false); }}
            >
              <PersonAvatar name={r.legal_name} src={r.avatar_url} className="size-6" />
              <span className="min-w-0 flex-1 truncate">{r.legal_name}</span>
              <span className="truncate text-xs text-muted-foreground">{r.nickname}</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        {value.userId ? "Matched to a Reportly account — subject to verification." : "Pick a suggestion if they're on Reportly, or type their full name."}
      </p>
    </div>
  );
}
