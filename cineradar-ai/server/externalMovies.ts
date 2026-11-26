import type { ExternalMovie } from '../src/types.ts';

interface TmdbMovieRaw {
  id: number;
  title?: string;
  original_title?: string;
  overview?: string;
  release_date?: string;
  genre_ids?: number[];
  poster_path?: string | null;
}

const TMDB_GENRES: Record<number, string> = {
  12: 'Aventura',
  14: 'Fantasía',
  16: 'Animación',
  18: 'Drama',
  27: 'Terror',
  28: 'Acción',
  35: 'Comedia',
  36: 'Historia',
  37: 'Western',
  53: 'Suspenso',
  80: 'Crimen',
  99: 'Documental',
  878: 'Ciencia Ficción',
  9648: 'Misterio',
  10402: 'Musical',
  10749: 'Romance',
  10751: 'Familia',
  10752: 'Bélica',
};

interface ItunesRssEntry {
  id?: { attributes?: { 'im:id'?: string } };
  'im:name'?: { label?: string };
  summary?: { label?: string };
  'im:releaseDate'?: { label?: string; attributes?: { label?: string } };
  category?: { attributes?: { label?: string } };
  'im:image'?: Array<{ label?: string; attributes?: { height?: string } }>;
  link?: Array<{ attributes?: { href?: string; rel?: string } }> | { attributes?: { href?: string } };
}

async function fetchFromTmdb(query: string, apiKey: string): Promise<ExternalMovie[]> {
  const endpoint = query
    ? `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}&language=es-ES&query=${encodeURIComponent(query)}&include_adult=false`
    : `https://api.themoviedb.org/3/movie/now_playing?api_key=${encodeURIComponent(apiKey)}&language=es-ES&page=1`;

  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(8000),
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`TMDB respondió con estado ${response.status}`);
  }

  const data = (await response.json()) as { results?: TmdbMovieRaw[] };
  const results = data.results ?? [];

  return results.slice(0, 18).map((item) => {
    const genreLabel =
      item.genre_ids && item.genre_ids.length > 0
        ? TMDB_GENRES[item.genre_ids[0]] || 'Cine Internacional'
        : 'Cine Internacional';

    return {
      id: `tmdb-${item.id}`,
      title: item.title || item.original_title || 'Título sin especificar',
      synopsis:
        item.overview?.trim() ||
        'Sinopsis no disponible en el idioma seleccionado para este estreno.',
      release_date: item.release_date || 'Fecha por confirmar',
      genre: genreLabel,
      poster_url: item.poster_path
        ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
        : null,
      external_url: `https://www.themoviedb.org/movie/${item.id}`,
      source: 'TMDB API (The Movie Database)',
    };
  });
}

async function fetchFromAppleCinema(query: string): Promise<ExternalMovie[]> {
  const response = await fetch(
    'https://itunes.apple.com/es/rss/topmovies/limit=60/json',
    {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
    },
  );

  if (!response.ok) {
    throw new Error(`El servicio externo de cartelera respondió con estado ${response.status}`);
  }

  const data = (await response.json()) as {
    feed?: { entry?: ItunesRssEntry[] };
  };
  const entries = data.feed?.entry ?? [];

  const normalized: ExternalMovie[] = entries.map((entry, idx) => {
    const images = entry['im:image'] ?? [];
    const bestImg = images[images.length - 1]?.label ?? null;
    const highResImg = bestImg
      ? bestImg.replace(/\/\d+x\d+bb\./, '/400x600bb.')
      : null;

    const rawLink = Array.isArray(entry.link)
      ? entry.link.find((l) => l.attributes?.rel === 'alternate')?.attributes?.href ??
        entry.link[0]?.attributes?.href ??
        null
      : entry.link?.attributes?.href ?? null;

    const releaseIso = entry['im:releaseDate']?.label;
    const releaseReadable =
      entry['im:releaseDate']?.attributes?.label ||
      (releaseIso ? releaseIso.slice(0, 10) : 'Fecha no especificada');

    return {
      id: `apple-${entry.id?.attributes?.['im:id'] || idx}`,
      title: entry['im:name']?.label || 'Estreno internacional',
      synopsis:
        entry.summary?.label?.trim() ||
        'Sinopsis oficial no provista por el catálogo externo.',
      release_date: releaseReadable,
      genre: entry.category?.attributes?.label || 'Cine',
      poster_url: highResImg,
      external_url: rawLink,
      source: 'Apple Cinema Catalog API',
    };
  });

  if (!query.trim()) {
    return normalized.slice(0, 18);
  }

  const term = query.trim().toLowerCase();
  return normalized.filter(
    (movie) =>
      movie.title.toLowerCase().includes(term) ||
      movie.synopsis.toLowerCase().includes(term) ||
      movie.genre.toLowerCase().includes(term),
  );
}

export async function fetchExternalMovies(query = ''): Promise<{
  movies: ExternalMovie[];
  provider: string;
}> {
  const tmdbKey = process.env.TMDB_API_KEY?.trim();
  if (tmdbKey) {
    const movies = await fetchFromTmdb(query, tmdbKey);
    return { movies, provider: 'TMDB API (The Movie Database)' };
  }

  const movies = await fetchFromAppleCinema(query);
  return { movies, provider: 'Apple Cinema Catalog API (Feed Oficial)' };
}
