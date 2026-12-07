'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import CirculoInteractivo from '@/components/ui/CirculoInteractivo';
import { apiService, JuguetePublico } from '@/services/api';
import { generarLinkConsultaJuguete } from '@/utils/whatsapp-link';
import {
  limpiarEntradaTelefono,
  validarTelefonoColombia,
  validarTextoPersonaColombia,
} from '@/utils/validaciones-colombia';

function ImagenJugueteGrande({ url, nombre }: { url?: string; nombre: string }) {
  const [error, setError] = useState(false);
  if (!url || url === '/images/juguetes/default-toy.jpg' || error) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[#0AA896]/70">
        <Package className="h-16 w-16" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={nombre}
      onError={() => setError(true)}
      className="h-full w-full object-cover"
    />
  );
}

export default function ConsultarJuguetePage() {
  const [productos, setProductos] = useState<JuguetePublico[]>([]);
  const [jugueteSeleccionadoId, setJugueteSeleccionadoId] = useState<string>('');
  const [cargando, setCargando] = useState(true);

  const [nombreInteresado, setNombreInteresado] = useState('');
  const [telefono, setTelefono] = useState('');
  const [confirmarTelefono, setConfirmarTelefono] = useState('');
  const [cantidadSolicitada, setCantidadSolicitada] = useState(1);
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorForm, setErrorForm] = useState('');
  const [consultaEnviada, setConsultaEnviada] = useState<{
    mensaje: string;
    whatsappUrl: string;
    enListaEspera: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelado = false;
    const idParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('id') || ''
        : '';

    apiService
      .getJuguetesPublicos()
      .then((lista) => {
        if (cancelado) return;
        const arr = Array.isArray(lista) ? lista : [];
        setProductos(arr);
        if (idParam && arr.some((p) => p.id === idParam)) {
          setJugueteSeleccionadoId(idParam);
        } else if (arr.length > 0) {
          setJugueteSeleccionadoId(arr[0].id);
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

  const juguete =
    productos.find((p) => p.id === jugueteSeleccionadoId) || productos[0] || null;

  const handleCambiarJuguete = (nuevoId: string) => {
    setJugueteSeleccionadoId(nuevoId);
    setCantidadSolicitada(1);
    setConsultaEnviada(null);
    setErrorForm('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!juguete) return;

    const nombreLimpio = nombreInteresado.trim();
    const telefonoLimpio = limpiarEntradaTelefono(telefono);
    const confirmarLimpio = limpiarEntradaTelefono(confirmarTelefono);

    const errNombre = validarTextoPersonaColombia(nombreLimpio, 'Tu nombre', 2);
    if (errNombre) {
      setErrorForm(errNombre);
      return;
    }

    const errTel = validarTelefonoColombia(telefonoLimpio, 'El teléfono / WhatsApp');
    if (errTel) {
      setErrorForm(errTel);
      return;
    }

    if (telefonoLimpio !== confirmarLimpio) {
      setErrorForm('Los números de teléfono no coinciden. Verifica ambos campos.');
      return;
    }

    setEnviando(true);
    setErrorForm('');

    try {
      const resp = await apiService.crearConsultaJuguetePublica({
        jugueteId: juguete.id,
        nombreInteresado: nombreLimpio,
        telefono: telefonoLimpio,
        cantidadSolicitada,
        nota: nota.trim() || undefined,
      });

      const enListaEspera = juguete.stockDisponible <= 0;
      const whatsappUrl = generarLinkConsultaJuguete(
        juguete.nombre,
        juguete.codigoSku,
        {
          cantidad: cantidadSolicitada,
          nombreInteresado: nombreLimpio,
          telefono: telefonoLimpio,
          enListaEspera,
          precioUnitario: Number(juguete.precioVenta),
        },
      );

      setConsultaEnviada({
        mensaje: resp.mensaje,
        whatsappUrl,
        enListaEspera,
      });
      setNota('');
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setErrorForm(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar la consulta. Intenta nuevamente.',
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-8">
      {/* Fondo idéntico al de /solicitar-cita */}
      <div
        className="fixed inset-0 bg-cover bg-no-repeat pointer-events-none filter brightness-95"
        style={{
          backgroundImage: "url('/images/panel-bg.jpg')",
          backgroundPosition: 'center 12%',
        }}
      />
      <div className="fixed inset-0 bg-gradient-to-br from-[#FAF6F0]/75 via-[#F5ECDD]/60 to-[#FAF6F0]/80 backdrop-blur-[1.5px] pointer-events-none" />

      <CirculoInteractivo posicion="absolute -left-16 top-40" className="h-52 w-52 rounded-full bg-[#DF9B78]/25 circulo-a" />
      <CirculoInteractivo posicion="absolute right-[4%] top-24" className="h-20 w-20 rounded-full border-2 border-[#0AA896]/40 circulo-b" />
      <CirculoInteractivo posicion="absolute -right-10 bottom-24" className="h-44 w-44 rounded-full bg-[#5A96C8]/20 circulo-a" />
      <CirculoInteractivo posicion="absolute bottom-16 left-[6%]" className="h-16 w-16 rounded-full bg-[#0AA896]/20 circulo-b" />

      <div className="relative z-10 mx-auto max-w-6xl">
        <Link
          href="/#seccion-juguetes"
          className="hero-animate mb-6 inline-flex items-center gap-2 rounded-full bg-white/80 hover:bg-white hover:-translate-x-0.5 text-xs font-black text-[#094A57] border border-[#136A7B]/20 shadow-xs px-4 py-2 transition-all active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#0AA896]" />
          <span>Volver a la vitrina de juguetes</span>
        </Link>

        <header className="mb-8 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <div className="hero-animate rounded-3xl border border-[#136A7B]/20 bg-white/90 backdrop-blur-xl p-5 sm:p-7 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12),0_4px_12px_-2px_rgba(19,106,123,0.06)] lg:col-span-7">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#DF9B78]/35 bg-amber-50/70 px-3 py-1.5 text-xs font-bold text-[#DF9B78]">
              <span className="h-2 w-2 rounded-full bg-[#DF9B78] animate-pulse" />
              <span>APOYO TERAPÉUTICO EN CASA</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight text-[#08424E] sm:text-4xl">
              Consulta de juguete didáctico
            </h1>
            <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-700 font-medium">
              Revisa la ficha terapéutica completa, registra tu solicitud en línea
              y coordina la entrega directamente con recepción por WhatsApp.
            </p>
          </div>

          <div className="hero-animate lg:col-span-5 flex flex-wrap items-center gap-2 lg:justify-end">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/90 backdrop-blur-md border border-[#136A7B]/20 px-3.5 py-2 text-xs font-black text-[#094A57] shadow-xs shrink-0">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-100 text-[#0AA896]">
                <ShieldCheck className="w-2.5 h-2.5" strokeWidth={2.5} />
              </span>
              <span>Material avalado por FONELLA</span>
            </span>
          </div>
        </header>

        {cargando ? (
          <div className="rounded-3xl border border-[#136A7B]/20 bg-white/90 p-16 text-center shadow-lg">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0AA896]" />
            <p className="mt-3 text-xs font-bold text-[#094A57]">
              Cargando ficha del juguete...
            </p>
          </div>
        ) : !juguete ? (
          <div className="rounded-3xl border border-[#136A7B]/20 bg-white/90 p-12 text-center shadow-lg">
            <Package className="mx-auto h-10 w-10 text-[#0AA896]/60" />
            <p className="mt-3 text-sm font-bold text-[#094A57]">
              No hay juguetes disponibles en la vitrina en este momento.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Ficha del juguete */}
            <aside className="rounded-3xl border border-[#136A7B]/20 bg-white/90 backdrop-blur-xl p-6 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12)] lg:col-span-5 space-y-4">
              {productos.length > 1 && (
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                    Juguete seleccionado
                  </label>
                  <select
                    value={juguete.id}
                    onChange={(e) => handleCambiarJuguete(e.target.value)}
                    className="w-full rounded-xl border border-[#136A7B]/25 bg-white px-3 py-2 text-xs font-bold text-[#094A57]"
                  >
                    {productos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.stockDisponible > 0 ? `${p.stockDisponible} disp.` : 'Agotado'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="h-60 overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFF9F5] to-[#F7ECE4] border border-[#DF9B78]/25">
                <ImagenJugueteGrande url={juguete.imagenUrl} nombre={juguete.nombre} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                  Ref: {juguete.codigoSku}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-black ${
                    juguete.stockDisponible > 0
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {juguete.stockDisponible > 0
                    ? `Disponible (${juguete.stockDisponible} un.)`
                    : 'Agotado · Lista de espera'}
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-wider text-[#DF9B78]">
                  <span>{juguete.areaEstimulacion}</span>
                  <span>·</span>
                  <span>Edad: {juguete.edadSugerida}</span>
                </div>
                <h2 className="mt-1.5 text-xl font-black text-[#094A57] leading-snug">
                  {juguete.nombre}
                </h2>
                <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-gray-600 font-medium">
                  {juguete.descripcionTerapeutica}
                </p>
              </div>

              <div className="flex items-baseline justify-between border-t border-slate-100 pt-3.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Valor unitario
                </span>
                <span className="text-2xl font-black text-[#094A57]">
                  ${Number(juguete.precioVenta).toLocaleString('es-CO')} COP
                </span>
              </div>
            </aside>

            {/* Columna derecha: Formulario de consulta automática */}
            <section className="rounded-3xl border border-[#136A7B]/20 bg-white/90 backdrop-blur-xl p-6 sm:p-8 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12)] lg:col-span-7">
              <div className="mb-6 flex items-center gap-3 border-b border-[#094A57]/10 pb-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 border border-[#0AA896]/30 text-[#0AA896]">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-[#094A57]">
                    {juguete.stockDisponible > 0
                      ? 'Registrar consulta y apartar por WhatsApp'
                      : 'Unirme a la lista de espera'}
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    {juguete.stockDisponible > 0
                      ? 'Tu solicitud llega directo al panel clínico de FONELLA.'
                      : 'Te notificaremos por WhatsApp apenas ingresen nuevas unidades.'}
                  </p>
                </div>
              </div>

              {consultaEnviada ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/85 p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-base font-black text-emerald-900">
                        {consultaEnviada.enListaEspera
                          ? '¡Quedaste en lista de espera!'
                          : '¡Consulta registrada!'}
                      </h3>
                      <p className="mt-1 text-xs sm:text-sm text-emerald-800">
                        {consultaEnviada.mensaje}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <a
                      href={consultaEnviada.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#00E676] hover:bg-[#00d46a] px-5 py-3 text-xs sm:text-sm font-black text-[#05331c] shadow-sm transition-all"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Abrir WhatsApp de FONELLA
                    </a>
                    <Link
                      href="/#seccion-juguetes"
                      className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Ver más juguetes
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#094A57] mb-1.5">
                      Tu nombre completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={nombreInteresado}
                      onChange={(e) => setNombreInteresado(e.target.value)}
                      placeholder="Ej. María Gómez"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#0AA896] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold text-[#094A57] mb-1.5">
                        Teléfono / WhatsApp *
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={telefono}
                        onChange={(e) => setTelefono(limpiarEntradaTelefono(e.target.value))}
                        placeholder="Ej. 3105551234"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#0AA896] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#094A57] mb-1.5">
                        Confirmar teléfono / WhatsApp *
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={confirmarTelefono}
                        onChange={(e) =>
                          setConfirmarTelefono(limpiarEntradaTelefono(e.target.value))
                        }
                        placeholder="Repite tu número"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#0AA896] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-bold text-[#094A57] mb-1.5">
                        Cantidad deseada
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={juguete.stockDisponible > 0 ? juguete.stockDisponible : 10}
                        value={cantidadSolicitada}
                        onChange={(e) =>
                          setCantidadSolicitada(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:border-[#0AA896] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#094A57] mb-1.5">
                        Nota breve (opcional)
                      </label>
                      <input
                        type="text"
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        placeholder="Ej. Lo recogería el viernes en consulta"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#0AA896] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3">
                    <span className="text-xs font-bold text-slate-600">
                      Total estimado ({cantidadSolicitada} un.)
                    </span>
                    <span className="text-lg font-black text-[#094A57]">
                      $
                      {(
                        Number(juguete.precioVenta) * cantidadSolicitada
                      ).toLocaleString('es-CO')}{' '}
                      COP
                    </span>
                  </div>

                  {errorForm && (
                    <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 border border-rose-200">
                      {errorForm}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={enviando}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5866] px-6 py-3.5 text-sm font-black text-white shadow-md transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  >
                    {enviando ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Registrando consulta...
                      </>
                    ) : (
                      <>
                        <MessageCircle className="h-4 w-4" />
                        {juguete.stockDisponible > 0
                          ? 'Registrar consulta y abrir WhatsApp'
                          : 'Unirme a lista de espera y abrir WhatsApp'}
                      </>
                    )}
                  </button>

                  <p className="text-center text-[11px] font-medium text-slate-400">
                    Adquisición directa en consultorio o coordinando entrega con recepción.
                  </p>
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
