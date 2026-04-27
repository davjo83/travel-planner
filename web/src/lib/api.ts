import type { Trip, TripDetail, Scenario, ScenarioDetail, Destination, Flight, Hotel, Activity, Cruise, FlightResult, HotelResult, CruiseResult, ItineraryDay, ChatMessage } from "./types";

async function req<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json", ...opts?.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as Record<string, string>;
    throw new Error(err["error"] ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const post = <T>(path: string, body: unknown) =>
  req<T>(path, { method: "POST", body: JSON.stringify(body) });
const put = <T>(path: string, body: unknown) =>
  req<T>(path, { method: "PUT", body: JSON.stringify(body) });
const del = (path: string) =>
  req<{ ok: boolean }>(path, { method: "DELETE" });

export const api = {
  trips: {
    list: () => req<Trip[]>("/trips"),
    get: (id: string) => req<TripDetail>(`/trips/${id}`),
    create: (data: { name: string; notes?: string; travelers?: number }) => post<Trip>("/trips", data),
    update: (id: string, data: Partial<Trip>) => put<Trip>(`/trips/${id}`, data),
    delete: (id: string) => del(`/trips/${id}`),
    refreshImage: (id: string) => post<Trip>(`/trips/${id}/refresh-image`, {}),
  },
  scenarios: {
    list: (tripId: string) => req<Scenario[]>(`/trips/${tripId}/scenarios`),
    get: (id: string) => req<ScenarioDetail>(`/scenarios/${id}`),
    create: (tripId: string, data: { name: string; notes?: string }) =>
      post<Scenario>(`/trips/${tripId}/scenarios`, data),
    update: (id: string, data: Partial<Scenario>) => put<Scenario>(`/scenarios/${id}`, data),
    delete: (id: string) => del(`/scenarios/${id}`),
    duplicate: (id: string) => post<Scenario>(`/scenarios/${id}/duplicate`, {}),
  },
  destinations: {
    create: (scenarioId: string, data: Partial<Destination>) =>
      post<Destination>(`/scenarios/${scenarioId}/destinations`, data),
    update: (id: string, data: Partial<Destination>) => put<Destination>(`/destinations/${id}`, data),
    delete: (id: string) => del(`/destinations/${id}`),
  },
  flights: {
    create: (scenarioId: string, data: Partial<Flight>) =>
      post<Flight>(`/scenarios/${scenarioId}/flights`, data),
    update: (id: string, data: Partial<Flight>) => put<Flight>(`/flights/${id}`, data),
    delete: (id: string) => del(`/flights/${id}`),
  },
  hotels: {
    create: (destinationId: string, data: Partial<Hotel>) =>
      post<Hotel>(`/destinations/${destinationId}/hotels`, data),
    update: (id: string, data: Partial<Hotel>) => put<Hotel>(`/hotels/${id}`, data),
    delete: (id: string) => del(`/hotels/${id}`),
  },
  activities: {
    create: (destinationId: string, data: Partial<Activity>) =>
      post<Activity>(`/destinations/${destinationId}/activities`, data),
    update: (id: string, data: Partial<Activity>) => put<Activity>(`/activities/${id}`, data),
    delete: (id: string) => del(`/activities/${id}`),
  },
  search: {
    flights: (params: { origin: string; destination: string; date: string; return_date?: string; adults?: number }) =>
      post<{ flights: FlightResult[] }>("/search/flights", params),
    hotels: (params: { query: string; check_in: string; check_out: string; adults?: number }) =>
      post<{ hotels: HotelResult[] }>("/search/hotels", params),
  },
  suggest: {
    activities: (city: string, country: string, days?: number) =>
      post<{ activities: Partial<Activity>[] }>("/suggest/activities", { city, country, days }),
  },
  cruises: {
    list: (scenarioId: string) => req<Cruise[]>(`/scenarios/${scenarioId}/cruises`),
    create: (scenarioId: string, data: Partial<Cruise>) => post<Cruise>(`/scenarios/${scenarioId}/cruises`, data),
    update: (id: string, data: Partial<Cruise>) => put<Cruise>(`/cruises/${id}`, data),
    delete: (id: string) => del(`/cruises/${id}`),
  },
  fareCalendar: (params: { origin: string; destination: string; year: number; month: number }) =>
    post<{ days: { date: string; price: number; airline: string | null }[] }>("/search/fare-calendar", params),
  searchCruises: (params: { departure_port: string; route: string; date?: string; duration_days?: number; passengers?: number }) =>
    post<{ cruises: CruiseResult[] }>("/search/cruises", params),
  generateItinerary: (params: { scenario_name: string; destinations: unknown; flights: unknown; travelers?: number }) =>
    post<{ days: ItineraryDay[] }>("/generate/itinerary", params),
  chat: (messages: ChatMessage[], context?: unknown) =>
    post<{ content: string }>("/chat", { messages, context }),
};
