export interface Trip {
  id: string;
  name: string;
  departure_city: string;
  departure_city_name: string;
  status: string;
  notes: string | null;
  travelers: number;
  image_url: string | null;
  scenario_count: number;
  created_at: string;
  updated_at: string;
}

export interface Scenario {
  id: string;
  trip_id: string;
  name: string;
  status: string;
  notes: string | null;
  destination_count: number;
  flights_total: number;
  hotels_total: number;
  activities_total: number;
  created_at: string;
  updated_at: string;
}

export interface Destination {
  id: string;
  scenario_id: string;
  country: string;
  city: string;
  city_code: string | null;
  arrival_date: string | null;
  departure_date: string | null;
  nights: number;
  order_index: number;
  hotels?: Hotel[];
  activities?: Activity[];
  created_at: string;
}

export interface Flight {
  id: string;
  scenario_id: string;
  leg_index: number;
  origin: string;
  origin_code: string | null;
  destination: string;
  destination_code: string | null;
  departure_datetime: string | null;
  arrival_datetime: string | null;
  airline: string | null;
  flight_number: string | null;
  price: number;
  currency: string;
  duration_minutes: number | null;
  stops: number;
  booking_url: string | null;
  raw_data?: Record<string, unknown> | null;
  is_selected: number;
  notes: string | null;
  created_at: string;
}

export interface Hotel {
  id: string;
  destination_id: string;
  name: string;
  price_per_night: number;
  total_nights: number;
  total_price: number;
  currency: string;
  rating: number | null;
  stars: number | null;
  location: string | null;
  booking_url: string | null;
  image_url: string | null;
  is_selected: number;
  notes: string | null;
  created_at: string;
}

export interface Activity {
  id: string;
  destination_id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  duration_hours: number | null;
  category: string | null;
  is_included: number;
  notes: string | null;
  created_at: string;
}

export interface TripDetail extends Trip {
  scenarios: Scenario[];
}

export interface ScenarioDetail extends Scenario {
  destinations: Destination[];
  flights: Flight[];
}

export interface FlightResult {
  airline: string;
  airline_logo: string | null;
  price: number;
  currency: string;
  total_duration: number;
  stops: number;
  departure: { name: string; id: string; time: string } | null;
  arrival: { name: string; id: string; time: string } | null;
  legs: {
    airline: string;
    airline_logo: string | null;
    flight_number: string;
    departure_airport: { name: string; id: string; time: string };
    arrival_airport: { name: string; id: string; time: string };
    duration: number;
    airplane: string;
  }[];
}

export interface HotelResult {
  name: string;
  price_per_night: number;
  total_price: number;
  rating: number | null;
  stars: number | null;
  location: string | null;
  amenities: string[];
  image_url: string | null;
  booking_url: string | null;
  description: string | null;
}

export interface Cruise {
  id: string;
  scenario_id: string;
  cruise_line: string | null;
  ship_name: string | null;
  route: string | null;
  departure_port: string | null;
  duration_days: number;
  departure_date: string | null;
  cabin_type: string | null;
  price: number;
  currency: string;
  passengers: number;
  is_selected: number;
  booking_url: string | null;
  notes: string | null;
  created_at: string;
}

export interface CruiseResult {
  cruise_line: string;
  ship_name: string;
  route: string;
  departure_port: string;
  duration_days: number;
  description: string;
  cabin_types: { type: string; price_per_person: number }[];
  highlights: string[];
  booking_hint: string | null;
}

export interface ItineraryDay {
  date: string;
  day_number: number;
  destination: string;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  tips: string[];
  meals: { breakfast: string; lunch: string; dinner: string };
  transport: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
