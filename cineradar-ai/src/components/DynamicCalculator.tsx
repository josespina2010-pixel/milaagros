import { useEffect, useMemo, useState } from 'react';
import { Calculator, ExternalLink, LocateFixed, Navigation } from 'lucide-react';
import type { Screening, Venue } from '../types.ts';

interface DynamicCalculatorProps {
  screenings: Screening[];
  venues: Venue[];
}

interface OriginPreset {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

const ORIGIN_PRESETS: OriginPreset[] = [
  {
    id: 'colegio',
    label: 'Colegio Nacional Asunción Escalada',
    lat: -25.2869,
    lng: -57.6258,
  },
  {
    id: 'centro',
    label: 'Panteón / Centro de Asunción',
    lat: -25.2822,
    lng: -57.6351,
  },
  {
    id: 'villamorra',
    label: 'Shopping Mariscal / Villa Morra',
    lat: -25.2941,
    lng: -57.5812,
  },
  {
    id: 'santateresa',
    label: 'Eje Corporativo Santa Teresa',
    lat: -25.2845,
    lng: -57.5612,
  },
  {
    id: 'sanlorenzo',
    label: 'Campus UNA / San Lorenzo',
    lat: -25.3372,
    lng: -57.5214,
  },
];

const COMBO_OPTIONS = [
  { id: 'none', label: 'Sin confitería', pricePyg: 0 },
  { id: 'cafe', label: 'Combo Cultural (Café + Chipa)', pricePyg: 22000 },
  { id: 'pop', label: 'Combo Clásico (Pororó + Gaseosa)', pricePyg: 38000 },
];

const PYG_PER_USD = 7850;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function DynamicCalculator({ screenings, venues }: DynamicCalculatorProps) {
  const [selectedScreeningId, setSelectedScreeningId] = useState<string>(
    screenings[0]?.id ?? '',
  );
  const [generalQty, setGeneralQty] = useState(1);
  const [studentQty, setStudentQty] = useState(1);
  const [isPromoDay, setIsPromoDay] = useState(false);
  const [comboId, setComboId] = useState('none');
  const [originId, setOriginId] = useState('colegio');
  const [gpsOrigin, setGpsOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    if (!screenings.some((s) => s.id === selectedScreeningId)) {
      setSelectedScreeningId(screenings[0]?.id ?? '');
    }
  }, [screenings, selectedScreeningId]);

  const selectedScreening = useMemo(
    () => screenings.find((s) => s.id === selectedScreeningId) ?? screenings[0] ?? null,
    [screenings, selectedScreeningId],
  );

  const selectedVenue = useMemo(
    () =>
      selectedScreening
        ? venues.find((v) => v.id === selectedScreening.venue_id) ?? null
        : null,
    [venues, selectedScreening],
  );

  const activeOrigin = useMemo(() => {
    if (originId === 'gps' && gpsOrigin) {
      return { label: 'Mi ubicación GPS actual', lat: gpsOrigin.lat, lng: gpsOrigin.lng };
    }
    return ORIGIN_PRESETS.find((o) => o.id === originId) ?? ORIGIN_PRESETS[0];
  }, [originId, gpsOrigin]);

  const calculations = useMemo(() => {
    if (!selectedScreening) {
      return null;
    }

    const basePrice = selectedScreening.price_pyg;
    const totalPeople = Math.max(0, generalQty) + Math.max(0, studentQty);
    const regularSubtotal = totalPeople * basePrice;

    // 30% student/cultural discount on student tickets; if Miércoles 2x1, every 2nd ticket is free
    let ticketsTotal = 0;
    if (isPromoDay && totalPeople >= 2) {
      const paidGeneral = Math.ceil(generalQty / 2);
      const paidStudent = Math.ceil(studentQty / 2);
      ticketsTotal =
        paidGeneral * basePrice + paidStudent * Math.round(basePrice * 0.7);
    } else {
      ticketsTotal =
        generalQty * basePrice + studentQty * Math.round(basePrice * 0.7);
    }

    const combo = COMBO_OPTIONS.find((c) => c.id === comboId) ?? COMBO_OPTIONS[0];
    const comboTotal = combo.pricePyg * totalPeople;
    const finalPyg = ticketsTotal + comboTotal;
    const savingsPyg = Math.max(0, regularSubtotal - ticketsTotal);
    const perPersonPyg = totalPeople > 0 ? Math.round(finalPyg / totalPeople) : 0;
    const approxUsd = finalPyg / PYG_PER_USD;

    const distanceKm = selectedVenue
      ? haversineKm(
          activeOrigin.lat,
          activeOrigin.lng,
          selectedVenue.latitude,
          selectedVenue.longitude,
        )
      : 0;
    const estimatedDriveMin = Math.max(4, Math.round((distanceKm / 26) * 60));

    return {
      basePrice,
      totalPeople,
      ticketsTotal,
      comboTotal,
      finalPyg,
      savingsPyg,
      perPersonPyg,
      approxUsd,
      distanceKm,
      estimatedDriveMin,
    };
  }, [selectedScreening, selectedVenue, generalQty, studentQty, isPromoDay, comboId, activeOrigin]);

  function handleRequestGps() {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Tu navegador no soporta geolocalización.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setOriginId('gps');
      },
      () => {
        setGpsError('No se pudo obtener la ubicación GPS. Usa un punto de referencia.');
      },
    );
  }

  return (
    <section id="calculadora" className="py-16 border-t border-[#E6E2DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-medium tracking-wider uppercase text-[#9A3412] mb-2">
            Módulo adicional de cálculo dinámico
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] tracking-tight">
            Calculadora de salida cultural y distancia
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#57534E] leading-relaxed">
            Calcula el presupuesto real en Guaraníes (PYG) y USD según la función seleccionada del catálogo, aplica descuentos estudiantiles o de miércoles 2x1 y estima la distancia exacta hasta la sala.
          </p>
        </div>

        {!selectedScreening || !calculations ? (
          <div className="bg-white border border-[#E6E2DA] rounded-xl p-8 text-center text-sm text-[#57534E]">
            Registra al menos una función en el catálogo para calcular presupuestos y rutas.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Inputs column */}
            <div className="lg:col-span-7 bg-white border border-[#E6E2DA] rounded-xl p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                  1. Función del catálogo real
                </label>
                <select
                  value={selectedScreening.id}
                  onChange={(e) => setSelectedScreeningId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
                >
                  {screenings.map((scr) => {
                    const v = venues.find((item) => item.id === scr.venue_id);
                    const priceText =
                      scr.price_pyg === 0
                        ? 'Gratuita'
                        : `Gs. ${scr.price_pyg.toLocaleString('es-PY')}`;
                    return (
                      <option key={scr.id} value={scr.id}>
                        {scr.title} · {scr.showtime} · {v?.name ?? 'Sala'} ({priceText})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                    2. Entradas generales
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={generalQty}
                    onChange={(e) => setGeneralQty(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                    3. Entradas estudiante / cultural (-30%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={studentQty}
                    onChange={(e) => setStudentQty(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                    4. Confitería por persona
                  </label>
                  <select
                    value={comboId}
                    onChange={(e) => setComboId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg"
                  >
                    {COMBO_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                        {c.pricePyg > 0 ? ` (+Gs. ${c.pricePyg.toLocaleString('es-PY')})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 w-full px-3.5 py-2.5 bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isPromoDay}
                      onChange={(e) => setIsPromoDay(e.target.checked)}
                      className="w-4 h-4 accent-[#9A3412]"
                    />
                    <span className="text-sm text-[#171614] font-medium">
                      Aplicar Miércoles 2x1
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                  5. Punto de partida para cálculo de distancia
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={originId}
                    onChange={(e) => setOriginId(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg"
                  >
                    {ORIGIN_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                    {gpsOrigin && <option value="gps">Mi ubicación GPS actual</option>}
                  </select>
                  <button
                    type="button"
                    onClick={handleRequestGps}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#171614] bg-[#F5F2EB] border border-[#D6D0C4] rounded-lg hover:bg-[#EBE6DF] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5 text-[#9A3412]" />
                    <span>Usar GPS</span>
                  </button>
                </div>
                {gpsError && (
                  <p className="mt-1.5 text-xs text-[#DC2626]">{gpsError}</p>
                )}
              </div>
            </div>

            {/* Live results column */}
            <div className="lg:col-span-5 bg-[#171614] text-[#FAF8F4] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
                  <span className="text-xs tracking-wider uppercase text-[#D6CEBE]">
                    Resumen dinámico
                  </span>
                  <Calculator className="w-4 h-4 text-[#D6CEBE]" />
                </div>

                <div className="mt-5">
                  <p className="text-xs text-[#D6CEBE]">Total estimado de la salida</p>
                  <p className="font-mono-tabular text-3xl sm:text-4xl font-semibold text-white mt-1">
                    {calculations.finalPyg === 0
                      ? 'Entrada gratuita'
                      : `Gs. ${calculations.finalPyg.toLocaleString('es-PY')}`}
                  </p>
                  <p className="font-mono-tabular text-xs text-[#D6CEBE] mt-1">
                    Equivalente aprox.: USD {calculations.approxUsd.toFixed(2)} ·{' '}
                    {calculations.totalPeople}{' '}
                    {calculations.totalPeople === 1 ? 'persona' : 'personas'}
                  </p>
                </div>

                <dl className="mt-6 space-y-2.5 text-sm border-t border-white/10 pt-4">
                  <div className="flex justify-between">
                    <dt className="text-[#D6CEBE]">Entradas ({calculations.totalPeople})</dt>
                    <dd className="font-mono-tabular">
                      Gs. {calculations.ticketsTotal.toLocaleString('es-PY')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#D6CEBE]">Confitería</dt>
                    <dd className="font-mono-tabular">
                      Gs. {calculations.comboTotal.toLocaleString('es-PY')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#D6CEBE]">Ahorro por descuentos</dt>
                    <dd className="font-mono-tabular text-emerald-300">
                      - Gs. {calculations.savingsPyg.toLocaleString('es-PY')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#D6CEBE]">Costo promedio / persona</dt>
                    <dd className="font-mono-tabular">
                      Gs. {calculations.perPersonPyg.toLocaleString('es-PY')}
                    </dd>
                  </div>
                </dl>

                {selectedVenue && (
                  <div className="mt-5 pt-4 border-t border-white/10">
                    <p className="text-xs text-[#D6CEBE]">
                      Distancia geodésica desde {activeOrigin.label}:
                    </p>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="font-mono-tabular text-xl font-semibold text-white">
                        {calculations.distanceKm.toFixed(2)} km
                      </span>
                      <span className="text-xs text-[#D6CEBE]">
                        (~{calculations.estimatedDriveMin} min en vehículo)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {selectedVenue && (
                <div className="mt-6 pt-4 border-t border-white/10">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                      `${activeOrigin.lat},${activeOrigin.lng}`,
                    )}&destination=${encodeURIComponent(
                      `${selectedVenue.latitude},${selectedVenue.longitude}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#171614] bg-[#FAF8F4] rounded-lg hover:bg-[#EBE6DF] transition-colors"
                  >
                    <Navigation className="w-4 h-4 text-[#9A3412]" />
                    <span>Ver ruta en Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
