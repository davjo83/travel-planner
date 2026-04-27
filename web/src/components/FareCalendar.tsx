import { useState } from "react";
import { Search, TrendingDown, Plane, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../lib/api";
import AirportPicker from "./AirportPicker";
import type { Airport } from "../lib/airports";

interface DayPrice {
  date: string;
  price: number;
  airline: string | null;
}

interface Props {
  defaultOrigin?: Airport;
  onSelectDate?: (date: string, price: number, origin: Airport, destination: Airport) => void;
}

export default function FareCalendar({ defaultOrigin, onSelectDate }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [origin, setOrigin] = useState<Airport | null>(defaultOrigin ?? null);
  const [destination, setDestination] = useState<Airport | null>(null);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState<DayPrice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const monthName = new Date(year, month - 1, 1).toLocaleDateString("es-PY", { month: "long", year: "numeric" });

  function prevMonth() {
    if (month === 1) { setMonth(12); setYear(y => y - 1); }
    else setMonth(m => m - 1);
    setDays([]); setSearched(false);
  }
  function nextMonth() {
    if (month === 12) { setMonth(1); setYear(y => y + 1); }
    else setMonth(m => m + 1);
    setDays([]); setSearched(false);
  }

  async function search() {
    if (!origin || !destination) return;
    setLoading(true); setError(null); setDays([]); setSearched(true);
    try {
      const { days: result } = await api.fareCalendar({ origin: origin.iata, destination: destination.iata, year, month });
      setDays(result);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al buscar tarifas");
    } finally {
      setLoading(false);
    }
  }

  const minPrice = days.length > 0 ? Math.min(...days.map(d => d.price)) : null;
  const maxPrice = days.length > 0 ? Math.max(...days.map(d => d.price)) : null;
  const daysInMonth = new Date(year, month, 0).getDate();
  const priceMap = Object.fromEntries(days.map(d => [d.date, d]));

  function priceColor(price: number): string {
    if (minPrice === null || maxPrice === null) return "#7A9AB8";
    const ratio = maxPrice === minPrice ? 0.5 : (price - minPrice) / (maxPrice - minPrice);
    if (ratio < 0.33) return "#34D399";
    if (ratio < 0.66) return "#FBBF24";
    return "#F87171";
  }

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: "var(--color-surface-1)", border: "1px solid var(--color-border)" }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "rgba(251,146,60,0.15)" }}>
          <TrendingDown size={16} style={{ color: "#FB923C" }} />
        </div>
        <div>
          <h3 className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>Cazador de ofertas</h3>
          <p className="text-xs" style={{ color: "var(--color-muted)" }}>Encontrá el día más barato para volar</p>
        </div>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <AirportPicker
          label="Desde"
          value={origin}
          onChange={setOrigin}
          placeholder="Asunción..."
        />
        <AirportPicker
          label="Hasta"
          value={destination}
          onChange={setDestination}
          placeholder="Destino..."
        />
      </div>

      {/* Month selector + search */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={prevMonth} className="p-2 rounded-lg hover:opacity-70" style={{ border: "1px solid var(--color-border)", color: "var(--color-muted)" }}>
          <ChevronLeft size={16} />
        </button>
        <div className="flex-1 text-center font-medium text-sm capitalize" style={{ color: "var(--color-ink)" }}>
          <Calendar size={14} className="inline mr-1.5 mb-0.5" style={{ color: "#38BDF8" }} />
          {monthName}
        </div>
        <button onClick={nextMonth} className="p-2 rounded-lg hover:opacity-70" style={{ border: "1px solid var(--color-border)", color: "var(--color-muted)" }}>
          <ChevronRight size={16} />
        </button>
        <button
          onClick={search}
          disabled={!origin || !destination || loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40 shrink-0"
          style={{ background: "#FB923C", color: "#fff" }}
        >
          <Search size={14} />
          {loading ? "Buscando..." : "Ver precios"}
        </button>
      </div>

      {error && <p className="text-sm mb-4" style={{ color: "#F87171" }}>{error}</p>}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 28 }).map((_, i) => (
            <div key={i} className="h-16 rounded-lg animate-pulse" style={{ background: "var(--color-surface-3)" }} />
          ))}
        </div>
      )}

      {/* Calendar grid */}
      {!loading && searched && (
        <>
          {/* Day headers */}
          <div className="grid grid-cols-7 gap-1.5 mb-1">
            {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map(d => (
              <div key={d} className="text-center text-xs font-medium py-1" style={{ color: "var(--color-muted-2)" }}>{d}</div>
            ))}
          </div>

          {/* Calendar cells */}
          <div className="grid grid-cols-7 gap-1.5">
            {/* Offset for first day */}
            {Array.from({ length: new Date(year, month - 1, 1).getDay() }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {Array.from({ length: daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const dd = String(dayNum).padStart(2, "0");
              const mm = String(month).padStart(2, "0");
              const dateStr = `${year}-${mm}-${dd}`;
              const data = priceMap[dateStr];
              const isMin = data && minPrice !== null && data.price === minPrice;

              return (
                <button
                  key={dayNum}
                  onClick={() => data && origin && destination && onSelectDate?.(dateStr, data.price, origin, destination)}
                  disabled={!data}
                  className="rounded-lg p-1.5 flex flex-col items-center gap-0.5 transition-all disabled:cursor-default"
                  style={{
                    background: isMin
                      ? "rgba(52,211,153,0.15)"
                      : data
                        ? "var(--color-surface-2)"
                        : "var(--color-surface-2)",
                    border: `1px solid ${isMin ? "rgba(52,211,153,0.35)" : "var(--color-border)"}`,
                    minHeight: "64px",
                  }}
                >
                  <span className="text-xs" style={{ color: data ? "var(--color-ink-2)" : "var(--color-muted-2)" }}>
                    {dayNum}
                  </span>
                  {data ? (
                    <>
                      <span className="text-xs font-bold leading-none" style={{ color: priceColor(data.price) }}>
                        ${data.price.toLocaleString()}
                      </span>
                      {isMin && (
                        <span className="text-xs" style={{ color: "#34D399" }}>✓ mejor</span>
                      )}
                    </>
                  ) : (
                    <span className="text-xs" style={{ color: "var(--color-muted-2)" }}>—</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          {days.length > 0 && (
            <div className="flex items-center gap-4 mt-4 text-xs" style={{ color: "var(--color-muted)" }}>
              <span className="flex items-center gap-1"><span style={{ color: "#34D399" }}>●</span> Más barato</span>
              <span className="flex items-center gap-1"><span style={{ color: "#FBBF24" }}>●</span> Precio medio</span>
              <span className="flex items-center gap-1"><span style={{ color: "#F87171" }}>●</span> Más caro</span>
              <span className="ml-auto flex items-center gap-1">
                <Plane size={11} />
                {days.length} fechas consultadas
              </span>
            </div>
          )}

          {days.length === 0 && !loading && (
            <p className="text-center text-sm py-4" style={{ color: "var(--color-muted)" }}>
              No se encontraron precios para este mes. Probá con otro mes o ruta.
            </p>
          )}
        </>
      )}

      {!searched && !loading && (
        <div className="text-center py-6" style={{ color: "var(--color-muted)" }}>
          <Calendar size={28} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">Seleccioná origen, destino y mes para ver los precios del calendario</p>
        </div>
      )}
    </div>
  );
}
