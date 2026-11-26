-- ============================================================================
-- CineRadar AI - Esquema SQL para Supabase (PostgreSQL)
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Tabla de cines y salas culturales (con ubicación geográfica)
create table if not exists public.venues (
  id text primary key,
  name text not null,
  venue_type text not null check (venue_type in ('Cine comercial', 'Sala cultural', 'Cineclub')),
  address text not null,
  neighborhood text not null default 'Asunción',
  contact text not null,
  latitude double precision not null,
  longitude double precision not null,
  capacity integer not null default 100,
  created_at timestamptz not null default now()
);

-- 2. Tabla de funciones cinematográficas
create table if not exists public.screenings (
  id text primary key,
  venue_id text not null references public.venues(id) on delete cascade,
  title text not null,
  genre text not null,
  showtime text not null,
  screening_date text not null,
  price_pyg integer not null check (price_pyg >= 0),
  format text not null default '2D',
  language text not null default 'Español Subtitulada',
  duration_min integer not null default 105,
  synopsis text not null default '',
  created_at timestamptz not null default now()
);

-- 3. Tabla de configuración interna (respaldo seguro de credenciales de administrador)
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_screenings_venue_id on public.screenings(venue_id);
create index if not exists idx_screenings_genre on public.screenings(genre);
create index if not exists idx_screenings_showtime on public.screenings(showtime);

-- Habilitar Row Level Security (RLS) para controlar permisos de escritura
alter table public.venues enable row level security;
alter table public.screenings enable row level security;
alter table public.app_settings enable row level security;

-- Lectura pública controlada de catálogo y ubicaciones (sin exponer app_settings)
drop policy if exists "Lectura publica de salas" on public.venues;
create policy "Lectura publica de salas"
  on public.venues for select
  using (true);

drop policy if exists "Lectura publica de funciones" on public.screenings;
create policy "Lectura publica de funciones"
  on public.screenings for select
  using (true);

-- Nota: Las operaciones INSERT, UPDATE y DELETE solo se ejecutan desde el servidor
-- Node.js/Express usando SUPABASE_SERVICE_ROLE_KEY tras verificar sesión de administrador.

-- ============================================================================
-- Datos iniciales: 6 ubicaciones reales en Asunción, Paraguay + 10 funciones
-- ============================================================================

insert into public.venues (id, name, venue_type, address, neighborhood, contact, latitude, longitude, capacity) values
  ('venue-ccjs', 'Centro Cultural de España Juan de Salazar', 'Sala cultural', 'Herrera 834 c/ Tacuary', 'Centro Histórico', '+595 21 449 921 · info@juandesalazar.org.py', -25.2842, -57.6305, 140),
  ('venue-villamorra', 'Villamorra Cinecenter', 'Cine comercial', 'Av. Mcal. López y Charles de Gaulle', 'Villa Morra', '+595 21 605 555 · boleteria@villamorracc.com.py', -25.2933, -57.5819, 240),
  ('venue-paseo', 'Cinemark Paseo La Galería', 'Cine comercial', 'Av. Santa Teresa 1827', 'Las Lomas', '+595 21 659 4000 · atencion@cinemark.com.py', -25.2839, -57.5625, 310),
  ('venue-alianza', 'Sala Molière — Alianza Francesa', 'Sala cultural', 'Mcal. Estigarribia 1039 c/ Brasil', 'Centro', '+595 21 204 456 · cultura@alianzafrancesa.edu.py', -25.2877, -57.6248, 160),
  ('venue-fuente', 'Cine Fuente Shopping', 'Cine comercial', 'Ruta Mcal. Estigarribia Km 9,5', 'San Lorenzo / Área Metro', '+595 21 577 800 · contacto@cinefuente.com.py', -25.3358, -57.5236, 200),
  ('venue-manzana', 'Auditorio Ruy Díaz de Guzmán — Manzana de la Rivera', 'Cineclub', 'Ayolas 129 c/ Benjamín Constant', 'Centro Histórico', '+595 21 442 448 · manzanadelarivera@asuncion.gov.py', -25.2801, -57.6378, 120)
on conflict (id) do nothing;

insert into public.screenings (id, venue_id, title, genre, showtime, screening_date, price_pyg, format, language, duration_min, synopsis) values
  ('scr-01', 'venue-paseo', 'Flow: Un mundo que salvar', 'Animación', '16:15', '2026-11-26', 45000, '2D', 'Sin diálogos', 85, 'Un gato solitario debe aprender a cooperar con otras especies a bordo de un barco tras una gran inundación.'),
  ('scr-02', 'venue-villamorra', 'Robot Salvaje', 'Animación', '18:30', '2026-11-26', 42000, '3D', 'Doblada al Español', 102, 'Una unidad robótica naufraga en una isla deshabitada y aprende a sobrevivir creando un vínculo con un ganso huérfano.'),
  ('scr-03', 'venue-ccjs', 'El Niño y la Garza', 'Animación', '19:30', '2026-11-26', 15000, 'Digital', 'Español Subtitulada', 124, 'Ciclo de animación de autor en sala cultural: un joven atraviesa un mundo fantástico guiado por una misteriosa garza.'),
  ('scr-04', 'venue-manzana', '7 Cajas (Edición Restaurada)', 'Suspenso', '20:00', '2026-11-26', 10000, 'Digital', 'Guaraní / Español', 100, 'Víctor, un joven carretillero del Mercado 4 de Asunción, acepta transportar siete misteriosas cajas a cambio de cien dólares.'),
  ('scr-05', 'venue-alianza', 'Anatomía de una caída', 'Drama', '19:00', '2026-11-26', 25000, 'Digital', 'Español Subtitulada', 151, 'Ciclo de cine contemporáneo europeo: una escritora enfrenta un juicio tras la misteriosa muerte de su esposo.'),
  ('scr-06', 'venue-paseo', 'Duna: Parte Dos', 'Ciencia Ficción', '21:15', '2026-11-26', 55000, 'IMAX', 'Español Subtitulada', 166, 'Paul Atreides se une a los Fremen en una travesía épica por Arrakis mientras enfrenta el destino de su linaje.'),
  ('scr-07', 'venue-fuente', 'Intensamente 2', 'Animación', '15:00', '2026-11-26', 35000, '2D', 'Doblada al Español', 96, 'Nuevas emociones llegan al cuartel general de Riley cuando inicia la adolescencia y los desafíos del colegio.'),
  ('scr-08', 'venue-ccjs', 'Hamaca Paraguaya', 'Drama', '18:00', '2026-11-26', 0, '35mm', 'Guaraní / Español', 78, 'Función cultural gratuita: una pareja campesina espera el regreso de su hijo desde la Guerra del Chaco.'),
  ('scr-09', 'venue-villamorra', 'Guaraní: Crónica del Agua', 'Documental', '17:00', '2026-11-26', 30000, 'Digital', 'Español / Guaraní', 82, 'Documental regional sobre las cuencas hídricas, las comunidades ribereñas y la memoria sonora del río Paraguay.'),
  ('scr-10', 'venue-alianza', 'La Chimera', 'Comedia', '20:45', '2026-11-26', 25000, 'Digital', 'Español Subtitulada', 130, 'Un arqueólogo inglés con un don particular recorre la Toscana junto a una banda alegre y excéntrica.')
on conflict (id) do nothing;
