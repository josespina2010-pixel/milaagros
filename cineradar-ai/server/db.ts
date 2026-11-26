import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import type { Screening, Venue } from '../src/types.ts';

interface LocalStore {
  venues: Venue[];
  screenings: Screening[];
  settings: Record<string, string>;
}

const SEED_VENUES: Venue[] = [
  {
    id: 'venue-ccjs',
    name: 'Centro Cultural de España Juan de Salazar',
    venue_type: 'Sala cultural',
    address: 'Herrera 834 c/ Tacuary',
    neighborhood: 'Centro Histórico',
    contact: '+595 21 449 921 · info@juandesalazar.org.py',
    latitude: -25.2842,
    longitude: -57.6305,
    capacity: 140,
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'venue-villamorra',
    name: 'Villamorra Cinecenter',
    venue_type: 'Cine comercial',
    address: 'Av. Mcal. López y Charles de Gaulle',
    neighborhood: 'Villa Morra',
    contact: '+595 21 605 555 · boleteria@villamorracc.com.py',
    latitude: -25.2933,
    longitude: -57.5819,
    capacity: 240,
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'venue-paseo',
    name: 'Cinemark Paseo La Galería',
    venue_type: 'Cine comercial',
    address: 'Av. Santa Teresa 1827',
    neighborhood: 'Las Lomas',
    contact: '+595 21 659 4000 · atencion@cinemark.com.py',
    latitude: -25.2839,
    longitude: -57.5625,
    capacity: 310,
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'venue-alianza',
    name: 'Sala Molière — Alianza Francesa',
    venue_type: 'Sala cultural',
    address: 'Mcal. Estigarribia 1039 c/ Brasil',
    neighborhood: 'Centro',
    contact: '+595 21 204 456 · cultura@alianzafrancesa.edu.py',
    latitude: -25.2877,
    longitude: -57.6248,
    capacity: 160,
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'venue-fuente',
    name: 'Cine Fuente Shopping',
    venue_type: 'Cine comercial',
    address: 'Ruta Mcal. Estigarribia Km 9,5',
    neighborhood: 'San Lorenzo / Área Metro',
    contact: '+595 21 577 800 · contacto@cinefuente.com.py',
    latitude: -25.3358,
    longitude: -57.5236,
    capacity: 200,
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'venue-manzana',
    name: 'Auditorio Ruy Díaz de Guzmán — Manzana de la Rivera',
    venue_type: 'Cineclub',
    address: 'Ayolas 129 c/ Benjamín Constant',
    neighborhood: 'Centro Histórico',
    contact: '+595 21 442 448 · manzanadelarivera@asuncion.gov.py',
    latitude: -25.2801,
    longitude: -57.6378,
    capacity: 120,
    created_at: '2026-11-01T12:00:00.000Z',
  },
];

const SEED_SCREENINGS: Screening[] = [
  {
    id: 'scr-01',
    venue_id: 'venue-paseo',
    title: 'Flow: Un mundo que salvar',
    genre: 'Animación',
    showtime: '16:15',
    screening_date: '2026-11-26',
    price_pyg: 45000,
    format: '2D',
    language: 'Sin diálogos',
    duration_min: 85,
    synopsis:
      'Un gato solitario debe aprender a cooperar con otras especies a bordo de un barco tras una gran inundación.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-02',
    venue_id: 'venue-villamorra',
    title: 'Robot Salvaje',
    genre: 'Animación',
    showtime: '18:30',
    screening_date: '2026-11-26',
    price_pyg: 42000,
    format: '3D',
    language: 'Doblada al Español',
    duration_min: 102,
    synopsis:
      'Una unidad robótica naufraga en una isla deshabitada y aprende a sobrevivir creando un vínculo con un ganso huérfano.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-03',
    venue_id: 'venue-ccjs',
    title: 'El Niño y la Garza',
    genre: 'Animación',
    showtime: '19:30',
    screening_date: '2026-11-26',
    price_pyg: 15000,
    format: 'Digital',
    language: 'Español Subtitulada',
    duration_min: 124,
    synopsis:
      'Ciclo de animación de autor en sala cultural: un joven atraviesa un mundo fantástico guiado por una misteriosa garza.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-04',
    venue_id: 'venue-manzana',
    title: '7 Cajas (Edición Restaurada)',
    genre: 'Suspenso',
    showtime: '20:00',
    screening_date: '2026-11-26',
    price_pyg: 10000,
    format: 'Digital',
    language: 'Guaraní / Español',
    duration_min: 100,
    synopsis:
      'Víctor, un joven carretillero del Mercado 4 de Asunción, acepta transportar siete misteriosas cajas a cambio de cien dólares.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-05',
    venue_id: 'venue-alianza',
    title: 'Anatomía de una caída',
    genre: 'Drama',
    showtime: '19:00',
    screening_date: '2026-11-26',
    price_pyg: 25000,
    format: 'Digital',
    language: 'Español Subtitulada',
    duration_min: 151,
    synopsis:
      'Ciclo de cine contemporáneo europeo: una escritora enfrenta un juicio tras la misteriosa muerte de su esposo.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-06',
    venue_id: 'venue-paseo',
    title: 'Duna: Parte Dos',
    genre: 'Ciencia Ficción',
    showtime: '21:15',
    screening_date: '2026-11-26',
    price_pyg: 55000,
    format: 'IMAX',
    language: 'Español Subtitulada',
    duration_min: 166,
    synopsis:
      'Paul Atreides se une a los Fremen en una travesía épica por Arrakis mientras enfrenta el destino de su linaje.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-07',
    venue_id: 'venue-fuente',
    title: 'Intensamente 2',
    genre: 'Animación',
    showtime: '13:30',
    screening_date: '2026-11-26',
    price_pyg: 35000,
    format: '2D',
    language: 'Doblada al Español',
    duration_min: 96,
    synopsis:
      'Nuevas emociones llegan al cuartel general de Riley cuando inicia la adolescencia y los desafíos escolares.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-08',
    venue_id: 'venue-ccjs',
    title: 'Hamaca Paraguaya',
    genre: 'Drama',
    showtime: '18:00',
    screening_date: '2026-11-26',
    price_pyg: 0,
    format: '35mm',
    language: 'Guaraní / Español',
    duration_min: 78,
    synopsis:
      'Función cultural gratuita: una pareja campesina espera el regreso de su hijo desde la Guerra del Chaco.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-09',
    venue_id: 'venue-villamorra',
    title: 'Guaraní: Crónica del Agua',
    genre: 'Documental',
    showtime: '12:45',
    screening_date: '2026-11-26',
    price_pyg: 30000,
    format: 'Digital',
    language: 'Español / Guaraní',
    duration_min: 82,
    synopsis:
      'Documental regional sobre las cuencas hídricas, las comunidades ribereñas y la memoria sonora del río Paraguay.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 'scr-10',
    venue_id: 'venue-alianza',
    title: 'La Chimera',
    genre: 'Comedia',
    showtime: '20:45',
    screening_date: '2026-11-26',
    price_pyg: 25000,
    format: 'Digital',
    language: 'Español Subtitulada',
    duration_min: 130,
    synopsis:
      'Un arqueólogo inglés con un don particular recorre la Toscana junto a una banda alegre y excéntrica.',
    created_at: '2026-11-01T12:00:00.000Z',
  },
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'cineradar-db.json');

let supabaseClient: SupabaseClient | null = null;
let supabaseChecked = false;

function getSupabase(): SupabaseClient | null {
  if (supabaseChecked) {
    return supabaseClient;
  }
  supabaseChecked = true;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) {
    supabaseClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseClient;
}

export function getStorageMode(): 'supabase' | 'local' {
  return getSupabase() ? 'supabase' : 'local';
}

function readLocalStore(): LocalStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const initial: LocalStore = {
      venues: SEED_VENUES,
      screenings: SEED_SCREENINGS,
      settings: {},
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw) as LocalStore;
}

function writeLocalStore(store: LocalStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

export async function listVenues(): Promise<Venue[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('venues')
      .select('*')
      .order('name', { ascending: true });
    if (error) {
      throw new Error(`Error al consultar salas en Supabase: ${error.message}`);
    }
    return (data ?? []) as Venue[];
  }
  const store = readLocalStore();
  return [...store.venues].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function createVenue(
  input: Omit<Venue, 'id' | 'created_at'>,
): Promise<Venue> {
  const venue: Venue = {
    ...input,
    id: `venue-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };

  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('venues')
      .insert(venue)
      .select('*')
      .single();
    if (error) {
      throw new Error(`Error al registrar sala en Supabase: ${error.message}`);
    }
    return data as Venue;
  }

  const store = readLocalStore();
  store.venues.push(venue);
  writeLocalStore(store);
  return venue;
}

export async function updateVenue(
  id: string,
  patch: Partial<Omit<Venue, 'id' | 'created_at'>>,
): Promise<Venue | null> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('venues')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) {
      throw new Error(`Error al actualizar sala en Supabase: ${error.message}`);
    }
    return (data as Venue | null) ?? null;
  }

  const store = readLocalStore();
  const idx = store.venues.findIndex((v) => v.id === id);
  if (idx === -1) return null;
  store.venues[idx] = { ...store.venues[idx], ...patch };
  writeLocalStore(store);
  return store.venues[idx];
}

export async function deleteVenue(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    const { error, count } = await sb
      .from('venues')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) {
      throw new Error(`Error al eliminar sala en Supabase: ${error.message}`);
    }
    return (count ?? 0) > 0;
  }

  const store = readLocalStore();
  const before = store.venues.length;
  store.venues = store.venues.filter((v) => v.id !== id);
  store.screenings = store.screenings.filter((s) => s.venue_id !== id);
  writeLocalStore(store);
  return store.venues.length < before;
}

export async function listScreenings(): Promise<Screening[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('screenings')
      .select('*')
      .order('showtime', { ascending: true });
    if (error) {
      throw new Error(`Error al consultar funciones en Supabase: ${error.message}`);
    }
    return (data ?? []) as Screening[];
  }

  const store = readLocalStore();
  return [...store.screenings].sort((a, b) => a.showtime.localeCompare(b.showtime));
}

export async function createScreening(
  input: Omit<Screening, 'id' | 'created_at'>,
): Promise<Screening> {
  const screening: Screening = {
    ...input,
    id: `scr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };

  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('screenings')
      .insert(screening)
      .select('*')
      .single();
    if (error) {
      throw new Error(`Error al registrar función en Supabase: ${error.message}`);
    }
    return data as Screening;
  }

  const store = readLocalStore();
  const venueExists = store.venues.some((v) => v.id === screening.venue_id);
  if (!venueExists) {
    throw new Error('La sala seleccionada no existe en el catálogo.');
  }
  store.screenings.push(screening);
  writeLocalStore(store);
  return screening;
}

export async function updateScreening(
  id: string,
  patch: Partial<Omit<Screening, 'id' | 'created_at'>>,
): Promise<Screening | null> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('screenings')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) {
      throw new Error(`Error al actualizar función en Supabase: ${error.message}`);
    }
    return (data as Screening | null) ?? null;
  }

  const store = readLocalStore();
  const idx = store.screenings.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  store.screenings[idx] = { ...store.screenings[idx], ...patch };
  writeLocalStore(store);
  return store.screenings[idx];
}

export async function deleteScreening(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    const { error, count } = await sb
      .from('screenings')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) {
      throw new Error(`Error al eliminar función en Supabase: ${error.message}`);
    }
    return (count ?? 0) > 0;
  }

  const store = readLocalStore();
  const before = store.screenings.length;
  store.screenings = store.screenings.filter((s) => s.id !== id);
  writeLocalStore(store);
  return store.screenings.length < before;
}

export async function getSetting(key: string): Promise<string | null> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('app_settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();
    if (error) return null;
    return (data?.value as string | undefined) ?? null;
  }
  const store = readLocalStore();
  return store.settings[key] ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from('app_settings').upsert(
      { key, value, updated_at: new Date().toISOString() },
      { onConflict: 'key' },
    );
    if (error) {
      throw new Error(`Error al guardar configuración en Supabase: ${error.message}`);
    }
    return;
  }
  const store = readLocalStore();
  store.settings[key] = value;
  writeLocalStore(store);
}
