# CineRadar AI

Sistema web dinámico sobre cines, salas culturales y funciones cinematográficas desarrollado para el proyecto **CineRadar AI**.

## Funcionalidades principales

1. **Catálogo administrable (CRUD completo)**: Altas, bajas, modificaciones, consultas y filtrado en tiempo real por género, horario, sala y búsqueda textual.
2. **Persistencia en Supabase y control de escritura**: Almacenamiento en PostgreSQL (Supabase) con `venues` (incluyendo nombre, dirección, contacto, latitud y longitud) y `screenings`. Todas las mutaciones requieren autenticación de administrador verificada en el servidor mediante `Authorization: Bearer`.
3. **Mapa interactivo OpenStreetMap + integración con Google Maps**: Visualización con Leaflet/OpenStreetMap (6 ubicaciones iniciales en Asunción), popups informativos y botones directos para abrir cada punto en Google Maps, trazar rutas o exportar el conjunto en formato `.kml` para Google My Maps.
4. **Asistente Inteligente Gemini AI**: Chat conectado al servidor con `@google/genai` (`gemini-4-hydrogen`) que consulta en vivo la base de datos local y la cartelera externa autorizada.
5. **Desafío adicional — Cartelera externa autorizada**: Consulta en vivo a TMDB API (si se configura `TMDB_API_KEY`) o al catálogo oficial público de Apple Cinema Feed en español, distinguiendo claramente los datos externos de las funciones locales, con indicador de carga y manejo de errores.
6. **Módulo adicional de cálculo dinámico**: Calculadora de presupuesto cultural y distancia geodésica (`Haversine`) en Guaraníes (PYG) y USD vinculada a las funciones y coordenadas reales del catálogo.

## Configuración de Supabase

1. Crear un proyecto en [Supabase](https://supabase.com).
2. Abrir **SQL Editor** y ejecutar el contenido completo de `supabase/schema.sql`.
3. Copiar desde **Project Settings → API**:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (clave privada, solo para el servidor).

## Publicación en GitHub y Render

1. Subir este repositorio a GitHub:
   ```bash
   git init
   git add .
   git commit -m "CineRadar AI: sistema completo"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/cineradar-ai.git
   git push -u origin main
   ```
2. En [Render](https://render.com), elegir **New + → Web Service** (o **Blueprint** usando `render.yaml`) y conectar el repositorio de GitHub.
3. Configurar las variables de entorno en Render:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSCODE` (clave de administrador para habilitar altas/bajas/ediciones)
   - `TMDB_API_KEY` (opcional; si no se define, usa el feed oficial de Apple Cinema Catalog)
4. Comando de compilación: `npm install && npm run build`
5. Comando de inicio: `npm start`
