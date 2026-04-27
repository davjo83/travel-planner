import { useState } from "react";
import { Sparkles, ChevronDown, ChevronUp, Edit3, Check, X } from "lucide-react";
import { api } from "../lib/api";
import type { ItineraryDay, ScenarioDetail } from "../lib/types";

interface Props {
  scenario: ScenarioDetail;
  travelers?: number;
}

export default function ItineraryView({ scenario, travelers = 1 }: Props) {
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set([0]));
  const [editing, setEditing] = useState<{ dayIdx: number; field: string } | null>(null);
  const [editVal, setEditVal] = useState("");

  const dests = scenario.destinations ?? [];
  const flights = (scenario.flights ?? []).filter(f => f.is_selected);
  const hasData = flights.length > 0 || dests.length > 0;

  async function generate() {
    setGenerating(true); setError(null);
    try {
      const payload = {
        scenario_name: scenario.name,
        travelers,
        flights: flights.map(f => ({
          origin: f.origin,
          origin_code: f.origin_code,
          destination: f.destination,
          destination_code: f.destination_code,
          departure: f.departure_datetime,
          arrival: f.arrival_datetime,
          airline: f.airline,
          stops: f.stops,
          duration_minutes: f.duration_minutes,
        })),
        destinations: dests.map(d => ({
          city: d.city,
          country: d.country,
          arrival_date: d.arrival_date,
          departure_date: d.departure_date,
          nights: d.nights,
          hotels: (d.hotels ?? []).filter(h => h.is_selected).map(h => h.name),
          activities: (d.activities ?? []).filter(a => a.is_included).map(a => ({ name: a.name, duration_hours: a.duration_hours, category: a.category })),
        })),
      };
      const { days: generated } = await api.generateItinerary(payload);
      setDays(generated);
      setExpanded(new Set([0]));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al generar el itinerario");
    } finally {
      setGenerating(false);
    }
  }

  function toggleDay(i: number) {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  function startEdit(dayIdx: number, field: string, current: string) {
    setEditing({ dayIdx, field });
    setEditVal(current);
  }

  function saveEdit() {
    if (!editing) return;
    setDays(prev => prev.map((d, i) => {
      if (i !== editing.dayIdx) return d;
      if (editing.field === "morning" || editing.field === "afternoon" || editing.field === "evening" || editing.field === "transport") {
        return { ...d, [editing.field]: editVal };
      }
      if (editing.field === "title") return { ...d, title: editVal };
      return d;
    }));
    setEditing(null);
  }

  const PERIOD_LABELS = [
    { key: "morning" as const, icon: "🌅", label: "Mañana" },
    { key: "afternoon" as const, icon: "☀️", label: "Tarde" },
    { key: "evening" as const, icon: "🌙", label: "Noche" },
  ];

  if (!hasData && days.length === 0) {
    return (
      <div className="text-center py-8" style={{ color: "var(--color-muted)" }}>
        <p className="text-sm">Agregá vuelos y destinos primero para generar el itinerario día a día</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button
          onClick={generate}
          disabled={generating || !hasData}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50 transition-colors"
          style={{ background: "rgba(167,139,250,0.12)", color: "#A78BFA", border: "1px solid rgba(167,139,250,0.25)" }}
        >
          <Sparkles size={15} />
          {generating ? "Generando itinerario…" : days.length > 0 ? "Regenerar con IA" : "Generar itinerario con IA"}
        </button>
        {days.length > 0 && (
          <span className="text-xs" style={{ color: "var(--color-muted)" }}>
            {days.length} días · click en cualquier texto para editar
          </span>
        )}
      </div>

      {error && <p className="text-sm" style={{ color: "#F87171" }}>{error}</p>}

      {days.map((day, i) => (
        <div key={i} className="rounded-2xl overflow-hidden"
          style={{ border: "1px solid var(--color-border)", background: "var(--color-surface-1)" }}>
          {/* Day header */}
          <button
            className="w-full flex items-center justify-between px-5 py-4 text-left"
            style={{ background: "var(--color-surface-2)" }}
            onClick={() => toggleDay(i)}
          >
            <div className="flex items-center gap-3">
              <div className="text-center shrink-0" style={{
                background: "rgba(14,165,233,0.12)", borderRadius: 10,
                padding: "4px 10px", minWidth: 48,
              }}>
                <div className="text-lg font-bold" style={{ color: "#38BDF8", lineHeight: 1 }}>{day.day_number}</div>
                <div className="text-xs" style={{ color: "var(--color-muted)" }}>día</div>
              </div>
              <div>
                {editing?.dayIdx === i && editing.field === "title" ? (
                  <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                    <input value={editVal} onChange={e => setEditVal(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && saveEdit()}
                      className="text-sm font-semibold outline-none bg-transparent border-b"
                      style={{ color: "var(--color-ink)", borderColor: "#38BDF8" }}
                      autoFocus />
                    <button onClick={saveEdit}><Check size={14} style={{ color: "#34D399" }} /></button>
                    <button onClick={() => setEditing(null)}><X size={14} style={{ color: "#F87171" }} /></button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 group">
                    <div className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{day.title}</div>
                    <button
                      onClick={e => { e.stopPropagation(); startEdit(i, "title", day.title); }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Edit3 size={11} style={{ color: "var(--color-muted)" }} />
                    </button>
                  </div>
                )}
                <div className="text-xs mt-0.5" style={{ color: "var(--color-muted)" }}>
                  {day.date} · {day.destination}
                </div>
              </div>
            </div>
            {expanded.has(i)
              ? <ChevronUp size={16} style={{ color: "var(--color-muted)" }} />
              : <ChevronDown size={16} style={{ color: "var(--color-muted)" }} />
            }
          </button>

          {expanded.has(i) && (
            <div className="px-5 pb-5 pt-3 flex flex-col gap-4">
              {/* Time periods */}
              {PERIOD_LABELS.map(({ key, icon, label }) => (
                <div key={key}>
                  <div className="text-xs font-semibold mb-1.5" style={{ color: "var(--color-muted)", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                    {icon} {label}
                  </div>
                  {editing?.dayIdx === i && editing.field === key ? (
                    <div className="flex flex-col gap-1.5">
                      <textarea
                        value={editVal}
                        onChange={e => setEditVal(e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none"
                        style={{ background: "var(--color-surface-3)", border: "1px solid #38BDF8", color: "var(--color-ink)", fontFamily: "inherit" }}
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button onClick={saveEdit} className="flex items-center gap-1 text-xs px-2 py-1 rounded" style={{ background: "rgba(52,211,153,0.15)", color: "#34D399" }}>
                          <Check size={11} /> Guardar
                        </button>
                        <button onClick={() => setEditing(null)} className="text-xs px-2 py-1 rounded" style={{ color: "var(--color-muted)" }}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="group flex items-start gap-2">
                      <p className="text-sm flex-1" style={{ color: "var(--color-ink-2)", lineHeight: 1.6 }}>{day[key]}</p>
                      <button
                        onClick={() => startEdit(i, key, day[key])}
                        className="opacity-0 group-hover:opacity-100 transition-opacity mt-0.5 shrink-0"
                      >
                        <Edit3 size={11} style={{ color: "var(--color-muted)" }} />
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {/* Meals */}
              {day.meals && (
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(day.meals).map(([meal, suggestion]) => (
                    <div key={meal} className="px-3 py-2 rounded-lg"
                      style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)" }}>
                      <div className="text-xs font-semibold mb-0.5" style={{ color: "var(--color-muted)", textTransform: "capitalize" }}>
                        {meal === "breakfast" ? "Desayuno" : meal === "lunch" ? "Almuerzo" : "Cena"}
                      </div>
                      <div className="text-xs" style={{ color: "var(--color-ink-2)" }}>{suggestion}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Transport + Tips */}
              <div className="flex flex-col gap-2">
                {day.transport && (
                  <div className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg"
                    style={{ background: "rgba(251,191,36,0.08)", color: "#FBBF24" }}>
                    🚌 <span>{day.transport}</span>
                  </div>
                )}
                {day.tips?.map((tip, j) => (
                  <div key={j} className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg"
                    style={{ background: "rgba(167,139,250,0.08)", color: "#A78BFA" }}>
                    💡 <span>{tip}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
