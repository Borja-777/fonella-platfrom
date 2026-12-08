
'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Users,
  LoaderCircle,
  AlertCircle,
  AlertTriangle,
  UserRound,
  RefreshCw,
  Plus,
  Pencil,
  Inbox,
  CheckCircle2,
  Trash2,
  X,
  CalendarClock,
  ChevronDown,
} from 'lucide-react';
import {
  apiService,
  DisponibilidadDia,
  Paciente,
  ServicioTerapeutico,
  SolicitudCita,
} from '@/services/api';
import { obtenerHoyColombia } from '@/app/(panel)/agenda/components/agendaUtils';
import {
  limpiarEntradaDocumento,
  limpiarEntradaTelefono,
  validarDocumentoColombia,
  validarFechaNacimientoColombia,
  validarTelefonoColombia,
  validarTextoPersonaColombia,
} from '@/utils/validaciones-colombia';
import ContadorAnimado from '@/components/ui/ContadorAnimado';
import FormularioPaciente from '@/components/pacientes/FormularioPaciente';

export default function PacientesPage() {
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');
  const [vistaActiva, setVistaActiva] = useState<'directorio' | 'solicitudes'>('directorio');
  const [modalNuevoPaciente, setModalNuevoPaciente] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [menuPacienteId, setMenuPacienteId] = useState<string | null>(null);
  const [menuPacientePos, setMenuPacientePos] = useState<{ top: number; left: number } | null>(null);
  const [pacienteAEliminar, setPacienteAEliminar] = useState<Paciente | null>(null);
  const [eliminandoPaciente, setEliminandoPaciente] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<'TODOS' | 'ACTIVO' | 'INACTIVO'>('TODOS');
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState<string | null>(null);

  const handleToggleEstadoPaciente = async (paciente: Paciente) => {
    const nuevoEstado = paciente.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    setCambiandoEstadoId(paciente.id);
    setError('');
    try {
      await apiService.cambiarEstadoPaciente(paciente.id, nuevoEstado);
      await cargarPacientes(busqueda.trim() || undefined);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cambiar el estado del paciente.');
    } finally {
      setCambiandoEstadoId(null);
    }
  };

  useEffect(() => {
    setMounted(true);
    const syncDesdeUrl = () => {
      if (typeof window === 'undefined') return;
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'solicitudes') {
        setVistaActiva('solicitudes');
        setMensajeBandeja('');
        setErrorModalSolicitud('');
        cargarSolicitudesWeb();
      } else {
        setVistaActiva('directorio');
      }
    };
    const onTabEvent = (e: Event) => {
      const det = (e as CustomEvent<string>).detail;
      if (det === 'solicitudes') {
        setVistaActiva('solicitudes');
        setMensajeBandeja('');
        setErrorModalSolicitud('');
        cargarSolicitudesWeb();
      } else if (det === 'directorio') {
        setVistaActiva('directorio');
      }
    };
    syncDesdeUrl();
    window.addEventListener('fonella-pacientes-tab', onTabEvent);
    window.addEventListener('popstate', syncDesdeUrl);

    const cerrarMenu = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.menu-paciente-acciones')) {
        setMenuPacienteId(null);
        setMenuPacientePos(null);
      }
    };
    const cerrarEnScroll = () => {
      setMenuPacienteId(null);
      setMenuPacientePos(null);
    };
    document.addEventListener('click', cerrarMenu);
    window.addEventListener('scroll', cerrarEnScroll, true);
    window.addEventListener('resize', cerrarEnScroll);
    return () => {
      window.removeEventListener('fonella-pacientes-tab', onTabEvent);
      window.removeEventListener('popstate', syncDesdeUrl);
      document.removeEventListener('click', cerrarMenu);
      window.removeEventListener('scroll', cerrarEnScroll, true);
      window.removeEventListener('resize', cerrarEnScroll);
    };
  }, []);

  const handleConfirmarEliminarPaciente = async () => {
    if (!pacienteAEliminar) return;
    setEliminandoPaciente(true);
    setError('');
    try {
      await apiService.eliminarPaciente(pacienteAEliminar.id);
      setPacienteAEliminar(null);
      await cargarPacientes(busqueda.trim() || undefined);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el paciente.');
    } finally {
      setEliminandoPaciente(false);
    }
  };
  const [pacienteEditar, setPacienteEditar] = useState<Paciente | null>(null);
  const [solicitudesWeb, setSolicitudesWeb] = useState<SolicitudCita[]>([]);
  const [serviciosCatalogo, setServiciosCatalogo] = useState<ServicioTerapeutico[]>([]);
  const [modalSolicitudesAbierto, setModalSolicitudesAbierto] = useState(false);
  const [solicitudEditando, setSolicitudEditando] = useState<SolicitudCita | null>(null);
  const [solicitudAprobando, setSolicitudAprobando] = useState<SolicitudCita | null>(null);
  const [aprobacionServicioId, setAprobacionServicioId] = useState('');
  const [aprobacionFecha, setAprobacionFecha] = useState('');
  const [aprobacionHora, setAprobacionHora] = useState('09:00');
  const [disponibilidadAprobacion, setDisponibilidadAprobacion] = useState<DisponibilidadDia | null>(null);
  const [cargandoFranjas, setCargandoFranjas] = useState(false);
  const [procesandoSolicitudId, setProcesandoSolicitudId] = useState<string | null>(null);
  const [mensajeBandeja, setMensajeBandeja] = useState('');
  const [errorModalSolicitud, setErrorModalSolicitud] = useState('');

  const cargarPacientes = async (termino?: string) => {
    try {
      setError('');

      if (termino) {
        setBuscando(true);
      } else {
        setCargando(true);
      }

      const respuesta = await apiService.buscarPacientes(termino || undefined, true);
      setPacientes(respuesta);
    } catch (err) {
      console.error('Error al cargar pacientes:', err);
      setError(
        'No fue posible cargar el directorio. Verifica tu conexión e inténtalo nuevamente.'
      );
    } finally {
      setCargando(false);
      setBuscando(false);
    }
  };


  const FRANJAS_CONSULTORIO = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

  const cargarSolicitudesWeb = async () => {
    try {
      const [listaSol, listaServ] = await Promise.all([
        apiService.listarSolicitudesCita(),
        apiService.listarServiciosCitas().catch(() => []),
      ]);
      setSolicitudesWeb(listaSol);
      setServiciosCatalogo(listaServ);
    } catch (err) {
      console.error('Error al cargar solicitudes web:', err);
    }
  };

  const busquedaInicialRef = useRef(true);

  useEffect(() => {
    cargarPacientes();
    cargarSolicitudesWeb();
  }, []);

  useEffect(() => {
    if (busquedaInicialRef.current) {
      busquedaInicialRef.current = false;
      return;
    }

    const termino = busqueda.trim();
    if (termino.length > 0 && termino.length < 3) {
      return;
    }

    const timer = setTimeout(() => {
      cargarPacientes(termino || undefined);
    }, 300);

    return () => clearTimeout(timer);
  }, [busqueda]);

  const solicitudesPendientes = solicitudesWeb.filter((s) => s.estado === 'PENDIENTE');

  const cargarFranjasParaFecha = async (fechaStr: string) => {
    if (!fechaStr) return;
    setCargandoFranjas(true);
    try {
      const disp = await apiService.obtenerDisponibilidadAgenda(fechaStr);
      setDisponibilidadAprobacion(disp);
      const primeraLibre = disp.franjas?.find((f) => f.disponible)?.horaInicio;
      if (primeraLibre) {
        setAprobacionHora(primeraLibre);
      }
    } catch {
      setDisponibilidadAprobacion(null);
    } finally {
      setCargandoFranjas(false);
    }
  };

  const abrirModalConfirmarCita = (sol: SolicitudCita) => {
    setErrorModalSolicitud('');
    setSolicitudEditando(null);
    setSolicitudAprobando(sol);

    const servMatch =
      serviciosCatalogo.find(
        (sv) => sv.nombre.toLowerCase() === sol.servicioInteres.toLowerCase(),
      ) || serviciosCatalogo[0];
    setAprobacionServicioId(servMatch?.id || '');

    const hoy = obtenerHoyColombia();
    const fechaInicial =
      sol.fechaAcordada && sol.fechaAcordada.slice(0, 10) >= hoy
        ? sol.fechaAcordada.slice(0, 10)
        : hoy;
    setAprobacionFecha(fechaInicial);
    setAprobacionHora(sol.horaAcordada || '09:00');
    cargarFranjasParaFecha(fechaInicial);
  };

  const guardarEdicionSolicitud = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!solicitudEditando) return;
    setErrorModalSolicitud('');

    const errDoc = validarDocumentoColombia(
      solicitudEditando.numeroDocumento,
      solicitudEditando.tipoDocumento,
      'El documento del paciente',
    );
    if (errDoc) {
      setErrorModalSolicitud(errDoc);
      return;
    }

    const errNomSol = validarTextoPersonaColombia(solicitudEditando.nombres, 'Los nombres del paciente');
    if (errNomSol) {
      setErrorModalSolicitud(errNomSol);
      return;
    }

    const errApeSol = validarTextoPersonaColombia(solicitudEditando.apellidos, 'Los apellidos del paciente');
    if (errApeSol) {
      setErrorModalSolicitud(errApeSol);
      return;
    }

    const errFechaSol = validarFechaNacimientoColombia(
      solicitudEditando.fechaNacimiento.slice(0, 10),
      obtenerHoyColombia(),
      'La fecha de nacimiento',
    );
    if (errFechaSol) {
      setErrorModalSolicitud(errFechaSol);
      return;
    }

    if (solicitudEditando.telefonoContacto) {
      const errTel = validarTelefonoColombia(
        solicitudEditando.telefonoContacto,
        'El teléfono de contacto',
      );
      if (errTel) {
        setErrorModalSolicitud(errTel);
        return;
      }
    }

    if (solicitudEditando.esMenorEdad && solicitudEditando.acudienteTelefono) {
      const errTelAcu = validarTelefonoColombia(
        solicitudEditando.acudienteTelefono,
        'El teléfono del acudiente',
      );
      if (errTelAcu) {
        setErrorModalSolicitud(errTelAcu);
        return;
      }
    }

    setProcesandoSolicitudId(solicitudEditando.id);
    setMensajeBandeja('');
    try {
      await apiService.actualizarSolicitudCita(solicitudEditando.id, {
        tipoDocumento: solicitudEditando.tipoDocumento,
        numeroDocumento: solicitudEditando.numeroDocumento,
        nombres: solicitudEditando.nombres,
        apellidos: solicitudEditando.apellidos,
        fechaNacimiento: solicitudEditando.fechaNacimiento.slice(0, 10),
        telefonoContacto: solicitudEditando.telefonoContacto || undefined,
        email: solicitudEditando.email || undefined,
        ciudad: solicitudEditando.ciudad,
        acudienteNombres: solicitudEditando.acudienteNombres || undefined,
        acudienteApellidos: solicitudEditando.acudienteApellidos || undefined,
        acudienteNumeroDocumento: solicitudEditando.acudienteNumeroDocumento || undefined,
        acudienteTelefono: solicitudEditando.acudienteTelefono || undefined,
        fechaAcordada: solicitudEditando.fechaAcordada
          ? solicitudEditando.fechaAcordada.slice(0, 10)
          : undefined,
        motivoConsulta: solicitudEditando.motivoConsulta,
      });
      setSolicitudEditando(null);
      setMensajeBandeja('Pre-registro actualizado correctamente.');
      await cargarSolicitudesWeb();
    } catch (err) {
      setErrorModalSolicitud(
        err instanceof Error ? err.message : 'No se pudo actualizar la solicitud.',
      );
    } finally {
      setProcesandoSolicitudId(null);
    }
  };

  const confirmarAprobacionYCita = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!solicitudAprobando) return;
    if (!aprobacionServicioId || !aprobacionFecha || !aprobacionHora) {
      setErrorModalSolicitud('Selecciona servicio, fecha y franja horaria.');
      return;
    }
    setProcesandoSolicitudId(solicitudAprobando.id);
    setMensajeBandeja('');
    setErrorModalSolicitud('');
    try {
      const resp = await apiService.aprobarSolicitudCita(solicitudAprobando.id, {
        servicioId: aprobacionServicioId,
        fechaAcordada: aprobacionFecha,
        horaAcordada: aprobacionHora,
      });
      setMensajeBandeja(resp.mensaje);
      setSolicitudAprobando(null);
      await Promise.all([
        cargarSolicitudesWeb(),
        cargarPacientes(busqueda.trim() || undefined),
      ]);
    } catch (err) {
      setErrorModalSolicitud(
        err instanceof Error ? err.message : 'No se pudo aprobar y agendar la cita.',
      );
    } finally {
      setProcesandoSolicitudId(null);
    }
  };

  const eliminarSolicitud = async (id: string) => {
    setProcesandoSolicitudId(id);
    setMensajeBandeja('');
    try {
      await apiService.eliminarSolicitudCita(id);
      setMensajeBandeja('Solicitud web descartada y eliminada.');
      await cargarSolicitudesWeb();
    } catch (err) {
      setErrorModalSolicitud(
        err instanceof Error ? err.message : 'No se pudo eliminar la solicitud.',
      );
    } finally {
      setProcesandoSolicitudId(null);
    }
  };


  const nombreCompleto = (paciente: Paciente) =>
    `${paciente.nombres} ${paciente.apellidos}`;

  const obtenerRemision = (tipo: Paciente['tipoRemision']) => {
    switch (tipo) {
      case 'REMISION_EXTERNA':
        return 'Remisión médica';
      case 'ESCOLAR':
        return 'Remisión escolar';
      default:
        return 'Particular';
    }
  };



  return (
    <>
      <div className="w-full max-w-[1240px] mx-auto space-y-6">

        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-3xl border border-[#136A7B]/25 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)]">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0AA896] to-[#136A7B] text-white flex items-center justify-center shadow-md shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#094A57]">
                Directorio de Pacientes
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                Consulta y gestiona pacientes y solicitudes web.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center shrink-0">
            <div className="h-[42px] flex items-center justify-center gap-2 rounded-2xl border border-[#136A7B]/25 bg-white px-4 text-xs sm:text-sm font-bold text-[#094A57] shadow-[0_6px_16px_-3px_rgba(9,74,87,0.16),0_2px_6px_-1px_rgba(9,74,87,0.08)] shrink-0">
              <Users size={17} className="text-[#0AA896]" />
              <span>Pacientes</span>
              <span className="rounded-full bg-[#E6F5F1] px-2 py-0.5 text-xs font-black text-[#094A57]">
                <ContadorAnimado valor={pacientes.length} duracion={600} />
              </span>
            </div>

            <button
              type="button"
              onClick={() => setModalNuevoPaciente(true)}
              className="btn-sheen h-[42px] flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0AA896] to-[#136A7B] hover:from-[#099686] hover:to-[#0f5563] px-5 text-xs sm:text-sm font-bold text-white shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] transition-all shrink-0 cursor-pointer"
            >
              <Plus size={18} />
              Nuevo paciente
            </button>
          </div>
        </div>

        {vistaActiva === 'directorio' && (
          <>
            {/* Buscador */}
        <div className="rounded-2xl border border-[#136A7B]/25 bg-white p-4 shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] md:p-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1 group">
              <Search
                size={20}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#0AA896] transition-colors"
              />

              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, apellido o documento..."
                className="w-full rounded-xl border border-slate-300 bg-slate-100/90 py-3 pl-12 pr-10 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:bg-white focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20"
              />

              {buscando && (
                <LoaderCircle
                  size={18}
                  className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-[#0AA896]"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                cargarPacientes();
              }}
              disabled={cargando || buscando}
              title="Actualizar directorio"
              className="flex items-center justify-center gap-2 rounded-xl border border-[#136A7B]/35 bg-white px-4 py-3 text-sm font-semibold text-[#094A57] shadow-[0_6px_16px_-3px_rgba(9,74,87,0.25),0_2px_6px_-1px_rgba(9,74,87,0.14)] transition hover:bg-[#F2F9F8] hover:shadow-[0_10px_22px_-4px_rgba(9,74,87,0.32)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={17} />
              Actualizar
            </button>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            Ingresa al menos 3 caracteres para buscar un paciente.
          </p>
        </div>

        {/* Mensaje de error */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Tabla */}
        <div className="overflow-hidden rounded-3xl border border-[#136A7B]/25 bg-white shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-[#136A7B]">
                Pacientes registrados
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Información general del directorio
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'TODOS', label: `Todos (${pacientes.length})` },
                  {
                    id: 'ACTIVO',
                    label: `Activos (${pacientes.filter((p) => p.estado === 'ACTIVO').length})`,
                  },
                  {
                    id: 'INACTIVO',
                    label: `Inactivos (${pacientes.filter((p) => p.estado === 'INACTIVO').length})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltroEstado(f.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    filtroEstado === f.id
                      ? 'bg-[#094A57] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#094A57]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {cargando ? (
            <div className="p-5 space-y-3" aria-busy="true" aria-label="Cargando pacientes">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="gp-skel h-10 w-10 rounded-full shrink-0" />
                  <div className="gp-skel h-4 flex-1 rounded-full" />
                  <div className="gp-skel h-4 w-24 rounded-full hidden sm:block" />
                </div>
              ))}
            </div>
          ) : pacientes.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="gp-vacio-ico mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F5F1] text-[#0AA896]">
                <UserRound size={30} />
              </div>
              <h3 className="font-semibold text-gray-700">
                No se encontraron pacientes
              </h3>
              <p className="mt-2 max-w-md text-sm text-gray-400">
                {busqueda
                  ? 'No hay resultados para esta búsqueda. Intenta con otro nombre o documento.'
                  : 'Cuando se registren pacientes, aparecerán aquí.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <span>Paciente</span>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Documento</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Edad</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Contacto</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Acudiente</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Remisión</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Estado</span>
                      </div>
                    </th>
                    <th className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="h-3.5 w-[2px] bg-white/60 shrink-0" />
                        <span>Acciones</span>
                      </div>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {pacientes
                    .filter((p) => filtroEstado === 'TODOS' || p.estado === filtroEstado)
                    .map((paciente) => {
                    const acudientePrincipal =
                      paciente.acudientes?.find((a) => a.esPrincipal) ||
                      paciente.acudientes?.[0];

                    return (
                      <tr
                        key={paciente.id}
                        className="transition hover:bg-[#FAF6F0]/60"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="gp-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold">
                              {paciente.nombres.charAt(0)}
                              {paciente.apellidos.charAt(0)}
                            </div>
                            <span className="font-semibold text-gray-700">
                              {nombreCompleto(paciente)}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          <span className="font-medium">{paciente.tipoDocumento}</span>
                          <p className="text-xs text-gray-400">
                            {paciente.numeroDocumento}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {paciente.edad !== undefined
                            ? `${paciente.edad} años`
                            : '—'}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {paciente.telefonoContacto || '—'}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {acudientePrincipal ? (
                            <div>
                              <p className="font-medium">
                                {acudientePrincipal.acudiente.nombres}{' '}
                                {acudientePrincipal.acudiente.apellidos}
                              </p>
                              <p className="text-xs text-gray-400">
                                {acudientePrincipal.acudiente.telefonoPrincipal}
                              </p>
                            </div>
                          ) : (
                            'No registra'
                          )}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {obtenerRemision(paciente.tipoRemision)}
                        </td>

                        <td className="px-5 py-4">
                          {paciente.estado === 'ACTIVO' ? (
                            <span className="pop-in inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                              <span>ACTIVO</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                              <span>INACTIVO</span>
                            </span>
                          )}
                        </td>
                    <td className="px-5 py-4">
                      <div className="relative inline-block text-left menu-paciente-acciones">
                        <div className="inline-flex items-stretch rounded-xl border border-[#136A7B]/40 bg-white shadow-[0_4px_10px_-2px_rgba(9,74,87,0.16)] hover:shadow-[0_6px_14px_-2px_rgba(9,74,87,0.24)] transition-all overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setPacienteEditar(paciente)}
                            className="px-3 py-1.5 text-xs font-bold text-[#094A57] hover:bg-[#F2F9F8] transition-colors flex items-center gap-1.5 cursor-pointer"
                            title="Editar paciente"
                          >
                            <Pencil size={13} />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (menuPacienteId === paciente.id) {
                                setMenuPacienteId(null);
                                setMenuPacientePos(null);
                              } else {
                                const splitButton = e.currentTarget.parentElement || e.currentTarget;
                                const rect = splitButton.getBoundingClientRect();
                                const abrirArriba = window.innerHeight - rect.bottom < 120;
                                setMenuPacienteId(paciente.id);
                                setMenuPacientePos({
                                  top: abrirArriba ? Math.round(rect.top - 96) : Math.round(rect.bottom + 4),
                                  left: Math.round(rect.right - 176),
                                });
                              }
                            }}
                            className="px-2 py-1.5 border-l border-[#136A7B]/25 text-[#094A57] hover:bg-[#F2F9F8] transition-colors flex items-center justify-center cursor-pointer"
                            title="Ver más opciones"
                          >
                            <ChevronDown
                              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                menuPacienteId === paciente.id ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>


        <p className="text-xs text-slate-600 font-medium px-1">
          El directorio muestra los resultados disponibles según los permisos de tu cuenta.
        </p>
          </>
        )}

        {vistaActiva === 'solicitudes' && (
          <div className="gi-tab rounded-3xl border border-[#136A7B]/25 bg-white/95 backdrop-blur-md shadow-[0_12px_28px_-6px_rgba(9,74,87,0.14),0_4px_10px_-3px_rgba(9,74,87,0.08)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#0B5563] via-[#136A7B] to-[#1B8596] px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-white/15 p-2">
                  <Inbox size={20} />
                </div>
                <div>
                  <h2 className="font-bold text-sm sm:text-base">
                    Solicitudes web de cita ({solicitudesPendientes.length} pendientes)
                  </h2>
                  <p className="text-xs text-white/80">
                    Revisa, edita o aprueba los pre-registros enviados desde el portal público
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cargarSolicitudesWeb}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
              >
                <RefreshCw size={14} />
                Actualizar
              </button>
            </div>

            <div className="p-6 space-y-4">
              {mensajeBandeja && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  {mensajeBandeja}
                </div>
              )}

              {errorModalSolicitud && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  {errorModalSolicitud}
                </div>
              )}

              {solicitudAprobando ? (
                <form
                  onSubmit={confirmarAprobacionYCita}
                  className="space-y-4 rounded-2xl border border-[#0AA896]/35 bg-[#F2F9F8]/70 p-5"
                >
                  <div className="flex items-center justify-between border-b border-[#136A7B]/15 pb-3">
                    <div>
                      <h3 className="text-sm font-black text-[#094A57]">
                        Confirmar paciente y agendar cita en consultorio
                      </h3>
                      <p className="text-xs text-slate-600">
                        Paciente:{' '}
                        <strong>
                          {solicitudAprobando.nombres} {solicitudAprobando.apellidos}
                        </strong>{' '}
                        ({solicitudAprobando.tipoDocumento} {solicitudAprobando.numeroDocumento})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSolicitudAprobando(null)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Volver a la lista
                    </button>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
                    <strong>Disponibilidad enviada por el paciente:</strong>{' '}
                    {solicitudAprobando.fechaAcordada
                      ? solicitudAprobando.fechaAcordada.slice(0, 10)
                      : 'Sin fecha'}{' '}
                    · <strong>{solicitudAprobando.horaSugerida}</strong> (
                    {solicitudAprobando.jornadaPreferida})
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#094A57]">
                        Servicio Terapéutico *
                      </label>
                      <select
                        required
                        value={aprobacionServicioId}
                        onChange={(e) => setAprobacionServicioId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"
                      >
                        {serviciosCatalogo.map((srv) => (
                          <option key={srv.id} value={srv.id}>
                            {srv.nombre} ({srv.duracionMinutos} min)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#094A57]">
                        Fecha de la Cita *
                      </label>
                      <input
                        type="date"
                        required
                        min={obtenerHoyColombia()}
                        value={aprobacionFecha}
                        onChange={(e) => {
                          setAprobacionFecha(e.target.value);
                          cargarFranjasParaFecha(e.target.value);
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#094A57]">
                        Franjas disponibles (45 min) *
                      </label>
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        Receso: 12:00 – 14:00
                      </span>
                    </div>

                    {cargandoFranjas ? (
                      <p className="text-xs text-slate-500">
                        Consultando disponibilidad del día...
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {(disponibilidadAprobacion?.franjas?.length
                          ? disponibilidadAprobacion.franjas
                          : FRANJAS_CONSULTORIO.map((h) => ({
                              horaInicio: h,
                              disponible: true,
                            }))
                        ).map((franja) => {
                          const seleccionada = aprobacionHora === franja.horaInicio;
                          return (
                            <button
                              key={franja.horaInicio}
                              type="button"
                              disabled={!franja.disponible}
                              onClick={() => setAprobacionHora(franja.horaInicio)}
                              className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                                !franja.disponible
                                  ? 'border-slate-200 bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                                  : seleccionada
                                    ? 'border-[#0AA896] bg-[#0AA896] text-white shadow-xs cursor-pointer'
                                    : 'border-[#136A7B]/25 bg-white text-[#094A57] hover:border-[#0AA896] cursor-pointer'
                              }`}
                            >
                              {franja.horaInicio}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#094A57]">
                      Repetir
                    </label>
                    <select
                      disabled
                      value="NUNCA"
                      className="w-full sm:w-64 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600 cursor-not-allowed"
                    >
                      <option value="NUNCA">Nunca (Cita única asistida)</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSolicitudAprobando(null)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={procesandoSolicitudId === solicitudAprobando.id}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0AA896] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#088F80] disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 size={15} />
                      Confirmar paciente y guardar cita
                    </button>
                  </div>
                </form>
              ) : solicitudEditando ? (
                <form
                  onSubmit={guardarEdicionSolicitud}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-bold text-[#094A57]">
                      Editando pre-registro de {solicitudEditando.nombres}{' '}
                      {solicitudEditando.apellidos}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setSolicitudEditando(null);
                        setErrorModalSolicitud('');
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Volver a la lista
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Nombres
                      </label>
                      <input
                        required
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                        value={solicitudEditando.nombres}
                        onChange={(e) =>
                          setSolicitudEditando({
                            ...solicitudEditando,
                            nombres: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Apellidos
                      </label>
                      <input
                        required
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                        value={solicitudEditando.apellidos}
                        onChange={(e) =>
                          setSolicitudEditando({
                            ...solicitudEditando,
                            apellidos: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Documento ({solicitudEditando.tipoDocumento})
                      </label>
                      <input
                        required
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                        value={solicitudEditando.numeroDocumento}
                        onChange={(e) =>
                          setSolicitudEditando({
                            ...solicitudEditando,
                            numeroDocumento: limpiarEntradaDocumento(
                              e.target.value,
                              solicitudEditando.tipoDocumento,
                            ),
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Teléfono contacto
                      </label>
                      <input
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                        value={solicitudEditando.telefonoContacto || ''}
                        onChange={(e) =>
                          setSolicitudEditando({
                            ...solicitudEditando,
                            telefonoContacto: limpiarEntradaTelefono(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Fecha preferida
                      </label>
                      <input
                        type="date"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                        value={
                          solicitudEditando.fechaAcordada
                            ? solicitudEditando.fechaAcordada.slice(0, 10)
                            : ''
                        }
                        onChange={(e) =>
                          setSolicitudEditando({
                            ...solicitudEditando,
                            fechaAcordada: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  {solicitudEditando.esMenorEdad && (
                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-amber-900">
                          Nombres acudiente
                        </label>
                        <input
                          className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800"
                          value={solicitudEditando.acudienteNombres || ''}
                          onChange={(e) =>
                            setSolicitudEditando({
                              ...solicitudEditando,
                              acudienteNombres: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-amber-900">
                          Apellidos acudiente
                        </label>
                        <input
                          className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800"
                          value={solicitudEditando.acudienteApellidos || ''}
                          onChange={(e) =>
                            setSolicitudEditando({
                              ...solicitudEditando,
                              acudienteApellidos: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-amber-900">
                          Teléfono acudiente
                        </label>
                        <input
                          className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800"
                          value={solicitudEditando.acudienteTelefono || ''}
                          onChange={(e) =>
                            setSolicitudEditando({
                              ...solicitudEditando,
                              acudienteTelefono: limpiarEntradaTelefono(e.target.value),
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSolicitudEditando(null);
                        setErrorModalSolicitud('');
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={procesandoSolicitudId === solicitudEditando.id}
                      className="rounded-xl bg-[#136A7B] px-5 py-2 text-xs font-bold text-white hover:bg-[#0E5664]"
                    >
                      Guardar cambios
                    </button>
                  </div>
                </form>
              ) : solicitudesWeb.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  No hay solicitudes web registradas todavía.
                </div>
              ) : (
                <div className="space-y-3">
                  {solicitudesWeb.map((sol) => (
                    <div
                      key={sol.id}
                      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#094A57]">
                            {sol.nombres} {sol.apellidos}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                            {sol.tipoDocumento} {sol.numeroDocumento} · {sol.edad ?? ''} años
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              sol.estado === 'PENDIENTE'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {sol.estado}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <strong>Servicio:</strong> {sol.servicioInteres} ·{' '}
                          <strong>Preferencia:</strong> {sol.jornadaPreferida} ({sol.horaSugerida})
                        </p>
                        <p className="text-xs text-slate-500">
                          <strong>Contacto:</strong>{' '}
                          {sol.telefonoContacto || sol.acudienteTelefono || '—'}
                          {sol.esMenorEdad && sol.acudienteNombres
                            ? ` · Acudiente: ${sol.acudienteNombres} ${sol.acudienteApellidos || ''} (${sol.acudienteParentesco || 'Acudiente'})`
                            : ''}
                        </p>
                        {sol.fechaAcordada && sol.horaAcordada && (
                          <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#0AA896]">
                            <CalendarClock size={13} />
                            Cita acordada: {sol.fechaAcordada.slice(0, 10)} a las {sol.horaAcordada}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {sol.estado === 'PENDIENTE' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setErrorModalSolicitud('');
                                setSolicitudEditando(sol);
                              }}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={procesandoSolicitudId === sol.id}
                              onClick={() => abrirModalConfirmarCita(sol)}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#0AA896] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#088F80] cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 size={13} />
                              Aprobar y agendar
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={procesandoSolicitudId === sol.id}
                          onClick={() => eliminarSolicitud(sol.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal para registrar y editar pacientes */}
      <FormularioPaciente
        abierto={modalNuevoPaciente}
        onCerrar={() => setModalNuevoPaciente(false)}
        onPacienteCreado={() => {
          cargarPacientes(busqueda.trim() || undefined);
        }}
      />

      <FormularioPaciente
        abierto={!!pacienteEditar}
        pacienteEditar={pacienteEditar}
        onPacienteCreado={() => {
          setPacienteEditar(null);
          cargarPacientes(busqueda.trim() || undefined);
        }}
        onCerrar={() => setPacienteEditar(null)}
      />

      {mounted && menuPacienteId && menuPacientePos && typeof document !== 'undefined' && createPortal(
        (() => {
          const pSel = pacientes.find((p) => p.id === menuPacienteId);
          if (!pSel) return null;
          return (
            <div
              style={{
                position: 'fixed',
                top: `${menuPacientePos.top}px`,
                left: `${menuPacientePos.left}px`,
                width: '176px',
              }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 z-[9999] text-left divide-y divide-slate-100 animate-fade-in menu-paciente-acciones"
            >
              <div className="py-0.5">
                {pSel.estado === 'ACTIVO' ? (
                  <button
                    type="button"
                    disabled={cambiandoEstadoId === pSel.id}
                    onClick={() => {
                      setMenuPacienteId(null);
                      setMenuPacientePos(null);
                      handleToggleEstadoPaciente(pSel);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>Desactivar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={cambiandoEstadoId === pSel.id}
                    onClick={() => {
                      setMenuPacienteId(null);
                      setMenuPacientePos(null);
                      handleToggleEstadoPaciente(pSel);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Activar</span>
                  </button>
                )}
              </div>
              <div className="py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuPacienteId(null);
                    setMenuPacientePos(null);
                    setPacienteAEliminar(pSel);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Eliminar paciente</span>
                </button>
              </div>
            </div>
          );
        })(),
        document.body,
      )}

      {pacienteAEliminar && (
        <div
          className="fixed inset-0 md:left-64 lg:left-72 !mt-0 z-[80] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          onClick={() => !eliminandoPaciente && setPacienteAEliminar(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#094A57]">
                  Eliminar paciente
                </h3>
                <p className="text-xs text-slate-500">
                  Esta acción retirará al paciente del directorio activo.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs text-slate-700">
              ¿Seguro que deseas eliminar a{' '}
              <strong className="text-[#094A57]">
                {pacienteAEliminar.nombres} {pacienteAEliminar.apellidos}
              </strong>{' '}
              ({pacienteAEliminar.tipoDocumento} {pacienteAEliminar.numeroDocumento})?
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={eliminandoPaciente}
                onClick={() => setPacienteAEliminar(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminandoPaciente}
                onClick={handleConfirmarEliminarPaciente}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {eliminandoPaciente ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
