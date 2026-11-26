import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import {
  Download,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Route,
} from 'lucide-react';
import type { Screening, Venue } from '../types.ts';

interface CinemaMapProps {
  venues: Venue[];
  screenings: Screening[];
  selectedVenueId: string | null;
  onSelectVenue: (venueId: string) => void;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildGoogleMapsPlaceUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}

function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

function buildGoogleMapsMultiStopUrl(venues: Venue[]): string {
  if (venues.length === 0) return 'https://www.google.com/maps';
  if (venues.length === 1) {
    return buildGoogleMapsPlaceUrl(venues[0].latitude, venues[0].longitude);
  }
  const origin = `${venues[0].latitude},${venues[0].longitude}`;
  const destination = `${venues[venues.length - 1].latitude},${venues[venues.length - 1].longitude}`;
  const waypoints = venues
    .slice(1, 9)
    .slice(0, -1)
    .map((v) => `${v.latitude},${v.longitude}`)
    .join('|');
  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
  });
  if (waypoints) {
    params.set('waypoints', waypoints);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function CinemaMap({
  venues,
  screenings,
  selectedVenueId,
  onSelectVenue,
}: CinemaMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const selectedVenue = useMemo(
    () => venues.find((v) => v.id === selectedVenueId) ?? venues[0] ?? null,
    [venues, selectedVenueId],
  );

  const venueScreeningsMap = useMemo(() => {
    const map = new Map<string, Screening[]>();
    for (const scr of screenings) {
      const list = map.get(scr.venue_id) ?? [];
      list.push(scr);
      map.set(scr.venue_id, list);
    }
    return map;
  }, [screenings]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-25.2885, -57.595],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> colaboradores',
      maxZoom: 19,
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    venues.forEach((venue, index) => {
      const isSelected = selectedVenue?.id === venue.id;
      const count = venueScreeningsMap.get(venue.id)?.length ?? 0;

      const icon = L.divIcon({
        className: 'cineradar-marker',
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -32],
        html: `<div style="
          width:34px;height:34px;border-radius:9999px;
          background:${isSelected ? '#9A3412' : '#171614'};
          color:#FAF8F4;
          border:2.5px solid #FAF8F4;
          box-shadow:0 4px 12px rgba(0,0,0,0.28);
          display:flex;align-items:center;justify-content:center;
          font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;
        ">${index + 1}</div>`,
      });

      const marker = L.marker([venue.latitude, venue.longitude], { icon }).addTo(map);

      // Build popup safely via DOM nodes
      const popupRoot = document.createElement('div');
      popupRoot.style.minWidth = '230px';
      popupRoot.style.padding = '2px';

      const typeEl = document.createElement('p');
      typeEl.textContent = `${venue.venue_type} · ${count} ${count === 1 ? 'función' : 'funciones'}`;
      typeEl.style.fontSize = '11px';
      typeEl.style.color = '#78716C';
      typeEl.style.margin = '0 0 4px 0';
      popupRoot.appendChild(typeEl);

      const titleEl = document.createElement('h4');
      titleEl.textContent = venue.name;
      titleEl.style.fontSize = '14px';
      titleEl.style.fontWeight = '700';
      titleEl.style.color = '#171614';
      titleEl.style.margin = '0 0 6px 0';
      popupRoot.appendChild(titleEl);

      const addrEl = document.createElement('p');
      addrEl.textContent = `${venue.address} (${venue.neighborhood})`;
      addrEl.style.fontSize = '12px';
      addrEl.style.color = '#44403C';
      addrEl.style.margin = '0 0 4px 0';
      popupRoot.appendChild(addrEl);

      const contactEl = document.createElement('p');
      contactEl.textContent = venue.contact;
      contactEl.style.fontSize = '11px';
      contactEl.style.color = '#57534E';
      contactEl.style.margin = '0 0 10px 0';
      popupRoot.appendChild(contactEl);

      const linksRow = document.createElement('div');
      linksRow.style.display = 'flex';
      linksRow.style.gap = '6px';
      linksRow.style.flexWrap = 'wrap';

      const gmapsLink = document.createElement('a');
      gmapsLink.href = buildGoogleMapsPlaceUrl(venue.latitude, venue.longitude);
      gmapsLink.target = '_blank';
      gmapsLink.rel = 'noopener noreferrer';
      gmapsLink.textContent = 'Ver en Google Maps';
      gmapsLink.style.fontSize = '11px';
      gmapsLink.style.fontWeight = '600';
      gmapsLink.style.color = '#9A3412';
      gmapsLink.style.textDecoration = 'underline';
      linksRow.appendChild(gmapsLink);

      const dirLink = document.createElement('a');
      dirLink.href = buildGoogleMapsDirectionsUrl(venue.latitude, venue.longitude);
      dirLink.target = '_blank';
      dirLink.rel = 'noopener noreferrer';
      dirLink.textContent = 'Cómo llegar';
      dirLink.style.fontSize = '11px';
      dirLink.style.fontWeight = '600';
      dirLink.style.color = '#171614';
      dirLink.style.textDecoration = 'underline';
      linksRow.appendChild(dirLink);

      popupRoot.appendChild(linksRow);
      marker.bindPopup(popupRoot);

      marker.on('click', () => {
        onSelectVenue(venue.id);
      });

      markersRef.current.set(venue.id, marker);
    });
  }, [venues, selectedVenue, venueScreeningsMap, onSelectVenue]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedVenue) return;

    map.flyTo([selectedVenue.latitude, selectedVenue.longitude], 14, {
      duration: 0.45,
    });
    const marker = markersRef.current.get(selectedVenue.id);
    if (marker) {
      marker.openPopup();
    }
  }, [selectedVenue]);

  function handleExportKml() {
    const placemarks = venues
      .map(
        (v) => `    <Placemark>
      <name>${escapeXml(v.name)}</name>
      <description>${escapeXml(`${v.venue_type} | ${v.address} (${v.neighborhood}) | Contacto: ${v.contact}`)}</description>
      <Point>
        <coordinates>${v.longitude},${v.latitude},0</coordinates>
      </Point>
    </Placemark>`,
      )
      .join('\n');

    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>CineRadar AI - Cines y Salas Culturales</name>
    <description>Ubicaciones exportadas desde CineRadar AI para importar en Google My Maps o Google Earth.</description>
${placemarks}
  </Document>
</kml>`;

    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cineradar-ubicaciones-google-maps.kml';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const selectedScreenings = selectedVenue
    ? venueScreeningsMap.get(selectedVenue.id) ?? []
    : [];

  return (
    <section id="mapa" className="py-16 border-t border-[#E6E2DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider uppercase text-[#9A3412] mb-2">
              Mapa interactivo OpenStreetMap · Integración Google Maps
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] tracking-tight">
              Ubicaciones de cines y salas culturales
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#57534E] leading-relaxed">
              Explora los {venues.length} establecimientos registrados en el mapa OpenStreetMap, selecciona cualquier marcador para ver su ficha y envía la ubicación o ruta completa directamente a Google Maps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportKml}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#171614] bg-white border border-[#D6D0C4] rounded-lg hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#9A3412]" />
              <span>Exportar KML para Google Maps</span>
            </button>
            <a
              href={buildGoogleMapsMultiStopUrl(venues)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FAF8F4] bg-[#171614] rounded-lg hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0"
            >
              <Route className="w-4 h-4" />
              <span>Abrir circuito en Google Maps</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Directory + Selected Detail */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="bg-white border border-[#E6E2DA] rounded-xl divide-y divide-[#EFECE6] max-h-[340px] overflow-y-auto">
              {venues.map((venue, index) => {
                const isActive = selectedVenue?.id === venue.id;
                const count = venueScreeningsMap.get(venue.id)?.length ?? 0;
                return (
                  <button
                    key={venue.id}
                    type="button"
                    onClick={() => onSelectVenue(venue.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 cursor-pointer ${
                      isActive ? 'bg-[#F5EFEA]' : 'hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <span
                      className={`font-mono-tabular text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isActive
                          ? 'bg-[#9A3412] text-[#FAF8F4]'
                          : 'bg-[#EBE6DF] text-[#44403C]'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#171614] truncate">
                          {venue.name}
                        </p>
                        <span className="font-mono-tabular text-xs text-[#57534E] shrink-0">
                          {count} {count === 1 ? 'función' : 'funciones'}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] mt-0.5 truncate">
                        {venue.venue_type} · {venue.address}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedVenue && (
              <div className="bg-white border border-[#E6E2DA] rounded-xl p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1.5">
                    <span>{selectedVenue.venue_type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedVenue.neighborhood}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{selectedVenue.capacity} butacas</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#171614]">
                    {selectedVenue.name}
                  </h3>

                  <dl className="mt-4 space-y-2 text-sm text-[#44403C]">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
                      <span>{selectedVenue.address}</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Phone className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
                      <span>{selectedVenue.contact}</span>
                    </div>
                    <div className="flex items-center gap-2.5 font-mono-tabular text-xs text-[#57534E]">
                      <Navigation className="w-4 h-4 text-[#78716C] shrink-0" />
                      <span>
                        Lat {selectedVenue.latitude.toFixed(4)} · Lng{' '}
                        {selectedVenue.longitude.toFixed(4)}
                      </span>
                    </div>
                  </dl>

                  {selectedScreenings.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#EFECE6]">
                      <p className="text-xs font-semibold text-[#57534E] mb-2">
                        Funciones en esta sala:
                      </p>
                      <ul className="space-y-1.5">
                        {selectedScreenings.map((scr) => (
                          <li
                            key={scr.id}
                            className="flex items-center justify-between text-xs text-[#171614]"
                          >
                            <span className="truncate pr-2">
                              {scr.title} · <span className="text-[#78716C]">{scr.genre}</span>
                            </span>
                            <span className="font-mono-tabular font-medium shrink-0">
                              {scr.showtime}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-[#EFECE6] flex flex-wrap gap-2.5">
                  <a
                    href={buildGoogleMapsPlaceUrl(
                      selectedVenue.latitude,
                      selectedVenue.longitude,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ver en Google Maps</span>
                  </a>
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      selectedVenue.latitude,
                      selectedVenue.longitude,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#171614] bg-[#F5F2EB] border border-[#D6D0C4] rounded-lg hover:bg-[#EBE6DF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Cómo llegar en Google Maps</span>
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Right: Interactive OpenStreetMap Canvas */}
          <div className="lg:col-span-7 min-h-[420px] lg:min-h-[560px] bg-white border border-[#E6E2DA] rounded-xl overflow-hidden relative">
            <div ref={mapContainerRef} className="w-full h-full min-h-[420px] lg:min-h-[560px]" />
          </div>
        </div>
      </div>
    </section>
  );
}
