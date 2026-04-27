import { useState } from "react";
import { Search, Ship, Plus, Trash2, Check, ExternalLink } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Cruise, CruiseResult } from "../lib/types";
import CityAutocomplete from "./CityAutocomplete";

interface Props {
  scenarioId: string;
  travelers?: number;
  onSaved?: () => void;
}

const CABIN_COLORS: Record<string, string> = {
  "Interior": "#7A9AB8",
  "Exterior": "#38BDF8",
  "Balcón": "#34D399",
  "Suite": "#FBBF24",
};

export default function CruiseSearch({ scenarioId, travelers = 1, onSaved }: Props) {
  const qc = useQueryClient();
  const [departurePort, setDeparturePort] = useState("Buenos Aires, Argentina");
  const [route, setRoute] = useState("");
  const [date, setDate] = useState("");
  const [durationDays, setDurationDays] = useState(7);
  const [results, setResults] = useState<CruiseResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCabin, setSelectedCabin] = useState<Record<number, string>>({});
  const [filterLine, setFilterLine] = useState("");

  const { data: saved = [] } = useQuery({
    queryKey: ["cruises", scenarioId],
    queryFn: () => api.cruises.list(scenarioId),
  });

  const saveCruise = useMutation({
    mutationFn: ({ r, cabin }: { r: CruiseResult; cabin: { type: string; price_per_person: number } }) =>
      api.cruises.create(scenarioId, {
        cruise_line: r.cruise_line,
        ship_name: r.ship_name,
        route: r.route,
        departure_port: r.departure_port,
        duration_days: r.duration_days,
        departure_date: date || null,
        cabin_type: cabin.type,
        price: cabin.price_per_person * travelers,
        currency: "USD",
        passengers: travelers,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cruises", scenarioId] });
      onSaved?.();
    },
  });

  const deleteCruise = useMutation({
    mutationFn: (id: string) => api.cruises.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cruises", scenarioId] }),
  });

  const toggleCruise = useMutation({
    mutationFn: (c: Cruise) => api.cruises.update(c.id, { ...c, is_selected: c.is_selected ? 0 : 1 }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cruises", scenarioId] }),
  });

  async function search() {
    if (!route) return;
    setSearching(true); setError(null); setResults([]);
    try {
      const { cruises } = await api.searchCruises({
        departure_port: departurePort,
        route,
        date: date || undefined,
        duration_days: durationDays,
        passengers: travelers,
      });
      setResults(cruises);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al buscar cruceros");
    } finally {
      setSearching(false);
    }
  }

  const displayed = results.filter(r =>
    !filterLine || r.cruise_line.toLowerCase().includes(filterLine.toLowerCase()) ||
    r.route.toLowerCase().includes(filterLine.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Saved cruises */}
      {saved.length > 0 && (
        <div className="flex flex-col gap-2 mb-2">
          {saved.map(c => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3 rounded-xl"
              style={{
                background: c.is_selected ? "rgba(52,211,153,0.08)" : "var(--color-surface-2)",
                border: `1px solid ${c.is_selected ? "rgba(52,211,153,0.25)" : "var(--color-border)"}`,
              }}>
              <button onClick={() => toggleCruise.mutate(c)}
                className="w-5 h-5 rounded flex items-center justify-center shrink-0"
                style={{ background: c.is_selected ? "#34D399" : "var(--color-surface-3)", border: c.is_selected ? "none" : "1px solid var(--color-border-strong)" }}>
                {c.is_selected ? <Check size={12} className="text-white" /> : null}
              </button>
              <Ship size={14} style={{ color: c.is_selected ? "#34D399" : "var(--color-muted)", flexShrink: 0 }} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>
                  {c.cruise_line} — {c.ship_name}
                </div>
                <div className="text-xs" style={{ color: "var(--color-muted)" }}>
                  {c.route} · {c.duration_days}n · {c.cabin_type}
                  {c.departure_date && ` · ${c.departure_date}`}
                </div>
              </div>
              <span className="font-bold text-sm shrink-0" style={{ color: c.is_selected ? "#34D399" : "var(--color-ink-2)" }}>
                ${c.price.toLocaleString()}
              </span>
              <div className="text-xs shrink-0" style={{ color: "var(--color-muted)" }}>
                {travelers > 1 ? `${travelers} pax` : "por pax"}
              </div>
              <button onClick={() => deleteCruise.mutate(c.id)} className="p-1 shrink-0" style={{ color: "#F87171" }}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Search form */}
      <div className="rounded-xl p-4 flex flex-col gap-3"
        style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: "var(--color-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Puerto / ciudad de salida
            </label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg"
              style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)" }}>
              <CityAutocomplete
                value={departurePort}
                onChange={setDeparturePort}
                placeholder="Buenos Aires, Montevideo…"
                className="text-sm outline-none bg-transparent"
                style={{ color: "var(--color-ink)", fontFamily: "inherit", width: "100%" }}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: "var(--color-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Destino / ruta
            </label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg"
              style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)" }}>
              <CityAutocomplete
                value={route}
                onChange={setRoute}
                placeholder="Noruega, Caribe, Mediterráneo…"
                className="text-sm outline-none bg-transparent"
                style={{ color: "var(--color-ink)", fontFamily: "inherit", width: "100%" }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: "var(--color-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Fecha de salida
            </label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm outline-none"
              style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
          </div>
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: "var(--color-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Duración (noches)
            </label>
            <select value={durationDays} onChange={e => setDurationDays(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg text-sm outline-none"
              style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)", color: "var(--color-ink)", fontFamily: "inherit" }}>
              {[3,5,7,10,12,14,21,28].map(d => <option key={d} value={d}>{d} noches</option>)}
            </select>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button onClick={search} disabled={!route || searching}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40"
              style={{ background: "#0EA5E9", color: "#fff" }}>
              {searching ? (
                <><Ship size={14} /> Buscando cruceros…</>
              ) : (
                <><Search size={14} /> Buscar cruceros</>
              )}
            </button>
          </div>
        </div>

        {travelers > 1 && (
          <div className="text-xs px-3 py-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.08)", color: "#38BDF8" }}>
            Buscando para <strong>{travelers} pasajeros</strong> — precios totales para todos
          </div>
        )}
      </div>

      {error && <p className="text-sm" style={{ color: "#F87171" }}>{error}</p>}

      {/* Filters on results */}
      {results.length > 0 && (
        <div className="flex items-center gap-2">
          <Search size={12} style={{ color: "var(--color-muted)" }} />
          <input
            value={filterLine}
            onChange={e => setFilterLine(e.target.value)}
            placeholder="Filtrar por línea naviera o ruta…"
            className="flex-1 text-sm outline-none bg-transparent"
            style={{ color: "var(--color-ink)", fontFamily: "inherit", borderBottom: "1px solid var(--color-border)", paddingBottom: 4 }}
          />
          {filterLine && <button onClick={() => setFilterLine("")} style={{ color: "var(--color-muted)", fontSize: 16 }}>×</button>}
          <span className="text-xs" style={{ color: "var(--color-muted)" }}>{displayed.length} de {results.length}</span>
        </div>
      )}

      {/* Results */}
      <div className="flex flex-col gap-4">
        {displayed.map((r, i) => {
          const cabin = selectedCabin[i] ?? r.cabin_types[0]?.type;
          const cabinData = r.cabin_types.find(c => c.type === cabin) ?? r.cabin_types[0];
          const totalPrice = (cabinData?.price_per_person ?? 0) * travelers;

          return (
            <div key={i} className="rounded-xl overflow-hidden"
              style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}>
              {/* Header */}
              <div className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Ship size={15} style={{ color: "#38BDF8" }} />
                      <span className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>{r.cruise_line}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(14,165,233,0.1)", color: "#38BDF8" }}>
                        {r.duration_days} noches
                      </span>
                    </div>
                    <div className="text-sm font-medium" style={{ color: "var(--color-ink-2)" }}>{r.ship_name}</div>
                    <div className="text-xs mt-1" style={{ color: "var(--color-muted)" }}>{r.route}</div>
                    {r.highlights?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {r.highlights.map((h, j) => (
                          <span key={j} className="text-xs px-1.5 py-0.5 rounded"
                            style={{ background: "var(--color-surface-3)", color: "var(--color-muted)" }}>
                            ⚓ {h}
                          </span>
                        ))}
                      </div>
                    )}
                    {r.description && (
                      <p className="text-xs mt-2 line-clamp-2" style={{ color: "var(--color-muted)" }}>{r.description}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold" style={{ color: "#38BDF8" }}>
                      ${totalPrice.toLocaleString()}
                    </div>
                    <div className="text-xs" style={{ color: "var(--color-muted)" }}>
                      {travelers > 1 ? `total ${travelers} pax` : "por persona"}
                    </div>
                    {r.booking_hint && (
                      <a href={`https://${r.booking_hint}`} target="_blank" rel="noreferrer"
                        className="text-xs flex items-center gap-1 justify-end mt-1"
                        style={{ color: "var(--color-muted)" }}>
                        <ExternalLink size={10} /> {r.booking_hint}
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Cabin selector + save */}
              <div className="px-4 pb-4 pt-1 flex items-center gap-2 flex-wrap border-t" style={{ borderColor: "var(--color-border)" }}>
                <span className="text-xs font-medium" style={{ color: "var(--color-muted)" }}>Cabina:</span>
                {r.cabin_types.map(ct => (
                  <button key={ct.type} onClick={() => setSelectedCabin(p => ({ ...p, [i]: ct.type }))}
                    className="text-xs px-2.5 py-1 rounded-lg transition-colors"
                    style={cabin === ct.type
                      ? { background: `${CABIN_COLORS[ct.type] ?? "#7A9AB8"}22`, color: CABIN_COLORS[ct.type] ?? "#7A9AB8", border: `1px solid ${CABIN_COLORS[ct.type] ?? "#7A9AB8"}44` }
                      : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
                    }>
                    {ct.type} · ${(ct.price_per_person * travelers).toLocaleString()}
                  </button>
                ))}
                <button
                  onClick={() => cabinData && saveCruise.mutate({ r, cabin: cabinData })}
                  disabled={saveCruise.isPending || !cabinData}
                  className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50"
                  style={{ background: "rgba(52,211,153,0.15)", color: "#34D399", border: "1px solid rgba(52,211,153,0.25)" }}>
                  <Plus size={12} />
                  Guardar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {results.length === 0 && !searching && !error && (
        <p className="text-xs text-center py-2" style={{ color: "var(--color-muted)" }}>
          Ingresá un destino o ruta y buscá opciones de crucero
        </p>
      )}
    </div>
  );
}
