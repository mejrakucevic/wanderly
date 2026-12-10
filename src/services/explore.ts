import { apiRequest } from '@/lib/api';

/** Real destination information from the backend (Wikidata, Wikipedia, Nager.Date, Open-Meteo). */
export type Weather = { temperature_c: number; text: string; emoji: string; local_time: string; timezone: string | null };
export type About = { title: string; description: string | null; extract: string | null; image: string | null; thumbnail: string | null; url: string | null };
export type Holiday = { date: string; name: string; local_name: string; country_code: string };
export type ExploreCountry = {
  code: string;
  name: string;
  capital: string | null;
  population: number | null;
  languages: string[];
  currencies: string[];
  about: About | null;
  weather: Weather | null;
  holidays: Holiday[];
};
export type ExplorePlace = About & { coordinates: { latitude: number; longitude: number } | null; weather: Weather | null };
export type Theme = { id: string; label: string; emoji: string };
export type Destination = { title: string; country_code: string; theme: string; name: string; description: string | null; extract: string | null; image: string | null; url: string | null };

export const getFeatured = () => apiRequest<{ themes: Theme[]; destinations: Destination[] }>('/api/explore/featured');
export const getCountry = (code: string) => apiRequest<ExploreCountry>(`/api/explore/countries/${encodeURIComponent(code)}`);
export const getPlace = (title: string) => apiRequest<ExplorePlace>(`/api/explore/places/${encodeURIComponent(title)}`);
export const getHolidays = (codes: string[], days = 90) =>
  apiRequest<Holiday[]>(`/api/explore/holidays?countries=${codes.map(encodeURIComponent).join(',')}&days=${days}`);
