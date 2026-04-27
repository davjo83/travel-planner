import { useState, useRef, useEffect, useMemo } from "react";
import { Search, MapPin, X } from "lucide-react";
import { searchAirports, type Airport } from "../lib/airports";

interface Props {
  value: Airport | null;
  onChange: (airport: Airport | null) => void;
  placeholder?: string;
  label?: string;
}

export default function AirportPicker({ value, onChange, placeholder = "Ciudad o país...", label }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchAirports(query), [query]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => { setHighlighted(0); }, [results]);

  function select(airport: Airport) {
    onChange(airport);
    setQuery("");
    setOpen(false);
  }

  function clear() {
    onChange(null);
    setQuery("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function handleKey(e: React.KeyboardEvent) {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHighlighted(h => Math.min(h + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)); }
    if (e.key === "Enter") { e.preventDefault(); if (results[highlighted]) select(results[highlighted]); }
    if (e.key === "Escape") { setOpen(false); setQuery(""); }
  }

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-medium" style={{ color: "var(--color-muted)" }}>{label}</label>}
      <div ref={ref} className="relative">
        {/* Selected value display */}
        {value && !open ? (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer"
            style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border-brand)" }}
            onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 0); }}
          >
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm"
              style={{ background: "rgba(14,165,233,0.15)", color: "#38BDF8" }}
            >
              {value.iata}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm" style={{ color: "var(--color-ink)" }}>{value.city}</div>
              <div className="text-xs truncate" style={{ color: "var(--color-muted)" }}>
                {value.name} · {value.country}
              </div>
            </div>
            <button
              onClick={e => { e.stopPropagation(); clear(); }}
              className="p-1 rounded-md shrink-0 hover:opacity-70"
              style={{ color: "var(--color-muted)" }}
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <div
            className="flex items-center gap-2 px-4 py-3 rounded-xl"
            style={{ background: "var(--color-surface-3)", border: `1px solid ${open ? "rgba(14,165,233,0.35)" : "var(--color-border)"}` }}
          >
            <Search size={15} className="shrink-0" style={{ color: "var(--color-muted)" }} />
            <input
              ref={inputRef}
              autoFocus={open}
              value={query}
              onChange={e => { setQuery(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              onKeyDown={handleKey}
              placeholder={placeholder}
              className="flex-1 bg-transparent outline-none text-sm"
              style={{ color: "var(--color-ink)" }}
            />
            {query && (
              <button onClick={() => setQuery("")} style={{ color: "var(--color-muted)" }}>
                <X size={13} />
              </button>
            )}
          </div>
        )}

        {/* Dropdown */}
        {open && results.length > 0 && (
          <div
            className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl overflow-hidden shadow-xl"
            style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border-strong)" }}
          >
            {results.map((airport, i) => (
              <button
                key={airport.iata}
                onClick={() => select(airport)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors"
                style={{
                  background: i === highlighted ? "rgba(14,165,233,0.1)" : "transparent",
                  borderBottom: i < results.length - 1 ? "1px solid var(--color-border)" : "none",
                }}
                onMouseEnter={() => setHighlighted(i)}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs"
                  style={{ background: "rgba(14,165,233,0.1)", color: "#38BDF8" }}
                >
                  {airport.iata}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm" style={{ color: "var(--color-ink)" }}>
                    {airport.city}
                  </div>
                  <div className="text-xs truncate" style={{ color: "var(--color-muted)" }}>
                    {airport.name} · {airport.country}
                  </div>
                </div>
                <MapPin size={13} className="shrink-0" style={{ color: "var(--color-muted-2)" }} />
              </button>
            ))}
          </div>
        )}

        {open && query.length >= 2 && results.length === 0 && (
          <div
            className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl px-4 py-3 text-sm"
            style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)", color: "var(--color-muted)" }}
          >
            No se encontraron aeropuertos para "{query}"
          </div>
        )}
      </div>
    </div>
  );
}
