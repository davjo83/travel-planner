import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft, Plus, Plane, Trash2, Check, Star,
  Sparkles, ChevronDown, ChevronUp, MapPin, Clock, ExternalLink, TrendingDown
} from "lucide-react";
import { api } from "../lib/api";
import type { Destination, Flight, Hotel as HotelType, Activity } from "../lib/types";
import type { Airport } from "../lib/airports";
import { AIRPORTS } from "../lib/airports";
import FlightSearch from "../components/FlightSearch";
import HotelSearch from "../components/HotelSearch";
import ChatPanel from "../components/ChatPanel";
import AirportPicker from "../components/AirportPicker";
import FareCalendar from "../components/FareCalendar";
import DatePicker from "../components/DatePicker";
import CruiseSearch from "../components/CruiseSearch";
import ItineraryView from "../components/ItineraryView";

type Section = "flights" | "hotels" | "activities" | "fare-calendar" | null;

const ASU: Airport = AIRPORTS.find(a => a.iata === "ASU")!;

export default function ScenarioPage() {
  const { tripId, scenarioId } = useParams<{ tripId: string; scenarioId: string }>();
  const qc = useQueryClient();
  const [openDest, setOpenDest] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<{ [k: string]: Section }>({});
  const [addingDest, setAddingDest] = useState(false);
  const [showFareCalendar, setShowFareCalendar] = useState(false);
  const [newDest, setNewDest] = useState<{
    airport: Airport | null;
    arrival_date: string;
    departure_date: string;
    nights: number;
  }>({ airport: null, arrival_date: "", departure_date: "", nights: 1 });

  const { data: trip } = useQuery({
    queryKey: ["trip", tripId],
    queryFn: () => api.trips.get(tripId!),
    enabled: !!tripId,
  });

  const { data: scenario, isLoading } = useQuery({
    queryKey: ["scenario", scenarioId],
    queryFn: () => api.scenarios.get(scenarioId!),
    enabled: !!scenarioId,
  });

  const travelers = trip?.travelers ?? 1;

  const invalidate = () => qc.invalidateQueries({ queryKey: ["scenario", scenarioId] });

  const addDest = useMutation({
    mutationFn: () => api.destinations.create(scenarioId!, {
      country: newDest.airport!.country,
      city: newDest.airport!.city,
      city_code: newDest.airport!.iata,
      arrival_date: newDest.arrival_date || null,
      departure_date: newDest.departure_date || null,
      nights: newDest.nights,
    }),
    onSuccess: () => {
      invalidate();
      setAddingDest(false);
      setNewDest({ airport: null, arrival_date: "", departure_date: "", nights: 1 });
    },
  });

  const deleteDest = useMutation({ mutationFn: (id: string) => api.destinations.delete(id), onSuccess: invalidate });
  const deleteFlight = useMutation({ mutationFn: (id: string) => api.flights.delete(id), onSuccess: invalidate });
  const toggleFlight = useMutation({ mutationFn: (f: Flight) => api.flights.update(f.id, { ...f, is_selected: f.is_selected ? 0 : 1 }), onSuccess: invalidate });
  const deleteHotel = useMutation({ mutationFn: (id: string) => api.hotels.delete(id), onSuccess: invalidate });
  const toggleHotel = useMutation({ mutationFn: (h: HotelType) => api.hotels.update(h.id, { ...h, is_selected: h.is_selected ? 0 : 1 }), onSuccess: invalidate });
  const deleteActivity = useMutation({ mutationFn: (id: string) => api.activities.delete(id), onSuccess: invalidate });
  const toggleActivity = useMutation({ mutationFn: (a: Activity) => api.activities.update(a.id, { ...a, is_included: a.is_included ? 0 : 1 }), onSuccess: invalidate });

  const [loadingSuggestions, setLoadingSuggestions] = useState<string | null>(null);

  function calcNights(arrival: string, departure: string, fallback = 1) {
    if (!arrival || !departure) return fallback;
    const diff = (new Date(departure + "T12:00:00").getTime() - new Date(arrival + "T12:00:00").getTime()) / 86400000;
    return diff > 0 ? Math.round(diff) : fallback;
  }

  async function suggestActivities(dest: Destination) {
    setLoadingSuggestions(dest.id);
    try {
      const { activities } = await api.suggest.activities(dest.city, dest.country, dest.nights);
      for (const a of activities) await api.activities.create(dest.id, a);
      invalidate();
    } finally { setLoadingSuggestions(null); }
  }

  if (isLoading) return <div className="p-8 text-center" style={{ color: "var(--color-muted)" }}>Cargando...</div>;
  if (!scenario) return <div className="p-8 text-center" style={{ color: "#F87171" }}>Itinerario no encontrado</div>;

  const dests = scenario.destinations ?? [];
  const flights = scenario.flights ?? [];
  const flightsTotal = flights.filter(f => f.is_selected).reduce((s, f) => s + f.price, 0);
  const hotelsTotal = dests.flatMap(d => d.hotels ?? []).filter(h => h.is_selected).reduce((s, h) => s + h.total_price, 0);
  const activitiesTotal = dests.flatMap(d => d.activities ?? []).filter(a => a.is_included).reduce((s, a) => s + a.price, 0);
  const total = flightsTotal + hotelsTotal + activitiesTotal;

  function toggleSection(destId: string, section: Section) {
    setOpenSection(prev => ({ ...prev, [destId]: prev[destId] === section ? null : section }));
  }

  const chatContext = {
    scenario: scenario.name,
    destinations: dests.map(d => ({ city: d.city, country: d.country, nights: d.nights, iata: d.city_code })),
    total_estimado: total,
  };

  // Fare calendar: auto-fill date into a scenario flight when user selects a cheap date
  function handleFareSelect(date: string, price: number, orig: Airport, dest: Airport) {
    // Find existing flight leg matching this route and update its date
    const legIndex = dests.findIndex(d => d.city_code === dest.iata);
    api.flights.create(scenarioId!, {
      leg_index: legIndex >= 0 ? legIndex : 0,
      origin: orig.city,
      origin_code: orig.iata,
      destination: dest.city,
      destination_code: dest.iata,
      departure_datetime: date,
      price,
      currency: "USD",
      stops: 0,
      is_selected: 0,
    }).then(invalidate);
    setShowFareCalendar(false);
  }

  return (
    <div className="min-h-full pb-24">
      {/* Sticky header */}
      <div
        className="sticky top-0 z-30 px-8 py-4 flex items-center justify-between"
        style={{ background: "rgba(6,12,23,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--color-border)" }}
      >
        <div className="flex items-center gap-3">
          <Link to={`/trips/${tripId}`} className="flex items-center gap-1 text-sm hover:opacity-80" style={{ color: "var(--color-muted)" }}>
            <ChevronLeft size={16} />
            Volver
          </Link>
          <span style={{ color: "var(--color-border-strong)" }}>/</span>
          <h1 className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>{scenario.name}</h1>
        </div>
        <div className="flex items-center gap-6">
          <CostPill label="Vuelos" value={flightsTotal} />
          <CostPill label="Hoteles" value={hotelsTotal} />
          <CostPill label="Actividades" value={activitiesTotal} />
          <div className="pl-4 border-l" style={{ borderColor: "var(--color-border-strong)" }}>
            <div className="text-xs" style={{ color: "var(--color-muted)" }}>
              Total estimado{travelers > 1 ? ` · ${travelers} pax` : ""}
            </div>
            <div className="font-bold text-base" style={{ color: total > 0 ? "#38BDF8" : "var(--color-muted)" }}>
              ${total.toLocaleString()} USD
            </div>
          </div>
        </div>
      </div>

      <div className="px-8 py-6 max-w-4xl mx-auto">
        {/* Route timeline */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2">
          <RouteStop label="ASU" sublabel="Asunción" isOrigin />
          {dests.map((d) => (
            <span key={d.id} className="flex items-center gap-2 shrink-0">
              <RouteArrow />
              <RouteStop
                label={d.city_code ?? d.city}
                sublabel={`${d.nights}n`}
                city={d.city}
                active={openDest === d.id}
                onClick={() => setOpenDest(openDest === d.id ? null : d.id)}
              />
            </span>
          ))}
          <RouteArrow />
          <RouteStop label="ASU" sublabel="Retorno" isOrigin />
        </div>

        {/* Fare Calendar toggle */}
        <button
          onClick={() => setShowFareCalendar(!showFareCalendar)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm mb-5 transition-colors"
          style={
            showFareCalendar
              ? { background: "rgba(251,146,60,0.15)", color: "#FB923C", border: "1px solid rgba(251,146,60,0.3)" }
              : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
          }
        >
          <TrendingDown size={15} />
          Cazador de ofertas — ver tarifas por mes
          {showFareCalendar ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showFareCalendar && (
          <div className="mb-6">
            <FareCalendar defaultOrigin={ASU} onSelectDate={handleFareSelect} />
          </div>
        )}

        {/* Flights section */}
        <CollapsibleSection title="Vuelos" icon={<Plane size={16} />}>
          {/* Saved flights */}
          {flights.length > 0 && (
            <div className="flex flex-col gap-2 mb-4">
              {flights.map(f => (
                <FlightRow key={f.id} flight={f} onToggle={() => toggleFlight.mutate(f)} onDelete={() => deleteFlight.mutate(f.id)} />
              ))}
            </div>
          )}

          {dests.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--color-muted)" }}>Agregá destinos primero para buscar vuelos</p>
          ) : (
            <div className="flex flex-col gap-3">
              <FlightLeg
                label={`ASU → ${dests[0].city} (${dests[0].city_code ?? "sin código"})`}
                scenarioId={scenarioId!}
                origin="Asunción"
                originCode="ASU"
                destination={dests[0].city}
                destinationCode={dests[0].city_code ?? undefined}
                legIndex={0}
                defaultDate={dests[0].arrival_date ?? undefined}
                travelers={travelers}
                onSaved={invalidate}
              />
              {dests.slice(0, -1).map((d, idx) => (
                <FlightLeg
                  key={d.id}
                  label={`${d.city} → ${dests[idx + 1].city} (${dests[idx + 1].city_code ?? "sin código"})`}
                  scenarioId={scenarioId!}
                  origin={d.city}
                  originCode={d.city_code ?? undefined}
                  destination={dests[idx + 1].city}
                  destinationCode={dests[idx + 1].city_code ?? undefined}
                  legIndex={idx + 1}
                  defaultDate={dests[idx + 1].arrival_date ?? undefined}
                  travelers={travelers}
                  onSaved={invalidate}
                />
              ))}
              <FlightLeg
                label={`${dests[dests.length - 1].city} → ASU`}
                scenarioId={scenarioId!}
                origin={dests[dests.length - 1].city}
                originCode={dests[dests.length - 1].city_code ?? undefined}
                destination="Asunción"
                destinationCode="ASU"
                legIndex={dests.length}
                defaultDate={dests[dests.length - 1].departure_date ?? undefined}
                travelers={travelers}
                onSaved={invalidate}
              />
            </div>
          )}
        </CollapsibleSection>

        {/* Cruceros */}
        <CollapsibleSection title="Cruceros" icon={<span style={{ fontSize: 16 }}>⚓</span>}>
          <CruiseSearch scenarioId={scenarioId!} travelers={travelers} onSaved={invalidate} />
        </CollapsibleSection>

        {/* Itinerario día a día */}
        <CollapsibleSection title="Itinerario día a día" icon={<span style={{ fontSize: 16 }}>📅</span>}>
          <ItineraryView scenario={scenario} travelers={travelers} />
        </CollapsibleSection>

        {/* Destinations */}
        <div className="flex items-center justify-between mb-4 mt-6">
          <h2 className="font-semibold" style={{ color: "var(--color-ink)" }}>Destinos</h2>
          <button
            onClick={() => {
              const lastDest = dests[dests.length - 1];
              setNewDest({ airport: null, arrival_date: lastDest?.departure_date ?? "", departure_date: "", nights: 1 });
              setAddingDest(true);
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm"
            style={{ border: "1px solid var(--color-border-strong)", color: "var(--color-muted)" }}
          >
            <Plus size={14} />
            Agregar destino
          </button>
        </div>

        {/* Add destination form */}
        {addingDest && (
          <div
            className="rounded-2xl p-5 mb-4"
            style={{ background: "var(--color-surface-1)", border: "1px solid var(--color-border-brand)" }}
          >
            <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-ink)" }}>¿A qué ciudad vas?</h3>
            <div className="mb-4">
              <AirportPicker
                label="Ciudad / Aeropuerto de destino"
                value={newDest.airport}
                onChange={a => setNewDest(p => ({ ...p, airport: a }))}
                placeholder="Escribí una ciudad, país o aeropuerto..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <DatePicker
                label="Llegada a destino"
                value={newDest.arrival_date}
                onChange={v => {
                  // auto-suggest departure = arrival + current nights (min 1) so calendar opens at right month
                  let depart = newDest.departure_date;
                  if (v && (!depart || new Date(depart + "T12:00:00") <= new Date(v + "T12:00:00"))) {
                    const d = new Date(v + "T12:00:00");
                    d.setDate(d.getDate() + Math.max(newDest.nights, 1));
                    depart = d.toISOString().split("T")[0];
                  }
                  const nights = calcNights(v, depart);
                  setNewDest(p => ({ ...p, arrival_date: v, departure_date: depart, nights }));
                }}
              />
              <DatePicker
                label="Partida del destino"
                value={newDest.departure_date}
                minDate={newDest.arrival_date || undefined}
                hintDate={newDest.arrival_date || undefined}
                onChange={v => {
                  const nights = calcNights(newDest.arrival_date, v, newDest.nights);
                  setNewDest(p => ({ ...p, departure_date: v, nights }));
                }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium" style={{ color: "var(--color-muted)" }}>Noches</label>
              <div style={{ padding: "12px 16px", borderRadius: 12, background: "var(--color-surface-3)", border: "1px solid var(--color-border)", fontSize: 15, fontWeight: 600, color: "var(--color-ink)" }}>
                {newDest.nights} noche{newDest.nights !== 1 ? "s" : ""}
              </div>
            </div>
            {newDest.airport && (
              <div className="mt-3 px-3 py-2 rounded-lg text-xs" style={{ background: "rgba(14,165,233,0.08)", color: "var(--color-muted)" }}>
                Los vuelos se buscarán usando el código <strong style={{ color: "#38BDF8" }}>{newDest.airport.iata}</strong> ({newDest.airport.name})
              </div>
            )}
            <div className="flex gap-3 justify-end mt-4">
              <button onClick={() => setAddingDest(false)} className="px-4 py-2 rounded-lg text-sm" style={{ color: "var(--color-muted)" }}>Cancelar</button>
              <button
                onClick={() => addDest.mutate()}
                disabled={!newDest.airport || addDest.isPending}
                className="px-5 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
                style={{ background: "#0EA5E9", color: "#fff" }}
              >
                {addDest.isPending ? "Agregando..." : "Agregar destino"}
              </button>
            </div>
          </div>
        )}

        {dests.length === 0 && !addingDest && (
          <div className="text-center py-12" style={{ color: "var(--color-muted)" }}>
            <MapPin size={28} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">Escribí el nombre de la ciudad o país y el sistema elige el aeropuerto</p>
          </div>
        )}

        {/* Destination cards */}
        <div className="flex flex-col gap-4">
          {dests.map(dest => (
            <div
              key={dest.id}
              className="rounded-2xl overflow-hidden"
              style={{ background: "var(--color-surface-1)", border: "1px solid var(--color-border)" }}
            >
              {/* Dest header */}
              <div
                className="flex items-center justify-between p-5 cursor-pointer group hover:bg-white/[0.02]"
                onClick={() => setOpenDest(openDest === dest.id ? null : dest.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "rgba(14,165,233,0.12)" }}>
                    <MapPin size={18} style={{ color: "#38BDF8" }} />
                  </div>
                  <div>
                    <div className="font-semibold" style={{ color: "var(--color-ink)" }}>
                      {dest.city}, {dest.country}
                      {dest.city_code && (
                        <span className="ml-2 px-1.5 py-0.5 rounded text-xs font-mono" style={{ background: "rgba(14,165,233,0.1)", color: "#38BDF8" }}>
                          {dest.city_code}
                        </span>
                      )}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--color-muted)" }}>
                      {dest.nights} noche{dest.nights !== 1 ? "s" : ""}
                      {dest.arrival_date && ` · Llegada: ${dest.arrival_date}`}
                      {dest.departure_date && ` · Partida: ${dest.departure_date}`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex gap-4 text-xs" style={{ color: "var(--color-muted)" }}>
                    <span>🏨 {(dest.hotels ?? []).filter(h => h.is_selected).length} sel.</span>
                    <span>🎯 {(dest.activities ?? []).filter(a => a.is_included).length} incluidas</span>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); if (confirm(`Eliminar ${dest.city}?`)) deleteDest.mutate(dest.id); }}
                    className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ color: "#F87171" }}
                  >
                    <Trash2 size={14} />
                  </button>
                  {openDest === dest.id ? <ChevronUp size={16} style={{ color: "var(--color-muted)" }} /> : <ChevronDown size={16} style={{ color: "var(--color-muted)" }} />}
                </div>
              </div>

              {/* Dest content */}
              {openDest === dest.id && (
                <div className="border-t px-5 pb-5" style={{ borderColor: "var(--color-border)" }}>
                  <div className="flex gap-2 mt-4 mb-5 flex-wrap">
                    {([
                      { key: "hotels" as Section, label: "Hoteles", icon: "🏨" },
                      { key: "activities" as Section, label: "Actividades", icon: "🎯" },
                    ] as { key: Section; label: string; icon: string }[]).map(tab => (
                      <button
                        key={tab.key!}
                        onClick={() => toggleSection(dest.id, tab.key)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors"
                        style={
                          openSection[dest.id] === tab.key
                            ? { background: "rgba(14,165,233,0.15)", color: "#38BDF8" }
                            : { color: "var(--color-muted)", border: "1px solid var(--color-border)" }
                        }
                      >
                        {tab.icon} {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Hotels */}
                  {openSection[dest.id] === "hotels" && (
                    <div>
                      {(dest.hotels ?? []).length > 0 && (
                        <div className="flex flex-col gap-2 mb-4">
                          {(dest.hotels ?? []).map(h => (
                            <HotelRow key={h.id} hotel={h} onToggle={() => toggleHotel.mutate(h)} onDelete={() => deleteHotel.mutate(h.id)} />
                          ))}
                        </div>
                      )}
                      <HotelSearch
                        destinationId={dest.id}
                        city={dest.city}
                        country={dest.country}
                        nights={dest.nights}
                        defaultCheckIn={dest.arrival_date ?? undefined}
                        defaultCheckOut={dest.departure_date ?? undefined}
                        travelers={travelers}
                        onSaved={invalidate}
                      />
                    </div>
                  )}

                  {/* Activities */}
                  {openSection[dest.id] === "activities" && (
                    <div>
                      <button
                        onClick={() => suggestActivities(dest)}
                        disabled={loadingSuggestions === dest.id}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm mb-4 disabled:opacity-50"
                        style={{ background: "rgba(167,139,250,0.1)", color: "#A78BFA", border: "1px solid rgba(167,139,250,0.2)" }}
                      >
                        <Sparkles size={14} />
                        {loadingSuggestions === dest.id ? "Generando..." : "Sugerir actividades con IA"}
                      </button>
                      {(dest.activities ?? []).length > 0 ? (
                        <div className="flex flex-col gap-2">
                          {(dest.activities ?? []).map(a => (
                            <ActivityRow key={a.id} activity={a} onToggle={() => toggleActivity.mutate(a)} onDelete={() => deleteActivity.mutate(a.id)} />
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm" style={{ color: "var(--color-muted)" }}>Usá el botón de IA para sugerencias</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <ChatPanel context={chatContext} />
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function RouteStop({ label, sublabel, city, isOrigin, active, onClick }: {
  label: string; sublabel: string; city?: string; isOrigin?: boolean; active?: boolean; onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={city}
      className="flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-colors shrink-0"
      style={
        active
          ? { background: "rgba(14,165,233,0.18)", color: "#38BDF8" }
          : isOrigin
            ? { background: "rgba(56,189,248,0.07)", color: "#38BDF8" }
            : { background: "var(--color-surface-2)", color: "var(--color-ink-2)", cursor: onClick ? "pointer" : "default" }
      }
    >
      <span className="font-bold text-sm">{label || "?"}</span>
      <span className="text-xs opacity-60">{sublabel}</span>
    </button>
  );
}

function RouteArrow() {
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <div className="w-6 h-px" style={{ background: "var(--color-border-strong)" }} />
      <Plane size={11} style={{ color: "var(--color-muted)" }} />
    </div>
  );
}

function CollapsibleSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-2xl overflow-hidden mb-2" style={{ border: "1px solid var(--color-border)" }}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.02]"
        style={{ background: "var(--color-surface-1)" }}
      >
        <div className="flex items-center gap-2 font-semibold text-sm" style={{ color: "var(--color-ink)" }}>
          <span style={{ color: "#38BDF8" }}>{icon}</span>
          {title}
        </div>
        {open ? <ChevronUp size={16} style={{ color: "var(--color-muted)" }} /> : <ChevronDown size={16} style={{ color: "var(--color-muted)" }} />}
      </button>
      {open && <div className="px-5 pb-5 pt-2" style={{ background: "var(--color-surface-1)" }}>{children}</div>}
    </div>
  );
}

function FlightLeg({ label, ...props }: { label: string } & React.ComponentProps<typeof FlightSearch>) {
  const [open, setOpen] = useState(false);
  const missingCode = !props.destinationCode && props.destination !== "Asunción";
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-white/[0.02]"
        style={{ background: "var(--color-surface-2)" }}
      >
        <span style={{ color: "var(--color-ink-2)" }}>{label}</span>
        <div className="flex items-center gap-2">
          {missingCode && (
            <span className="text-xs px-2 py-0.5 rounded" style={{ background: "rgba(251,191,36,0.1)", color: "#FBBF24" }}>
              Sin código de aeropuerto
            </span>
          )}
          {open ? <ChevronUp size={14} style={{ color: "var(--color-muted)" }} /> : <ChevronDown size={14} style={{ color: "var(--color-muted)" }} />}
        </div>
      </button>
      {open && (
        <div className="p-4" style={{ background: "var(--color-surface-2)" }}>
          {missingCode ? (
            <p className="text-sm" style={{ color: "#FBBF24" }}>
              Este destino no tiene código de aeropuerto. Eliminalo y volvé a agregarlo usando el buscador de ciudades.
            </p>
          ) : (
            <FlightSearch {...props} />
          )}
        </div>
      )}
    </div>
  );
}

function FlightRow({ flight: f, onToggle, onDelete }: { flight: Flight; onToggle: () => void; onDelete: () => void }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl"
      style={{
        background: f.is_selected ? "rgba(14,165,233,0.08)" : "var(--color-surface-2)",
        border: `1px solid ${f.is_selected ? "rgba(14,165,233,0.25)" : "var(--color-border)"}`,
      }}
    >
      <button
        onClick={onToggle}
        className="w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors"
        style={{ background: f.is_selected ? "#0EA5E9" : "var(--color-surface-3)", border: f.is_selected ? "none" : "1px solid var(--color-border-strong)" }}
      >
        {f.is_selected ? <Check size={12} className="text-white" /> : null}
      </button>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>
          {f.origin} → {f.destination}
        </div>
        <div className="text-xs flex items-center gap-2 flex-wrap" style={{ color: "var(--color-muted)" }}>
          {f.airline && <span>{f.airline}</span>}
          {f.departure_datetime && <span>· {f.departure_datetime.slice(0, 10)}</span>}
          {f.duration_minutes && <span>· {Math.floor(f.duration_minutes / 60)}h {f.duration_minutes % 60}m</span>}
          <span>· {f.stops === 0 ? "Directo" : `${f.stops} escala${f.stops > 1 ? "s" : ""}`}</span>
        </div>
      </div>
      <span className="font-bold shrink-0" style={{ color: f.is_selected ? "#38BDF8" : "var(--color-ink-2)" }}>
        ${f.price.toLocaleString()}
      </span>
      <button onClick={onDelete} className="p-1 shrink-0" style={{ color: "#F87171" }}><Trash2 size={13} /></button>
    </div>
  );
}

function HotelRow({ hotel: h, onToggle, onDelete }: { hotel: HotelType; onToggle: () => void; onDelete: () => void }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl"
      style={{
        background: h.is_selected ? "rgba(14,165,233,0.08)" : "var(--color-surface-2)",
        border: `1px solid ${h.is_selected ? "rgba(14,165,233,0.25)" : "var(--color-border)"}`,
      }}
    >
      <button
        onClick={onToggle}
        className="w-5 h-5 rounded flex items-center justify-center shrink-0"
        style={{ background: h.is_selected ? "#0EA5E9" : "var(--color-surface-3)", border: h.is_selected ? "none" : "1px solid var(--color-border-strong)" }}
      >
        {h.is_selected ? <Check size={12} className="text-white" /> : null}
      </button>
      {h.image_url && <img src={h.image_url} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate" style={{ color: "var(--color-ink)" }}>{h.name}</div>
        <div className="text-xs flex items-center gap-2" style={{ color: "var(--color-muted)" }}>
          {h.rating && <span className="flex items-center gap-0.5"><Star size={10} style={{ color: "#FBBF24" }} />{h.rating}</span>}
          {h.location && <span>{h.location}</span>}
          <span>{h.total_nights}n</span>
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="font-bold text-sm" style={{ color: h.is_selected ? "#38BDF8" : "var(--color-ink-2)" }}>
          ${h.total_price.toLocaleString()}
        </div>
        <div className="text-xs" style={{ color: "var(--color-muted)" }}>${h.price_per_night}/n</div>
      </div>
      {h.booking_url && (
        <a href={h.booking_url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="shrink-0" style={{ color: "var(--color-muted)" }}>
          <ExternalLink size={13} />
        </a>
      )}
      <button onClick={onDelete} className="p-1 shrink-0" style={{ color: "#F87171" }}><Trash2 size={13} /></button>
    </div>
  );
}

function ActivityRow({ activity: a, onToggle, onDelete }: { activity: Activity; onToggle: () => void; onDelete: () => void }) {
  const catColor: Record<string, string> = {
    cultura: "#A78BFA", naturaleza: "#34D399", gastronomía: "#FB923C",
    aventura: "#F87171", entretenimiento: "#FBBF24",
  };
  const color = catColor[a.category ?? ""] ?? "#7A9AB8";
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl"
      style={{
        background: a.is_included ? "rgba(52,211,153,0.06)" : "var(--color-surface-2)",
        border: `1px solid ${a.is_included ? "rgba(52,211,153,0.2)" : "var(--color-border)"}`,
      }}
    >
      <button
        onClick={onToggle}
        className="w-5 h-5 rounded flex items-center justify-center shrink-0"
        style={{ background: a.is_included ? "#34D399" : "var(--color-surface-3)", border: a.is_included ? "none" : "1px solid var(--color-border-strong)" }}
      >
        {a.is_included ? <Check size={12} className="text-white" /> : null}
      </button>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>{a.name}</div>
        {a.description && <div className="text-xs truncate" style={{ color: "var(--color-muted)" }}>{a.description}</div>}
      </div>
      {a.category && (
        <span className="text-xs px-2 py-0.5 rounded-full shrink-0" style={{ background: `${color}18`, color }}>
          {a.category}
        </span>
      )}
      {a.duration_hours && (
        <span className="text-xs shrink-0 flex items-center gap-1" style={{ color: "var(--color-muted)" }}>
          <Clock size={11} />{a.duration_hours}h
        </span>
      )}
      <span className="font-medium text-sm shrink-0" style={{ color: a.is_included ? "#34D399" : "var(--color-ink-2)" }}>
        {a.price > 0 ? `$${a.price}` : "Gratis"}
      </span>
      <button onClick={onDelete} className="p-1 shrink-0" style={{ color: "#F87171" }}><Trash2 size={13} /></button>
    </div>
  );
}

function CostPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-right">
      <div className="text-xs" style={{ color: "var(--color-muted)" }}>{label}</div>
      <div className="text-sm font-medium" style={{ color: value > 0 ? "var(--color-ink-2)" : "var(--color-muted-2)" }}>
        ${value.toLocaleString()}
      </div>
    </div>
  );
}

