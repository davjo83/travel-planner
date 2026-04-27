import { useState } from "react";
import { Search, Plane, Clock, ChevronDown, ChevronUp, Plus } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { FlightResult } from "../lib/types";

interface Props {
  scenarioId: string;
  origin: string;
  originCode?: string;
  destination: string;
  destinationCode?: string;
  legIndex: number;
  defaultDate?: string;
  travelers?: number;
  onSaved?: () => void;
}

export default function FlightSearch({ scenarioId, origin, originCode, destination, destinationCode, legIndex, defaultDate, travelers = 1, onSaved }: Props) {
  const [date, setDate] = useState(defaultDate ?? "");
  const [results, setResults] = useState<FlightResult[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"price-asc" | "price-desc" | "duration">("price-asc");
  const [filterStops, setFilterStops] = useState<"all" | "direct" | "1stop">("all");

  const saveFlight = useMutation({
    mutationFn: (f: FlightResult) => api.flights.create(scenarioId, {
      leg_index: legIndex,
      origin,
      origin_code: originCode ?? null,
      destination,
      destination_code: destinationCode ?? null,
      departure_datetime: f.departure?.time ?? null,
      arrival_datetime: f.arrival?.time ?? null,
      airline: f.airline,
      price: f.price,
      currency: f.currency,
      duration_minutes: f.total_duration,
      stops: f.stops,
      raw_data: f as unknown as Record<string, unknown>,
    }),
    onSuccess: () => onSaved?.(),
  });

  async function search() {
    if (!date) return;
    setSearching(true); setError(null); setResults([]);
    try {
      const { flights } = await api.search.flights({
        origin: originCode ?? origin,
        destination: destinationCode ?? destination,
        date,
        adults: travelers,
      });
      setResults(flights);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al buscar vuelos");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Search bar */}
      <div className="flex gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)" }}>
          <Plane size={14} style={{ color: "var(--color-muted)" }} />
          <span className="text-sm" style={{ color: "var(--color-ink-2)" }}>
            {origin} → {destination}
          </span>
        </div>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm outline-none"
          style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}
        />
        <button
          onClick={search}
          disabled={!date || searching}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40"
          style={{ background: "#0EA5E9", color: "#fff" }}
        >
          <Search size={14} />
          {searching ? "Buscando..." : "Buscar"}
        </button>
      </div>

      {travelers > 1 && (
        <div className="text-xs px-3 py-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.08)", color: "#38BDF8" }}>
          Buscando para <strong>{travelers} pasajeros</strong> — los precios son el total para todos
        </div>
      )}

      {error && <p className="text-sm" style={{ color: "#F87171" }}>{error}</p>}

      {/* Filters */}
      {results.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs" style={{ color: "var(--color-muted)" }}>Ordenar:</span>
          {(["price-asc", "price-desc", "duration"] as const).map(s => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className="text-xs px-2.5 py-1 rounded-lg transition-colors"
              style={sortBy === s
                ? { background: "rgba(14,165,233,0.18)", color: "#38BDF8" }
                : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
              }
            >
              {s === "price-asc" ? "Precio ↑" : s === "price-desc" ? "Precio ↓" : "Duración"}
            </button>
          ))}
          <span className="text-xs ml-2" style={{ color: "var(--color-muted)" }}>Escalas:</span>
          {(["all", "direct", "1stop"] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilterStops(f)}
              className="text-xs px-2.5 py-1 rounded-lg transition-colors"
              style={filterStops === f
                ? { background: "rgba(52,211,153,0.15)", color: "#34D399" }
                : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
              }
            >
              {f === "all" ? "Todos" : f === "direct" ? "Directo" : "1 escala"}
            </button>
          ))}
        </div>
      )}

      {/* Results */}
      {results
        .filter(f => filterStops === "all" || (filterStops === "direct" && f.stops === 0) || (filterStops === "1stop" && f.stops === 1))
        .sort((a, b) => sortBy === "price-asc" ? a.price - b.price : sortBy === "price-desc" ? b.price - a.price : (a.total_duration ?? 0) - (b.total_duration ?? 0))
        .map((f, i) => (
        <div
          key={i}
          className="rounded-xl overflow-hidden"
          style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}
        >
          <div className="flex items-center gap-4 p-4">
            {f.airline_logo && (
              <img src={f.airline_logo} alt={f.airline} className="w-8 h-8 object-contain rounded" />
            )}
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>{f.airline}</span>
                {f.stops === 0
                  ? <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(52,211,153,0.1)", color: "#34D399" }}>Directo</span>
                  : <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(251,191,36,0.1)", color: "#FBBF24" }}>{f.stops} escala{f.stops > 1 ? "s" : ""}</span>
                }
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs" style={{ color: "var(--color-muted)" }}>
                {f.departure && <span>{f.departure.id} {f.departure.time?.slice(11, 16)}</span>}
                <span>→</span>
                {f.arrival && <span>{f.arrival.id} {f.arrival.time?.slice(11, 16)}</span>}
                {f.total_duration && (
                  <span className="flex items-center gap-1 ml-2">
                    <Clock size={11} />
                    {Math.floor(f.total_duration / 60)}h {f.total_duration % 60}m
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold" style={{ color: "#38BDF8" }}>${f.price.toLocaleString()}</div>
              <div className="text-xs" style={{ color: "var(--color-muted)" }}>
                {travelers > 1 ? `total ${travelers} pax` : "por persona"} · {f.currency}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setExpanded(expanded === i ? null : i)}
                className="p-1.5 rounded-lg"
                style={{ color: "var(--color-muted)" }}
              >
                {expanded === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              <button
                onClick={() => saveFlight.mutate(f)}
                disabled={saveFlight.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50"
                style={{ background: "rgba(14,165,233,0.15)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.25)" }}
              >
                <Plus size={12} />
                Guardar
              </button>
            </div>
          </div>

          {/* Leg detail */}
          {expanded === i && f.legs && (
            <div className="px-4 pb-4 flex flex-col gap-2 border-t" style={{ borderColor: "var(--color-border)" }}>
              {f.legs.map((leg, j) => (
                <div key={j} className="flex items-center gap-3 pt-3 text-xs" style={{ color: "var(--color-muted)" }}>
                  {leg.airline_logo && <img src={leg.airline_logo} alt="" className="w-5 h-5 object-contain" />}
                  <span>{leg.flight_number}</span>
                  <span>{leg.departure_airport?.id} {leg.departure_airport?.time?.slice(11, 16)}</span>
                  <span>→</span>
                  <span>{leg.arrival_airport?.id} {leg.arrival_airport?.time?.slice(11, 16)}</span>
                  <span className="flex items-center gap-1">
                    <Clock size={10} />
                    {Math.floor(leg.duration / 60)}h {leg.duration % 60}m
                  </span>
                  {leg.airplane && <span>· {leg.airplane}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {results.length === 0 && !searching && !error && (
        <p className="text-xs text-center py-2" style={{ color: "var(--color-muted)" }}>
          Elegí una fecha y buscá vuelos reales de Google Flights
        </p>
      )}
    </div>
  );
}
