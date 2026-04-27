import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import type { Trip } from "../lib/types";

const IC = {
  plane: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>,
  plus: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>,
  calendar: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>,
  layers: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>,
  close: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>,
  sparkle: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M5.6 18.4l3.5-3.5M14.9 9.1l3.5-3.5"/></svg>,
  users: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 21v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/></svg>,
  trash: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M9 6V4h6v2"/></svg>,
};

export default function Home() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q")?.toLowerCase().trim() ?? "";
  const [showModal, setShowModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newTravelers, setNewTravelers] = useState(1);

  const { data: trips = [], isLoading } = useQuery({ queryKey: ["trips"], queryFn: api.trips.list });

  const createTrip = useMutation({
    mutationFn: (data: { name: string; notes?: string; travelers: number }) => api.trips.create(data),
    onSuccess: (trip) => { qc.invalidateQueries({ queryKey: ["trips"] }); navigate(`/trips/${trip.id}`); },
  });

  const deleteTrip = useMutation({
    mutationFn: (id: string) => api.trips.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trips"] }),
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    createTrip.mutate({ name: newName.trim(), notes: newNotes.trim() || undefined, travelers: newTravelers });
    setNewName(""); setNewNotes(""); setNewTravelers(1); setShowModal(false);
  }

  const filtered = q ? trips.filter(t =>
    t.name.toLowerCase().includes(q) ||
    (t.notes ?? "").toLowerCase().includes(q) ||
    t.departure_city_name.toLowerCase().includes(q)
  ) : trips;

  const active = filtered.filter(t => t.status === "active" || t.status === "planning");
  const completed = filtered.filter(t => t.status === "completed" || t.status === "confirmed");
  const featured = active[0] ?? filtered[0];

  return (
    <div className="vj-page">
      {/* Page head */}
      <div className="vj-page-head">
        <div>
          <div className="vj-eyebrow">Bienvenido de vuelta</div>
          <h1 className="vj-page-title">
            {featured ? `${featured.name}` : "¿A dónde viajamos?"}
          </h1>
          <p className="vj-page-sub">
            {featured
              ? `${trips.length} ${trips.length === 1 ? "viaje" : "viajes"} · ${active.length} en planificación`
              : "Creá tu primer viaje y empezá a armar opciones de itinerario."}
          </p>
        </div>
        <button className="vj-btn vj-btn-primary" onClick={() => setShowModal(true)}>
          {IC.plus} Nuevo viaje
        </button>
      </div>

      {/* Stats */}
      {trips.length > 0 && !q && (
        <div className="vj-stat-row">
          <div className="vj-stat">
            <div className="vj-stat-label">Viajes totales</div>
            <div className="vj-stat-value">{trips.length}</div>
          </div>
          <div className="vj-stat">
            <div className="vj-stat-label">Planificando</div>
            <div className="vj-stat-value">{active.length}</div>
            {active.length > 0 && <div className="vj-stat-sub">{active[0]?.name}</div>}
          </div>
          <div className="vj-stat">
            <div className="vj-stat-label">Completados</div>
            <div className="vj-stat-value">{completed.length}</div>
          </div>
          <div className="vj-stat">
            <div className="vj-stat-label">Itinerarios totales</div>
            <div className="vj-stat-value">{trips.reduce((s, t) => s + ((t as any).scenario_count ?? 0), 0)}</div>
          </div>
        </div>
      )}

      {q && (
        <div style={{ padding: "10px 0", color: "var(--text-muted)", fontSize: 14 }}>
          {filtered.length === 0
            ? `Sin resultados para "${searchParams.get("q")}"`
            : `${filtered.length} viaje${filtered.length !== 1 ? "s" : ""} encontrado${filtered.length !== 1 ? "s" : ""}`}
        </div>
      )}

      {isLoading ? (
        <div className="vj-empty">Cargando viajes…</div>
      ) : trips.length === 0 ? (
        <EmptyState onNew={() => setShowModal(true)} />
      ) : filtered.length === 0 ? (
        <div className="vj-empty" style={{ paddingTop: 60 }}>Sin resultados para "{searchParams.get("q")}"</div>
      ) : (
        <>
          {/* Featured active */}
          {featured && active.length > 0 && !q && (
            <>
              <div className="vj-section-head">
                <h2>En planificación</h2>
              </div>
              <div
                className="vj-card"
                onClick={() => navigate(`/trips/${featured.id}`)}
                style={{ cursor: "pointer", marginBottom: 8 }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr" }}>
                  <div
                    className="vj-img"
                    style={{
                      height: 260,
                      ...(featured.image_url ? {
                        backgroundImage: `url(${featured.image_url})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      } : {}),
                    }}
                  >
                    {!featured.image_url && <span className="vj-img-label">{featured.departure_city_name}</span>}
                  </div>
                  <div className="vj-card-pad" style={{ padding: 32, display: "flex", flexDirection: "column", gap: 14, justifyContent: "center" }}>
                    <span className="vj-chip vj-chip-accent" style={{ width: "fit-content" }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)" }} />
                      Planificando
                    </span>
                    <h2 className="serif" style={{ fontSize: 32, fontWeight: 500, margin: 0, letterSpacing: "-0.025em", lineHeight: 1.1, color: "var(--text)" }}>
                      {featured.name}
                    </h2>
                    {featured.notes && <p style={{ color: "var(--text-muted)", margin: 0, fontSize: 15 }}>{featured.notes}</p>}
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <span className="vj-chip">{IC.layers} {(featured as any).scenario_count ?? 0} itinerarios</span>
                      <span className="vj-chip">{IC.plane} Desde {featured.departure_city_name}</span>
                      {(featured.travelers ?? 1) > 1 && (
                        <span className="vj-chip">{IC.users} {featured.travelers} pasajeros</span>
                      )}
                      <span className="vj-chip">
                        {IC.calendar} {new Date(featured.updated_at).toLocaleDateString("es-PY", { day: "numeric", month: "long" })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* All trips grid */}
          {(filtered.length > 1 || q) && (
            <>
              <div className="vj-section-head">
                <h2>{q ? "Resultados" : active.length > 0 ? "Todos los viajes" : "Mis viajes"}</h2>
                <span style={{ fontSize: 13, color: "var(--text-faint)" }}>{filtered.length} en total</span>
              </div>
              <div className="vj-trip-grid">
                {filtered.map(t => (
                  <TripCard
                    key={t.id}
                    trip={t}
                    onClick={() => navigate(`/trips/${t.id}`)}
                    onDelete={() => { if (confirm(`Eliminar "${t.name}"?`)) deleteTrip.mutate(t.id); }}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* New trip modal */}
      {showModal && (
        <div className="vj-modal-back" onClick={() => setShowModal(false)}>
          <div className="vj-modal" onClick={e => e.stopPropagation()}>
            <div className="vj-modal-head">
              <div>
                <h2>Nuevo viaje</h2>
                <p>Empezá con lo básico. Después podés agregar itinerarios, vuelos y hoteles.</p>
              </div>
              <button className="vj-icon-btn" style={{ border: "none", background: "transparent" }} onClick={() => setShowModal(false)}>
                {IC.close}
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="vj-modal-body">
                <div className="vj-field">
                  <label>Nombre del viaje</label>
                  <input
                    autoFocus
                    placeholder="ej. Japón y Corea · primavera 2027"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                  />
                </div>
                <div className="vj-field">
                  <label>Notas iniciales</label>
                  <textarea
                    rows={3}
                    placeholder="Idea general, fechas tentativas, qué querés priorizar…"
                    value={newNotes}
                    onChange={e => setNewNotes(e.target.value)}
                    style={{ resize: "vertical" }}
                  />
                </div>
                <div className="vj-field">
                  <label>Pasajeros</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 0, border: "1px solid var(--border)", borderRadius: "var(--radius)", overflow: "hidden", width: "fit-content" }}>
                    <button
                      type="button"
                      onClick={() => setNewTravelers(t => Math.max(1, t - 1))}
                      style={{ width: 40, height: 44, background: "var(--surface-2)", border: "none", fontSize: 18, cursor: "pointer", color: "var(--text)" }}
                    >−</button>
                    <span style={{ minWidth: 52, textAlign: "center", fontSize: 16, fontWeight: 600, color: "var(--text)" }}>
                      {newTravelers} {newTravelers === 1 ? "pax" : "pax"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewTravelers(t => Math.min(9, t + 1))}
                      style={{ width: 40, height: 44, background: "var(--surface-2)", border: "none", fontSize: 18, cursor: "pointer", color: "var(--text)" }}
                    >+</button>
                  </div>
                </div>
                <div className="vj-field">
                  <label>Origen</label>
                  <input defaultValue="Asunción, Paraguay (ASU)" readOnly style={{ opacity: 0.7 }} />
                </div>
              </div>
              <div className="vj-modal-foot">
                <button type="button" className="vj-btn vj-btn-ghost" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="vj-btn vj-btn-primary" disabled={!newName.trim() || createTrip.isPending}>
                  {IC.sparkle} {createTrip.isPending ? "Creando…" : "Crear viaje"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function TripCard({ trip, onClick, onDelete }: { trip: Trip; onClick: () => void; onDelete: () => void }) {
  const statusClass = trip.status === "completed" || trip.status === "confirmed" ? "completed" : trip.status === "active" ? "" : "planning";
  const statusLabel = trip.status === "completed" ? "Completado" : trip.status === "confirmed" ? "Confirmado" : trip.status === "active" ? "En curso" : "Planeando";
  const scenarioCount = (trip as any).scenario_count ?? 0;

  return (
    <div className="vj-trip-card" onClick={onClick}>
      <div style={{ position: "relative" }}>
        <div
          className="vj-img"
          style={{
            height: 200, alignItems: "flex-start",
            ...(trip.image_url ? {
              backgroundImage: `url(${trip.image_url})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            } : {}),
          }}
        >
          {!trip.image_url && <span className="vj-img-label">{trip.departure_city_name}</span>}
        </div>
        <div className={`vj-trip-status ${statusClass}`}>
          <span className="vj-status-dot" />
          {statusLabel}
        </div>
      </div>
      <div className="vj-trip-body">
        <div className="vj-trip-meta">
          <span>{IC.calendar} {new Date(trip.updated_at).toLocaleDateString("es-PY", { month: "short", year: "numeric" })}</span>
          <span>·</span>
          <span>{scenarioCount} {scenarioCount === 1 ? "itinerario" : "itinerarios"}</span>
        </div>
        <h3 className="vj-trip-title">{trip.name}</h3>
        <div className="vj-trip-route">
          <span>{trip.departure_city_name}</span>
          {scenarioCount > 0 && <><span className="arrow">→</span><span>...</span></>}
        </div>
        {(trip.travelers ?? 1) > 1 && (
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2, display: "flex", alignItems: "center", gap: 4 }}>
            {IC.users} {trip.travelers} pasajeros
          </div>
        )}
        <div className="vj-trip-foot">
          <div className="vj-trip-cost">
            <span className="vj-trip-cost-label">Desde</span>
            <span className="vj-trip-cost-value">ASU</span>
          </div>
          <button
            onClick={e => { e.stopPropagation(); onDelete(); }}
            style={{ color: "var(--text-faint)", padding: 6, borderRadius: 8, transition: "color 0.15s" }}
            onMouseEnter={e => (e.currentTarget.style.color = "var(--danger)")}
            onMouseLeave={e => (e.currentTarget.style.color = "var(--text-faint)")}
          >
            {IC.trash}
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="vj-empty" style={{ paddingTop: 80 }}>
      <div style={{ width: 64, height: 64, borderRadius: 20, background: "var(--primary-soft)", color: "var(--primary)", display: "grid", placeItems: "center", margin: "0 auto 20px" }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>
      </div>
      <h3 className="serif" style={{ fontSize: 28, fontWeight: 500, margin: "0 0 8px", color: "var(--text)" }}>¿A dónde viajamos?</h3>
      <p style={{ color: "var(--text-muted)", marginBottom: 28, maxWidth: 360, margin: "0 auto 28px" }}>
        Creá tu primer viaje y empezá a armar itinerarios con vuelos, hoteles y actividades reales.
      </p>
      <button className="vj-btn vj-btn-primary" onClick={onNew}>
        {IC.plus} Crear mi primer viaje
      </button>
    </div>
  );
}
