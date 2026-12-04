'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Coffee,
  Loader2,
  Pencil,
  Plus,
  Repeat,
  Search,
  Stethoscope,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  apiService,
  DisponibilidadDia,
  FrecuenciaRepeticion,
  Paciente,
  PrevisualizacionRepeticionCita,
  RepeticionCitaConfig,
  ServicioTerapeutico,
  TipoFinRepeticion,
  UnidadPersonalizada,
} from '@/services/api';
import FormularioPaciente from '@/components/pacientes/FormularioPaciente';
import { obtenerHoyColombia } from './agendaUtils';

interface ModalAgendarCitaProps {
  abierto: boolean;
  fechaInicial: string;
  horaInicial?: string;
  servicios: ServicioTerapeutico[];
  onCerrar: () => void;
  onCitaCreada: (mensaje: string) => void;
}

/**
 * Modal unificado para agendar cita (HU - Agenda - 001 & 002):
 * 1. Búsqueda predictiva de paciente existente (con alerta de faltas tardías).
 * 2. Registro rápido de paciente inline aplicando RN-06 (acudiente obligatorio < 18 años).
 * 3. Selección de servicio de 45 min y franja disponible respetando receso 12:00–14:00.
 */
export default function ModalAgendarCita({
  abierto,
  fechaInicial,
  horaInicial,
  servicios,
  onCerrar,
  onCitaCreada,
}: ModalAgendarCitaProps) {
  // Estado de pestaña: buscar paciente existente vs crear uno nuevo en línea
  const [modoPaciente, setModoPaciente] = useState<'BUSCAR' | 'CREAR'>('BUSCAR');

  // Estados de búsqueda predictiva
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState<Paciente[]>([]);
  const [buscandoPacientes, setBuscandoPacientes] = useState(false);
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState<Paciente | null>(null);

  // Paciente en edición inline (delega todo el formulario a FormularioPaciente)
  const [pacienteEnEdicion, setPacienteEnEdicion] = useState<Paciente | null>(null);

  // Estados de la cita (fecha, hora, servicio y disponibilidad del día)
  const [fecha, setFecha] = useState(fechaInicial);
  const [horaInicio, setHoraInicio] = useState(horaInicial || '');
  const [servicioId, setServicioId] = useState('');
  const [disponibilidad, setDisponibilidad] = useState<DisponibilidadDia | null>(null);
  const [cargandoFranjas, setCargandoFranjas] = useState(false);

  // Estados de repetición de cita
  const [frecuenciaRepeticion, setFrecuenciaRepeticion] =
    useState<FrecuenciaRepeticion>('NUNCA');
  const [tipoFinRepeticion, setTipoFinRepeticion] =
    useState<TipoFinRepeticion>('CANTIDAD');
  const [cantidadRepeticiones, setCantidadRepeticiones] = useState<number>(4);
  const [fechaFinRepeticion, setFechaFinRepeticion] = useState<string>('');
  const [intervaloPersonalizado, setIntervaloPersonalizado] =
    useState<number>(1);
  const [unidadPersonalizada, setUnidadPersonalizada] =
    useState<UnidadPersonalizada>('SEMANA');
  const [diasPersonalizados, setDiasPersonalizados] = useState<number[]>([]);
  const [previsualizacionRepeticion, setPrevisualizacionRepeticion] =
    useState<PrevisualizacionRepeticionCita | null>(null);
  const [cargandoPreviewRepeticion, setCargandoPreviewRepeticion] =
    useState(false);

  // Feedback de envío / errores
  const [guardando, setGuardando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hoyColombia = obtenerHoyColombia();

  // Sincroniza fecha/hora/servicio cuando se abre el modal
  useEffect(() => {
    if (!abierto) return;
    setFecha(fechaInicial);
    setHoraInicio(horaInicial || '');
    setServicioId((prev) => prev || servicios[0]?.id || '');
    setFrecuenciaRepeticion('NUNCA');
    setTipoFinRepeticion('CANTIDAD');
    setCantidadRepeticiones(4);
    setFechaFinRepeticion('');
    setIntervaloPersonalizado(1);
    setUnidadPersonalizada('SEMANA');
    setDiasPersonalizados([]);
    setPrevisualizacionRepeticion(null);
    setErrorMsg(null);
  }, [abierto, fechaInicial, horaInicial, servicios]);

  const construirConfigRepeticion = (): RepeticionCitaConfig | undefined => {
    if (frecuenciaRepeticion === 'NUNCA') return undefined;
    return {
      frecuencia: frecuenciaRepeticion,
      tipoFin: tipoFinRepeticion,
      ...(tipoFinRepeticion === 'CANTIDAD'
        ? { cantidad: Math.min(Math.max(cantidadRepeticiones || 1, 1), 52) }
        : { fechaFin: fechaFinRepeticion || fecha }),
      ...(frecuenciaRepeticion === 'PERSONALIZADO'
        ? {
            intervalo: Math.min(Math.max(intervaloPersonalizado || 1, 1), 99),
            unidadPersonalizada,
            ...(unidadPersonalizada === 'SEMANA' &&
            diasPersonalizados.length > 0
              ? { diasSemana: diasPersonalizados }
              : {}),
          }
        : {}),
    };
  };

  // Previsualiza las ocurrencias de la serie cuando está activa la repetición
  useEffect(() => {
    if (
      !abierto ||
      frecuenciaRepeticion === 'NUNCA' ||
      !servicioId ||
      !fecha ||
      !horaInicio ||
      (tipoFinRepeticion === 'FECHA' && !fechaFinRepeticion)
    ) {
      setPrevisualizacionRepeticion(null);
      return;
    }

    let cancelado = false;
    const timer = setTimeout(async () => {
      setCargandoPreviewRepeticion(true);
      try {
        const config = construirConfigRepeticion();
        if (!config) return;
        const preview = await apiService.previsualizarRepeticionCita({
          servicioId,
          fecha,
          horaInicio,
          repeticion: config,
        });
        if (!cancelado) {
          setPrevisualizacionRepeticion(preview);
        }
      } catch {
        if (!cancelado) setPrevisualizacionRepeticion(null);
      } finally {
        if (!cancelado) setCargandoPreviewRepeticion(false);
      }
    }, 220);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [
    abierto,
    frecuenciaRepeticion,
    tipoFinRepeticion,
    cantidadRepeticiones,
    fechaFinRepeticion,
    intervaloPersonalizado,
    unidadPersonalizada,
    diasPersonalizados,
    servicioId,
    fecha,
    horaInicio,
  ]);

  // Carga las franjas de 45 min disponibles cada vez que cambia la fecha en el modal
  useEffect(() => {
    if (!abierto || !fecha) return;
    let cancelado = false;

    async function cargarFranjas() {
      setCargandoFranjas(true);
      try {
        const data = await apiService.obtenerDisponibilidadAgenda(fecha);
        if (!cancelado) {
          setDisponibilidad(data);
          // Si la hora preseleccionada no está disponible, limpia la selección
          if (horaInicio) {
            const sigueLibre = data.franjas.some(
              (f) => f.horaInicio === horaInicio && f.disponible,
            );
            if (!sigueLibre) setHoraInicio('');
          }
        }
      } catch (err) {
        if (!cancelado) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Error cargando disponibilidad del día.',
          );
        }
      } finally {
        if (!cancelado) setCargandoFranjas(false);
      }
    }

    cargarFranjas();
    return () => {
      cancelado = true;
    };
  }, [abierto, fecha]);

  // Búsqueda predictiva con debounce corto (250ms)
  useEffect(() => {
    if (!abierto || modoPaciente !== 'BUSCAR') return;
    let cancelado = false;

    const timer = setTimeout(async () => {
      setBuscandoPacientes(true);
      try {
        const lista = await apiService.buscarPacientes(busqueda);
        if (!cancelado) setResultados(lista);
      } catch {
        if (!cancelado) setResultados([]);
      } finally {
        if (!cancelado) setBuscandoPacientes(false);
      }
    }, 250);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [abierto, modoPaciente, busqueda]);

  if (!abierto) return null;

  /** Limpia el estado de edición para registrar un paciente desde cero. */
  const limpiarFormularioPaciente = () => {
    setPacienteEnEdicion(null);
  };

  /** Pre-carga un paciente existente en FormularioPaciente para editarlo. */
  const abrirEdicionPaciente = (p: Paciente) => {
    setErrorMsg(null);
    setPacienteEnEdicion(p);
    setModoPaciente('CREAR');
  };

  /** Confirma el agendamiento de la cita en el backend. */
  const handleConfirmarCita = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!pacienteSeleccionado) {
      setErrorMsg('Selecciona o registra primero un paciente.');
      return;
    }
    if (!servicioId) {
      setErrorMsg('Selecciona un servicio terapéutico.');
      return;
    }
    if (!horaInicio) {
      setErrorMsg('Selecciona una franja horaria disponible de 45 minutos.');
      return;
    }

    if (
      frecuenciaRepeticion !== 'NUNCA' &&
      tipoFinRepeticion === 'FECHA' &&
      !fechaFinRepeticion
    ) {
      setErrorMsg('Selecciona la fecha límite para terminar la repetición.');
      return;
    }

    const repeticion = construirConfigRepeticion();

    setGuardando(true);
    try {
      const respuesta = await apiService.crearCita({
        pacienteId: pacienteSeleccionado.id,
        servicioId,
        fecha,
        horaInicio,
        ...(repeticion ? { repeticion } : {}),
      });

      if ('citasCreadas' in respuesta) {
        const omitidasTxt =
          respuesta.omitidas.length > 0
            ? ` (${respuesta.omitidas.length} fecha(s) omitida(s) por cierre o cruce)`
            : '';
        onCitaCreada(
          `Se agendaron ${respuesta.totalCreadas} cita(s) recurrente(s) para ${pacienteSeleccionado.nombres} ${pacienteSeleccionado.apellidos}${omitidasTxt}.`,
        );
      } else {
        onCitaCreada(
          `Cita guardada para ${pacienteSeleccionado.nombres} ${pacienteSeleccionado.apellidos} el ${fecha} a las ${horaInicio}.`,
        );
      }
      onCerrar();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo agendar la cita.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 md:left-64 lg:left-72 !mt-0 z-50 flex items-center justify-center p-5 sm:p-7 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
        {/* Cabecera del modal */}
        <div className="bg-gradient-to-r from-[#0F766E] to-[#14B8A6] p-5 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-extrabold flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Agendar Cita en Consultorio
            </h3>
            <p className="text-xs text-teal-100 mt-0.5">
              Búsqueda y creación de pacientes
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* PASO A: Selección o Creación Rápida de Paciente */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                1. Paciente
              </span>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    limpiarFormularioPaciente();
                    setModoPaciente('BUSCAR');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${modoPaciente === 'BUSCAR'
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  Buscar existente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    limpiarFormularioPaciente();
                    setModoPaciente('CREAR');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${modoPaciente === 'CREAR'
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {pacienteEnEdicion ? 'Editar paciente' : 'Nuevo paciente'}
                </button>
              </div>
            </div>

            {modoPaciente === 'BUSCAR' ? (
              <div className="space-y-2.5">
                {pacienteSeleccionado ? (
                  <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-teal-600" />
                        <span className="font-bold text-slate-800 text-sm">
                          {pacienteSeleccionado.nombres} {pacienteSeleccionado.apellidos}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200">
                          {pacienteSeleccionado.tipoDocumento} {pacienteSeleccionado.numeroDocumento}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Tel: {pacienteSeleccionado.telefonoContacto}
                        {pacienteSeleccionado.edad !== undefined &&
                          ` · ${pacienteSeleccionado.edad} años`}
                        {pacienteSeleccionado.acudientes?.[0] &&
                          ` · Acudiente: ${pacienteSeleccionado.acudientes[0].acudiente.nombres} ${pacienteSeleccionado.acudientes[0].acudiente.apellidos}`}
                      </p>
                      {pacienteSeleccionado.totalFaltasTardias > 0 && (
                        <p className="text-[11px] font-bold text-amber-700 mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Historial: {pacienteSeleccionado.totalFaltasTardias} falta(s) o cancelación(es) tardía(s)
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => abrirEdicionPaciente(pacienteSeleccionado)}
                        className="text-xs font-bold text-slate-600 hover:text-teal-700 inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPacienteSeleccionado(null)}
                        className="text-xs font-bold text-teal-700 hover:underline"
                      >
                        Cambiar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar por nombre, apellido o documento..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100/90 border border-slate-300 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20"
                      />
                    </div>

                    <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {buscandoPacientes ? (
                        <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                          Buscando pacientes...
                        </div>
                      ) : resultados.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          No hay pacientes con ese criterio. Puedes crearlo en{' '}
                          <button
                            type="button"
                            onClick={() => setModoPaciente('CREAR')}
                            className="text-teal-700 font-bold underline"
                          >
                            Nuevo paciente
                          </button>
                          .
                        </div>
                      ) : (
                        resultados.map((p) => (
                          <div
                            key={p.id}
                            className="w-full px-3.5 py-2.5 hover:bg-teal-50/50 transition-colors flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => setPacienteSeleccionado(p)}
                              className="flex-1 text-left"
                            >
                              <p className="text-sm font-bold text-slate-800">
                                {p.nombres} {p.apellidos}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {p.tipoDocumento} {p.numeroDocumento} · {p.edad ?? '?'} años · Tel: {p.telefonoContacto}
                              </p>
                            </button>
                            <div className="flex items-center gap-2 shrink-0">
                              {p.totalFaltasTardias > 0 && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                  {p.totalFaltasTardias} falta(s)
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => abrirEdicionPaciente(p)}
                                title="Editar paciente"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : (
              /* Reutiliza directamente FormularioPaciente (mismos campos, validaciones y UI que Directorio de Pacientes) */
              <FormularioPaciente
                abierto={modoPaciente === 'CREAR'}
                embebido
                pacienteEditar={pacienteEnEdicion}
                textoBotonGuardar="Guardar Paciente y Continuar"
                onCerrar={() => {
                  limpiarFormularioPaciente();
                  setModoPaciente('BUSCAR');
                }}
                onPacienteCreado={(guardado) => {
                  const editando = Boolean(pacienteEnEdicion);
                  setPacienteSeleccionado(guardado);
                  setResultados((prev) =>
                    editando
                      ? prev.map((item) => (item.id === guardado.id ? guardado : item))
                      : [guardado, ...prev],
                  );
                  limpiarFormularioPaciente();
                  setModoPaciente('BUSCAR');
                }}
              />
            )}
          </div>

          {/* PASO B: Servicio, Fecha y Franja de 45 min */}
          <form onSubmit={handleConfirmarCita} className="space-y-4 pt-2 border-t border-slate-100">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 block">
              2. Servicio y Franja Horaria (45 min)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                  <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                  Servicio Terapéutico *
                </label>
                <select
                  value={servicioId}
                  onChange={(e) => setServicioId(e.target.value)}
                  className="input-fecha-animado w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  {servicios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre} ({s.duracionMinutos} min)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-teal-600" />
                  Fecha de la Cita *
                </label>
                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="input-fecha-animado w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                />
              </div>
            </div>

            {/* Selector visual de franjas de 45 min con bloque de receso */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-teal-600" />
                  Franjas disponibles *
                </span>
                {disponibilidad?.bloqueReceso && (
                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                    <Coffee className="w-3 h-3" />
                    Receso: {disponibilidad.bloqueReceso.inicio} – {disponibilidad.bloqueReceso.fin}
                  </span>
                )}
              </div>

              {cargandoFranjas ? (
                <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                  Cargando franjas del día...
                </div>
              ) : !disponibilidad?.abierto ? (
                <div className="p-3 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold text-center">
                  {disponibilidad?.motivoCierre || 'Consultorio cerrado en esta fecha.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {disponibilidad.franjas.map((f) => {
                    const seleccionada = horaInicio === f.horaInicio;
                    return (
                      <button
                        key={f.horaInicio}
                        type="button"
                        disabled={!f.disponible}
                        onClick={() => setHoraInicio(f.horaInicio)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${seleccionada
                          ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                          : f.disponible
                            ? 'bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50/40'
                            : 'bg-slate-100 text-slate-400 border-slate-100 cursor-not-allowed line-through'
                          }`}
                      >
                        {f.horaInicio}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Repetición de la cita */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-teal-600" />
                    Repetir
                  </label>
                  <select
                    value={frecuenciaRepeticion}
                    onChange={(e) =>
                      setFrecuenciaRepeticion(
                        e.target.value as FrecuenciaRepeticion,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <option value="NUNCA">Nunca</option>
                    <option value="CADA_HORA">Cada hora</option>
                    <option value="CADA_DIA">Cada día</option>
                    <option value="ENTRE_SEMANA">Entre semana</option>
                    <option value="FINES_DE_SEMANA">Fines de semana</option>
                    <option value="CADA_SEMANA">Cada semana</option>
                    <option value="CADA_DOS_SEMANAS">Cada dos semanas</option>
                    <option value="CADA_MES">Cada mes</option>
                    <option value="CADA_3_MESES">Cada 3 meses</option>
                    <option value="CADA_6_MESES">Cada 6 meses</option>
                    <option value="CADA_ANIO">Cada año</option>
                    <option value="PERSONALIZADO">Personalizado</option>
                  </select>
                </div>

                {frecuenciaRepeticion !== 'NUNCA' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Terminar repetición
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={tipoFinRepeticion}
                        onChange={(e) =>
                          setTipoFinRepeticion(
                            e.target.value as TipoFinRepeticion,
                          )
                        }
                        className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                      >
                        <option value="CANTIDAD">Después de</option>
                        <option value="FECHA">En fecha</option>
                      </select>

                      {tipoFinRepeticion === 'CANTIDAD' ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            type="number"
                            min={1}
                            max={52}
                            value={cantidadRepeticiones}
                            onChange={(e) =>
                              setCantidadRepeticiones(
                                Math.min(
                                  Math.max(Number(e.target.value) || 1, 1),
                                  52,
                                ),
                              )
                            }
                            className="w-16 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 text-center"
                          />
                          <span className="text-xs font-semibold text-slate-600">
                            citas
                          </span>
                        </div>
                      ) : (
                        <input
                          type="date"
                          min={fecha}
                          value={fechaFinRepeticion}
                          onChange={(e) => setFechaFinRepeticion(e.target.value)}
                          className="input-fecha-animado flex-1 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {frecuenciaRepeticion === 'PERSONALIZADO' && (
                <div className="pt-2 border-t border-slate-200/70 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600">
                      Cada
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={intervaloPersonalizado}
                      onChange={(e) =>
                        setIntervaloPersonalizado(
                          Math.min(Math.max(Number(e.target.value) || 1, 1), 99),
                        )
                      }
                      className="w-16 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 text-center"
                    />
                    <select
                      value={unidadPersonalizada}
                      onChange={(e) =>
                        setUnidadPersonalizada(
                          e.target.value as UnidadPersonalizada,
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <option value="HORA">hora(s)</option>
                      <option value="DIA">día(s)</option>
                      <option value="SEMANA">semana(s)</option>
                      <option value="MES">mes(es)</option>
                      <option value="ANIO">año(s)</option>
                    </select>
                  </div>

                  {unidadPersonalizada === 'SEMANA' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-600 mr-1">
                        Días:
                      </span>
                      {[
                        { dia: 1, label: 'L' },
                        { dia: 2, label: 'M' },
                        { dia: 3, label: 'X' },
                        { dia: 4, label: 'J' },
                        { dia: 5, label: 'V' },
                        { dia: 6, label: 'S' },
                      ].map(({ dia, label }) => {
                        const activo = diasPersonalizados.includes(dia);
                        return (
                          <button
                            key={dia}
                            type="button"
                            onClick={() =>
                              setDiasPersonalizados((prev) =>
                                prev.includes(dia)
                                  ? prev.filter((d) => d !== dia)
                                  : [...prev, dia].sort((a, b) => a - b),
                              )
                            }
                            className={`w-7 h-7 rounded-lg text-[11px] font-extrabold border transition-colors ${
                              activo
                                ? 'bg-teal-600 text-white border-teal-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-teal-400'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {frecuenciaRepeticion !== 'NUNCA' && horaInicio && (
                <div className="pt-2 border-t border-slate-200/70 text-[11px]">
                  {cargandoPreviewRepeticion ? (
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                      Calculando fechas disponibles...
                    </div>
                  ) : previsualizacionRepeticion ? (
                    <div className="space-y-1.5">
                      <div className="font-bold text-teal-700">
                        Se agendarán {previsualizacionRepeticion.disponibles.length}{' '}
                        cita(s)
                        {previsualizacionRepeticion.disponibles.length > 0 && (
                          <span className="font-normal text-slate-600">
                            {' '}
                            (
                            {previsualizacionRepeticion.disponibles
                              .slice(0, 4)
                              .map((d) => `${d.fecha} ${d.horaInicio}`)
                              .join(', ')}
                            {previsualizacionRepeticion.disponibles.length > 4
                              ? `, +${previsualizacionRepeticion.disponibles.length - 4} más`
                              : ''}
                            )
                          </span>
                        )}
                      </div>
                      {previsualizacionRepeticion.omitidas.length > 0 && (
                        <div className="text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                          {previsualizacionRepeticion.omitidas.length} fecha(s)
                          omitida(s) por cierre, festivo o cruce:{' '}
                          {previsualizacionRepeticion.omitidas
                            .slice(0, 2)
                            .map((o) => `${o.fecha} (${o.horaInicio})`)
                            .join(', ')}
                          {previsualizacionRepeticion.omitidas.length > 2
                            ? '...'
                            : ''}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onCerrar}
                className="flex-1 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando || !pacienteSeleccionado || !horaInicio}
                className="flex-1 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-[#0F766E] to-[#14B8A6] shadow-md hover:shadow-lg transition-all text-xs flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {guardando && <Loader2 className="w-4 h-4 animate-spin" />}
                Guardar Cita
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
