'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  apiService,
  BitacoraNotificaciones,
  RecordatorioDiaSiguiente,
} from '@/services/api';
import {
  formatearHoraColombia,
  obtenerHoyColombia,
  obtenerSemanaLunesASabado,
} from './agendaUtils';

interface BandejaRecordatoriosProps {
  abierto: boolean;
  onCerrar: () => void;
  onActualizado: (mensaje: string) => void;
}

/**
 * Bandeja operativa de recordatorios en Agenda (HU - Notificaciones - 001):
 * - Lista citas activas de las próximas 24 horas (GET /citas/recordatorios-dia-siguiente).
 * - Permite abrir WhatsApp Web prellenado con 1 clic y marcar "Recordatorio Enviado".
 * - Permite enviar SMS, ejecutar el barrido 24h/2h y auditar fallos de entrega.
 */
export default function BandejaRecordatorios({
  abierto,
  onCerrar,
  onActualizado,
}: BandejaRecordatoriosProps) {
  const [tab, setTab] = useState<'PROXIMAS' | 'BITACORA'>('PROXIMAS');
  const [proximas, setProximas] = useState<RecordatorioDiaSiguiente[]>([]);
  const [bitacora, setBitacora] = useState<BitacoraNotificaciones | null>(null);
  const [cargando, setCargando] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [ejecutandoBarrido, setEjecutandoBarrido] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtroSemana, setFiltroSemana] = useState<'ACTUAL' | 'TODAS'>('ACTUAL');
  const [filtroDia, setFiltroDia] = useState<string>('TODOS');
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [eliminandoBitacora, setEliminandoBitacora] = useState(false);

  const diasSemanaActual = useMemo(
    () => obtenerSemanaLunesASabado(obtenerHoyColombia()),
    [],
  );

  const registrosFiltrados = useMemo(() => {
    const todos = bitacora?.registros ?? [];
    const fechasSemana = new Set(diasSemanaActual.map((d) => d.fecha));
    return todos.filter((reg) => {
      const fechaCol = new Date(
        new Date(reg.enviadoEn).getTime() - 5 * 60 * 60 * 1000,
      )
        .toISOString()
        .slice(0, 10);
      if (filtroSemana === 'ACTUAL' && !fechasSemana.has(fechaCol)) {
        return false;
      }
      if (filtroDia !== 'TODOS' && fechaCol !== filtroDia) {
        return false;
      }
      return true;
    });
  }, [bitacora?.registros, diasSemanaActual, filtroSemana, filtroDia]);

  const cargarBandeja = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [lista, logs] = await Promise.all([
        apiService.listarRecordatoriosDiaSiguiente(),
        apiService.listarBitacoraNotificaciones(),
      ]);
      setProximas(lista);
      setBitacora(logs);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error cargando bandeja de recordatorios.',
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (abierto) {
      setAviso(null);
      setSeleccionados([]);
      cargarBandeja();
    }
  }, [abierto, cargarBandeja]);

  if (!abierto) return null;

  const idsVisibles = registrosFiltrados.map((r) => r.id);
  const todosSeleccionados =
    idsVisibles.length > 0 && idsVisibles.every((id) => seleccionados.includes(id));

  const toggleSeleccion = (id: string) => {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSeleccionarTodos = () => {
    if (todosSeleccionados) {
      setSeleccionados((prev) => prev.filter((id) => !idsVisibles.includes(id)));
    } else {
      setSeleccionados((prev) => Array.from(new Set([...prev, ...idsVisibles])));
    }
  };

  const handleEliminarSeleccionados = async () => {
    if (seleccionados.length === 0) return;
    setEliminandoBitacora(true);
    setError(null);
    setAviso(null);
    try {
      const res = await apiService.eliminarBitacoraNotificaciones(seleccionados);
      setSeleccionados([]);
      setAviso(`${res.eliminados} registro(s) eliminados de la bitácora.`);
      await cargarBandeja();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron eliminar los registros seleccionados.',
      );
    } finally {
      setEliminandoBitacora(false);
    }
  };

  const handleAbrirWhatsAppWeb = async (item: RecordatorioDiaSiguiente) => {
    if (!item.whatsappUrl) return;
    window.open(item.whatsappUrl, '_blank', 'noopener,noreferrer');
    setProcesandoId(item.id);
    setError(null);
    try {
      await apiService.marcarRecordatorioWhatsApp(item.id);
      setAviso(
        `Recordatorio por WhatsApp marcado como enviado para ${item.paciente.nombres} ${item.paciente.apellidos}.`,
      );
      await cargarBandeja();
      onActualizado(
        `Recordatorio enviado por WhatsApp a ${item.paciente.nombres} ${item.paciente.apellidos}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo marcar el recordatorio.',
      );
    } finally {
      setProcesandoId(null);
    }
  };

  const handleEnviarCanal = async (
    item: RecordatorioDiaSiguiente,
    canal: 'WHATSAPP' | 'SMS',
  ) => {
    setProcesandoId(item.id);
    setError(null);
    setAviso(null);
    try {
      const res = await apiService.enviarRecordatorioCita(item.id, canal);
      if (res.huboFallo && res.envioExitoso) {
        setAviso(
          `${res.ultimoError} (Cita de ${item.paciente.nombres} ${item.paciente.apellidos}).`,
        );
      } else if (!res.envioExitoso) {
        setError(
          res.ultimoError ||
            'No se pudo entregar el recordatorio por ningún canal.',
        );
      } else {
        setAviso(
          `Recordatorio despachado por ${res.canalFinal} a ${item.telefonoDestino}.`,
        );
      }
      await cargarBandeja();
      onActualizado(
        `Recordatorio procesado para ${item.paciente.nombres} ${item.paciente.apellidos}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error enviando recordatorio.');
    } finally {
      setProcesandoId(null);
    }
  };

  const handleBarridoManual = async () => {
    setEjecutandoBarrido(true);
    setError(null);
    setAviso(null);
    try {
      const res = await apiService.procesarRecordatoriosAutomaticos();
      setAviso(
        `Barrido completado: ${res.evaluadas} cita(s) evaluadas, ${res.procesadas24h} recordatorio(s) 24h y ${res.procesadas2h} refuerzo(s) 2h despachados.`,
      );
      await cargarBandeja();
      onActualizado('Verificación de recordatorios 24h/2h ejecutada.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error ejecutando el barrido automático.',
      );
    } finally {
      setEjecutandoBarrido(false);
    }
  };

  return (
    <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-5 sm:p-7">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
        {/* Cabecera */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold">
                Bandeja de Recordatorios (SMS y WhatsApp)
              </h2>
              <p className="text-xs text-teal-50">
                Citas activas en las próximas 24 horas y bitácora automática (24h / 2h)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de tabs y acción automática */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setTab('PROXIMAS')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                tab === 'PROXIMAS'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Próximas 24h ({proximas.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('BITACORA')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                tab === 'BITACORA'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Bitácora de Envíos ({bitacora?.registros.length ?? 0})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {bitacora && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
                <span
                  className={`px-2 py-0.5 rounded-full border ${
                    bitacora.canales.whatsappConfigurado
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  WhatsApp: {bitacora.canales.whatsappConfigurado ? 'API Activa' : 'Simulación + Web'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border ${
                    bitacora.canales.smsConfigurado
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  SMS: {bitacora.canales.smsConfigurado ? 'API Activa' : 'Simulación'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleBarridoManual}
              disabled={ejecutandoBarrido}
              className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {ejecutandoBarrido ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Ejecutar barrido 24h/2h
            </button>
          </div>
        </div>

        {/* Contenido */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {aviso && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{aviso}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {cargando ? (
            <div className="py-12 flex flex-col items-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
              <span className="text-xs font-semibold">Cargando recordatorios...</span>
            </div>
          ) : tab === 'PROXIMAS' ? (
            proximas.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <Clock className="w-8 h-8 text-teal-500 mx-auto opacity-70" />
                <p className="text-sm font-bold text-slate-700">
                  No hay citas activas programadas en las próximas 24 horas.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {proximas.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{ '--d': Math.min(idx, 8) } as React.CSSProperties}
                    className={`gh-item p-4 rounded-2xl border transition-all ${
                      item.falloNotificacion
                        ? 'bg-rose-50/40 border-rose-200'
                        : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-xs font-extrabold text-slate-800">
                            {new Date(item.horaInicio).toLocaleDateString('es-CO', {
                              day: '2-digit',
                              month: '2-digit',
                            })}{' '}
                            · {formatearHoraColombia(item.horaInicio)} –{' '}
                            {formatearHoraColombia(item.horaFin)}
                          </span>
                          <span className="text-sm font-extrabold text-slate-800">
                            {item.paciente.nombres} {item.paciente.apellidos}
                          </span>
                          {item.recordatorio24hEnviado ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Recordatorio Enviado ({item.canalNotificacion || 'OK'})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Pendiente 24h
                            </span>
                          )}
                          {item.recordatorio2hEnviado && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                              Refuerzo 2h Enviado
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600">
                          {item.servicio} · Teléfono:{' '}
                          <strong className="text-slate-800">{item.telefonoDestino}</strong>
                          {item.acudiente &&
                            ` (Acudiente: ${item.acudiente.nombres} ${item.acudiente.apellidos})`}
                        </p>

                        {item.falloNotificacion && (
                          <p className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            {item.ultimoErrorNotificacion ||
                              'Error previo de entrega en pasarela.'}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.whatsappUrl && (
                          <button
                            type="button"
                            disabled={procesandoId === item.id}
                            onClick={() => handleAbrirWhatsAppWeb(item)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Abrir WhatsApp
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={procesandoId === item.id}
                          onClick={() => handleEnviarCanal(item, 'SMS')}
                          className="px-3 py-2 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          Enviar SMS
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : !bitacora || bitacora.registros.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2">
              <Send className="w-8 h-8 text-teal-500 mx-auto opacity-70" />
              <p className="text-sm font-bold text-slate-700">
                Aún no hay envíos registrados en la bitácora.
              </p>
              <p className="text-[11px] text-slate-400">
                La bitácora se limpia automáticamente cada sábado a medianoche.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Filtros (Semana / Día) y Eliminación Manual */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={filtroSemana}
                    onChange={(e) => {
                      setFiltroSemana(e.target.value as 'ACTUAL' | 'TODAS');
                      setFiltroDia('TODOS');
                      setSeleccionados([]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#0AA896]"
                  >
                    <option value="ACTUAL">Semana actual (Lun – Sáb)</option>
                    <option value="TODAS">Todos los registros</option>
                  </select>

                  <select
                    value={filtroDia}
                    onChange={(e) => {
                      setFiltroDia(e.target.value);
                      setSeleccionados([]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#0AA896]"
                  >
                    <option value="TODOS">Todos los días</option>
                    {diasSemanaActual.map((d) => (
                      <option key={d.fecha} value={d.fecha}>
                        {d.etiqueta} ({d.fecha})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-[10.5px] font-medium text-slate-500 hidden sm:inline">
                    Borrado automático: sábado 12:00 a.m.
                  </span>
                  <button
                    type="button"
                    disabled={seleccionados.length === 0 || eliminandoBitacora}
                    onClick={handleEliminarSeleccionados}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {eliminandoBitacora ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    Eliminar ({seleccionados.length})
                  </button>
                </div>
              </div>

              {registrosFiltrados.length === 0 ? (
                <div className="py-10 text-center text-slate-500 text-xs font-semibold border border-slate-200 rounded-2xl">
                  No hay envíos registrados para el filtro seleccionado.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-3xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-[10px] font-extrabold uppercase tracking-wider">
                        <th className="py-2.5 px-3 w-9 text-center">
                          <input
                            type="checkbox"
                            checked={todosSeleccionados}
                            onChange={toggleSeleccionarTodos}
                            title="Seleccionar todos"
                            className="rounded border-slate-300 text-[#0AA896] focus:ring-[#0AA896] cursor-pointer"
                          />
                        </th>
                        <th className="py-2.5 px-3">Fecha / Hora</th>
                        <th className="py-2.5 px-3">Paciente</th>
                        <th className="py-2.5 px-3">Tipo</th>
                        <th className="py-2.5 px-3">Canal</th>
                        <th className="py-2.5 px-3">Estado</th>
                        <th className="py-2.5 px-3">Teléfono / Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {registrosFiltrados.map((reg) => {
                        const marcado = seleccionados.includes(reg.id);
                        return (
                          <tr
                            key={reg.id}
                            className={`transition-colors ${
                              marcado ? 'bg-rose-50/40' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={marcado}
                                onChange={() => toggleSeleccion(reg.id)}
                                aria-label={`Seleccionar registro de ${reg.cita.paciente.nombres}`}
                                className="rounded border-slate-300 text-[#0AA896] focus:ring-[#0AA896] cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                              {new Date(reg.enviadoEn).toLocaleString('es-CO', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-slate-800">
                              {reg.cita.paciente.nombres} {reg.cita.paciente.apellidos}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-600">
                              {reg.tipo}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-teal-700">
                              {reg.canal}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  reg.estado === 'ENVIADO'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : reg.estado === 'SIMULADO'
                                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {reg.estado}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 max-w-xs">
                              <p className="font-mono text-[11px]">{reg.telefonoDestino}</p>
                              {reg.detalleError && (
                                <p className="text-[10px] text-rose-600 font-semibold">
                                  {reg.detalleError}
                                </p>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
