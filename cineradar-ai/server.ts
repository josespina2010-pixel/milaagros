import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  createScreening,
  createVenue,
  deleteScreening,
  deleteVenue,
  getStorageMode,
  listScreenings,
  listVenues,
  updateScreening,
  updateVenue,
} from './server/db.ts';
import {
  getAuthStatus,
  loginAdmin,
  requireAdmin,
  setupAdminPassword,
} from './server/auth.ts';
import { fetchExternalMovies } from './server/externalMovies.ts';
import type { VenueType } from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_VENUE_TYPES: VenueType[] = ['Cine comercial', 'Sala cultural', 'Cineclub'];

function isValidNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storageMode: getStorageMode(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Auth endpoints
  app.get('/api/auth/status', async (req, res) => {
    try {
      const status = await getAuthStatus(req);
      res.json(status);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al verificar sesión.',
      });
    }
  });

  app.post('/api/auth/setup', async (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const result = await setupAdminPassword(password);
      res.status(201).json({ token: result.token });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'No se pudo configurar la clave.',
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        res.status(400).json({ error: 'Ingresa la contraseña de administrador.' });
        return;
      }
      const result = await loginAdmin(password);
      if (!result) {
        res.status(401).json({ error: 'Contraseña de administrador incorrecta.' });
        return;
      }
      res.json({ token: result.token });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al iniciar sesión.',
      });
    }
  });

  // Venues CRUD
  app.get('/api/venues', async (_req, res) => {
    try {
      const venues = await listVenues();
      res.json({ venues });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al obtener salas.',
      });
    }
  });

  app.post('/api/venues', requireAdmin, async (req, res) => {
    try {
      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const venue_type = body.venue_type as VenueType;
      const address = typeof body.address === 'string' ? body.address.trim() : '';
      const neighborhood =
        typeof body.neighborhood === 'string' && body.neighborhood.trim()
          ? body.neighborhood.trim()
          : 'Asunción';
      const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
      const latitude = Number(body.latitude);
      const longitude = Number(body.longitude);
      const capacity = Number(body.capacity) || 120;

      if (!name || !address || !contact || !VALID_VENUE_TYPES.includes(venue_type)) {
        res.status(400).json({
          error: 'Completa nombre, tipo de sala, dirección y contacto válidos.',
        });
        return;
      }
      if (!isValidNumber(latitude) || !isValidNumber(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        res.status(400).json({
          error: 'Latitud y longitud deben ser coordenadas geográficas válidas.',
        });
        return;
      }

      const created = await createVenue({
        name,
        venue_type,
        address,
        neighborhood,
        contact,
        latitude,
        longitude,
        capacity: Math.max(10, Math.round(capacity)),
      });
      res.status(201).json({ venue: created });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'No se pudo crear la sala.',
      });
    }
  });

  app.put('/api/venues/:id', requireAdmin, async (req, res) => {
    try {
      const id = req.params.id;
      const body = req.body ?? {};
      const patch: Record<string, unknown> = {};

      if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
      if (VALID_VENUE_TYPES.includes(body.venue_type)) patch.venue_type = body.venue_type;
      if (typeof body.address === 'string' && body.address.trim()) patch.address = body.address.trim();
      if (typeof body.neighborhood === 'string' && body.neighborhood.trim()) patch.neighborhood = body.neighborhood.trim();
      if (typeof body.contact === 'string' && body.contact.trim()) patch.contact = body.contact.trim();
      if (body.latitude !== undefined) {
        const lat = Number(body.latitude);
        if (!isValidNumber(lat) || lat < -90 || lat > 90) {
          res.status(400).json({ error: 'Latitud inválida.' });
          return;
        }
        patch.latitude = lat;
      }
      if (body.longitude !== undefined) {
        const lng = Number(body.longitude);
        if (!isValidNumber(lng) || lng < -180 || lng > 180) {
          res.status(400).json({ error: 'Longitud inválida.' });
          return;
        }
        patch.longitude = lng;
      }
      if (body.capacity !== undefined) {
        const cap = Number(body.capacity);
        if (isValidNumber(cap) && cap > 0) patch.capacity = Math.round(cap);
      }

      const updated = await updateVenue(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Sala no encontrada.' });
        return;
      }
      res.json({ venue: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al actualizar la sala.',
      });
    }
  });

  app.delete('/api/venues/:id', requireAdmin, async (req, res) => {
    try {
      const deleted = await deleteVenue(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Sala no encontrada.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al eliminar la sala.',
      });
    }
  });

  // Screenings CRUD + server filtering
  app.get('/api/screenings', async (req, res) => {
    try {
      let screenings = await listScreenings();
      const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
      const timeSlot = typeof req.query.timeSlot === 'string' ? req.query.timeSlot.trim() : '';
      const venueId = typeof req.query.venueId === 'string' ? req.query.venueId.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

      if (genre && genre !== 'Todos') {
        screenings = screenings.filter(
          (s) => s.genre.toLowerCase() === genre.toLowerCase(),
        );
      }
      if (venueId && venueId !== 'Todas') {
        screenings = screenings.filter((s) => s.venue_id === venueId);
      }
      if (timeSlot && timeSlot !== 'Todos') {
        screenings = screenings.filter((s) => {
          const hour = Number.parseInt(s.showtime.split(':')[0] || '0', 10);
          if (timeSlot === 'matine') return hour < 14;
          if (timeSlot === 'tarde') return hour >= 14 && hour < 19;
          if (timeSlot === 'noche') return hour >= 19;
          return true;
        });
      }
      if (q) {
        screenings = screenings.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.genre.toLowerCase().includes(q) ||
            s.synopsis.toLowerCase().includes(q),
        );
      }

      res.json({ screenings });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al consultar funciones.',
      });
    }
  });

  app.post('/api/screenings', requireAdmin, async (req, res) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const venue_id = typeof body.venue_id === 'string' ? body.venue_id.trim() : '';
      const genre = typeof body.genre === 'string' ? body.genre.trim() : '';
      const showtime = typeof body.showtime === 'string' ? body.showtime.trim() : '';
      const screening_date =
        typeof body.screening_date === 'string' && body.screening_date.trim()
          ? body.screening_date.trim()
          : new Date().toISOString().slice(0, 10);
      const price_pyg = Number(body.price_pyg);
      const format =
        typeof body.format === 'string' && body.format.trim()
          ? body.format.trim()
          : '2D';
      const language =
        typeof body.language === 'string' && body.language.trim()
          ? body.language.trim()
          : 'Español Subtitulada';
      const duration_min = Number(body.duration_min) || 105;
      const synopsis = typeof body.synopsis === 'string' ? body.synopsis.trim() : '';

      if (!title || !venue_id || !genre || !/^\d{2}:\d{2}$/.test(showtime)) {
        res.status(400).json({
          error: 'Completa título, sala, género y horario válido (HH:MM).',
        });
        return;
      }
      if (!isValidNumber(price_pyg) || price_pyg < 0) {
        res.status(400).json({ error: 'El precio debe ser un número mayor o igual a 0.' });
        return;
      }

      const created = await createScreening({
        venue_id,
        title,
        genre,
        showtime,
        screening_date,
        price_pyg: Math.round(price_pyg),
        format,
        language,
        duration_min: Math.max(15, Math.round(duration_min)),
        synopsis,
      });

      res.status(201).json({ screening: created });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'No se pudo registrar la función.',
      });
    }
  });

  app.put('/api/screenings/:id', requireAdmin, async (req, res) => {
    try {
      const id = req.params.id;
      const body = req.body ?? {};
      const patch: Record<string, unknown> = {};

      if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim();
      if (typeof body.venue_id === 'string' && body.venue_id.trim()) patch.venue_id = body.venue_id.trim();
      if (typeof body.genre === 'string' && body.genre.trim()) patch.genre = body.genre.trim();
      if (typeof body.showtime === 'string' && /^\d{2}:\d{2}$/.test(body.showtime.trim())) {
        patch.showtime = body.showtime.trim();
      }
      if (typeof body.screening_date === 'string' && body.screening_date.trim()) {
        patch.screening_date = body.screening_date.trim();
      }
      if (body.price_pyg !== undefined) {
        const price = Number(body.price_pyg);
        if (!isValidNumber(price) || price < 0) {
          res.status(400).json({ error: 'Precio inválido.' });
          return;
        }
        patch.price_pyg = Math.round(price);
      }
      if (typeof body.format === 'string' && body.format.trim()) patch.format = body.format.trim();
      if (typeof body.language === 'string' && body.language.trim()) patch.language = body.language.trim();
      if (body.duration_min !== undefined) {
        const dur = Number(body.duration_min);
        if (isValidNumber(dur) && dur > 0) patch.duration_min = Math.round(dur);
      }
      if (typeof body.synopsis === 'string') patch.synopsis = body.synopsis.trim();

      const updated = await updateScreening(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Función no encontrada.' });
        return;
      }
      res.json({ screening: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al actualizar la función.',
      });
    }
  });

  app.delete('/api/screenings/:id', requireAdmin, async (req, res) => {
    try {
      const deleted = await deleteScreening(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Función no encontrada.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al eliminar la función.',
      });
    }
  });

  // External billboard API (real remote fetch, never simulated)
  app.get('/api/external-movies', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const result = await fetchExternalMovies(q);
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `No se pudo consultar la cartelera externa: ${err.message}`
            : 'No se pudo conectar con el servicio externo de cine.',
      });
    }
  });

  // Gemini AI Assistant endpoint
  app.post('/api/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY no está configurada en el servidor. Configúrala en Secrets o variables de entorno para activar el asistente.',
      });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!message) {
      res.status(400).json({ error: 'Escribe una consulta para el asistente.' });
      return;
    }

    try {
      const [venues, screenings] = await Promise.all([
        listVenues(),
        listScreenings(),
      ]);

      let externalMoviesSummary = 'No disponible en este instante.';
      try {
        const ext = await fetchExternalMovies('');
        externalMoviesSummary = ext.movies
          .slice(0, 15)
          .map(
            (m) =>
              `- "${m.title}" (${m.genre}, estreno: ${m.release_date}) [Fuente: ${m.source}]: ${m.synopsis.slice(0, 220)}`,
          )
          .join('\n');
      } catch {
        externalMoviesSummary = 'El servicio externo no respondió en esta consulta.';
      }

      const venueMap = new Map(venues.map((v) => [v.id, v]));

      const venuesContext = venues
        .map(
          (v) =>
            `- ${v.name} (${v.venue_type}) | Dirección: ${v.address}, ${v.neighborhood} | Contacto: ${v.contact} | Coordenadas: ${v.latitude}, ${v.longitude} | Capacidad: ${v.capacity} | Google Maps: https://www.google.com/maps/search/?api=1&query=${v.latitude},${v.longitude}`,
        )
        .join('\n');

      const screeningsContext = screenings
        .map((s) => {
          const venue = venueMap.get(s.venue_id);
          const priceLabel = s.price_pyg === 0 ? 'Entrada gratuita' : `Gs. ${s.price_pyg.toLocaleString('es-PY')}`;
          return `- "${s.title}" | Género: ${s.genre} | Horario: ${s.showtime} (${s.screening_date}) | Sala: ${venue?.name ?? s.venue_id} | Precio: ${priceLabel} | Formato: ${s.format} | Idioma: ${s.language} | Sinopsis: ${s.synopsis}`;
        })
        .join('\n');

      const conversationHistory = (history as unknown[])
        .slice(-8)
        .filter(
          (item: unknown): item is { role: string; text: string } =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as { text?: unknown }).text === 'string',
        )
        .map((item: { role: string; text: string }) => `${item.role === 'user' ? 'Usuario' : 'Asistente'}: ${item.text}`)
        .join('\n');

      const systemInstruction = `Eres CineRadar AI, el asistente cultural y cinematográfico oficial de una red de cines y salas culturales en Asunción, Paraguay.
Responde siempre en español claro, preciso, amable y directo.
Reglas estrictas:
1. Basa tus respuestas sobre salas, horarios, precios y funciones locales EXCLUSIVAMENTE en los datos reales del catálogo local provistos abajo. Si no existe una función para un género o horario solicitado, indícalo con honestidad.
2. Distingue explícitamente entre "Funciones locales registradas en CineRadar" y "Cartelera externa internacional".
3. Cuando te pregunten por ubicaciones o cómo llegar, menciona la dirección, contacto y el enlace directo a Google Maps si aporta valor.
4. No inventes precios, horarios ni estrenos que no figuren en los datos. Si la pregunta es abierta sobre cine o recomendaciones, responde usando tu conocimiento cinematográfico conectado con los títulos disponibles.

=== SALAS Y CINES REGISTRADOS (${venues.length}) ===
${venuesContext}

=== FUNCIONES LOCALES REGISTRADAS (${screenings.length}) ===
${screeningsContext}

=== CARTELERA EXTERNA INTERNACIONAL EN VIVO ===
${externalMoviesSummary}`;

      const fullPrompt = conversationHistory
        ? `Historial reciente:\n${conversationHistory}\n\nNueva consulta del usuario:\n${message}`
        : message;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
      let responseText: string | undefined;
      let lastError: unknown;

      outer: for (const modelName of modelsToTry) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents: fullPrompt,
              config: {
                systemInstruction,
              },
            });
            responseText = response.text?.trim();
            break outer;
          } catch (err) {
            lastError = err;
            const msg = err instanceof Error ? err.message : '';
            const isTransient =
              msg.includes('503') || msg.includes('429') || msg.includes('UNAVAILABLE');
            if (!isTransient) {
              throw err;
            }
            await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
          }
        }
      }
      if (!responseText && lastError) {
        throw lastError;
      }

      const replyText = responseText;
      if (!replyText) {
        res.status(502).json({
          error: 'El asistente no devolvió contenido. Intenta reformular tu consulta.',
        });
        return;
      }

      res.json({ reply: replyText });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error desconocido con Gemini API';
      res.status(502).json({
        error: `No se pudo generar la respuesta del asistente Gemini: ${msg}`,
      });
    }
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CineRadar AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CineRadar AI server:', err);
  process.exit(1);
});
