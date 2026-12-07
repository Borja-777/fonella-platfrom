
'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import CirculoInteractivo from '@/components/ui/CirculoInteractivo';
import { Loader2, Package } from 'lucide-react';
import { apiService, JuguetePublico } from '@/services/api';
import Reveal from '@/components/ui/Reveal';
import OndasSonido from '@/components/ui/OndasSonido';

function ImagenProductoPublico({ url, nombre }: { url?: string; nombre: string }) {
  const [error, setError] = useState(false);
  if (!url || url === '/images/juguetes/default-toy.jpg' || error) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[#0AA896]/70">
        <Package className="h-12 w-12" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={nombre}
      onError={() => setError(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  );
}

export default function CatalogoDidacticos() {
  const [productos, setProductos] = useState<JuguetePublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroActivo, setFiltroActivo] = useState('TODOS');

  useEffect(() => {
    let cancelado = false;
    apiService
      .getJuguetesPublicos()
      .then((lista) => {
        if (!cancelado) {
          setProductos(Array.isArray(lista) ? lista : []);
        }
      })
      .catch(() => {
        if (!cancelado) setProductos([]);
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const categorias = useMemo(() => {
    const unicas = Array.from(
      new Set(
        productos
          .map((p) => p.areaEstimulacion?.trim())
          .filter((a): a is string => Boolean(a)),
      ),
    );
    return ['TODOS', ...unicas];
  }, [productos]);

  const productosFiltrados =
    filtroActivo === 'TODOS'
      ? productos
      : productos.filter(
          (producto) => producto.areaEstimulacion?.trim() === filtroActivo,
        );

  return (
    <section
      id="seccion-juguetes"
      className="relative overflow-hidden border-b border-fonella-secundario/30 bg-gradient-to-b from-[#F6EEE2] to-[#FCEEE4] py-16 [&>*:not(canvas)]:relative"
    >
      <OndasSonido relleno={false} className="opacity-60" />
      <CirculoInteractivo posicion="!absolute -right-10 top-10" className="h-36 w-36 rounded-full bg-[#5A96C8]/20 circulo-b" />
      <CirculoInteractivo posicion="!absolute -left-8 bottom-12" className="h-28 w-28 rounded-full bg-[#0AA896]/15 circulo-a" />
      <div className="mx-auto max-w-6xl px-4">
        {/* Encabezado con Cápsula Cristalina iOS */}
        <div className="mb-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur-xl border border-white/90 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#DF9B78] shadow-[0_4px_14px_rgba(0,0,0,0.03),inset_0_1px_1px_rgba(255,255,255,0.9)]">
            <span className="w-2 h-2 rounded-full bg-[#DF9B78] animate-pulse" />
            <span>Apoyo Terapéutico en Casa</span>
          </span>

          <h2 className="mt-4 text-2xl font-black text-[#094A57] md:text-4xl tracking-tight">
            Vitrina de Juguetes Didácticos
          </h2>

          <p className="mt-2 text-sm text-gray-600 font-medium max-w-2xl leading-relaxed">
            Material seleccionado para reforzar las terapias de habla,
            lenguaje y neurodesarrollo.
          </p>
        </div>

        {/* Filtros en Cápsulas Flotantes */}
        {categorias.length > 1 && (
          <div className="mb-8 flex flex-wrap gap-2.5">
            {categorias.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFiltroActivo(cat)}
                className={`rounded-full px-4 py-2 text-xs font-black transition-all active:scale-95 cursor-pointer ${
                  filtroActivo === cat
                    ? 'bg-[#094A57] text-white shadow-md'
                    : 'bg-white/80 hover:bg-white text-[#094A57] border border-[#136A7B]/15 shadow-xs hover:shadow-sm'
                }`}
              >
                {cat === 'TODOS' ? 'Todos' : cat}
              </button>
            ))}
          </div>
        )}

        {/* Cuadrícula de Juguetes con Tarjetas Cristalinas */}
        {cargando ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-[#0AA896]" />
            <span className="text-xs font-semibold">Cargando vitrina de juguetes...</span>
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="rounded-3xl border border-[#136A7B]/15 bg-white/85 p-10 text-center text-slate-500 shadow-sm">
            <Package className="mx-auto mb-2 h-9 w-9 text-[#0AA896]/60" />
            <p className="text-sm font-bold text-[#094A57]">
              Pronto publicaremos nuevos juguetes didácticos en esta vitrina.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {productosFiltrados.map((producto, idx) => (
              <Reveal key={producto.id} delay={(idx % 4) * 90} className="h-full [&>*]:h-full">
              <article
                className="group flex flex-col justify-between rounded-3xl bg-white/85 backdrop-blur-xl border border-[#136A7B]/20 hover:border-[#0AA896]/60 p-5 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12),0_4px_12px_-2px_rgba(19,106,123,0.06),inset_0_1px_1px_0_rgba(255,255,255,0.95)] hover:bg-white hover:shadow-[0_20px_42px_-6px_rgba(19,106,123,0.18)] hover:-translate-y-1.5 transition-all duration-300"
              >
                <div>
                  <div className="mb-3.5 h-40 overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFF9F5] to-[#F7ECE4] border border-[#DF9B78]/25">
                    <ImagenProductoPublico
                      url={producto.imagenUrl}
                      nombre={producto.nombre}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#DF9B78]">
                      Edad: {producto.edadSugerida}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                        producto.stockDisponible > 0
                          ? 'bg-sky-50 text-[#4580B2] border border-[#5A96C8]/30'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {producto.stockDisponible > 0
                        ? `Disponible (${producto.stockDisponible})`
                        : 'Agotado'}
                    </span>
                  </div>

                  <h3 className="mt-1 text-sm font-black leading-snug text-[#094A57] group-hover:text-[#0AA896] transition-colors">
                    {producto.nombre}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-gray-600 font-medium line-clamp-3">
                    {producto.descripcionTerapeutica}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#094A57]/10 pt-3.5">
                  <span className="text-base font-black text-[#094A57]">
                    ${Number(producto.precioVenta).toLocaleString('es-CO')} COP
                  </span>

                  <Link
                    href={`/consultar-juguete?id=${producto.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#5A96C8] to-[#4580B2] hover:from-[#4b88bc] hover:to-[#3a72a0] px-4 py-2 text-xs font-black text-white shadow-xs hover:shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    Consultar
                  </Link>
                </div>
              </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
