import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Film,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AdminAuthModal,
  DeployGuideModal,
  ScreeningModal,
  VenueModal,
} from './components/AdminModals.tsx';
import { CinemaMap } from './components/CinemaMap.tsx';
import { DynamicCalculator } from './components/DynamicCalculator.tsx';
import { ExternalBillboard } from './components/ExternalBillboard.tsx';
import { GeminiAssistant } from './components/GeminiAssistant.tsx';
import type { AuthStatus, Screening, Venue } from './types.ts';

const HERO_IMG = '/src/assets/images/cinema_hero_hall_1795698185932.jpg';
const CULTURAL_IMG = '/src/assets/images/cinema_cultural_facade_1795698186764.jpg';
const BOOTH_IMG = '/src/assets/images/cinema_projection_booth_1795698186999.jpg';

function ResilientImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#292524] to-[#171614] text-[#FAF8F4] flex flex-col items-center justify-center p-6 text-center ${className ?? ''}`}
      >
        <Film className="w-8 h-8 text-[#D6CEBE] mb-2" />
        <span className="font-display text-sm text-[#EBE6DF]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function App() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Admin auth token held strictly in memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    authenticated: false,
    requiresSetup: false,
    envPasscodeActive: false,
    storageMode: 'local',
  });

  // Catalog view & filters
  const [catalogTab, setCatalogTab] = useState<'screenings' | 'venues'>('screenings');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('Todos');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('Todos');
  const [selectedVenueFilter, setSelectedVenueFilter] = useState('Todas');

  // Map selection
  const [selectedMapVenueId, setSelectedMapVenueId] = useState<string | null>(null);

  // Modals & inline delete confirmations
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [deployGuideOpen, setDeployGuideOpen] = useState(false);
  const [screeningModalOpen, setScreeningModalOpen] = useState(false);
  const [editingScreening, setEditingScreening] = useState<Screening | null>(null);
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Assistant trigger from external billboard
  const [assistantTrigger, setAssistantTrigger] = useState<{
    id: number;
    prompt: string;
  } | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [vRes, sRes] = await Promise.all([
        fetch('/api/venues'),
        fetch('/api/screenings'),
      ]);
      const vData = (await vRes.json()) as { venues?: Venue[]; error?: string };
      const sData = (await sRes.json()) as { screenings?: Screening[]; error?: string };

      if (!vRes.ok) throw new Error(vData.error || 'Error al cargar las salas.');
      if (!sRes.ok) throw new Error(sData.error || 'Error al cargar las funciones.');

      const loadedVenues = vData.venues ?? [];
      setVenues(loadedVenues);
      setScreenings(sData.screenings ?? []);
      setSelectedMapVenueId((prev) => prev ?? loadedVenues[0]?.id ?? null);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Error de conexión con el servidor.',
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  const refreshAuthStatus = useCallback(async (token: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/auth/status', { headers });
      if (res.ok) {
        const status = (await res.json()) as AuthStatus;
        setAuthStatus(status);
        if (!status.authenticated && token) {
          setAuthToken(null);
        }
      }
    } catch {
      // ignore transient check
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    void refreshAuthStatus(null);
  }, [loadCatalog, refreshAuthStatus]);

  const venueById = useMemo(() => {
    const map = new Map<string, Venue>();
    for (const v of venues) map.set(v.id, v);
    return map;
  }, [venues]);

  const availableGenres = useMemo(() => {
    const set = new Set(screenings.map((s) => s.genre));
    return ['Todos', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [screenings]);

  const filteredScreenings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return screenings.filter((s) => {
      if (selectedGenre !== 'Todos' && s.genre !== selectedGenre) return false;
      if (selectedVenueFilter !== 'Todas' && s.venue_id !== selectedVenueFilter) return false;
      if (selectedTimeSlot !== 'Todos') {
        const hour = Number.parseInt(s.showtime.split(':')[0] || '0', 10);
        if (selectedTimeSlot === 'matine' && hour >= 14) return false;
        if (selectedTimeSlot === 'tarde' && (hour < 14 || hour >= 19)) return false;
        if (selectedTimeSlot === 'noche' && hour < 19) return false;
      }
      if (q) {
        const venue = venueById.get(s.venue_id);
        const haystack = `${s.title} ${s.genre} ${s.synopsis} ${venue?.name ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    screenings,
    selectedGenre,
    selectedVenueFilter,
    selectedTimeSlot,
    searchQuery,
    venueById,
  ]);

  const filteredVenues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return venues;
    return venues.filter((v) =>
      `${v.name} ${v.venue_type} ${v.address} ${v.neighborhood}`
        .toLowerCase()
        .includes(q),
    );
  }, [venues, searchQuery]);

  const priceRangeText = useMemo(() => {
    if (screenings.length === 0) return '—';
    const prices = screenings.map((s) => s.price_pyg);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const minLabel = min === 0 ? 'Gratis' : `Gs. ${min.toLocaleString('es-PY')}`;
    const maxLabel = `Gs. ${max.toLocaleString('es-PY')}`;
    return `${minLabel} – ${maxLabel}`;
  }, [screenings]);

  async function handleDeleteScreening(id: string) {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    setActionError(null);
    try {
      const res = await fetch(`/api/screenings/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || 'No se pudo eliminar la función.');
        return;
      }
      setConfirmDeleteId(null);
      await loadCatalog();
    } catch {
      setActionError('Error de red al eliminar la función.');
    }
  }

  async function handleDeleteVenue(id: string) {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    setActionError(null);
    try {
      const res = await fetch(`/api/venues/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || 'No se pudo eliminar la sala.');
        return;
      }
      setConfirmDeleteId(null);
      await loadCatalog();
    } catch {
      setActionError('Error de red al eliminar la sala.');
    }
  }

  function handleJumpToMapVenue(venueId: string) {
    setSelectedMapVenueId(venueId);
    const el = document.getElementById('mapa');
    el?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleAskExternalMovie(movieTitle: string) {
    const prompt = `Me interesa la película "${movieTitle}" de la cartelera externa. ¿De qué trata y se parece a alguna función local registrada?`;
    setAssistantTrigger({ id: Date.now(), prompt });
    const el = document.getElementById('asistente');
    el?.scrollIntoView({ behavior: 'smooth' });
  }

  const isAdmin = Boolean(authToken && authStatus.authenticated);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#171614]">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#E6E2DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#"
            className="font-display text-xl font-bold tracking-tight text-[#171614] whitespace-nowrap shrink-0"
          >
            CineRadar AI
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]">
            <a
              href="#catalogo"
              className="hover:text-[#171614] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Catálogo
            </a>
            <a
              href="#mapa"
              className="hover:text-[#171614] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Mapa
            </a>
            <a
              href="#cartelera-externa"
              className="hover:text-[#171614] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Cartelera externa
            </a>
            <a
              href="#calculadora"
              className="hover:text-[#171614] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Calculadora
            </a>
            <a
              href="#asistente"
              className="hover:text-[#171614] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Asistente IA
            </a>
          </nav>

          <div className="shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setAuthToken(null);
                  void refreshAuthStatus(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#171614] bg-[#EBE6DF] rounded-lg hover:bg-[#DFD9CE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[#9A3412]" />
                <span>Salir de Admin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#171614] rounded-lg hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Acceso Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Masthead */}
        <section className="py-10 sm:py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between py-2">
                <div>
                  <p className="text-xs font-medium tracking-wider uppercase text-[#9A3412] mb-3">
                    Asunción · Red de Cines y Salas Culturales
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#171614] leading-[1.1] tracking-tight text-balance">
                    Cartelera viva, salas culturales y mapa interactivo
                  </h1>
                  <p className="mt-4 text-base sm:text-lg text-[#44403C] leading-relaxed max-w-xl">
                    Explora funciones comerciales y ciclos culturales en Asunción, filtra por género y horario, ubica cada sede en OpenStreetMap o Google Maps y consulta al asistente Gemini AI.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#catalogo"
                    className="px-5 py-3 text-sm font-semibold text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0"
                  >
                    Explorar funciones
                  </a>
                  <a
                    href="#asistente"
                    className="px-5 py-3 text-sm font-semibold text-[#171614] bg-white border border-[#D6D0C4] rounded-lg hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
                  >
                    Consultar al Asistente IA
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[260px] lg:min-h-[380px] rounded-xl overflow-hidden border border-[#E6E2DA] bg-[#EBE6DF]">
                  <ResilientImage
                    src={HERO_IMG}
                    alt="Sala de cine cultural con butacas de terciopelo y proyector encendido"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Full-width 4-column summary strip */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-[#E6E2DA] rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E6E2DA]">
              <div className="p-5">
                <p className="text-xs text-[#57534E]">Salas registradas</p>
                <p className="font-mono-tabular text-2xl font-semibold text-[#171614] mt-1">
                  {venues.length}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#57534E]">Funciones activas</p>
                <p className="font-mono-tabular text-2xl font-semibold text-[#171614] mt-1">
                  {screenings.length}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#57534E]">Géneros disponibles</p>
                <p className="font-mono-tabular text-2xl font-semibold text-[#171614] mt-1">
                  {Math.max(0, availableGenres.length - 1)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#57534E]">Rango de entradas</p>
                <p className="font-mono-tabular text-lg sm:text-xl font-semibold text-[#171614] mt-1.5">
                  {priceRangeText}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Administrable Catalog */}
        <section id="catalogo" className="py-14 border-t border-[#E6E2DA]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-xs font-medium tracking-wider uppercase text-[#9A3412] mb-2">
                  Catálogo administrable · Funciones locales
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] tracking-tight">
                  Programación y salas registradas
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Segmented view switch */}
                <div className="inline-flex p-1 bg-[#EBE6DF] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCatalogTab('screenings')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      catalogTab === 'screenings'
                        ? 'bg-white text-[#171614] shadow-xs'
                        : 'text-[#57534E] hover:text-[#171614]'
                    }`}
                  >
                    Funciones ({screenings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogTab('venues')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      catalogTab === 'venues'
                        ? 'bg-white text-[#171614] shadow-xs'
                        : 'text-[#57534E] hover:text-[#171614]'
                    }`}
                  >
                    Cines y salas ({venues.length})
                  </button>
                </div>

                {isAdmin ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingScreening(null);
                        setScreeningModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nueva función</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVenue(null);
                        setVenueModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#171614] bg-white border border-[#D6D0C4] rounded-lg hover:bg-[#F5F2EB] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nueva sala</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#9A3412] bg-white border border-[#D6D0C4] rounded-lg hover:bg-[#F5EFEA] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Gestionar catálogo</span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white border border-[#E6E2DA] rounded-xl p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar título, sala o dirección..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
                />
              </div>

              {catalogTab === 'screenings' && (
                <>
                  <div>
                    <select
                      aria-label="Filtrar por género"
                      value={selectedGenre}
                      onChange={(e) => setSelectedGenre(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg"
                    >
                      {availableGenres.map((genre) => (
                        <option key={genre} value={genre}>
                          {genre === 'Todos' ? 'Todos los géneros' : genre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <select
                      aria-label="Filtrar por horario"
                      value={selectedTimeSlot}
                      onChange={(e) => setSelectedTimeSlot(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg"
                    >
                      <option value="Todos">Todos los horarios</option>
                      <option value="matine">Matiné (antes de 14:00)</option>
                      <option value="tarde">Tarde (14:00 a 18:59)</option>
                      <option value="noche">Noche (desde 19:00)</option>
                    </select>
                  </div>

                  <div>
                    <select
                      aria-label="Filtrar por sala"
                      value={selectedVenueFilter}
                      onChange={(e) => setSelectedVenueFilter(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg"
                    >
                      <option value="Todas">Todas las salas</option>
                      {venues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>

            {actionError && (
              <div className="mb-4 p-3.5 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg flex items-center gap-2 text-sm text-[#DC2626]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {dataError && (
              <div className="bg-white border border-[#DC2626]/30 rounded-xl p-6 text-sm text-[#DC2626]">
                {dataError}
              </div>
            )}

            {loadingData ? (
              <div className="bg-white border border-[#E6E2DA] rounded-xl p-10 text-center text-sm text-[#57534E]">
                Cargando catálogo desde el servidor...
              </div>
            ) : catalogTab === 'screenings' ? (
              filteredScreenings.length === 0 ? (
                <div className="bg-white border border-[#E6E2DA] rounded-xl p-10 text-center">
                  <p className="font-display text-lg font-semibold text-[#171614]">
                    No hay funciones que coincidan con los filtros
                  </p>
                  <p className="text-sm text-[#57534E] mt-1">
                    Prueba limpiando el filtro de género u horario para ver toda la programación.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedGenre('Todos');
                      setSelectedTimeSlot('Todos');
                      setSelectedVenueFilter('Todas');
                    }}
                    className="mt-4 px-4 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#171614] rounded-lg cursor-pointer"
                  >
                    Restablecer filtros
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#E6E2DA] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E6E2DA] bg-[#FAF8F4] text-xs font-semibold text-[#57534E]">
                          <th className="py-3.5 px-4">Película y sinopsis</th>
                          <th className="py-3.5 px-4">Género y formato</th>
                          <th className="py-3.5 px-4">Sala</th>
                          <th className="py-3.5 px-4">Horario</th>
                          <th className="py-3.5 px-4 text-right">Entrada</th>
                          <th className="py-3.5 px-4 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE6] text-sm">
                        {filteredScreenings.map((scr) => {
                          const venue = venueById.get(scr.venue_id);
                          const isDeleting = confirmDeleteId === scr.id;
                          return (
                            <tr key={scr.id} className="hover:bg-[#FAF8F4]/70 transition-colors">
                              <td className="py-4 px-4 max-w-md">
                                <p className="font-display text-base font-semibold text-[#171614]">
                                  {scr.title}
                                </p>
                                <p className="text-xs text-[#57534E] mt-1 line-clamp-2 leading-relaxed">
                                  {scr.synopsis || 'Sinopsis pendiente de registro.'}
                                </p>
                              </td>
                              <td className="py-4 px-4 text-xs text-[#44403C] whitespace-nowrap">
                                <span className="font-semibold text-[#171614]">{scr.genre}</span>
                                <span className="text-[#78716C] block mt-0.5">
                                  {scr.format} · {scr.language} · {scr.duration_min} min
                                </span>
                              </td>
                              <td className="py-4 px-4">
                                <p className="text-sm font-medium text-[#171614]">
                                  {venue?.name ?? 'Sala no asignada'}
                                </p>
                                <p className="text-xs text-[#78716C] mt-0.5">
                                  {venue?.neighborhood ?? ''}
                                </p>
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-sm font-semibold text-[#171614]">
                                  <Clock className="w-3.5 h-3.5 text-[#9A3412]" />
                                  {scr.showtime}
                                </span>
                                <span className="block font-mono-tabular text-xs text-[#78716C] mt-0.5">
                                  {scr.screening_date}
                                </span>
                              </td>
                              <td className="py-4 px-4 text-right font-mono-tabular font-semibold text-[#171614] whitespace-nowrap">
                                {scr.price_pyg === 0
                                  ? 'Gratuita'
                                  : `Gs. ${scr.price_pyg.toLocaleString('es-PY')}`}
                              </td>
                              <td className="py-4 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {venue && (
                                    <button
                                      type="button"
                                      onClick={() => handleJumpToMapVenue(venue.id)}
                                      title="Ver sala en el mapa"
                                      className="p-2 text-[#57534E] hover:text-[#9A3412] rounded-lg hover:bg-[#F5EFEA] cursor-pointer"
                                    >
                                      <MapPin className="w-4 h-4" />
                                    </button>
                                  )}
                                  {isAdmin && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingScreening(scr);
                                          setScreeningModalOpen(true);
                                        }}
                                        title="Editar función"
                                        className="p-2 text-[#57534E] hover:text-[#171614] rounded-lg hover:bg-[#EBE6DF] cursor-pointer"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      {isDeleting ? (
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteScreening(scr.id)}
                                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#DC2626] rounded cursor-pointer"
                                          >
                                            Confirmar
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(null)}
                                            className="px-2 py-1 text-xs text-[#57534E] cursor-pointer"
                                          >
                                            No
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(scr.id)}
                                          title="Eliminar función"
                                          className="p-2 text-[#57534E] hover:text-[#DC2626] rounded-lg hover:bg-[#DC2626]/10 cursor-pointer"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            ) : (
              /* Venues tab */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredVenues.map((venue) => {
                  const isDeleting = confirmDeleteId === venue.id;
                  const count = screenings.filter((s) => s.venue_id === venue.id).length;
                  return (
                    <article
                      key={venue.id}
                      className="bg-white border border-[#E6E2DA] rounded-xl p-5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1.5">
                          <span>{venue.venue_type}</span>
                          <span aria-hidden="true">·</span>
                          <span>{venue.neighborhood}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{count} funciones</span>
                        </div>
                        <h3 className="font-display text-xl font-semibold text-[#171614]">
                          {venue.name}
                        </h3>
                        <p className="text-sm text-[#44403C] mt-2">{venue.address}</p>
                        <p className="text-xs text-[#57534E] mt-1">{venue.contact}</p>
                        <p className="font-mono-tabular text-xs text-[#78716C] mt-2">
                          {venue.latitude.toFixed(4)}, {venue.longitude.toFixed(4)} · Cap.{' '}
                          {venue.capacity}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleJumpToMapVenue(venue.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412] hover:text-[#7C2D12] cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Ubicar en mapa</span>
                        </button>

                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVenue(venue);
                                setVenueModalOpen(true);
                              }}
                              title="Editar sala"
                              className="p-1.5 text-[#57534E] hover:text-[#171614] rounded cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isDeleting ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteVenue(venue.id)}
                                  className="px-2 py-1 text-xs font-semibold text-white bg-[#DC2626] rounded cursor-pointer"
                                >
                                  Borrar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-1 text-xs text-[#57534E] cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(venue.id)}
                                title="Eliminar sala"
                                className="p-1.5 text-[#57534E] hover:text-[#DC2626] rounded cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Section 2: OpenStreetMap + Google Maps Integration */}
        <CinemaMap
          venues={venues}
          screenings={screenings}
          selectedVenueId={selectedMapVenueId}
          onSelectVenue={setSelectedMapVenueId}
        />

        {/* Section 3: External Cinema Billboard Challenge */}
        <ExternalBillboard onAskAboutMovie={handleAskExternalMovie} />

        {/* Section 4: Dynamic Calculator Module */}
        <DynamicCalculator screenings={screenings} venues={venues} />

        {/* Section 5: Gemini AI Assistant */}
        <GeminiAssistant externalPromptTrigger={assistantTrigger} />
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#E6E2DA] bg-[#FAF8F4] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
            <div className="bg-white border border-[#E6E2DA] rounded-xl overflow-hidden flex flex-col sm:flex-row">
              <div className="sm:w-44 h-40 sm:h-auto shrink-0">
                <ResilientImage
                  src={CULTURAL_IMG}
                  alt="Patio histórico con proyección de cine cultural al aire libre"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex flex-col justify-center">
                <p className="text-xs text-[#9A3412] font-medium mb-1">
                  Espacios culturales
                </p>
                <h3 className="font-display text-lg font-semibold text-[#171614]">
                  Cine de autor y ciclos gratuitos
                </h3>
                <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
                  Reúne salas independientes, cineclubes y centros culturales de Asunción junto con los complejos comerciales en una sola cartelera.
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E6E2DA] rounded-xl overflow-hidden flex flex-col sm:flex-row">
              <div className="sm:w-44 h-40 sm:h-auto shrink-0">
                <ResilientImage
                  src={BOOTH_IMG}
                  alt="Cabina de proyección cinematográfica con proyector de 35mm y lentes"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex flex-col justify-center">
                <p className="text-xs text-[#9A3412] font-medium mb-1">
                  Infraestructura en la nube
                </p>
                <h3 className="font-display text-lg font-semibold text-[#171614]">
                  Supabase · GitHub · Render
                </h3>
                <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
                  Claves privadas protegidas en el servidor y permisos de escritura controlados por sesión de administrador.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#E6E2DA] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#57534E]">
            <p>
              CineRadar AI · Plataforma de cines, salas culturales y funciones cinematográficas.
            </p>
            <button
              type="button"
              onClick={() => setDeployGuideOpen(true)}
              className="font-medium text-[#171614] underline underline-offset-4 hover:text-[#9A3412] cursor-pointer"
            >
              Ver guía de conexión Supabase, GitHub y Render
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <AdminAuthModal
        isOpen={authModalOpen}
        authStatus={authStatus}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(token) => {
          setAuthToken(token);
          void refreshAuthStatus(token);
        }}
      />

      {screeningModalOpen && authToken && (
        <ScreeningModal
          isOpen={screeningModalOpen}
          editing={editingScreening}
          venues={venues}
          authToken={authToken}
          onClose={() => {
            setScreeningModalOpen(false);
            setEditingScreening(null);
          }}
          onSaved={() => void loadCatalog()}
        />
      )}

      {venueModalOpen && authToken && (
        <VenueModal
          isOpen={venueModalOpen}
          editing={editingVenue}
          authToken={authToken}
          onClose={() => {
            setVenueModalOpen(false);
            setEditingVenue(null);
          }}
          onSaved={() => void loadCatalog()}
        />
      )}

      <DeployGuideModal
        isOpen={deployGuideOpen}
        storageMode={authStatus.storageMode}
        onClose={() => setDeployGuideOpen(false)}
      />
    </div>
  );
}
