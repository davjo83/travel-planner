import { type ReactNode, useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";

const icons = {
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/></svg>,
  compass: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>,
  heart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-4.5-9.5-9C1 9 2.5 5 6 5c2 0 3.5 1 4.5 2.5C11.5 6 13 5 15 5c3.5 0 5 4 3.5 7-2.5 4.5-9.5 9-9.5 9z"/></svg>,
  chart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><rect x="6" y="13" width="3" height="6"/><rect x="11" y="9" width="3" height="10"/><rect x="16" y="5" width="3" height="14"/></svg>,
  plus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>,
  globe: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>,
  settings: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/></svg>,
  sun: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>,
  moon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>,
};

export default function Shell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isHome = loc.pathname === "/" || loc.pathname === "/trips";
  const isTrips = loc.pathname.startsWith("/trips");
  const [dark, setDark] = useState(false);
  const [searchVal, setSearchVal] = useState(searchParams.get("q") ?? "");

  function handleSearch(val: string) {
    setSearchVal(val);
    if (isHome) {
      if (val) navigate(`/?q=${encodeURIComponent(val)}`);
      else navigate("/");
    } else {
      if (val) navigate(`/?q=${encodeURIComponent(val)}`);
      else navigate("/");
    }
  }

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <div className="vj-app">
      {/* Sidebar */}
      <aside className="vj-sidebar">
        <div className="vj-brand">
          <div className="vj-brand-mark">V</div>
          <div className="vj-brand-name">Viajando</div>
        </div>

        <div className="vj-nav-group">Navegación</div>
        <NavItem to="/" icon={icons.home} label="Inicio" active={isHome} />
        <NavItem to="/trips" icon={icons.compass} label="Mis viajes" active={isTrips && loc.pathname === "/trips"} />

        <div className="vj-nav-group" style={{ marginTop: 14 }}>Planificar</div>
        <button className="vj-nav-item" style={{ cursor: "default", opacity: 0.5 }}>
          {icons.heart} Wishlist
        </button>
        <button className="vj-nav-item" style={{ cursor: "default", opacity: 0.5 }}>
          {icons.chart} Estadísticas
        </button>

        <div className="vj-sidebar-footer">
          <div className="vj-avatar">J</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)" }}>José</div>
            <div style={{ fontSize: 11.5, color: "var(--text-faint)" }}>Asunción, PY</div>
          </div>
          <button
            className="vj-icon-btn"
            style={{ width: 32, height: 32, border: "none", background: "transparent" }}
            onClick={() => setDark(d => !d)}
            title={dark ? "Modo claro" : "Modo oscuro"}
          >
            {dark ? icons.sun : icons.moon}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="vj-main">
        <div className="vj-topbar">
          <div className="vj-search">
            <span style={{ color: "var(--text-faint)", display: "flex" }}>{icons.search}</span>
            <input
              placeholder="Buscar viajes, destinos, notas…"
              value={searchVal}
              onChange={e => handleSearch(e.target.value)}
              onKeyDown={e => e.key === "Escape" && handleSearch("")}
            />
            {searchVal ? (
              <button
                onClick={() => handleSearch("")}
                style={{ display: "flex", padding: 2, color: "var(--text-faint)", background: "none", border: "none", cursor: "pointer" }}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            ) : (
              <kbd style={{ fontFamily: "var(--font-mono)", fontSize: 11, background: "var(--surface-2)", border: "1px solid var(--border)", padding: "2px 6px", borderRadius: 5, color: "var(--text-faint)" }}>⌘K</kbd>
            )}
          </div>
          <div style={{ flex: 1 }} />
          <Link to="/" className="vj-btn vj-btn-primary" style={{ textDecoration: "none", fontSize: 13 }}>
            <span style={{ width: 16, height: 16, display: "flex" }}>{icons.plus}</span>
            Nuevo viaje
          </Link>
        </div>
        <main style={{ flex: 1 }}>{children}</main>
      </div>
    </div>
  );
}

function NavItem({ to, icon, label, active }: { to: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link to={to} className={`vj-nav-item${active ? " active" : ""}`}>
      {icon}{label}
    </Link>
  );
}
