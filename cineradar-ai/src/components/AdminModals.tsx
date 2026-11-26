import { useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';
import type { AuthStatus, Screening, Venue, VenueType } from '../types.ts';

interface AdminAuthModalProps {
  isOpen: boolean;
  authStatus: AuthStatus;
  onClose: () => void;
  onSuccess: (token: string) => void;
}

export function AdminAuthModal({
  isOpen,
  authStatus,
  onClose,
  onSuccess,
}: AdminAuthModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (authStatus.requiresSetup) {
      if (password.length < 6) {
        setError('La clave debe tener al menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Las contraseñas no coinciden.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = authStatus.requiresSetup ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'No se pudo autenticar.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSuccess(data.token);
      onClose();
    } catch {
      setError('Error de conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md bg-[#FAF8F4] border border-[#D6D0C4] rounded-xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#9A3412]/10 flex items-center justify-center text-[#9A3412]">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#171614]">
                {authStatus.requiresSetup
                  ? 'Configurar clave de administrador'
                  : 'Acceso de administrador'}
              </h3>
              <p className="text-xs text-[#57534E]">
                Control de permisos de escritura sobre el catálogo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-[#57534E] hover:text-[#171614] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#44403C] mb-4 leading-relaxed">
          {authStatus.requiresSetup
            ? 'Define la contraseña maestra inicial para habilitar altas, bajas y modificaciones en el catálogo de cines y funciones.'
            : 'Ingresa la clave de administrador configurada en el servidor para habilitar la edición del catálogo.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              {authStatus.requiresSetup ? 'Nueva contraseña (mín. 6 caracteres)' : 'Contraseña'}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D0C4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
            />
          </div>

          {authStatus.requiresSetup && (
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Confirmar contraseña
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D0C4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
              />
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-[#DC2626]/10 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#171614] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? 'Verificando...'
                : authStatus.requiresSetup
                  ? 'Guardar e ingresar'
                  : 'Desbloquear edición'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ScreeningModalProps {
  isOpen: boolean;
  editing: Screening | null;
  venues: Venue[];
  authToken: string;
  onClose: () => void;
  onSaved: () => void;
}

const GENRE_OPTIONS = [
  'Animación',
  'Drama',
  'Ciencia Ficción',
  'Documental',
  'Comedia',
  'Suspenso',
  'Acción',
  'Cine Paraguayo',
];

export function ScreeningModal({
  isOpen,
  editing,
  venues,
  authToken,
  onClose,
  onSaved,
}: ScreeningModalProps) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [venueId, setVenueId] = useState(editing?.venue_id ?? venues[0]?.id ?? '');
  const [genre, setGenre] = useState(editing?.genre ?? 'Animación');
  const [showtime, setShowtime] = useState(editing?.showtime ?? '19:00');
  const [screeningDate, setScreeningDate] = useState(
    editing?.screening_date ?? new Date().toISOString().slice(0, 10),
  );
  const [pricePyg, setPricePyg] = useState(String(editing?.price_pyg ?? 35000));
  const [format, setFormat] = useState(editing?.format ?? '2D');
  const [language, setLanguage] = useState(editing?.language ?? 'Español Subtitulada');
  const [durationMin, setDurationMin] = useState(String(editing?.duration_min ?? 105));
  const [synopsis, setSynopsis] = useState(editing?.synopsis ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const url = editing ? `/api/screenings/${editing.id}` : '/api/screenings';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title,
          venue_id: venueId,
          genre,
          showtime,
          screening_date: screeningDate,
          price_pyg: Number(pricePyg),
          format,
          language,
          duration_min: Number(durationMin),
          synopsis,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'No se pudo guardar la función.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Error de red al guardar la función.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-[#FAF8F4] border border-[#D6D0C4] rounded-xl p-6 shadow-xl my-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl font-semibold text-[#171614]">
            {editing ? 'Editar función cinematográfica' : 'Registrar nueva función'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-[#57534E] hover:text-[#171614] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Título de la película
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Robot Salvaje"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Cine o sala cultural
              </label>
              <select
                value={venueId}
                onChange={(e) => setVenueId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Género
              </label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              >
                {GENRE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Horario (HH:MM)
              </label>
              <input
                type="time"
                required
                value={showtime}
                onChange={(e) => setShowtime(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Fecha de función
              </label>
              <input
                type="date"
                required
                value={screeningDate}
                onChange={(e) => setScreeningDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Precio (Gs. PYG — 0 si es gratuita)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                required
                value={pricePyg}
                onChange={(e) => setPricePyg(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Formato y duración (min)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
                >
                  <option value="2D">2D</option>
                  <option value="3D">3D</option>
                  <option value="IMAX">IMAX</option>
                  <option value="Digital">Digital</option>
                  <option value="35mm">35mm</option>
                </select>
                <input
                  type="number"
                  min={15}
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Idioma / Subtítulos
              </label>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Sinopsis breve
              </label>
              <textarea
                rows={3}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Descripción de la película o ciclo cultural..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-[#DC2626]/10 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#171614] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : editing ? 'Actualizar función' : 'Crear función'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface VenueModalProps {
  isOpen: boolean;
  editing: Venue | null;
  authToken: string;
  onClose: () => void;
  onSaved: () => void;
}

export function VenueModal({
  isOpen,
  editing,
  authToken,
  onClose,
  onSaved,
}: VenueModalProps) {
  const [name, setName] = useState(editing?.name ?? '');
  const [venueType, setVenueType] = useState<VenueType>(
    editing?.venue_type ?? 'Sala cultural',
  );
  const [address, setAddress] = useState(editing?.address ?? '');
  const [neighborhood, setNeighborhood] = useState(editing?.neighborhood ?? 'Asunción');
  const [contact, setContact] = useState(editing?.contact ?? '');
  const [latitude, setLatitude] = useState(String(editing?.latitude ?? -25.2867));
  const [longitude, setLongitude] = useState(String(editing?.longitude ?? -57.6215));
  const [capacity, setCapacity] = useState(String(editing?.capacity ?? 120));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const url = editing ? `/api/venues/${editing.id}` : '/api/venues';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name,
          venue_type: venueType,
          address,
          neighborhood,
          contact,
          latitude: Number(latitude),
          longitude: Number(longitude),
          capacity: Number(capacity),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'No se pudo guardar la sala.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Error de red al guardar la sala.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-[#FAF8F4] border border-[#D6D0C4] rounded-xl p-6 shadow-xl my-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl font-semibold text-[#171614]">
            {editing ? 'Editar establecimiento' : 'Registrar cine o sala cultural'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-[#57534E] hover:text-[#171614] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Nombre del establecimiento
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Cines del Sol / Centro Cultural..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Tipo de sala
              </label>
              <select
                value={venueType}
                onChange={(e) => setVenueType(e.target.value as VenueType)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              >
                <option value="Cine comercial">Cine comercial</option>
                <option value="Sala cultural">Sala cultural</option>
                <option value="Cineclub">Cineclub</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Barrio / Zona
              </label>
              <input
                type="text"
                required
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Dirección completa
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Av. Aviadores del Chaco y Prof. Delia González"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Teléfono y correo de contacto
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+595 21 611 780 · contacto@ejemplo.com.py"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Latitud (ej. -25.2820)
              </label>
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Longitud (ej. -57.5655)
              </label>
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Capacidad (butacas)
              </label>
              <input
                type="number"
                min={10}
                required
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6D0C4] rounded-lg font-mono-tabular"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-[#DC2626]/10 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#171614] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : editing ? 'Actualizar sala' : 'Registrar sala'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeployGuideModalProps {
  isOpen: boolean;
  storageMode: 'supabase' | 'local';
  onClose: () => void;
}

export function DeployGuideModal({
  isOpen,
  storageMode,
  onClose,
}: DeployGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#FAF8F4] border border-[#D6D0C4] rounded-xl p-6 shadow-xl my-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl font-semibold text-[#171614]">
            Guía de conexión: Supabase · GitHub · Render
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-[#57534E] hover:text-[#171614] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-[#44403C] leading-relaxed">
          <div className="p-3.5 bg-white border border-[#E6E2DA] rounded-lg">
            <p className="font-semibold text-[#171614]">
              Modo actual de almacenamiento:{' '}
              <span className="font-mono-tabular text-[#9A3412]">
                {storageMode === 'supabase' ? 'Supabase PostgreSQL activo' : 'Almacenamiento local (listo para conectar Supabase)'}
              </span>
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#171614] mb-1">1. Base de datos en Supabase</h4>
            <p>
              Crea un proyecto en Supabase, abre el <strong>SQL Editor</strong> y ejecuta el archivo{' '}
              <code className="font-mono-tabular bg-[#EBE6DF] px-1.5 py-0.5 rounded text-xs">
                supabase/schema.sql
              </code>{' '}
              incluido en el repositorio. Esto crea las tablas{' '}
              <code className="font-mono-tabular text-xs">venues</code>,{' '}
              <code className="font-mono-tabular text-xs">screenings</code> y{' '}
              <code className="font-mono-tabular text-xs">app_settings</code> con políticas RLS y las 6 ubicaciones iniciales de Asunción.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#171614] mb-1">2. Repositorio en GitHub</h4>
            <p>
              Sube el proyecto a tu repositorio de GitHub asegurándote de no incluir ningún archivo{' '}
              <code className="font-mono-tabular text-xs">.env</code> (ya protegido en{' '}
              <code className="font-mono-tabular text-xs">.gitignore</code>).
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#171614] mb-1">3. Publicación en Render</h4>
            <p className="mb-2">
              Conecta el repositorio en Render usando <code className="font-mono-tabular text-xs">render.yaml</code> o un Web Service Node con{' '}
              <code className="font-mono-tabular text-xs">npm install && npm run build</code> y{' '}
              <code className="font-mono-tabular text-xs">npm start</code>. Agrega estas variables de entorno privadas en el panel de Render:
            </p>
            <ul className="font-mono-tabular text-xs bg-white border border-[#E6E2DA] rounded-lg p-3 space-y-1 text-[#171614]">
              <li>NODE_ENV=production</li>
              <li>GEMINI_API_KEY=tu_clave_gemini</li>
              <li>SUPABASE_URL=https://tu-proyecto.supabase.co</li>
              <li>SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key</li>
              <li>ADMIN_PASSCODE=tu_clave_administrador</li>
              <li>TMDB_API_KEY=opcional_clave_tmdb</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#FAF8F4] bg-[#171614] rounded-lg hover:bg-[#292524] cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
