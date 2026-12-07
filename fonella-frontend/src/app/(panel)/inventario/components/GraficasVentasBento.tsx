'use client';

import React, { useMemo, useState } from 'react';
import ContadorAnimado from '@/components/ui/ContadorAnimado';
import {
  BarChart3,
  CreditCard,
  DollarSign,
  Package,
  PieChart,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { VentaHistorial } from '@/services/api';

interface Props {
  ventas: VentaHistorial[];
  esFonoaudiologa: boolean;
}

const PALETA_DONA = [
  '#0AA896',
  '#5A96C8',
  '#DF9B78',
  '#6366F1',
  '#10B981',
  '#F59E0B',
];

function nombreCorto(nombre: string): string {
  if (!nombre) return 'Juguete';
  const limpio = nombre.split('(')[0].trim();
  const palabras = limpio.split(/\s+/);
  if (palabras.length <= 2) return limpio;
  if (['de', 'en', 'para', 'con', 'del', 'la', 'el'].includes(palabras[1].toLowerCase())) {
    return palabras.slice(0, 3).join(' ');
  }
  return palabras.slice(0, 2).join(' ');
}

function construirCurvaSuave(puntos: { x: number; y: number }[]): string {
  if (puntos.length === 0) return '';
  if (puntos.length === 1) return `M ${puntos[0].x} ${puntos[0].y}`;
  let d = `M ${puntos[0].x} ${puntos[0].y}`;
  for (let i = 0; i < puntos.length - 1; i++) {
    const p0 = puntos[i];
    const p1 = puntos[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function MiniAnillo({
  porcentaje,
  color,
  fondo = '#E2E8F0',
}: {
  porcentaje: number;
  color: string;
  fondo?: string;
}) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, porcentaje));
  const offset = c - (pct / 100) * c;

  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
      <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90">
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={fondo}
          strokeWidth="6"
          className="opacity-60"
        />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <span className="absolute text-[10px] font-black text-[#094A57]">
        {Math.round(pct)}%
      </span>
    </div>
  );
}

export default function GraficasVentasBento({ ventas, esFonoaudiologa }: Props) {
  const [periodo, setPeriodo] = useState<'DIA' | 'SEMANA' | 'MES'>('DIA');
  const [modoDona, setModoDona] = useState<'PRODUCTO' | 'AREA'>('PRODUCTO');
  const [puntoHover, setPuntoHover] = useState<number | null>(null);

  const resumen = useMemo(() => {
    const totalIngresos = ventas.reduce((acc, v) => acc + Number(v.totalVenta || 0), 0);
    const totalGanancia = ventas.reduce((acc, v) => acc + Number(v.gananciaNeta || 0), 0);
    const totalUnidades = ventas.reduce((acc, v) => acc + Number(v.cantidad || 0), 0);
    const transacciones = ventas.length;
    const ticketPromedio = transacciones > 0 ? Math.round(totalIngresos / transacciones) : 0;
    const margenPorcentual =
      totalIngresos > 0 ? Number(((totalGanancia / totalIngresos) * 100).toFixed(1)) : 0;

    // Serie cronológica según período (DIA | SEMANA | MES)
    const mapaPeriodo = new Map<
      string,
      { clave: string; etiqueta: string; ingresos: number; ganancia: number; unidades: number }
    >();

    const ordenadas = [...ventas].sort(
      (a, b) => new Date(a.fechaVenta).getTime() - new Date(b.fechaVenta).getTime(),
    );

    ordenadas.forEach((v) => {
      const f = new Date(v.fechaVenta);
      let clave = '';
      let etiqueta = '';

      if (periodo === 'DIA') {
        clave = f.toISOString().slice(0, 10);
        etiqueta = f.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
      } else if (periodo === 'SEMANA') {
        const inicio = new Date(f);
        const dia = inicio.getDay();
        const diff = inicio.getDate() - dia + (dia === 0 ? -6 : 1);
        inicio.setDate(diff);
        clave = inicio.toISOString().slice(0, 10);
        etiqueta = `Sem ${inicio.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}`;
      } else {
        clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
        etiqueta = f.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' });
      }

      const prev = mapaPeriodo.get(clave) || {
        clave,
        etiqueta,
        ingresos: 0,
        ganancia: 0,
        unidades: 0,
      };
      prev.ingresos += Number(v.totalVenta || 0);
      prev.ganancia += Number(v.gananciaNeta || 0);
      prev.unidades += Number(v.cantidad || 0);
      mapaPeriodo.set(clave, prev);
    });

    const serie = Array.from(mapaPeriodo.values()).sort((a, b) =>
      a.clave.localeCompare(b.clave),
    );
    const maxSerie =
      serie.length > 0 ? Math.max(...serie.map((s) => s.ingresos), 1) : 1;

    // Agrupación por producto y por área
    const mapaProductos = new Map<
      string,
      {
        id: string;
        nombre: string;
        sku: string;
        area: string;
        total: number;
        ganancia: number;
        unidades: number;
      }
    >();
    const mapaAreas = new Map<string, { nombre: string; total: number; unidades: number }>();

    ventas.forEach((v) => {
      const id = v.jugueteId;
      const prevP = mapaProductos.get(id) || {
        id,
        nombre: v.juguete?.nombre || 'Juguete',
        sku: v.juguete?.codigoSku || '',
        area: v.juguete?.areaEstimulacion || 'General',
        total: 0,
        ganancia: 0,
        unidades: 0,
      };
      prevP.total += Number(v.totalVenta || 0);
      prevP.ganancia += Number(v.gananciaNeta || 0);
      prevP.unidades += Number(v.cantidad || 0);
      mapaProductos.set(id, prevP);

      const areaKey = v.juguete?.areaEstimulacion || 'General';
      const prevA = mapaAreas.get(areaKey) || { nombre: areaKey, total: 0, unidades: 0 };
      prevA.total += Number(v.totalVenta || 0);
      prevA.unidades += Number(v.cantidad || 0);
      mapaAreas.set(areaKey, prevA);
    });

    const productos = Array.from(mapaProductos.values()).sort((a, b) => b.total - a.total);
    const areas = Array.from(mapaAreas.values()).sort((a, b) => b.total - a.total);
    const maxProducto = productos.length > 0 ? Math.max(...productos.map((p) => p.total), 1) : 1;

    // Métodos de pago
    const porMetodo = {
      EFECTIVO: { total: 0, unidades: 0 },
      TRANSFERENCIA: { total: 0, unidades: 0 },
      TARJETA: { total: 0, unidades: 0 },
    };
    ventas.forEach((v) => {
      const m = v.metodoPago as keyof typeof porMetodo;
      if (porMetodo[m]) {
        porMetodo[m].total += Number(v.totalVenta || 0);
        porMetodo[m].unidades += Number(v.cantidad || 0);
      }
    });

    return {
      totalIngresos,
      totalGanancia,
      totalUnidades,
      transacciones,
      ticketPromedio,
      margenPorcentual,
      serie,
      maxSerie,
      productos,
      areas,
      maxProducto,
      porMetodo,
    };
  }, [ventas, periodo]);

  // Geometría SVG para gráfica de área suavizada
  const W = 560;
  const H = 220;
  const padL = 62;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const puntosIngresos = resumen.serie.map((s, idx) => {
    const x =
      resumen.serie.length === 1
        ? padL + plotW / 2
        : padL + (idx / (resumen.serie.length - 1)) * plotW;
    const y = padT + plotH - (s.ingresos / resumen.maxSerie) * plotH;
    return { x, y, ...s };
  });

  const puntosGanancia = resumen.serie.map((s, idx) => {
    const x =
      resumen.serie.length === 1
        ? padL + plotW / 2
        : padL + (idx / (resumen.serie.length - 1)) * plotW;
    const y = padT + plotH - (s.ganancia / resumen.maxSerie) * plotH;
    return { x, y, ...s };
  });

  const pathIngresos = construirCurvaSuave(puntosIngresos);
  const pathAreaIngresos =
    puntosIngresos.length >= 2
      ? `${pathIngresos} L ${puntosIngresos[puntosIngresos.length - 1].x} ${padT + plotH} L ${puntosIngresos[0].x} ${padT + plotH} Z`
      : '';
  const pathGanancia = construirCurvaSuave(puntosGanancia);

  // Datos de la dona
  const itemsDona = (modoDona === 'PRODUCTO' ? resumen.productos : resumen.areas).map(
    (item, idx) => ({
      nombre: modoDona === 'PRODUCTO' ? nombreCorto(item.nombre) : item.nombre,
      total: item.total,
      unidades: item.unidades,
      porcentaje:
        resumen.totalIngresos > 0 ? (item.total / resumen.totalIngresos) * 100 : 0,
      color: PALETA_DONA[idx % PALETA_DONA.length],
    }),
  );

  // Geometría SVG de la Dona
  const rDona = 58;
  const circDona = 2 * Math.PI * rDona;
  let acumuladoPct = 0;

  return (
    <div className="space-y-5 gi-tab">
      {/* 1. FILA SUPERIOR: 4 KPIs ENRIQUECIDOS (Estilo PharmaLy + Framer) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Ingresos + Sparkline */}
        <div className="tarjeta-viva bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/20 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.12)] flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Total Ingresos
              </div>
              <div className="mt-1 text-xl font-black text-[#094A57] font-mono">
                <ContadorAnimado valor={resumen.totalIngresos} formato={(n) => `$${Math.round(n).toLocaleString('es-CO')}`} />
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10.5px] font-bold text-emerald-700">
              {resumen.transacciones} venta(s) registrada(s)
            </span>
            {puntosIngresos.length >= 2 && (
              <svg viewBox="0 0 64 20" className="w-14 h-5 overflow-visible">
                <polyline
                  fill="none"
                  stroke="#0AA896"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={resumen.serie
                    .map((s, i) => {
                      const sx = (i / (resumen.serie.length - 1)) * 60 + 2;
                      const sy = 18 - (s.ingresos / resumen.maxSerie) * 14;
                      return `${sx},${sy}`;
                    })
                    .join(' ')}
                />
              </svg>
            )}
          </div>
        </div>

        {/* Margen Neto / Transacciones */}
        {esFonoaudiologa ? (
          <div className="tarjeta-viva bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/20 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.12)] flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Margen Neto
                </div>
                <div className="mt-1 text-xl font-black text-[#0AA896] font-mono">
                  +<ContadorAnimado valor={resumen.totalGanancia} formato={(n) => `$${Math.round(n).toLocaleString('es-CO')}`} />
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-[#0AA896] shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-[10.5px] font-bold text-teal-700 pt-1">
              {resumen.margenPorcentual}% de utilidad sobre ventas
            </div>
          </div>
        ) : (
          <div className="tarjeta-viva bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/20 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.12)] flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Transacciones
                </div>
                <div className="mt-1 text-xl font-black text-purple-800 font-mono">
                  <ContadorAnimado valor={resumen.transacciones} />
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <div className="text-[10.5px] font-bold text-slate-500 pt-1">
              Operaciones cerradas en caja
            </div>
          </div>
        )}

        {/* Unidades Salidas */}
        <div className="tarjeta-viva bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/20 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.12)] flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Unidades Salidas
              </div>
              <div className="mt-1 text-xl font-black text-sky-700 font-mono">
                <ContadorAnimado valor={resumen.totalUnidades} /> un.
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 shrink-0">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-[10.5px] font-bold text-sky-700/80 pt-1">
            {resumen.productos.length} referencia(s) con movimiento
          </div>
        </div>

        {/* Ticket Promedio */}
        <div className="tarjeta-viva bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#136A7B]/20 shadow-[0_10px_24px_-6px_rgba(9,74,87,0.12)] flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Ticket Promedio
              </div>
              <div className="mt-1 text-xl font-black text-amber-700 font-mono">
                <ContadorAnimado valor={resumen.ticketPromedio} formato={(n) => `$${Math.round(n).toLocaleString('es-CO')}`} />
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-[10.5px] font-bold text-slate-500 pt-1">
            Valor medio por transacción
          </div>
        </div>
      </div>

      {/* 2. BLOQUE PRINCIPAL ASIMÉTRICO 8 / 4 (Estilo PharmaLy) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* IZQUIERDA (8 cols): Gráfica de Área / Línea Suavizada */}
        <div className="lg:col-span-8 bg-white/95 backdrop-blur-md p-5 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14)] flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div>
              <h3 className="text-sm font-black text-[#094A57]">
                Resumen de Ingresos {esFonoaudiologa ? 'y Ganancia' : ''}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium">
                Evolución cronológica comparativa ($ COP)
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'DIA', label: 'Día' },
                  { id: 'SEMANA', label: 'Semana' },
                  { id: 'MES', label: 'Mes' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriodo(p.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    periodo === p.id
                      ? 'bg-white text-[#094A57] shadow-xs'
                      : 'text-slate-500 hover:text-[#094A57]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {resumen.serie.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-400">
              Aún no hay ventas registradas para graficar.
            </div>
          ) : (
            <div className="w-full">
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-56 overflow-visible">
                <defs>
                  <linearGradient id="fonellaAreaIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0AA896" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#0AA896" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Líneas guía horizontales + Eje Y */}
                {[1, 0.66, 0.33, 0].map((ratio, idx) => {
                  const y = padT + plotH * (1 - ratio);
                  const val = Math.round(resumen.maxSerie * ratio);
                  return (
                    <g key={idx}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={W - padR}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-200"
                        strokeDasharray={ratio === 0 ? undefined : '4 4'}
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono font-semibold"
                      >
                        ${val.toLocaleString('es-CO')}
                      </text>
                    </g>
                  );
                })}

                {/* Relleno suave debajo de Ingresos */}
                {pathAreaIngresos && (
                  <path d={pathAreaIngresos} fill="url(#fonellaAreaIngresos)" className="gi-aparece" />
                )}

                {/* Curva de Ingresos */}
                {puntosIngresos.length >= 2 && (
                  <path
                    d={pathIngresos}
                    fill="none"
                    stroke="#0AA896"
                    strokeWidth="3"
                    strokeLinecap="round"
                    pathLength={1}
                    className="gi-trazo"
                  />
                )}

                {/* Curva de Ganancia Neta (Solo Fonoaudióloga) */}
                {esFonoaudiologa && puntosGanancia.length >= 2 && (
                  <path
                    d={pathGanancia}
                    fill="none"
                    stroke="#5A96C8"
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                  />
                )}

                {/* Puntos interactivos + Eje X */}
                {puntosIngresos.map((pt, idx) => {
                  const ptGan = puntosGanancia[idx];
                  const activo = puntoHover === idx;
                  return (
                    <g
                      key={pt.clave}
                      onMouseEnter={() => setPuntoHover(idx)}
                      onMouseLeave={() => setPuntoHover(null)}
                      className="cursor-pointer"
                    >
                      {activo && (
                        <line
                          x1={pt.x}
                          y1={padT}
                          x2={pt.x}
                          y2={padT + plotH}
                          stroke="#0AA896"
                          strokeOpacity="0.3"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={activo ? 6 : 4.5}
                        fill="#0AA896"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      {esFonoaudiologa && ptGan && (
                        <circle
                          cx={ptGan.x}
                          cy={ptGan.y}
                          r={activo ? 5 : 3.5}
                          fill="#5A96C8"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      )}
                      <text
                        x={pt.x}
                        y={H - 10}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-bold"
                      >
                        {pt.etiqueta}
                      </text>
                      {/* Etiqueta de monto encima del punto */}
                      <text
                        x={pt.x}
                        y={Math.max(12, pt.y - 10)}
                        textAnchor="middle"
                        className="fill-[#094A57] text-[10px] font-mono font-black"
                      >
                        ${pt.ingresos.toLocaleString('es-CO')}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Leyenda */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <span className="w-3 h-1.5 rounded-full bg-[#0AA896]" />
                    Ingresos Totales
                  </span>
                  {esFonoaudiologa && (
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <span className="w-3 h-1.5 rounded-full bg-[#5A96C8]" />
                      Ganancia Neta
                    </span>
                  )}
                </div>
                {puntoHover !== null && puntosIngresos[puntoHover] && (
                  <span className="font-mono font-bold text-[#094A57]">
                    {puntosIngresos[puntoHover].etiqueta}: $
                    {puntosIngresos[puntoHover].ingresos.toLocaleString('es-CO')} (
                    {puntosIngresos[puntoHover].unidades} un.)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* DERECHA (4 cols): Gráfica de Dona (Distribución) */}
        <div className="lg:col-span-4 bg-white/95 backdrop-blur-md p-5 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14)] flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-[#0AA896]" />
              <div>
                <h3 className="text-sm font-black text-[#094A57]">Distribución</h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Participación en ventas
                </p>
              </div>
            </div>
            <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setModoDona('PRODUCTO')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  modoDona === 'PRODUCTO'
                    ? 'bg-white text-[#094A57] shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Producto
              </button>
              <button
                type="button"
                onClick={() => setModoDona('AREA')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  modoDona === 'AREA'
                    ? 'bg-white text-[#094A57] shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Área
              </button>
            </div>
          </div>

          {itemsDona.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Sin datos para mostrar.
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg viewBox="0 0 150 150" className="w-40 h-40 -rotate-90">
                  {itemsDona.map((item) => {
                    const segLen = (item.porcentaje / 100) * circDona;
                    const dashOffset = -((acumuladoPct / 100) * circDona);
                    acumuladoPct += item.porcentaje;
                    return (
                      <circle
                        key={item.nombre}
                        cx="75"
                        cy="75"
                        r={rDona}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="18"
                        strokeDasharray={`${Math.max(0, segLen - 2)} ${circDona}`}
                        strokeDashoffset={dashOffset}
                        className="transition-all duration-700"
                      />
                    );
                  })}
                </svg>
                <div className="absolute text-center">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Total
                  </div>
                  <div className="text-sm font-black text-[#094A57] font-mono">
                    <ContadorAnimado valor={resumen.totalIngresos} formato={(n) => `$${Math.round(n).toLocaleString('es-CO')}`} />
                  </div>
                </div>
              </div>

              <div className="w-full space-y-1.5">
                {itemsDona.map((item) => (
                  <div
                    key={item.nombre}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-bold text-slate-700 truncate">
                        {item.nombre}
                      </span>
                    </span>
                    <span className="font-mono font-black text-[#094A57] shrink-0">
                      {Math.round(item.porcentaje)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. FILA INFERIOR: BARRAS CON TRACK + ANILLOS DE MÉTODOS DE PAGO (Estilo Framer) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Ventas por Producto (barras con track gris claro) */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-md p-5 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#5A96C8]" />
              <div>
                <h3 className="text-sm font-black text-[#094A57]">
                  Rendimiento por Producto
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Comparativa de ingresos y unidades vendidas
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
              {resumen.productos.length} juguete(s)
            </span>
          </div>

          {resumen.productos.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Sin ventas por producto registradas.
            </div>
          ) : (
            <div className="space-y-3">
              {resumen.productos.map((prod, idx) => {
                const ancho = Math.max(8, Math.round((prod.total / resumen.maxProducto) * 100));
                const color = PALETA_DONA[idx % PALETA_DONA.length];
                return (
                  <div key={prod.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold text-[#094A57] truncate block">
                          {prod.nombre}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {prod.sku} · {prod.unidades} un.
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-[#094A57]">
                          ${prod.total.toLocaleString('es-CO')}
                        </div>
                        {esFonoaudiologa && prod.ganancia > 0 && (
                          <div className="text-[10px] font-mono font-bold text-emerald-700">
                            +${prod.ganancia.toLocaleString('es-CO')}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700 gi-barra"
                        style={{ width: `${ancho}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Canales de Pago (Mini Anillos estilo Framer) */}
        <div className="lg:col-span-5 bg-white/95 backdrop-blur-md p-5 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#0AA896]" />
              <div>
                <h3 className="text-sm font-black text-[#094A57]">
                  Canales de Pago
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Proporción por medio recibido
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: 'EFECTIVO',
                  label: 'Efectivo',
                  color: '#10B981',
                  data: resumen.porMetodo.EFECTIVO,
                },
                {
                  key: 'TRANSFERENCIA',
                  label: 'Transferencia',
                  color: '#5A96C8',
                  data: resumen.porMetodo.TRANSFERENCIA,
                },
                {
                  key: 'TARJETA',
                  label: 'Tarjeta',
                  color: '#8B5CF6',
                  data: resumen.porMetodo.TARJETA,
                },
              ] as const
            ).map((canal) => {
              const pct =
                resumen.totalIngresos > 0
                  ? (canal.data.total / resumen.totalIngresos) * 100
                  : 0;
              return (
                <div
                  key={canal.key}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MiniAnillo porcentaje={pct} color={canal.color} />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#094A57]">
                        {canal.label}
                      </div>
                      <div className="text-[10.5px] text-slate-500 font-medium">
                        {canal.data.unidades} unidad(es)
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono font-black text-sm text-[#094A57] shrink-0">
                    ${canal.data.total.toLocaleString('es-CO')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
