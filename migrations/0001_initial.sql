-- Travel Planner — Schema inicial

CREATE TABLE IF NOT EXISTS trips (
  id                  TEXT PRIMARY KEY,
  name                TEXT NOT NULL,
  departure_city      TEXT NOT NULL DEFAULT 'ASU',
  departure_city_name TEXT NOT NULL DEFAULT 'Asunción, Paraguay',
  status              TEXT NOT NULL DEFAULT 'planning',
  notes               TEXT,
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS scenarios (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'draft',
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS destinations (
  id             TEXT PRIMARY KEY,
  scenario_id    TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  country        TEXT NOT NULL,
  city           TEXT NOT NULL,
  city_code      TEXT,
  arrival_date   TEXT,
  departure_date TEXT,
  nights         INTEGER NOT NULL DEFAULT 0,
  order_index    INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS flights (
  id                 TEXT PRIMARY KEY,
  scenario_id        TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  leg_index          INTEGER NOT NULL DEFAULT 0,
  origin             TEXT NOT NULL,
  origin_code        TEXT,
  destination        TEXT NOT NULL,
  destination_code   TEXT,
  departure_datetime TEXT,
  arrival_datetime   TEXT,
  airline            TEXT,
  flight_number      TEXT,
  price              REAL NOT NULL DEFAULT 0,
  currency           TEXT NOT NULL DEFAULT 'USD',
  duration_minutes   INTEGER,
  stops              INTEGER NOT NULL DEFAULT 0,
  booking_url        TEXT,
  raw_data           TEXT,
  is_selected        INTEGER NOT NULL DEFAULT 0,
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hotels (
  id             TEXT PRIMARY KEY,
  destination_id TEXT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  price_per_night REAL NOT NULL DEFAULT 0,
  total_nights   INTEGER NOT NULL DEFAULT 1,
  total_price    REAL NOT NULL DEFAULT 0,
  currency       TEXT NOT NULL DEFAULT 'USD',
  rating         REAL,
  stars          INTEGER,
  location       TEXT,
  booking_url    TEXT,
  image_url      TEXT,
  is_selected    INTEGER NOT NULL DEFAULT 0,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activities (
  id             TEXT PRIMARY KEY,
  destination_id TEXT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  description    TEXT,
  price          REAL NOT NULL DEFAULT 0,
  currency       TEXT NOT NULL DEFAULT 'USD',
  duration_hours REAL,
  category       TEXT,
  is_included    INTEGER NOT NULL DEFAULT 0,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_scenarios_trip ON scenarios(trip_id);
CREATE INDEX IF NOT EXISTS idx_destinations_scenario ON destinations(scenario_id, order_index);
CREATE INDEX IF NOT EXISTS idx_flights_scenario ON flights(scenario_id, leg_index);
CREATE INDEX IF NOT EXISTS idx_hotels_destination ON hotels(destination_id);
CREATE INDEX IF NOT EXISTS idx_activities_destination ON activities(destination_id);
