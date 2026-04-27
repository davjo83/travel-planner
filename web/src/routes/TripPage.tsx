import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Scenario } from "../lib/types";

const IC = {
  back: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>,
  plus: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>,
  plane: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>,
  hotel: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6M3 21h18"/></svg>,
  pin: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s-7-7-7-12a7 7 0 0 1 14 0c0 5-7 12-7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>,
  copy: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  trash: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M9 6V4h6v2"/></svg>,
  close: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>,
  check: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>,
  arrow: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>,
};

export default function TripPage() {
  const { id } = useParams<{ id: string }>() as { id: string };
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"scenarios" | "compare">("scenarios");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const { data: trip, isLoading } = useQuery({
    queryKey: ["trip", id],
    queryFn: () => api.trips.get(id!),
    enabled: !!id,
  });

  const createScenario = useMutation({
    mutationFn: (name: string) => api.scenarios.create(id!, { name }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["trip", id] }); setCreating(false); setNewName(""); },
  });

  const duplicateScenario = useMutation({
    mutationFn: (sid: string) => api.scenarios.duplicate(sid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trip", id] }),
  });

  const deleteScenario = useMutation({
    mutationFn: (sid: string) => api.scenarios.delete(sid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trip", id] }),
  });

  if (isLoading) return <div className="vj-empty" style={{ paddingTop: 100 }}>Cargando…</div>;
  if (!trip) return <div className="vj-empty" style={{ color: "var(--danger)", paddingTop: 100 }}>Viaje no encontrado</div>;

  const scenarios = trip.scenarios ?? [];
  const minTotal = scenarios.length > 0 ? Math.min(...scenarios.map(s => s.flights_total + s.hotels_total + s.activities_total)) : 0;

  return (
    <div className="vj-page">
      {/* Back */}
      <Link to="/" className="vj-btn vj-btn-ghost" style={{ marginBottom: 20, display: "inline-flex", textDecoration: "none", fontSize: 13 }}>
        {IC.back} Mis viajes
      </Link>

      {/* Hero */}
      <div style={{ position: "relative", borderRadius: "var(--radius-lg)", overflow: "hidden", marginBottom: 28 }}>
        <div
          className="vj-img"
          style={{
            height: 260,
            ...(trip.image_url ? {
              backgroundImage: `url(${trip.image_url})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            } : {}),
          }}
        >
          {!trip.image_url && <span className="vj-img-label">{trip.departure_city_name} · {trip.name}</span>}
        </div>
        <div style={{
          position: "absolute", inset: 0,
          background: trip.image_url
            ? "linear-gradient(180deg, rgba(0,0,0,0.1) 0%, transparent 30%, rgba(0,0,0,0.6) 100%)"
            : "linear-gradient(180deg, transparent 30%, rgba(15,18,24,0.65))",
          display: "flex", flexDirection: "column", justifyContent: "flex-end",
          padding: 32, color: "white",
        }}>
          <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.14em", fontWeight: 600, opacity: 0.8, marginBottom: 6 }}>
            {trip.departure_city_name}
          </div>
          <h1 className="serif" style={{ fontSize: 42, fontWeight: 500, margin: "0 0 10px", letterSpacing: "-0.025em", lineHeight: 1 }}>
            {trip.name}
          </h1>
          <div style={{ display: "flex", gap: 14, fontSize: 14, opacity: 0.9, flexWrap: "wrap", alignItems: "center" }}>
            <span>{scenarios.length} itinerario{scenarios.length !== 1 ? "s" : ""}</span>
            {(trip.travelers ?? 1) > 1 && <span>· {trip.travelers} pasajeros</span>}
            {trip.notes && <><span>·</span><span style={{ maxWidth: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{trip.notes}</span></>}
            {!trip.image_url && (
              <button
                onClick={() => api.trips.refreshImage(id).then(() => qc.invalidateQueries({ queryKey: ["trip", id] }))}
                style={{ marginLeft: "auto", fontSize: 12, opacity: 0.75, background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)", color: "white", borderRadius: 8, padding: "4px 10px", cursor: "pointer" }}
              >
                Buscar imagen
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs + actions */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 0 }}>
        <div className="vj-tabs" style={{ marginBottom: 0, flex: 1 }}>
          <button className={`vj-tab${tab === "scenarios" ? " active" : ""}`} onClick={() => setTab("scenarios")}>
            Itinerarios
          </button>
          {scenarios.length >= 2 && (
            <button className={`vj-tab${tab === "compare" ? " active" : ""}`} onClick={() => setTab("compare")}>
              Comparar
            </button>
          )}
        </div>
        <button className="vj-btn vj-btn-primary" style={{ marginLeft: 16 }} onClick={() => setCreating(true)}>
          {IC.plus} Nuevo itinerario
        </button>
      </div>

      {/* Tab: Scenarios */}
      {tab === "scenarios" && (
        scenarios.length === 0 ? (
          <div className="vj-empty" style={{ paddingTop: 60 }}>
            <p style={{ marginBottom: 16 }}>Creá tu primer itinerario para empezar a planificar</p>
            <button className="vj-btn vj-btn-primary" onClick={() => setCreating(true)}>
              {IC.plus} Crear itinerario
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 24 }}>
            {scenarios.map((s, idx) => (
              <ScenarioCard
                key={s.id}
                scenario={s}
                index={idx + 1}
                isMin={minTotal > 0 && s.flights_total + s.hotels_total + s.activities_total === minTotal}
                onOpen={() => navigate(`/trips/${id}/scenarios/${s.id}`)}
                onDuplicate={() => duplicateScenario.mutate(s.id)}
                onDelete={() => { if (confirm(`Eliminar "${s.name}"?`)) deleteScenario.mutate(s.id); }}
              />
            ))}
          </div>
        )
      )}

      {/* Tab: Compare */}
      {tab === "compare" && scenarios.length >= 2 && (
        <div style={{ marginTop: 24 }}>
          <div className="vj-scenarios-wrap">
            {/* Header row */}
            <div className="vj-scenario-head" style={{ gridTemplateColumns: `200px repeat(${scenarios.length}, 1fr)` }}>
              <div style={{ padding: "16px 20px", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-faint)" }} />
              {scenarios.map((s, i) => (
                <div key={s.id} className={`vj-scenario-name${s.flights_total + s.hotels_total + s.activities_total === minTotal && minTotal > 0 ? " best" : ""}`}
                  style={{ gridTemplateColumns: undefined }}>
                  <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 600, color: "var(--text-faint)" }}>Plan {String.fromCharCode(65 + i)}</div>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>{s.name}</div>
                  {s.flights_total + s.hotels_total + s.activities_total === minTotal && minTotal > 0 && (
                    <span className="vj-best-tag">Mejor precio</span>
                  )}
                </div>
              ))}
            </div>

            {/* Rows */}
            {[
              { label: "Vuelos", key: "flights_total" as const, icon: IC.plane },
              { label: "Hoteles", key: "hotels_total" as const, icon: IC.hotel },
              { label: "Actividades", key: "activities_total" as const, icon: IC.pin },
            ].map(row => (
              <div key={row.key} className="vj-scenario-row" style={{ gridTemplateColumns: `200px repeat(${scenarios.length}, 1fr)` }}>
                <div className="vj-scenario-cell" style={{ background: "var(--surface-2)" }}>
                  <div className="vj-scenario-lbl" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {row.icon} {row.label}
                  </div>
                </div>
                {scenarios.map(s => (
                  <div key={s.id} className={`vj-scenario-cell${s.flights_total + s.hotels_total + s.activities_total === minTotal && minTotal > 0 ? " best" : ""}`}>
                    <div className="vj-scenario-val">${(s[row.key] as number).toLocaleString()}</div>
                    {s[row.key] === 0 && <div className="vj-scenario-sub">Sin datos</div>}
                  </div>
                ))}
              </div>
            ))}

            {/* Total row */}
            <div className="vj-scenario-row" style={{ gridTemplateColumns: `200px repeat(${scenarios.length}, 1fr)`, background: "var(--surface-2)" }}>
              <div className="vj-scenario-cell" style={{ background: "var(--surface-2)" }}>
                <div className="vj-scenario-lbl" style={{ fontWeight: 700, color: "var(--text)" }}>Total</div>
              </div>
              {scenarios.map(s => {
                const total = s.flights_total + s.hotels_total + s.activities_total;
                const isBest = total === minTotal && minTotal > 0;
                return (
                  <div key={s.id} className={`vj-scenario-cell${isBest ? " best" : ""}`}>
                    <div className="vj-scenario-total" style={{ color: isBest ? "var(--accent)" : "var(--text)" }}>
                      ${total.toLocaleString()}
                    </div>
                    {isBest && <span className="vj-best-tag">✓ Mejor precio</span>}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
            {scenarios.map(s => (
              <button key={s.id} className="vj-btn vj-btn-ghost" onClick={() => navigate(`/trips/${id}/scenarios/${s.id}`)}>
                Ver {s.name} {IC.arrow}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* New scenario modal */}
      {creating && (
        <div className="vj-modal-back" onClick={() => setCreating(false)}>
          <div className="vj-modal" onClick={e => e.stopPropagation()}>
            <div className="vj-modal-head">
              <div>
                <h2>Nuevo itinerario</h2>
                <p>Cada itinerario es una opción de planificación independiente para comparar.</p>
              </div>
              <button className="vj-icon-btn" style={{ border: "none", background: "transparent" }} onClick={() => setCreating(false)}>
                {IC.close}
              </button>
            </div>
            <form onSubmit={e => { e.preventDefault(); if (newName.trim()) createScenario.mutate(newName.trim()); }}>
              <div className="vj-modal-body">
                <div className="vj-field">
                  <label>Nombre del itinerario</label>
                  <input
                    autoFocus
                    placeholder="ej. Plan A — Directo por Miami"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                  />
                </div>
              </div>
              <div className="vj-modal-foot">
                <button type="button" className="vj-btn vj-btn-ghost" onClick={() => setCreating(false)}>Cancelar</button>
                <button type="submit" className="vj-btn vj-btn-primary" disabled={!newName.trim() || createScenario.isPending}>
                  {createScenario.isPending ? "Creando…" : "Crear itinerario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ScenarioCard({ scenario, index, isMin, onOpen, onDuplicate, onDelete }: {
  scenario: Scenario; index: number; isMin: boolean;
  onOpen: () => void; onDuplicate: () => void; onDelete: () => void;
}) {
  const total = scenario.flights_total + scenario.hotels_total + scenario.activities_total;

  return (
    <div
      onClick={onOpen}
      style={{
        background: "var(--surface)",
        border: `1px solid ${isMin ? "color-mix(in oklch, var(--accent) 35%, var(--border))" : "var(--border)"}`,
        borderRadius: "var(--radius-lg)",
        overflow: "hidden",
        cursor: "pointer",
        transition: "transform 0.15s, box-shadow 0.15s",
        boxShadow: isMin ? "0 0 0 2px color-mix(in oklch, var(--accent) 15%, transparent)" : "var(--shadow-sm)",
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; (e.currentTarget as HTMLElement).style.boxShadow = "var(--shadow-md)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = ""; (e.currentTarget as HTMLElement).style.boxShadow = isMin ? "0 0 0 2px color-mix(in oklch, var(--accent) 15%, transparent)" : "var(--shadow-sm)"; }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 1fr 1fr 160px", borderBottom: "1px solid var(--border)" }}>
        {/* Name */}
        <div style={{
          padding: "20px 22px", background: isMin ? "color-mix(in oklch, var(--accent) 8%, var(--surface))" : "var(--surface-2)",
          borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", justifyContent: "center", gap: 8,
        }}>
          <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 600, color: "var(--text-faint)" }}>
            Plan {String.fromCharCode(64 + index)}
          </div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500, color: isMin ? "var(--accent-hover)" : "var(--text)", lineHeight: 1.2 }}>
            {scenario.name}
          </div>
          {isMin && <span className="vj-best-tag">✓ Mejor precio</span>}
        </div>

        {/* Flights */}
        <CostCell icon={IC.plane} label="Vuelos" value={scenario.flights_total} sub={`${scenario.destination_count} destino${scenario.destination_count !== 1 ? "s" : ""}`} />
        {/* Hotels */}
        <CostCell icon={IC.hotel} label="Hoteles" value={scenario.hotels_total} />
        {/* Activities */}
        <CostCell icon={IC.pin} label="Actividades" value={scenario.activities_total} />

        {/* Total */}
        <div style={{ padding: "20px 22px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 4 }}>
          <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 600, color: "var(--text-faint)" }}>Total</div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 500, letterSpacing: "-0.02em", color: isMin ? "var(--accent)" : "var(--text)" }}>
            ${total.toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-faint)" }}>USD</div>
        </div>
      </div>

      {/* Actions row */}
      <div style={{ display: "flex", alignItems: "center", padding: "10px 20px", gap: 8 }}>
        <span style={{ fontSize: 13, color: "var(--text-muted)", flex: 1 }}>
          Ver itinerario completo →
        </span>
        <button
          onClick={e => { e.stopPropagation(); onDuplicate(); }}
          className="vj-icon-btn"
          title="Duplicar itinerario"
          style={{ width: 32, height: 32, fontSize: 12 }}
        >
          {IC.copy}
        </button>
        <button
          onClick={e => { e.stopPropagation(); onDelete(); }}
          className="vj-icon-btn"
          title="Eliminar"
          style={{ width: 32, height: 32, color: "var(--danger)" }}
        >
          {IC.trash}
        </button>
      </div>
    </div>
  );
}

function CostCell({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number; sub?: string }) {
  return (
    <div style={{ padding: "20px 22px", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 600, color: "var(--text-faint)", display: "flex", alignItems: "center", gap: 5 }}>
        {icon} {label}
      </div>
      <div style={{ fontWeight: 600, fontSize: 16, color: value > 0 ? "var(--text)" : "var(--text-faint)" }}>
        ${value.toLocaleString()}
      </div>
      {sub && <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{sub}</div>}
    </div>
  );
}
