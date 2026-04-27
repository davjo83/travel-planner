import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types";

const app = new Hono<{ Bindings: Env }>();

app.use("/api/*", cors({
  origin: (origin) => origin,
  credentials: true,
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
}));

function uid() { return crypto.randomUUID(); }
function now() { return new Date().toISOString(); }

// ─── Health ───────────────────────────────────────────────────────────────────
app.get("/api/health", (c) => c.json({ ok: true }));

// ─── TRIPS ────────────────────────────────────────────────────────────────────
app.get("/api/trips", async (c) => {
  const { results } = await c.env.DB.prepare(`
    SELECT t.*,
      COUNT(DISTINCT s.id) as scenario_count
    FROM trips t
    LEFT JOIN scenarios s ON s.trip_id = t.id
    GROUP BY t.id
    ORDER BY t.updated_at DESC
  `).all();
  return c.json(results);
});

app.post("/api/trips", async (c) => {
  const body = await c.req.json<any>();
  const id = uid(); const ts = now();
  await c.env.DB.prepare(`
    INSERT INTO trips (id, name, departure_city, departure_city_name, status, notes, travelers, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'planning', ?, ?, ?, ?)
  `).bind(id, body.name, body.departure_city ?? "ASU", body.departure_city_name ?? "Asunción, Paraguay", body.notes ?? null, body.travelers ?? 1, ts, ts).run();

  // Fetch destination image async (fire and forget with await to not block response)
  const serpKey = c.env.SERPAPI_KEY;
  if (serpKey && body.name) {
    const imgParams = new URLSearchParams({
      engine: "google_images",
      q: `${body.name} travel destination landscape`,
      hl: "es",
      num: "3",
      api_key: serpKey,
    });
    fetch(`https://serpapi.com/search?${imgParams}`)
      .then(r => r.json() as Promise<any>)
      .then(data => {
        const imgs: any[] = data.images_results ?? [];
        const img = imgs.find(i => i.thumbnail && i.thumbnail.startsWith("http")) ?? imgs[0];
        const url = img?.thumbnail ?? null;
        if (url) return c.env.DB.prepare("UPDATE trips SET image_url = ? WHERE id = ?").bind(url, id).run();
      }).catch(() => {});
  }

  return c.json(await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?").bind(id).first(), 201);
});

app.get("/api/trips/:id", async (c) => {
  const trip = await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?").bind(c.req.param("id")).first();
  if (!trip) return c.json({ error: "not found" }, 404);
  const { results: scenarios } = await c.env.DB.prepare(`
    SELECT s.*,
      COALESCE((SELECT COUNT(*) FROM destinations WHERE scenario_id = s.id), 0) as destination_count,
      COALESCE((SELECT SUM(price) FROM flights WHERE scenario_id = s.id AND is_selected = 1), 0) as flights_total,
      COALESCE((SELECT SUM(h.total_price) FROM hotels h JOIN destinations d ON h.destination_id = d.id WHERE d.scenario_id = s.id AND h.is_selected = 1), 0) as hotels_total,
      COALESCE((SELECT SUM(a.price) FROM activities a JOIN destinations d ON a.destination_id = d.id WHERE d.scenario_id = s.id AND a.is_included = 1), 0) as activities_total
    FROM scenarios s WHERE s.trip_id = ? ORDER BY s.created_at ASC
  `).bind(c.req.param("id")).all();
  return c.json({ ...trip, scenarios });
});

app.put("/api/trips/:id", async (c) => {
  const body = await c.req.json<any>();
  await c.env.DB.prepare(`
    UPDATE trips SET name = ?, notes = ?, status = ?, travelers = ?, updated_at = ? WHERE id = ?
  `).bind(body.name, body.notes ?? null, body.status ?? "planning", body.travelers ?? 1, now(), c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?").bind(c.req.param("id")).first());
});

app.post("/api/trips/:id/refresh-image", async (c) => {
  const trip = await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?").bind(c.req.param("id")).first<any>();
  if (!trip) return c.json({ error: "not found" }, 404);
  const serpKey = c.env.SERPAPI_KEY;
  if (!serpKey) return c.json({ error: "SERPAPI_KEY no configurada" }, 503);
  const imgParams = new URLSearchParams({
    engine: "google_images",
    q: `${trip.name} travel destination landscape`,
    hl: "es",
    num: "5",
    api_key: serpKey,
  });
  const res = await fetch(`https://serpapi.com/search?${imgParams}`);
  const data = await res.json() as any;
  const imgs: any[] = data.images_results ?? [];
  const img = imgs.find(i => i.thumbnail && i.thumbnail.startsWith("http")) ?? imgs[0];
  const url = img?.thumbnail ?? null;
  if (url) await c.env.DB.prepare("UPDATE trips SET image_url = ? WHERE id = ?").bind(url, c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?").bind(c.req.param("id")).first());
});

app.delete("/api/trips/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM trips WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ─── SCENARIOS ────────────────────────────────────────────────────────────────
const scenarioWithTotals = `
  SELECT s.*,
    COALESCE((SELECT COUNT(*) FROM destinations WHERE scenario_id = s.id), 0) as destination_count,
    COALESCE((SELECT SUM(price) FROM flights WHERE scenario_id = s.id AND is_selected = 1), 0) as flights_total,
    COALESCE((SELECT SUM(h.total_price) FROM hotels h JOIN destinations d ON h.destination_id = d.id WHERE d.scenario_id = s.id AND h.is_selected = 1), 0) as hotels_total,
    COALESCE((SELECT SUM(a.price) FROM activities a JOIN destinations d ON a.destination_id = d.id WHERE d.scenario_id = s.id AND a.is_included = 1), 0) as activities_total
  FROM scenarios s WHERE s.id = ?
`;

app.get("/api/trips/:id/scenarios", async (c) => {
  const { results } = await c.env.DB.prepare(`
    SELECT s.*,
      COALESCE((SELECT COUNT(*) FROM destinations WHERE scenario_id = s.id), 0) as destination_count,
      COALESCE((SELECT SUM(price) FROM flights WHERE scenario_id = s.id AND is_selected = 1), 0) as flights_total,
      COALESCE((SELECT SUM(h.total_price) FROM hotels h JOIN destinations d ON h.destination_id = d.id WHERE d.scenario_id = s.id AND h.is_selected = 1), 0) as hotels_total,
      COALESCE((SELECT SUM(a.price) FROM activities a JOIN destinations d ON a.destination_id = d.id WHERE d.scenario_id = s.id AND a.is_included = 1), 0) as activities_total
    FROM scenarios s WHERE s.trip_id = ? ORDER BY s.created_at ASC
  `).bind(c.req.param("id")).all();
  return c.json(results);
});

app.post("/api/trips/:id/scenarios", async (c) => {
  const body = await c.req.json<any>();
  const id = uid(); const ts = now();
  await c.env.DB.prepare(`
    INSERT INTO scenarios (id, trip_id, name, status, notes, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', ?, ?, ?)
  `).bind(id, c.req.param("id"), body.name, body.notes ?? null, ts, ts).run();
  return c.json(await c.env.DB.prepare(scenarioWithTotals).bind(id).first(), 201);
});

app.get("/api/scenarios/:id", async (c) => {
  const scenario = await c.env.DB.prepare("SELECT * FROM scenarios WHERE id = ?").bind(c.req.param("id")).first();
  if (!scenario) return c.json({ error: "not found" }, 404);

  const { results: destinations } = await c.env.DB.prepare(
    "SELECT * FROM destinations WHERE scenario_id = ? ORDER BY order_index ASC"
  ).bind(c.req.param("id")).all<any>();

  const { results: flights } = await c.env.DB.prepare(
    "SELECT * FROM flights WHERE scenario_id = ? ORDER BY leg_index ASC, created_at ASC"
  ).bind(c.req.param("id")).all();

  const destinationsWithItems = await Promise.all(destinations.map(async (dest: any) => {
    const [{ results: hotels }, { results: activities }] = await Promise.all([
      c.env.DB.prepare("SELECT * FROM hotels WHERE destination_id = ? ORDER BY is_selected DESC, created_at ASC").bind(dest.id).all(),
      c.env.DB.prepare("SELECT * FROM activities WHERE destination_id = ? ORDER BY is_included DESC, created_at ASC").bind(dest.id).all(),
    ]);
    return { ...dest, hotels, activities };
  }));

  return c.json({ ...scenario, destinations: destinationsWithItems, flights });
});

app.put("/api/scenarios/:id", async (c) => {
  const body = await c.req.json<any>();
  await c.env.DB.prepare(`
    UPDATE scenarios SET name = ?, notes = ?, status = ?, updated_at = ? WHERE id = ?
  `).bind(body.name, body.notes ?? null, body.status ?? "draft", now(), c.req.param("id")).run();
  return c.json(await c.env.DB.prepare(scenarioWithTotals).bind(c.req.param("id")).first());
});

app.delete("/api/scenarios/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM scenarios WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

app.post("/api/scenarios/:id/duplicate", async (c) => {
  const sid = c.req.param("id");
  const original = await c.env.DB.prepare("SELECT * FROM scenarios WHERE id = ?").bind(sid).first<any>();
  if (!original) return c.json({ error: "not found" }, 404);

  const newId = uid(); const ts = now();
  await c.env.DB.prepare(`
    INSERT INTO scenarios (id, trip_id, name, status, notes, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', ?, ?, ?)
  `).bind(newId, original.trip_id, original.name + " (copia)", original.notes, ts, ts).run();

  const { results: dests } = await c.env.DB.prepare("SELECT * FROM destinations WHERE scenario_id = ?").bind(sid).all<any>();
  for (const dest of dests) {
    const newDestId = uid();
    await c.env.DB.prepare(`
      INSERT INTO destinations (id, scenario_id, country, city, city_code, arrival_date, departure_date, nights, order_index, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(newDestId, newId, dest.country, dest.city, dest.city_code, dest.arrival_date, dest.departure_date, dest.nights, dest.order_index, ts).run();

    const { results: hotels } = await c.env.DB.prepare("SELECT * FROM hotels WHERE destination_id = ?").bind(dest.id).all<any>();
    for (const h of hotels) {
      await c.env.DB.prepare(`
        INSERT INTO hotels (id, destination_id, name, price_per_night, total_nights, total_price, currency, rating, stars, location, booking_url, image_url, is_selected, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(uid(), newDestId, h.name, h.price_per_night, h.total_nights, h.total_price, h.currency, h.rating, h.stars, h.location, h.booking_url, h.image_url, h.is_selected, h.notes, ts).run();
    }

    const { results: acts } = await c.env.DB.prepare("SELECT * FROM activities WHERE destination_id = ?").bind(dest.id).all<any>();
    for (const a of acts) {
      await c.env.DB.prepare(`
        INSERT INTO activities (id, destination_id, name, description, price, currency, duration_hours, category, is_included, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(uid(), newDestId, a.name, a.description, a.price, a.currency, a.duration_hours, a.category, a.is_included, a.notes, ts).run();
    }
  }

  const { results: fls } = await c.env.DB.prepare("SELECT * FROM flights WHERE scenario_id = ?").bind(sid).all<any>();
  for (const f of fls) {
    await c.env.DB.prepare(`
      INSERT INTO flights (id, scenario_id, leg_index, origin, origin_code, destination, destination_code, departure_datetime, arrival_datetime, airline, flight_number, price, currency, duration_minutes, stops, booking_url, is_selected, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(uid(), newId, f.leg_index, f.origin, f.origin_code, f.destination, f.destination_code, f.departure_datetime, f.arrival_datetime, f.airline, f.flight_number, f.price, f.currency, f.duration_minutes, f.stops, f.booking_url, f.is_selected, f.notes, ts).run();
  }

  return c.json(await c.env.DB.prepare(scenarioWithTotals).bind(newId).first(), 201);
});

// ─── DESTINATIONS ─────────────────────────────────────────────────────────────
app.post("/api/scenarios/:id/destinations", async (c) => {
  const body = await c.req.json<any>();
  const id = uid();
  const { results: cnt } = await c.env.DB.prepare(
    "SELECT COUNT(*) as n FROM destinations WHERE scenario_id = ?"
  ).bind(c.req.param("id")).all<any>();
  const orderIndex = cnt[0]?.n ?? 0;
  await c.env.DB.prepare(`
    INSERT INTO destinations (id, scenario_id, country, city, city_code, arrival_date, departure_date, nights, order_index, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, c.req.param("id"), body.country, body.city, body.city_code ?? null, body.arrival_date ?? null, body.departure_date ?? null, body.nights ?? 0, orderIndex, now()).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM destinations WHERE id = ?").bind(id).first(), 201);
});

app.put("/api/destinations/:id", async (c) => {
  const body = await c.req.json<any>();
  await c.env.DB.prepare(`
    UPDATE destinations SET country = ?, city = ?, city_code = ?, arrival_date = ?, departure_date = ?, nights = ?, order_index = ? WHERE id = ?
  `).bind(body.country, body.city, body.city_code ?? null, body.arrival_date ?? null, body.departure_date ?? null, body.nights ?? 0, body.order_index ?? 0, c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM destinations WHERE id = ?").bind(c.req.param("id")).first());
});

app.delete("/api/destinations/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM destinations WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ─── FLIGHTS ──────────────────────────────────────────────────────────────────
app.post("/api/scenarios/:id/flights", async (c) => {
  const body = await c.req.json<any>();
  const id = uid();
  await c.env.DB.prepare(`
    INSERT INTO flights (id, scenario_id, leg_index, origin, origin_code, destination, destination_code, departure_datetime, arrival_datetime, airline, flight_number, price, currency, duration_minutes, stops, booking_url, raw_data, is_selected, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, c.req.param("id"), body.leg_index ?? 0, body.origin, body.origin_code ?? null, body.destination, body.destination_code ?? null, body.departure_datetime ?? null, body.arrival_datetime ?? null, body.airline ?? null, body.flight_number ?? null, body.price ?? 0, body.currency ?? "USD", body.duration_minutes ?? null, body.stops ?? 0, body.booking_url ?? null, body.raw_data ? JSON.stringify(body.raw_data) : null, body.is_selected ?? 0, body.notes ?? null, now()).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM flights WHERE id = ?").bind(id).first(), 201);
});

app.put("/api/flights/:id", async (c) => {
  const body = await c.req.json<any>();
  await c.env.DB.prepare(`
    UPDATE flights SET leg_index = ?, origin = ?, origin_code = ?, destination = ?, destination_code = ?, departure_datetime = ?, arrival_datetime = ?, airline = ?, flight_number = ?, price = ?, currency = ?, duration_minutes = ?, stops = ?, booking_url = ?, is_selected = ?, notes = ? WHERE id = ?
  `).bind(body.leg_index ?? 0, body.origin, body.origin_code ?? null, body.destination, body.destination_code ?? null, body.departure_datetime ?? null, body.arrival_datetime ?? null, body.airline ?? null, body.flight_number ?? null, body.price ?? 0, body.currency ?? "USD", body.duration_minutes ?? null, body.stops ?? 0, body.booking_url ?? null, body.is_selected ?? 0, body.notes ?? null, c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM flights WHERE id = ?").bind(c.req.param("id")).first());
});

app.delete("/api/flights/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM flights WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ─── HOTELS ───────────────────────────────────────────────────────────────────
app.post("/api/destinations/:id/hotels", async (c) => {
  const body = await c.req.json<any>();
  const id = uid();
  const nights = body.total_nights ?? 1;
  const ppn = body.price_per_night ?? 0;
  const total = body.total_price ?? (ppn * nights);
  await c.env.DB.prepare(`
    INSERT INTO hotels (id, destination_id, name, price_per_night, total_nights, total_price, currency, rating, stars, location, booking_url, image_url, is_selected, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, c.req.param("id"), body.name, ppn, nights, total, body.currency ?? "USD", body.rating ?? null, body.stars ?? null, body.location ?? null, body.booking_url ?? null, body.image_url ?? null, body.is_selected ?? 0, body.notes ?? null, now()).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM hotels WHERE id = ?").bind(id).first(), 201);
});

app.put("/api/hotels/:id", async (c) => {
  const body = await c.req.json<any>();
  const nights = body.total_nights ?? 1;
  const ppn = body.price_per_night ?? 0;
  const total = body.total_price ?? (ppn * nights);
  await c.env.DB.prepare(`
    UPDATE hotels SET name = ?, price_per_night = ?, total_nights = ?, total_price = ?, currency = ?, rating = ?, stars = ?, location = ?, booking_url = ?, image_url = ?, is_selected = ?, notes = ? WHERE id = ?
  `).bind(body.name, ppn, nights, total, body.currency ?? "USD", body.rating ?? null, body.stars ?? null, body.location ?? null, body.booking_url ?? null, body.image_url ?? null, body.is_selected ?? 0, body.notes ?? null, c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM hotels WHERE id = ?").bind(c.req.param("id")).first());
});

app.delete("/api/hotels/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM hotels WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ─── ACTIVITIES ───────────────────────────────────────────────────────────────
app.post("/api/destinations/:id/activities", async (c) => {
  const body = await c.req.json<any>();
  const id = uid();
  await c.env.DB.prepare(`
    INSERT INTO activities (id, destination_id, name, description, price, currency, duration_hours, category, is_included, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, c.req.param("id"), body.name, body.description ?? null, body.price ?? 0, body.currency ?? "USD", body.duration_hours ?? null, body.category ?? null, body.is_included ?? 0, body.notes ?? null, now()).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM activities WHERE id = ?").bind(id).first(), 201);
});

app.put("/api/activities/:id", async (c) => {
  const body = await c.req.json<any>();
  await c.env.DB.prepare(`
    UPDATE activities SET name = ?, description = ?, price = ?, currency = ?, duration_hours = ?, category = ?, is_included = ?, notes = ? WHERE id = ?
  `).bind(body.name, body.description ?? null, body.price ?? 0, body.currency ?? "USD", body.duration_hours ?? null, body.category ?? null, body.is_included ?? 0, body.notes ?? null, c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM activities WHERE id = ?").bind(c.req.param("id")).first());
});

app.delete("/api/activities/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM activities WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ─── SEARCH: FLIGHTS ──────────────────────────────────────────────────────────
app.post("/api/search/flights", async (c) => {
  const body = await c.req.json<any>();
  const { origin, destination, date, return_date, adults = 1, currency = "USD" } = body;
  if (!origin || !destination || !date) return c.json({ error: "origin, destination y date requeridos" }, 400);

  const serpKey = c.env.SERPAPI_KEY;
  if (!serpKey) return c.json({ error: "SERPAPI_KEY no configurada" }, 503);

  const params = new URLSearchParams({
    engine: "google_flights",
    departure_id: origin,
    arrival_id: destination,
    outbound_date: date,
    currency,
    hl: "es",
    gl: "py",
    adults: String(adults),
    type: return_date ? "1" : "2",
    api_key: serpKey,
  });
  if (return_date) params.set("return_date", return_date);

  const res = await fetch(`https://serpapi.com/search?${params}`);
  const data = await res.json() as any;
  if (!res.ok) return c.json({ error: data.error ?? "Error SerpApi" }, 500);

  const flights = [
    ...(data.best_flights ?? []),
    ...(data.other_flights ?? []),
  ].slice(0, 12).map((f: any) => ({
    airline: f.flights?.[0]?.airline ?? "Desconocida",
    airline_logo: f.flights?.[0]?.airline_logo,
    price: f.price,
    currency,
    total_duration: f.total_duration,
    stops: (f.flights?.length ?? 1) - 1,
    departure: f.flights?.[0]?.departure_airport,
    arrival: f.flights?.[f.flights?.length - 1]?.arrival_airport,
    legs: f.flights?.map((leg: any) => ({
      airline: leg.airline,
      airline_logo: leg.airline_logo,
      flight_number: leg.flight_number,
      departure_airport: leg.departure_airport,
      arrival_airport: leg.arrival_airport,
      duration: leg.duration,
      airplane: leg.airplane,
    })),
  }));

  return c.json({ flights });
});

// ─── SEARCH: HOTELS ───────────────────────────────────────────────────────────
app.post("/api/search/hotels", async (c) => {
  const body = await c.req.json<any>();
  const { query, check_in, check_out, adults = 1, currency = "USD" } = body;
  if (!query || !check_in || !check_out) return c.json({ error: "query, check_in y check_out requeridos" }, 400);

  const serpKey = c.env.SERPAPI_KEY;
  if (!serpKey) return c.json({ error: "SERPAPI_KEY no configurada" }, 503);

  const params = new URLSearchParams({
    engine: "google_hotels",
    q: query,
    check_in_date: check_in,
    check_out_date: check_out,
    currency,
    hl: "es",
    gl: "py",
    adults: String(adults),
    api_key: serpKey,
  });

  const res = await fetch(`https://serpapi.com/search?${params}`);
  const data = await res.json() as any;
  if (!res.ok) return c.json({ error: data.error ?? "Error SerpApi" }, 500);

  const hotels = (data.properties ?? []).slice(0, 10).map((h: any) => ({
    name: h.name,
    price_per_night: h.rate_per_night?.lowest ?? 0,
    total_price: h.total_rate?.lowest ?? 0,
    rating: h.overall_rating,
    stars: h.hotel_class,
    location: h.neighborhood ?? h.location ?? null,
    amenities: h.amenities ?? [],
    image_url: h.images?.[0]?.original_image ?? null,
    booking_url: h.link ?? null,
    description: h.description ?? null,
  }));

  return c.json({ hotels });
});

// ─── FARE CALENDAR ────────────────────────────────────────────────────────────
app.post("/api/search/fare-calendar", async (c) => {
  const body = await c.req.json<any>();
  const { origin, destination, year, month, currency = "USD" } = body;
  if (!origin || !destination || !year || !month) return c.json({ error: "origin, destination, year y month requeridos" }, 400);

  const serpKey = c.env.SERPAPI_KEY;
  if (!serpKey) return c.json({ error: "SERPAPI_KEY no configurada" }, 503);

  // Sample ~10 dates spread across the month
  const daysInMonth = new Date(year, month, 0).getDate();
  const step = Math.max(2, Math.floor(daysInMonth / 10));
  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d += step) {
    const dd = String(d).padStart(2, "0");
    const mm = String(month).padStart(2, "0");
    dates.push(`${year}-${mm}-${dd}`);
  }

  const results = await Promise.allSettled(
    dates.map(async (date) => {
      const params = new URLSearchParams({
        engine: "google_flights",
        departure_id: origin,
        arrival_id: destination,
        outbound_date: date,
        currency,
        hl: "es",
        gl: "py",
        type: "2",
        api_key: serpKey,
      });
      const res = await fetch(`https://serpapi.com/search?${params}`);
      const data = await res.json() as any;
      const best = data.best_flights?.[0] ?? data.other_flights?.[0];
      return { date, price: best?.price ?? null, airline: best?.flights?.[0]?.airline ?? null };
    })
  );

  const days = results
    .filter((r): r is PromiseFulfilledResult<{ date: string; price: number | null; airline: string | null }> => r.status === "fulfilled")
    .map(r => r.value)
    .filter(r => r.price !== null);

  return c.json({ days });
});

// ─── SUGGEST ACTIVITIES (Claude) ──────────────────────────────────────────────
app.post("/api/suggest/activities", async (c) => {
  const body = await c.req.json<any>();
  const { city, country, days } = body;
  const apiKey = c.env.ANTHROPIC_API_KEY;
  if (!apiKey) return c.json({ error: "ANTHROPIC_API_KEY no configurada" }, 503);

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": apiKey },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 2000,
      messages: [{
        role: "user",
        content: `Dame una lista de 8 actividades imperdibles para ${city}, ${country} para ${days ?? 4} días.
Por cada actividad: nombre, descripción breve (1 línea), precio aproximado en USD (0 si es gratis), duración en horas, categoría (cultura/naturaleza/gastronomía/aventura/entretenimiento).
Respondé SOLO con JSON válido: [{"name":"...","description":"...","price":0,"duration_hours":2,"category":"cultura"}]`
      }],
    }),
  });
  const data = await res.json() as any;
  if (!res.ok) return c.json({ activities: [] });
  try {
    const match = data.content[0].text.match(/\[[\s\S]*\]/);
    return c.json({ activities: JSON.parse(match?.[0] ?? "[]") });
  } catch { return c.json({ activities: [] }); }
});

// ─── CRUISES ──────────────────────────────────────────────────────────────────
app.get("/api/scenarios/:id/cruises", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM cruises WHERE scenario_id = ? ORDER BY created_at ASC"
  ).bind(c.req.param("id")).all();
  return c.json(results);
});

app.post("/api/scenarios/:id/cruises", async (c) => {
  const body = await c.req.json<any>();
  const id = uid();
  await c.env.DB.prepare(`
    INSERT INTO cruises (id, scenario_id, cruise_line, ship_name, route, departure_port, duration_days, departure_date, cabin_type, price, currency, passengers, is_selected, booking_url, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, c.req.param("id"), body.cruise_line ?? null, body.ship_name ?? null, body.route ?? null, body.departure_port ?? null, body.duration_days ?? 7, body.departure_date ?? null, body.cabin_type ?? null, body.price ?? 0, body.currency ?? "USD", body.passengers ?? 1, body.is_selected ?? 0, body.booking_url ?? null, body.notes ?? null, now()).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM cruises WHERE id = ?").bind(id).first(), 201);
});

app.put("/api/cruises/:id", async (c) => {
  const body = await c.req.json<any>();
  await c.env.DB.prepare(`
    UPDATE cruises SET cruise_line=?, ship_name=?, route=?, departure_port=?, duration_days=?, departure_date=?, cabin_type=?, price=?, currency=?, is_selected=?, booking_url=?, notes=? WHERE id=?
  `).bind(body.cruise_line ?? null, body.ship_name ?? null, body.route ?? null, body.departure_port ?? null, body.duration_days ?? 7, body.departure_date ?? null, body.cabin_type ?? null, body.price ?? 0, body.currency ?? "USD", body.is_selected ?? 0, body.booking_url ?? null, body.notes ?? null, c.req.param("id")).run();
  return c.json(await c.env.DB.prepare("SELECT * FROM cruises WHERE id = ?").bind(c.req.param("id")).first());
});

app.delete("/api/cruises/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM cruises WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ─── SEARCH: CRUISES (Claude) ─────────────────────────────────────────────────
app.post("/api/search/cruises", async (c) => {
  const body = await c.req.json<any>();
  const { departure_port, route, date, duration_days, passengers = 1 } = body;
  const apiKey = c.env.ANTHROPIC_API_KEY;
  if (!apiKey) return c.json({ error: "ANTHROPIC_API_KEY no configurada" }, 503);

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": apiKey },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 3000,
      messages: [{
        role: "user",
        content: `Sugiere 6 opciones de cruceros reales para estos criterios:
- Puerto/ciudad de salida: ${departure_port}
- Destino o ruta: ${route}
- Fecha aproximada: ${date ?? "2027"}
- Duración aproximada: ${duration_days ?? "7"} días
- Pasajeros: ${passengers}

Incluye líneas navieras reales como MSC, Costa, Royal Caribbean, Norwegian, Carnival, Princess, Holland America, Celebrity, AIDA, Cunard.
Precios estimados en USD por persona para cabina interior, exterior y balcón.

Respondé SOLO con JSON válido, sin texto adicional:
[{
  "cruise_line": "MSC Cruises",
  "ship_name": "MSC Grandiosa",
  "route": "Barcelona - Génova - Nápoles - Palermo - Malta - Barcelona",
  "departure_port": "Barcelona",
  "duration_days": 7,
  "description": "Descripción breve del itinerario",
  "cabin_types": [
    {"type": "Interior", "price_per_person": 499},
    {"type": "Exterior", "price_per_person": 649},
    {"type": "Balcón", "price_per_person": 899}
  ],
  "highlights": ["Puerto 1", "Puerto 2", "Puerto 3"],
  "booking_hint": "msccruises.com"
}]`,
      }],
    }),
  });
  const data = await res.json() as any;
  if (!res.ok) return c.json({ cruises: [] });
  try {
    const match = data.content[0].text.match(/\[[\s\S]*\]/);
    return c.json({ cruises: JSON.parse(match?.[0] ?? "[]") });
  } catch { return c.json({ cruises: [] }); }
});

// ─── GENERATE ITINERARY (Claude) ──────────────────────────────────────────────
app.post("/api/generate/itinerary", async (c) => {
  const body = await c.req.json<any>();
  const { scenario_name, destinations, flights, travelers } = body;
  const apiKey = c.env.ANTHROPIC_API_KEY;
  if (!apiKey) return c.json({ error: "ANTHROPIC_API_KEY no configurada" }, 503);

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": apiKey },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 4000,
      messages: [{
        role: "user",
        content: `Generá un itinerario día a día detallado para este viaje. Sé práctico y realista con los horarios.

Nombre del itinerario: ${scenario_name}
Viajeros: ${travelers ?? 1}

Vuelos seleccionados:
${JSON.stringify(flights, null, 2)}

Destinos con hoteles y actividades:
${JSON.stringify(destinations, null, 2)}

Generá un itinerario completo día a día. Para cada día incluí:
- Fecha exacta
- Actividades de mañana, tarde y noche
- Horarios aproximados
- Tips prácticos (transporte, reservas, etc.)
- Comidas sugeridas

Considerá los horarios de llegada/salida de vuelos para el primer y último día de cada destino.

Respondé SOLO con JSON válido:
[{
  "date": "2027-03-04",
  "day_number": 1,
  "destination": "Vancouver",
  "title": "Llegada a Vancouver",
  "morning": "Descripción de la mañana",
  "afternoon": "Descripción de la tarde",
  "evening": "Descripción de la noche",
  "tips": ["tip 1", "tip 2"],
  "meals": {"breakfast": "sugerencia", "lunch": "sugerencia", "dinner": "sugerencia"},
  "transport": "Notas de transporte del día"
}]`,
      }],
    }),
  });
  const data = await res.json() as any;
  if (!res.ok) return c.json({ days: [] });
  try {
    const match = data.content[0].text.match(/\[[\s\S]*\]/);
    return c.json({ days: JSON.parse(match?.[0] ?? "[]") });
  } catch { return c.json({ days: [] }); }
});

// ─── CHAT (Claude) ────────────────────────────────────────────────────────────
app.post("/api/chat", async (c) => {
  const body = await c.req.json<any>();
  const { messages, context } = body;
  const apiKey = c.env.ANTHROPIC_API_KEY;
  if (!apiKey) return c.json({ error: "ANTHROPIC_API_KEY no configurada" }, 503);

  const system = `Sos un experto planificador de viajes. El usuario viaja desde Asunción, Paraguay (aeropuerto ASU).
Respondés siempre en español, de forma concisa y práctica.
Cuando hablás de actividades, mencionás precios en USD, horarios típicos y tips de transporte local.
Para temas de visa, considerás que el usuario tiene pasaporte paraguayo.
${context ? `\nContexto del viaje:\n${JSON.stringify(context, null, 2)}` : ""}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": apiKey },
    body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1024, system, messages }),
  });
  const data = await res.json() as any;
  if (!res.ok) return c.json({ error: data.error?.message ?? "Error de Claude" }, 500);
  return c.json({ content: data.content[0].text });
});

export default app;
