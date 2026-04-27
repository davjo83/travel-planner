import { useState, useRef, useEffect } from "react";
import { AIRPORTS } from "../lib/airports";
import { MapPin } from "lucide-react";

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
}

function getSuggestions(q: string): string[] {
  if (q.length < 2) return [];
  const lc = q.toLowerCase();
  const seen = new Set<string>();
  const results: string[] = [];
  for (const a of AIRPORTS) {
    const label = `${a.city}, ${a.country}`;
    if (!seen.has(label) && (a.city.toLowerCase().startsWith(lc) || a.country.toLowerCase().startsWith(lc))) {
      seen.add(label);
      results.push(label);
      if (results.length >= 6) break;
    }
  }
  // second pass: contains match
  if (results.length < 6) {
    for (const a of AIRPORTS) {
      const label = `${a.city}, ${a.country}`;
      if (!seen.has(label) && (a.city.toLowerCase().includes(lc) || a.country.toLowerCase().includes(lc))) {
        seen.add(label);
        results.push(label);
        if (results.length >= 6) break;
      }
    }
  }
  return results;
}

export default function CityAutocomplete({ value, onChange, placeholder, className, style }: Props) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  function handleChange(v: string) {
    onChange(v);
    const s = getSuggestions(v);
    setSuggestions(s);
    setOpen(s.length > 0);
    setActive(-1);
  }

  function select(s: string) {
    onChange(s);
    setOpen(false);
  }

  function handleKey(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => Math.min(a + 1, suggestions.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    if (e.key === "Enter" && active >= 0) { e.preventDefault(); select(suggestions[active]); }
    if (e.key === "Escape") setOpen(false);
  }

  return (
    <div ref={ref} style={{ position: "relative", flex: 1 }}>
      <input
        value={value}
        onChange={e => handleChange(e.target.value)}
        onKeyDown={handleKey}
        onFocus={() => value.length >= 2 && setOpen(suggestions.length > 0)}
        placeholder={placeholder}
        className={className}
        style={style}
        autoComplete="off"
      />
      {open && suggestions.length > 0 && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 300,
          background: "var(--color-surface-1, #fff)",
          border: "1px solid var(--color-border)",
          borderRadius: 12,
          boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
          overflow: "hidden",
        }}>
          {suggestions.map((s, i) => (
            <button
              key={s}
              type="button"
              onMouseDown={() => select(s)}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "8px 12px",
                fontSize: 13,
                display: "flex",
                alignItems: "center",
                gap: 8,
                border: "none",
                cursor: "pointer",
                background: i === active ? "rgba(14,165,233,0.1)" : "transparent",
                color: "var(--color-ink)",
                fontFamily: "inherit",
              }}
            >
              <MapPin size={12} style={{ color: "var(--color-muted)", flexShrink: 0 }} />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
