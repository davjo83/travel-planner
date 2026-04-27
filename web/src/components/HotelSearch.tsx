import { useState } from "react";
import { Search, Star, MapPin, Plus, ExternalLink, SlidersHorizontal } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { HotelResult } from "../lib/types";
import CityAutocomplete from "./CityAutocomplete";

interface Props {
  destinationId: string;
  city: string;
  country: string;
  nights?: number;
  defaultCheckIn?: string;
  defaultCheckOut?: string;
  travelers?: number;
  onSaved?: () => void;
}

type MealPlan = "any" | "breakfast" | "allinclusive" | "halfboard";
type SortBy = "price-asc" | "price-desc" | "rating-desc";

const MEAL_LABELS: Record<MealPlan, string> = {
  any: "Sin filtro",
  breakfast: "Desayuno incl.",
  halfboard: "Media pensión",
  allinclusive: "Todo incluido",
};

const MEAL_KEYWORDS: Record<MealPlan, string> = {
  any: "",
  breakfast: "breakfast included desayuno incluido",
  halfboard: "half board media pensión",
  allinclusive: "all inclusive todo incluido",
};

export default function HotelSearch({
  destinationId, city, country,
  nights = 1, defaultCheckIn, defaultCheckOut,
  travelers = 1, onSaved,
}: Props) {
  const [searchQuery, setSearchQuery] = useState(`${city}, ${country}`);
  const [checkIn,  setCheckIn]  = useState(defaultCheckIn ?? "");
  const [checkOut, setCheckOut] = useState(defaultCheckOut ?? "");
  const [mealPlan, setMealPlan] = useState<MealPlan>("any");
  const [allResults, setAllResults] = useState<HotelResult[]>([]);
  const [searching,  setSearching]  = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Post-search client-side filters
  const [filterName, setFilterName] = useState("");
  const [filterStars, setFilterStars] = useState<Set<number>>(new Set());
  const [sortBy, setSortBy] = useState<SortBy>("price-asc");

  const saveHotel = useMutation({
    mutationFn: (h: HotelResult) => api.hotels.create(destinationId, {
      name: h.name,
      price_per_night: h.price_per_night,
      total_nights: nights,
      total_price: h.total_price || h.price_per_night * nights,
      currency: "USD",
      rating: h.rating ?? undefined,
      stars: h.stars ?? undefined,
      location: h.location ?? undefined,
      booking_url: h.booking_url ?? undefined,
      image_url: h.image_url ?? undefined,
    }),
    onSuccess: () => onSaved?.(),
  });

  async function search() {
    if (!checkIn || !checkOut) return;
    setSearching(true); setError(null); setAllResults([]);
    setFilterName(""); setFilterStars(new Set());
    try {
      const kw = MEAL_KEYWORDS[mealPlan];
      const { hotels } = await api.search.hotels({
        query: kw ? `${searchQuery} ${kw}` : searchQuery,
        check_in: checkIn,
        check_out: checkOut,
        adults: travelers,
      });
      setAllResults(hotels);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al buscar hoteles");
    } finally {
      setSearching(false);
    }
  }

  function toggleStar(s: number) {
    setFilterStars(prev => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  }

  // Apply client-side filters
  const displayed = allResults
    .filter(h => !filterName || h.name.toLowerCase().includes(filterName.toLowerCase()))
    .filter(h => filterStars.size === 0 || filterStars.has(Math.round(h.stars ?? 0)))
    .sort((a, b) => {
      const pa = a.total_price || a.price_per_night * nights;
      const pb = b.total_price || b.price_per_night * nights;
      if (sortBy === "price-asc") return pa - pb;
      if (sortBy === "price-desc") return pb - pa;
      return (b.rating ?? 0) - (a.rating ?? 0);
    });

  const hasResults = allResults.length > 0;

  return (
    <div className="flex flex-col gap-3">

      {/* ── Search bar ── */}
      <div className="flex gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg flex-1 min-w-48"
          style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)" }}>
          <MapPin size={14} style={{ color: "var(--color-muted)", flexShrink: 0 }} />
          <CityAutocomplete
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Ciudad, zona o nombre del hotel…"
            className="text-sm outline-none bg-transparent"
            style={{ color: "var(--color-ink)", fontFamily: "inherit", width: "100%" }}
          />
        </div>
        <input type="date" value={checkIn} onChange={e => setCheckIn(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm outline-none"
          style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
        <input type="date" value={checkOut} onChange={e => setCheckOut(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm outline-none"
          style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
        <button onClick={search} disabled={!checkIn || !checkOut || searching}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40"
          style={{ background: "#0EA5E9", color: "#fff" }}>
          <Search size={14} />
          {searching ? "Buscando..." : "Buscar"}
        </button>
      </div>

      {/* ── Meal plan selector ── */}
      <div className="flex flex-wrap gap-1.5 items-center">
        <span className="text-xs font-medium" style={{ color: "var(--color-muted)" }}>Régimen:</span>
        {(["any", "breakfast", "halfboard", "allinclusive"] as MealPlan[]).map(m => (
          <button key={m} onClick={() => setMealPlan(m)}
            className="text-xs px-2.5 py-1 rounded-lg transition-colors"
            style={mealPlan === m
              ? { background: "rgba(167,139,250,0.2)", color: "#A78BFA", border: "1px solid rgba(167,139,250,0.35)" }
              : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
            }>
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>

      {travelers > 1 && (
        <div className="text-xs px-3 py-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.08)", color: "#38BDF8" }}>
          Buscando para <strong>{travelers} huéspedes</strong> — precios totales para todos
        </div>
      )}

      {error && <p className="text-sm" style={{ color: "#F87171" }}>{error}</p>}

      {/* ── Post-search filters ── */}
      {hasResults && (
        <div className="rounded-xl p-3 flex flex-col gap-2.5"
          style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--color-muted)" }}>
            <SlidersHorizontal size={12} /> Filtrar {allResults.length} resultados
            {(filterName || filterStars.size > 0) && (
              <button onClick={() => { setFilterName(""); setFilterStars(new Set()); }}
                className="ml-auto text-xs" style={{ color: "#F87171" }}>
                Limpiar
              </button>
            )}
          </div>

          {/* Name filter */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg"
            style={{ background: "var(--color-surface-3)", border: "1px solid var(--color-border)" }}>
            <Search size={12} style={{ color: "var(--color-muted)", flexShrink: 0 }} />
            <input
              value={filterName}
              onChange={e => setFilterName(e.target.value)}
              placeholder="Buscar por nombre de hotel…"
              className="text-sm outline-none bg-transparent w-full"
              style={{ color: "var(--color-ink)", fontFamily: "inherit" }}
            />
            {filterName && (
              <button onClick={() => setFilterName("")} style={{ color: "var(--color-muted)", fontSize: 16, lineHeight: 1 }}>×</button>
            )}
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            {/* Stars filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs" style={{ color: "var(--color-muted)" }}>Estrellas:</span>
              {[1, 2, 3, 4, 5].map(s => (
                <button key={s} onClick={() => toggleStar(s)}
                  className="text-xs px-2 py-0.5 rounded-lg transition-colors"
                  style={filterStars.has(s)
                    ? { background: "rgba(251,191,36,0.2)", color: "#FBBF24", border: "1px solid rgba(251,191,36,0.4)" }
                    : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
                  }>
                  {"★".repeat(s)}
                </button>
              ))}
            </div>

            {/* Sort */}
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-xs" style={{ color: "var(--color-muted)" }}>Ordenar:</span>
              {([["price-asc", "Precio ↑"], ["price-desc", "Precio ↓"], ["rating-desc", "Valoración"]] as [SortBy, string][]).map(([s, label]) => (
                <button key={s} onClick={() => setSortBy(s)}
                  className="text-xs px-2.5 py-1 rounded-lg transition-colors"
                  style={sortBy === s
                    ? { background: "rgba(14,165,233,0.18)", color: "#38BDF8" }
                    : { border: "1px solid var(--color-border)", color: "var(--color-muted)" }
                  }>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {displayed.length === 0 && (
            <p className="text-xs text-center py-1" style={{ color: "var(--color-muted)" }}>
              Sin resultados con los filtros actuales
            </p>
          )}
        </div>
      )}

      {/* ── Results ── */}
      <div className="flex flex-col gap-3">
        {displayed.map((h, i) => (
          <div key={i} className="flex gap-4 p-4 rounded-xl"
            style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}>
            {h.image_url && (
              <img src={h.image_url} alt={h.name} className="w-20 h-20 object-cover rounded-lg shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm truncate" style={{ color: "var(--color-ink)" }}>{h.name}</h4>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {h.rating && (
                  <div className="flex items-center gap-1 text-xs">
                    <Star size={11} style={{ color: "#FBBF24" }} />
                    <span style={{ color: "#FBBF24" }}>{h.rating}</span>
                  </div>
                )}
                {h.stars ? (
                  <span className="text-xs" style={{ color: "#FBBF24" }}>{"★".repeat(Math.round(h.stars))}</span>
                ) : null}
                {h.location && (
                  <div className="flex items-center gap-1 text-xs truncate" style={{ color: "var(--color-muted)" }}>
                    <MapPin size={10} />{h.location}
                  </div>
                )}
              </div>
              {h.amenities && h.amenities.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {h.amenities.slice(0, 4).map((a, j) => (
                    <span key={j} className="text-xs px-1.5 py-0.5 rounded"
                      style={{ background: "var(--color-surface-3)", color: "var(--color-muted)" }}>
                      {a}
                    </span>
                  ))}
                  {h.amenities.length > 4 && (
                    <span className="text-xs" style={{ color: "var(--color-muted)" }}>+{h.amenities.length - 4}</span>
                  )}
                </div>
              )}
            </div>
            <div className="shrink-0 text-right flex flex-col justify-between">
              <div>
                <div className="font-bold text-base" style={{ color: "#38BDF8" }}>
                  ${(h.total_price || h.price_per_night * nights).toLocaleString()}
                </div>
                <div className="text-xs" style={{ color: "var(--color-muted)" }}>
                  {travelers > 1 ? `total ${travelers} pax · ` : ""}${h.price_per_night}/n · {nights}n
                </div>
              </div>
              <div className="flex gap-2 mt-2 justify-end">
                {h.booking_url && (
                  <a href={h.booking_url} target="_blank" rel="noreferrer"
                    className="p-1.5 rounded-lg" style={{ color: "var(--color-muted)" }}
                    onClick={e => e.stopPropagation()}>
                    <ExternalLink size={13} />
                  </a>
                )}
                <button
                  onClick={() => saveHotel.mutate(h)}
                  disabled={saveHotel.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50"
                  style={{ background: "rgba(14,165,233,0.15)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.25)" }}>
                  <Plus size={12} />
                  Guardar
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!hasResults && !searching && !error && (
        <p className="text-xs text-center py-2" style={{ color: "var(--color-muted)" }}>
          Elegí fechas y buscá hoteles reales de Google Hotels
        </p>
      )}
    </div>
  );
}
