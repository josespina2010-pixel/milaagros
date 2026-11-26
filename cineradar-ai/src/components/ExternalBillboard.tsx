import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  ExternalLink,
  Film,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { ExternalMovie } from '../types.ts';

interface ExternalBillboardProps {
  onAskAboutMovie: (movieTitle: string) => void;
}

function ExternalMoviePoster({
  posterUrl,
  title,
}: {
  posterUrl: string | null;
  title: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!posterUrl || failed) {
    return (
      <div className="w-full aspect-[2/3] bg-gradient-to-br from-[#292524] to-[#44403C] text-[#FAF8F4] flex flex-col items-center justify-center p-4 text-center">
        <Film className="w-8 h-8 text-[#D6CEBE] mb-2" />
        <span className="font-display text-sm font-medium leading-snug line-clamp-3">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={posterUrl}
      alt={`Póster de ${title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full aspect-[2/3] object-cover bg-[#EBE6DF]"
    />
  );
}

export function ExternalBillboard({ onAskAboutMovie }: ExternalBillboardProps) {
  const [movies, setMovies] = useState<ExternalMovie[]>([]);
  const [provider, setProvider] = useState<string>('Servicio externo autorizado');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMovies = useCallback(async (searchTerm: string) => {
    setLoading(true);
    setError(null);
    try {
      const url = searchTerm
        ? `/api/external-movies?q=${encodeURIComponent(searchTerm)}`
        : '/api/external-movies';
      const res = await fetch(url);
      const data = (await res.json()) as {
        movies?: ExternalMovie[];
        provider?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Error al obtener la cartelera externa.');
      }
      setMovies(data.movies ?? []);
      if (data.provider) setProvider(data.provider);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar el servicio cinematográfico externo.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMovies('');
  }, [loadMovies]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setSubmittedQuery(query.trim());
    void loadMovies(query.trim());
  }

  function handleReset() {
    setQuery('');
    setSubmittedQuery('');
    void loadMovies('');
  }

  return (
    <section
      id="cartelera-externa"
      className="py-16 bg-[#F2EFE9] border-t border-[#E6E2DA]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider uppercase text-[#9A3412] mb-2">
              Desafío adicional · Datos externos (no locales)
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] tracking-tight">
              Cartelera externa internacional
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#57534E] leading-relaxed">
              Estrenos y títulos consultados en tiempo real desde{' '}
              <strong className="font-semibold text-[#171614]">{provider}</strong>.
              Estos registros provienen de un servicio externo y son independientes de las funciones locales registradas en las salas de Asunción.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto"
          >
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar película externa..."
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#D6D0C4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 text-sm font-medium text-[#FAF8F4] bg-[#171614] rounded-lg hover:bg-[#292524] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buscar
            </button>
            {submittedQuery && (
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2.5 text-sm font-medium text-[#57534E] bg-white border border-[#D6D0C4] rounded-lg hover:text-[#171614] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver todos
              </button>
            )}
          </form>
        </div>

        {/* Loading indicator */}
        {loading && (
          <div className="bg-white border border-[#E6E2DA] rounded-xl p-10 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-7 h-7 text-[#9A3412] animate-spin mb-3" />
            <p className="text-sm font-medium text-[#171614]">
              Consultando cartelera externa en tiempo real...
            </p>
            <p className="text-xs text-[#57534E] mt-1">
              Obteniendo títulos, sinopsis y fechas de estreno oficiales.
            </p>
          </div>
        )}

        {/* Real error handling */}
        {!loading && error && (
          <div className="bg-white border border-[#DC2626]/30 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[#171614]">
                  Error al consultar el servicio externo
                </h3>
                <p className="text-sm text-[#57534E] mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadMovies(submittedQuery)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#171614] bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg hover:bg-[#EBE6DF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {/* Empty search state */}
        {!loading && !error && movies.length === 0 && (
          <div className="bg-white border border-[#E6E2DA] rounded-xl p-10 text-center">
            <p className="font-display text-lg font-semibold text-[#171614]">
              Sin coincidencias para "{submittedQuery}"
            </p>
            <p className="text-sm text-[#57534E] mt-1">
              El servicio externo no devolvió estrenos con ese término de búsqueda.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-4 px-4 py-2 text-sm font-medium text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] cursor-pointer"
            >
              Restablecer cartelera externa
            </button>
          </div>
        )}

        {/* Populated external movies grid */}
        {!loading && !error && movies.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {movies.slice(0, 9).map((movie) => (
              <article
                key={movie.id}
                className="bg-white border border-[#E6E2DA] rounded-xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-36 shrink-0 bg-[#EBE6DF]">
                  <ExternalMoviePoster posterUrl={movie.poster_url} title={movie.title} />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-[#78716C] mb-1">
                      <span className="truncate">{movie.genre}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular shrink-0">
                        <Calendar className="w-3 h-3" />
                        {movie.release_date}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-semibold text-[#171614] leading-snug line-clamp-2">
                      {movie.title}
                    </h3>

                    <p className="mt-2 text-xs text-[#44403C] leading-relaxed line-clamp-4">
                      {movie.synopsis}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onAskAboutMovie(movie.title)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412] hover:text-[#7C2D12] cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Consultar con IA</span>
                    </button>

                    {movie.external_url && (
                      <a
                        href={movie.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#171614] whitespace-nowrap"
                      >
                        <span>Ficha</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
