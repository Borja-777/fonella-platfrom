'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  MessageSquareHeart,
  Baby,
  BookOpenCheck,
  AudioLines,
  Smile,
  BrainCircuit,
  Clock,
} from 'lucide-react';
import { apiService, ServicioTerapeutico } from '@/services/api';
import Reveal from '@/components/ui/Reveal';

const ICONOS_ROTATIVOS = [
  {
    Icono: MessageSquareHeart,
    anim: 'ico-habla',
    color: 'bg-gradient-to-br from-[#0AA896] to-[#0E8A85]',
  },
  {
    Icono: Baby,
    anim: 'ico-bebe',
    color: 'bg-gradient-to-br from-[#DF9B78] to-[#D47E53]',
  },
  {
    Icono: BookOpenCheck,
    anim: 'ico-libro',
    color: 'bg-gradient-to-br from-[#5A96C8] to-[#4580B2]',
  },
  {
    Icono: AudioLines,
    anim: 'ico-voz',
    color: 'bg-gradient-to-br from-[#0AA896] to-[#136A7B]',
  },
  {
    Icono: Smile,
    anim: 'ico-sonrisa',
    color: 'bg-gradient-to-br from-[#DF9B78] to-[#C96B3E]',
  },
  {
    Icono: BrainCircuit,
    anim: 'ico-cerebro',
    color: 'bg-gradient-to-br from-[#5A96C8] to-[#3B729E]',
  },
];

export default function CatalogoServicios() {
  const [servicios, setServicios] = useState<ServicioTerapeutico[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let cancelado = false;
    async function cargar() {
      try {
        const data = await apiService.listarServiciosPublicos();
        if (!cancelado) setServicios(data);
      } catch {
        if (!cancelado) setServicios([]);
      } finally {
        if (!cancelado) setCargando(false);
      }
    }
    cargar();
    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <section
      id="seccion-servicios"
      className="mx-auto max-w-6xl px-4 py-16"
    >
      {/* Encabezado con Cápsula Cristalina iOS */}
      <Reveal className="mb-10">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur-xl border border-white/90 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#0AA896] shadow-[0_4px_14px_rgba(0,0,0,0.03),inset_0_1px_1px_rgba(255,255,255,0.9)]">
          <span className="w-2 h-2 rounded-full bg-[#0AA896] animate-pulse" />
          <span>Nuestros Servicios Profesionales</span>
        </span>

        <h2 className="mt-4 text-2xl font-black text-[#094A57] md:text-4xl tracking-tight">
          Servicios Terapéuticos FONELLA
        </h2>

        <p className="mt-2 text-sm text-gray-600 font-medium max-w-2xl leading-relaxed">
          Atención especializada para acompañar cada etapa del desarrollo.
          Todas nuestras sesiones tienen una duración de 45 minutos.
        </p>
      </Reveal>

      {cargando ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-3xl bg-white/60 border border-[#136A7B]/10 animate-pulse"
            />
          ))}
        </div>
      ) : servicios.length === 0 ? (
        <div className="rounded-3xl bg-white/80 backdrop-blur-xl border border-[#136A7B]/15 p-10 text-center text-sm text-gray-600 font-medium">
          Próximamente estaremos publicando nuestros servicios terapéuticos en línea.
        </div>
      ) : (
        /* Cuadrícula de Tarjetas Cristalinas (sin publicar precios) */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {servicios.map((servicio, idx) => {
            const visual = ICONOS_ROTATIVOS[idx % ICONOS_ROTATIVOS.length];
            const Icono = visual.Icono;

            return (
              <Reveal key={servicio.id} delay={(idx % 3) * 120} className="h-full [&>*]:h-full">
              <article
                className="group flex flex-col justify-between rounded-3xl bg-white/85 backdrop-blur-xl border border-[#136A7B]/20 hover:border-[#0AA896]/60 p-6 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12),0_4px_12px_-2px_rgba(19,106,123,0.06),inset_0_1px_1px_0_rgba(255,255,255,0.95)] hover:bg-white hover:shadow-[0_20px_42px_-6px_rgba(19,106,123,0.18)] hover:-translate-y-1.5 transition-all duration-300"
              >
                <div>
                  {servicio.imagenUrl ? (
                    <div className="zoom-img mb-4 overflow-hidden rounded-2xl border border-[#136A7B]/15 bg-[#FAF6F0]">
                      <img
                        src={servicio.imagenUrl}
                        alt={servicio.nombre}
                        className="h-44 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="mb-4 flex items-center">
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm ${visual.color} group-hover:scale-105 transition-transform duration-200`}
                      >
                        <Icono className={`w-6 h-6 text-white ${visual.anim}`} />
                      </span>
                    </div>
                  )}

                  <h3 className="text-base font-black leading-snug text-[#094A57] group-hover:text-[#0AA896] transition-colors">
                    {servicio.nombre}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-gray-600 font-medium">
                    {servicio.descripcion}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#094A57]/10 pt-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-[#136A7B]/15 px-2.5 py-1 text-[11px] font-black text-[#094A57] shadow-2xs group-hover:border-[#0AA896]/40 group-hover:bg-[#FAF6F0] transition-all">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-50 border border-[#0AA896]/30 text-[#0AA896]">
                      <Clock className="w-2.5 h-2.5" strokeWidth={2.5} />
                    </span>
                    <span>{servicio.duracionMinutos || 45} min</span>
                  </span>
                  <Link
                    href={`/solicitar-cita?servicio=${encodeURIComponent(servicio.nombre)}`}
                    className="btn-sheen inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#5A96C8] to-[#4580B2] hover:from-[#4b88bc] hover:to-[#3a72a0] px-4 py-2 text-xs font-black text-white shadow-xs hover:shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Solicitar cita</span>
                    <span>→</span>
                  </Link>
                </div>
              </article>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}
