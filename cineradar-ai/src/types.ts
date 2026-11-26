export type VenueType = 'Cine comercial' | 'Sala cultural' | 'Cineclub';

export interface Venue {
  id: string;
  name: string;
  venue_type: VenueType;
  address: string;
  neighborhood: string;
  contact: string;
  latitude: number;
  longitude: number;
  capacity: number;
  created_at: string;
}

export interface Screening {
  id: string;
  venue_id: string;
  title: string;
  genre: string;
  showtime: string;
  screening_date: string;
  price_pyg: number;
  format: string;
  language: string;
  duration_min: number;
  synopsis: string;
  created_at: string;
}

export interface ExternalMovie {
  id: string;
  title: string;
  synopsis: string;
  release_date: string;
  genre: string;
  poster_url: string | null;
  external_url: string | null;
  source: string;
}

export interface AuthStatus {
  authenticated: boolean;
  requiresSetup: boolean;
  envPasscodeActive: boolean;
  storageMode: 'supabase' | 'local';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
