import { useState, useRef, useEffect } from "react";

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  minDate?: string;
  hintDate?: string; // month to open when value is empty
}

const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const DAYS   = ["D","L","M","M","J","V","S"];

function parseLocal(s: string): Date {
  return new Date(s + "T12:00:00");
}

export default function DatePicker({ label, value, onChange, minDate, hintDate }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const baseDate = value ? parseLocal(value) : hintDate ? parseLocal(hintDate) : new Date();
  const [viewYear,  setViewYear]  = useState(baseDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(baseDate.getMonth());

  useEffect(() => {
    const d = value ? parseLocal(value) : hintDate ? parseLocal(hintDate) : new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }, [value, hintDate]);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  }

  function select(day: number) {
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  }

  function isDisabled(day: number) {
    if (!minDate) return false;
    const [mY, mM, mD] = minDate.split("-").map(Number);
    if (viewYear < mY) return true;
    if (viewYear === mY && viewMonth + 1 < mM) return true;
    if (viewYear === mY && viewMonth + 1 === mM && day < mD) return true;
    return false;
  }

  function isSelected(day: number) {
    if (!value) return false;
    const [sY, sM, sD] = value.split("-").map(Number);
    return sY === viewYear && sM === viewMonth + 1 && sD === day;
  }

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay   = new Date(viewYear, viewMonth, 1).getDay();

  const displayValue = value
    ? parseLocal(value).toLocaleDateString("es-PY", { day: "numeric", month: "long", year: "numeric" })
    : "";

  return (
    <div style={{ position: "relative" }} ref={ref}>
      <label style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--color-muted)", display: "block", marginBottom: 8 }}>
        {label}
      </label>

      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%",
          padding: "14px 16px",
          borderRadius: 12,
          border: `1.5px solid ${open ? "#0EA5E9" : "var(--color-border)"}`,
          background: "var(--color-surface-2)",
          color: value ? "var(--color-ink)" : "var(--color-muted)",
          fontSize: 15,
          fontWeight: value ? 600 : 400,
          textAlign: "left",
          cursor: "pointer",
          fontFamily: "inherit",
          transition: "border-color 0.15s",
        }}
      >
        {displayValue || "Seleccionar fecha…"}
      </button>

      {open && (
        <div style={{
          position: "absolute",
          top: "calc(100% + 8px)",
          left: 0,
          zIndex: 200,
          background: "var(--color-surface-1, #fff)",
          border: "1px solid var(--color-border)",
          borderRadius: 16,
          padding: "16px 14px",
          boxShadow: "0 12px 40px rgba(0,0,0,0.22)",
          width: 300,
          userSelect: "none",
        }}>
          {/* Month nav */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <button type="button" onClick={prevMonth}
              style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid var(--color-border)", background: "none", cursor: "pointer", color: "var(--color-ink)", fontSize: 18, lineHeight: 1 }}>
              ‹
            </button>
            <span style={{ fontSize: 14, fontWeight: 700, color: "var(--color-ink)" }}>
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" onClick={nextMonth}
              style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid var(--color-border)", background: "none", cursor: "pointer", color: "var(--color-ink)", fontSize: 18, lineHeight: 1 }}>
              ›
            </button>
          </div>

          {/* Day headers */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 4 }}>
            {DAYS.map((d, i) => (
              <div key={i} style={{ textAlign: "center", fontSize: 11, fontWeight: 700, color: "var(--color-muted)", padding: "2px 0" }}>{d}</div>
            ))}
          </div>

          {/* Days grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
            {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const disabled = isDisabled(day);
              const selected = isSelected(day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  onClick={() => select(day)}
                  style={{
                    textAlign: "center",
                    padding: "8px 4px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: selected ? 700 : 400,
                    border: "none",
                    cursor: disabled ? "not-allowed" : "pointer",
                    background: selected ? "#0EA5E9" : "none",
                    color: selected ? "#fff" : disabled ? "rgba(0,0,0,0.2)" : "var(--color-ink)",
                    opacity: disabled ? 0.4 : 1,
                    transition: "background 0.1s",
                  }}
                  onMouseEnter={e => { if (!disabled && !selected) (e.currentTarget as HTMLElement).style.background = "rgba(14,165,233,0.12)"; }}
                  onMouseLeave={e => { if (!disabled && !selected) (e.currentTarget as HTMLElement).style.background = "none"; }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
