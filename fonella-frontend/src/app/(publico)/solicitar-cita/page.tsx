'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Check,
  CheckCircle2,
  Clock,
  ClipboardList,
  Loader2,
  ShieldCheck,
  UserCheck,
  Users,
  AlertCircle,
} from 'lucide-react';
import { generarLinkSolicitudCitaAsistida } from '@/utils/whatsapp-link';
import CirculoInteractivo from '@/components/ui/CirculoInteractivo';
import {
  apiService,
  ServicioTerapeutico,
  TipoDocumento,
  TipoRemision,
} from '@/services/api';
import { calcularEdadDesdeFecha, obtenerHoyColombia } from '@/app/(panel)/agenda/components/agendaUtils';
import {
  REGLAS_DOCUMENTO_COLOMBIA,
  limpiarEntradaDocumento,
  limpiarEntradaTelefono,
  validarCorreoElectronico,
  validarDocumentoColombia,
  validarFechaNacimientoColombia,
  validarTelefonoColombia,
  validarTextoPersonaColombia,
} from '@/utils/validaciones-colombia';

function formatearHora12h(hora24: string): string {
  if (!hora24 || !hora24.includes(':')) return hora24;
  const [hhStr, mmStr] = hora24.split(':');
  const hh = parseInt(hhStr, 10);
  const mm = mmStr.padStart(2, '0');
  if (Number.isNaN(hh)) return hora24;
  if (hh === 12) return `12:${mm} m.`;
  if (hh === 0) return `12:${mm} a.m.`;
  if (hh > 12) return `${String(hh - 12).padStart(2, '0')}:${mm} p.m.`;
  return `${String(hh).padStart(2, '0')}:${mm} a.m.`;
}

function validarHoraEnJornada(hora24: string, jornada: string): string | null {
  if (!hora24 || !hora24.includes(':')) {
    return 'Selecciona la hora en la que tienes disponibilidad.';
  }
  const [hh, mm] = hora24.split(':').map(Number);
  const minutos = hh * 60 + mm;
  const esManana = jornada.startsWith('Mañana');

  if (esManana) {
    // 08:00 a.m. (480) a 12:00 m. (720)
    if (minutos < 9 * 60 || minutos > 12 * 60) {
      return 'Para la jornada de la mañana ingresa una hora entre 08:00 a.m. y 12:00 m.';
    }
  } else {
    // 02:00 p.m. (840) a 05:15 p.m. (1035)
    if (minutos < 14 * 60 || minutos > 17 * 60 + 15) {
      return 'Para la jornada de la tarde ingresa una hora entre 02:00 p.m. y 05:15 p.m.';
    }
  }
  return null;
}

export default function SolicitarCitaPage() {
  const [pasoActual, setPasoActual] = useState(1);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const formEl = formRef.current;
      if (!formEl) return;
      const primero = formEl.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)',
      );
      primero?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [pasoActual]);

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.altKey && e.key === 'ArrowRight' && !esUltimoPaso) {
      e.preventDefault();
      avanzarPaso();
      return;
    }
    if (e.altKey && e.key === 'ArrowLeft' && pasoActual > 1) {
      e.preventDefault();
      retrocederPaso();
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      const target = e.target as HTMLElement;
      const tag = target.tagName;
      if (tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (tag !== 'INPUT' && tag !== 'SELECT') return;

      const formEl = formRef.current;
      if (!formEl) return;

      const campos = Array.from(
        formEl.querySelectorAll<HTMLElement>(
          'input:not([type="hidden"]):not(:disabled), select:not([type="hidden"]):not(:disabled), textarea:not(:disabled)',
        ),
      ).filter((el) => el.offsetParent !== null);

      const idxActual = campos.indexOf(target);
      if (idxActual !== -1 && idxActual < campos.length - 1) {
        e.preventDefault();
        campos[idxActual + 1].focus();
        return;
      }

      if (!esUltimoPaso) {
        e.preventDefault();
        avanzarPaso();
      }
    }
  };
  const [servicios, setServicios] = useState<ServicioTerapeutico[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [enviadoOk, setEnviadoOk] = useState(false);

  const [formData, setFormData] = useState({
    esMenorEdad: true,
    tipoDocumento: 'TI' as TipoDocumento,
    numeroDocumento: '',
    nombres: '',
    apellidos: '',
    fechaNacimiento: '',
    genero: 'Femenino',
    telefono: '',
    email: '',
    ciudad: 'Palmira',
    direccion: '',
    modalidadAtencion: 'CONSULTORIO' as 'CONSULTORIO' | 'DOMICILIO',
    tipoRemision: 'PARTICULAR' as TipoRemision,
    institucionRemitente: '',
    acudienteTipoDocumento: 'CC' as TipoDocumento,
    acudienteNumeroDocumento: '',
    acudienteNombres: '',
    acudienteApellidos: '',
    acudienteParentesco: 'Madre',
    acudienteTelefono: '',
    acudienteEmail: '',
    servicioInteres: 'Evaluación e intervención del lenguaje y del habla',
    jornadaPreferida: 'Mañana (9:00 a.m. - 12:00 m.)',
    fechaPreferida: '',
    horaSugerida: '09:00',
    motivoBreve: '',
  });

  const [estadoEmailPaciente, setEstadoEmailPaciente] = useState<{
    estado: 'IDLE' | 'VALIDANDO' | 'VALIDO' | 'ERROR';
    mensaje?: string;
  }>({ estado: 'IDLE' });
  const [estadoEmailAcudiente, setEstadoEmailAcudiente] = useState<{
    estado: 'IDLE' | 'VALIDANDO' | 'VALIDO' | 'ERROR';
    mensaje?: string;
  }>({ estado: 'IDLE' });

  const validarCorreoEnLinea = async (
    valor: string,
    setEstado: React.Dispatch<
      React.SetStateAction<{
        estado: 'IDLE' | 'VALIDANDO' | 'VALIDO' | 'ERROR';
        mensaje?: string;
      }>
    >,
  ) => {
    const limpio = valor.trim();
    if (!limpio) {
      setEstado({ estado: 'IDLE' });
      return true;
    }
    setEstado({ estado: 'VALIDANDO', mensaje: 'Verificando correo...' });
    try {
      await apiService.validarEmail(limpio);
      setEstado({ estado: 'VALIDO', mensaje: 'Correo verificado' });
      return true;
    } catch (err) {
      setEstado({
        estado: 'ERROR',
        mensaje:
          err instanceof Error ? err.message : 'El correo no es válido o no existe.',
      });
      return false;
    }
  };

  const hoyColombia = obtenerHoyColombia();
  const [anioHoy, mesHoy, diaHoy] = hoyColombia.split('-').map(Number);
  const fechaMinimaMenor = new Date(Date.UTC(anioHoy - 18, mesHoy - 1, diaHoy + 1))
    .toISOString()
    .slice(0, 10);
  const fechaMaximaAdulto = new Date(Date.UTC(anioHoy - 18, mesHoy - 1, diaHoy))
    .toISOString()
    .slice(0, 10);
  const edadCalculada = calcularEdadDesdeFecha(formData.fechaNacimiento);

  useEffect(() => {
    const servicioParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('servicio')?.trim()
        : null;

    if (servicioParam) {
      setFormData((prev) => ({
        ...prev,
        servicioInteres: servicioParam,
      }));
    }

    apiService
      .listarServiciosPublicos()
      .then((lista) => {
        if (Array.isArray(lista) && lista.length > 0) {
          setServicios(lista);
          const coincidencia = servicioParam
            ? lista.find(
                (s) => s.nombre.trim().toLowerCase() === servicioParam.toLowerCase(),
              )
            : undefined;
          setFormData((prev) => ({
            ...prev,
            servicioInteres: coincidencia
              ? coincidencia.nombre
              : servicioParam || lista[0].nombre,
          }));
        }
      })
      .catch(() => {
        // Mantiene servicios por defecto si el catalogo publico no responde
      });
  }, []);

  const totalPasos = formData.esMenorEdad ? 3 : 2;
  const pasosEtiquetas = formData.esMenorEdad
    ? ['1. Paciente', '2. Acudiente', '3. Cita y Horario']
    : ['1. Paciente', '2. Cita y Horario'];

  const actualizarCampo = <K extends keyof typeof formData>(
    campo: K,
    valor: (typeof formData)[K],
  ) => {
    setFormData((prev) => ({ ...prev, [campo]: valor }));
    if (errorFormulario) setErrorFormulario(null);
  };

  const cambiarModoPaciente = (esMenor: boolean) => {
    const edadActual = calcularEdadDesdeFecha(formData.fechaNacimiento);
    const fechaInvalidaParaMenor = esMenor && edadActual !== null && edadActual >= 18;
    const fechaInvalidaParaAdulto = !esMenor && edadActual !== null && edadActual < 18;
    const limpiarFecha = fechaInvalidaParaMenor || fechaInvalidaParaAdulto;
    setFormData((prev) => ({
      ...prev,
      esMenorEdad: esMenor,
      tipoDocumento: esMenor ? 'TI' : 'CC',
      fechaNacimiento: limpiarFecha ? '' : prev.fechaNacimiento,
    }));
    setPasoActual(1);
    setErrorFormulario(
      fechaInvalidaParaMenor
        ? 'Para pacientes pediátricos debes escoger una fecha de nacimiento más reciente (menor de 18 años).'
        : fechaInvalidaParaAdulto
          ? 'Para Paciente Adulto debes escoger una fecha de nacimiento con 18 años o más.'
          : null,
    );
  };

  const cambiarJornada = (jornada: string) => {
    const esManana = jornada.startsWith('Mañana');
    setFormData((prev) => ({
      ...prev,
      jornadaPreferida: jornada,
      horaSugerida: esManana ? '09:00' : '14:30',
    }));
    setErrorFormulario(null);
  };

  const validarPasoActual = (): boolean => {
    setErrorFormulario(null);

    if (pasoActual === 1) {
      const errNom = validarTextoPersonaColombia(formData.nombres, 'Los nombres del paciente');
      if (errNom) {
        setErrorFormulario(errNom);
        return false;
      }
      const errApe = validarTextoPersonaColombia(formData.apellidos, 'Los apellidos del paciente');
      if (errApe) {
        setErrorFormulario(errApe);
        return false;
      }
      const errorDocPac = validarDocumentoColombia(
        formData.numeroDocumento,
        formData.tipoDocumento,
        'El documento del paciente',
      );
      if (errorDocPac) {
        setErrorFormulario(errorDocPac);
        return false;
      }
      const errFechaNac = validarFechaNacimientoColombia(formData.fechaNacimiento, hoyColombia, 'La fecha de nacimiento');
      if (errFechaNac) {
        setErrorFormulario(errFechaNac);
        return false;
      }
      const errCiudad = validarTextoPersonaColombia(formData.ciudad, 'La ciudad');
      if (errCiudad) {
        setErrorFormulario(errCiudad);
        return false;
      }
      const errCorreo = validarCorreoElectronico(formData.email, 'El correo electrónico');
      if (errCorreo) {
        setErrorFormulario(errCorreo);
        return false;
      }
      if (
        formData.esMenorEdad &&
        edadCalculada !== null &&
        edadCalculada >= 18
      ) {
        setErrorFormulario(
          'La fecha ingresada corresponde a un adulto (18+ años). Selecciona "Paciente Adulto".',
        );
        return false;
      }
      if (
        !formData.esMenorEdad &&
        edadCalculada !== null &&
        edadCalculada < 18
      ) {
        setErrorFormulario(
          'La fecha ingresada corresponde a un menor de edad. Selecciona "Niño / Adolescente".',
        );
        return false;
      }
      if (!formData.esMenorEdad) {
        const errorTelPac = validarTelefonoColombia(
          formData.telefono,
          'El teléfono celular del paciente',
        );
        if (errorTelPac) {
          setErrorFormulario(errorTelPac);
          return false;
        }
      }
      return true;
    }

    if (formData.esMenorEdad && pasoActual === 2) {
      const errNomAcu = validarTextoPersonaColombia(formData.acudienteNombres, 'Los nombres del acudiente');
      if (errNomAcu) {
        setErrorFormulario(errNomAcu);
        return false;
      }
      const errApeAcu = validarTextoPersonaColombia(formData.acudienteApellidos, 'Los apellidos del acudiente');
      if (errApeAcu) {
        setErrorFormulario(errApeAcu);
        return false;
      }
      if (formData.acudienteNumeroDocumento.trim() === formData.numeroDocumento.trim()) {
        setErrorFormulario('El documento del acudiente no puede ser igual al del paciente.');
        return false;
      }
      const errorDocAcu = validarDocumentoColombia(
        formData.acudienteNumeroDocumento,
        formData.acudienteTipoDocumento,
        'El documento del acudiente',
      );
      if (errorDocAcu) {
        setErrorFormulario(errorDocAcu);
        return false;
      }
      const errorTelAcu = validarTelefonoColombia(
        formData.acudienteTelefono,
        'El teléfono celular del acudiente',
      );
      if (errorTelAcu) {
        setErrorFormulario(errorTelAcu);
        return false;
      }
      const errCorreoAcu = validarCorreoElectronico(
        formData.acudienteEmail,
        'El correo electrónico del acudiente',
      );
      if (errCorreoAcu) {
        setErrorFormulario(errCorreoAcu);
        return false;
      }
      return true;
    }

    return true;
  };

  const avanzarPaso = async () => {
    if (!validarPasoActual()) return;

    if (pasoActual === 1 && !formData.esMenorEdad && formData.email.trim()) {
      const ok = await validarCorreoEnLinea(formData.email, setEstadoEmailPaciente);
      if (!ok) {
        setErrorFormulario('El correo electrónico del paciente no es válido o su dominio no existe.');
        return;
      }
    }

    if (formData.esMenorEdad && pasoActual === 2 && formData.acudienteEmail.trim()) {
      const ok = await validarCorreoEnLinea(formData.acudienteEmail, setEstadoEmailAcudiente);
      if (!ok) {
        setErrorFormulario('El correo electrónico del acudiente no es válido o su dominio no existe.');
        return;
      }
    }

    setPasoActual((p) => Math.min(totalPasos, p + 1));
  };

  const retrocederPaso = () => {
    setErrorFormulario(null);
    setPasoActual((p) => Math.max(1, p - 1));
  };

  const telefonoContactoFinal = formData.esMenorEdad
    ? formData.acudienteTelefono.trim() || formData.telefono.trim()
    : formData.telefono.trim();

  const linkWhatsApp = useMemo(() => {
    return generarLinkSolicitudCitaAsistida({
      esMenorEdad: formData.esMenorEdad,
      nombrePaciente: `${formData.nombres.trim() || 'Paciente'} ${formData.apellidos.trim()}`.trim(),
      documentoPaciente: formData.numeroDocumento.trim()
        ? `${formData.tipoDocumento} ${formData.numeroDocumento.trim()}`
        : undefined,
      edadPaciente: edadCalculada !== null ? String(edadCalculada) : '',
      telefono: telefonoContactoFinal || 'Por confirmar',
      email: formData.esMenorEdad
        ? formData.acudienteEmail.trim() || formData.email.trim()
        : formData.email.trim(),
      nombreAcudiente: formData.esMenorEdad
        ? `${formData.acudienteNombres.trim()} ${formData.acudienteApellidos.trim()}`.trim()
        : undefined,
      parentescoAcudiente: formData.esMenorEdad
        ? formData.acudienteParentesco
        : undefined,
      servicioInteres: formData.servicioInteres,
      duracionMinutos: 45,
      motivoBreve: formData.motivoBreve.trim() || 'Valoración inicial',
      jornadaPreferida: formData.jornadaPreferida,
      fechaPreferida: formData.fechaPreferida || undefined,
      horaSugerida: formatearHora12h(formData.horaSugerida),
      direccion: formData.direccion.trim() || undefined,
      modalidadAtencion: formData.direccion.trim() ? formData.modalidadAtencion : undefined,
    });
  }, [formData, edadCalculada, telefonoContactoFinal]);

  const mensajePreview = useMemo(() => {
    return new URL(linkWhatsApp).searchParams.get('text') ?? '';
  }, [linkWhatsApp]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validarPasoActual()) return;

    if (!formData.fechaPreferida || formData.fechaPreferida < hoyColombia) {
      setErrorFormulario('Selecciona una fecha válida (hoy o posterior) para la cita.');
      return;
    }

    const errorHora = validarHoraEnJornada(formData.horaSugerida, formData.jornadaPreferida);
    if (errorHora) {
      setErrorFormulario(errorHora);
      return;
    }

    if (!formData.motivoBreve.trim()) {
      setErrorFormulario('Describe brevemente el motivo de la consulta.');
      return;
    }

    setEnviando(true);
    setErrorFormulario(null);

    try {
      await apiService.crearSolicitudCitaPublica({
        esMenorEdad: formData.esMenorEdad,
        tipoDocumento: formData.tipoDocumento,
        numeroDocumento: formData.numeroDocumento.trim(),
        nombres: formData.nombres.trim(),
        apellidos: formData.apellidos.trim(),
        fechaNacimiento: formData.fechaNacimiento,
        genero: formData.genero,
        telefonoContacto: telefonoContactoFinal,
        email:
          (formData.esMenorEdad
            ? formData.acudienteEmail.trim() || formData.email.trim()
            : formData.email.trim()) || undefined,
        ciudad: formData.ciudad.trim() || 'Palmira',
        tipoRemision: formData.tipoRemision,
        institucionRemitente:
          formData.tipoRemision !== 'PARTICULAR'
            ? formData.institucionRemitente.trim() || undefined
            : undefined,
        acudienteTipoDocumento: formData.esMenorEdad
          ? formData.acudienteTipoDocumento
          : undefined,
        acudienteNumeroDocumento: formData.esMenorEdad
          ? formData.acudienteNumeroDocumento.trim()
          : undefined,
        acudienteNombres: formData.esMenorEdad
          ? formData.acudienteNombres.trim()
          : undefined,
        acudienteApellidos: formData.esMenorEdad
          ? formData.acudienteApellidos.trim()
          : undefined,
        acudienteParentesco: formData.esMenorEdad
          ? formData.acudienteParentesco
          : undefined,
        acudienteTelefono: formData.esMenorEdad
          ? formData.acudienteTelefono.trim()
          : undefined,
        acudienteEmail: formData.esMenorEdad
          ? formData.acudienteEmail.trim() || undefined
          : undefined,
        servicioInteres: formData.servicioInteres,
        jornadaPreferida: formData.jornadaPreferida,
        horaSugerida: formatearHora12h(formData.horaSugerida),
        fechaAcordada: formData.fechaPreferida,
        motivoConsulta: formData.motivoBreve.trim(),
      });

      setEnviadoOk(true);
      window.open(linkWhatsApp, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setErrorFormulario(
        err instanceof Error
          ? err.message
          : 'No fue posible registrar la solicitud en este momento.',
      );
    } finally {
      setEnviando(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-[#136A7B]/20 bg-white/95 px-3.5 py-2.5 text-sm text-[#094A57] font-medium outline-none transition focus:border-[#0AA896] focus:ring-2 focus:ring-[#0AA896]/20 shadow-2xs';

  const labelClass = 'block text-xs font-bold text-[#094A57]';

  const esMananaSeleccionada = formData.jornadaPreferida.startsWith('Mañana');
  const errorHoraEnVivo = validarHoraEnJornada(formData.horaSugerida, formData.jornadaPreferida);

  const esUltimoPaso = pasoActual === totalPasos;

  return (
    <main className="relative min-h-screen bg-[#FAF6F0] px-4 py-8 sm:px-6 lg:py-12 overflow-x-hidden">
      <div
        className="fixed inset-0 bg-cover bg-no-repeat pointer-events-none filter brightness-95"
        style={{
          backgroundImage: "url('/images/panel-bg.jpg')",
          backgroundPosition: "center 12%",
        }}
      />
      <div className="fixed inset-0 bg-gradient-to-br from-[#FAF6F0]/75 via-[#F5ECDD]/60 to-[#FAF6F0]/80 backdrop-blur-[1.5px] pointer-events-none" />

      {/* Círculos decorativos (igual que el portal) */}
      <CirculoInteractivo posicion="absolute -left-16 top-40" className="h-52 w-52 rounded-full bg-[#DF9B78]/25 circulo-a" />
      <CirculoInteractivo posicion="absolute right-[4%] top-24" className="h-20 w-20 rounded-full border-2 border-[#0AA896]/40 circulo-b" />
      <CirculoInteractivo posicion="absolute -right-10 bottom-24" className="h-44 w-44 rounded-full bg-[#5A96C8]/20 circulo-a" />
      <CirculoInteractivo posicion="absolute bottom-16 left-[6%]" className="h-16 w-16 rounded-full bg-[#0AA896]/20 circulo-b" />

      <div className="relative z-10 mx-auto max-w-6xl">
        <Link
          href="/"
          className="hero-animate mb-6 inline-flex items-center gap-2 rounded-full bg-white/80 hover:bg-white hover:-translate-x-0.5 text-xs font-black text-[#094A57] border border-[#136A7B]/20 shadow-xs px-4 py-2 transition-all active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#0AA896]" />
          <span>Volver al inicio</span>
        </Link>

        <header className="mb-8 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <div className="hero-animate rounded-3xl border border-[#136A7B]/20 bg-white/90 backdrop-blur-xl p-5 sm:p-7 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12),0_4px_12px_-2px_rgba(19,106,123,0.06)] lg:col-span-7" style={{ '--d': 1 } as React.CSSProperties}>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#0AA896]/25 bg-teal-50/70 px-3 py-1.5 text-xs font-bold text-[#136A7B]">
              <span className="h-2 w-2 rounded-full bg-[#0AA896] animate-pulse" />
              <span>ATENCIÓN FONOAUDIOLÓGICA</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight text-[#08424E] sm:text-4xl">
              Solicitud de cita asistida
            </h1>
            <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-700 font-medium">
              Registra tu pre-solicitud en línea y envíala directamente al
              WhatsApp de recepción para confirmar tu espacio en agenda.
            </p>
          </div>

          <div className="hero-animate lg:col-span-5 flex flex-wrap items-center gap-2 lg:justify-end" style={{ '--d': 2 } as React.CSSProperties}>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/90 backdrop-blur-md border border-[#136A7B]/20 px-3.5 py-2 text-xs font-black text-[#094A57] shadow-xs shrink-0">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-100 text-[#0AA896]">
                <Clock className="w-2.5 h-2.5" strokeWidth={2.5} />
              </span>
              <span>Sesiones de 45 minutos</span>
            </span>
          </div>
        </header>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* FORMULARIO POR PASOS */}
          <section className="hero-animate rounded-3xl border border-[#136A7B]/20 bg-white/90 backdrop-blur-xl p-6 sm:p-8 shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12),0_4px_12px_-2px_rgba(19,106,123,0.06)] lg:col-span-7" style={{ '--d': 2 } as React.CSSProperties}>
            <div className="mb-6 flex flex-col gap-4 border-b border-[#094A57]/10 pb-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 border border-[#0AA896]/30 text-[#0AA896]">
                    <ClipboardList className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-black text-[#094A57]">
                      Paso {pasoActual} de {totalPasos}
                    </h2>
                    <p className="text-xs text-gray-500 font-medium">
                      Completa los datos para registrar tu pre-solicitud
                    </p>
                  </div>
                </div>
              </div>

              {/* Progreso del asistente */}
              <div
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={totalPasos}
                aria-valuenow={pasoActual}
                className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70"
              >
                <div
                  className="progreso-pasos relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#0AA896] via-[#5A96C8] to-[#DF9B78]"
                  style={{ width: `${(pasoActual / totalPasos) * 100}%` }}
                />
              </div>

              {/* Barra de pasos */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {pasosEtiquetas.map((etiqueta, idx) => {
                  const numPaso = idx + 1;
                  const activo = pasoActual === numPaso;
                  const completado = pasoActual > numPaso;
                  return (
                    <div
                      key={etiqueta}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-all duration-300 ${
                        activo
                          ? 'border-[#0AA896] bg-teal-50/80 text-[#094A57] shadow-sm'
                          : completado
                            ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800'
                            : 'border-slate-200 bg-slate-50/70 text-slate-400'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                          activo
                            ? 'bg-[#0AA896] text-white'
                            : completado
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {completado ? <Check className="h-3 w-3 pop-in" /> : numPaso}
                      </span>
                      <span className="truncate">{etiqueta}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {enviadoOk && (
              <div className="pop-in mb-5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <p className="font-black text-sm">
                      ¡Pre-solicitud registrada en Fonella!
                    </p>
                    <p>
                      Recepción ya puede ver tus datos en el sistema. Si no se
                      abrió WhatsApp automáticamente, puedes abrirlo con el
                      botón verde de abajo.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form
              ref={formRef}
              key={pasoActual}
              onSubmit={handleSubmit}
              onKeyDown={handleFormKeyDown}
              className="formulario-animado paso-entra space-y-5"
            >
              {/* PASO 1: PACIENTE */}
              {pasoActual === 1 && (
                <>
                  <div>
                    <label className="mb-2 block text-xs font-black uppercase tracking-wider text-[#094A57]">
                      ¿Para quién es la valoración o terapia?
                    </label>

                    <div
                      role="radiogroup"
                      aria-label="Tipo de paciente"
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          cambiarModoPaciente(false);
                        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          cambiarModoPaciente(true);
                        }
                      }}
                      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={formData.esMenorEdad}
                        onClick={() => cambiarModoPaciente(true)}
                        className={`group rounded-2xl p-4 text-left transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer flex items-start gap-3.5 ${
                          formData.esMenorEdad
                            ? 'border-2 border-[#0AA896] bg-teal-50/70 shadow-sm'
                            : 'border border-[#136A7B]/20 bg-white/75 hover:bg-white'
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                            formData.esMenorEdad
                              ? 'bg-[#0AA896] text-white'
                              : 'bg-amber-50 border border-amber-200 text-amber-700'
                          }`}
                        >
                          <Baby className="h-5 w-5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="block text-sm font-black text-[#094A57]">
                            Niño / Adolescente
                          </span>
                          <span className="mt-1 block text-xs text-gray-500 font-medium">
                            Menor de 18 años (con acudiente)
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={!formData.esMenorEdad}
                        onClick={() => cambiarModoPaciente(false)}
                        className={`group rounded-2xl p-4 text-left transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer flex items-start gap-3.5 ${
                          !formData.esMenorEdad
                            ? 'border-2 border-[#0AA896] bg-teal-50/70 shadow-sm'
                            : 'border border-[#136A7B]/20 bg-white/75 hover:bg-white'
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                            !formData.esMenorEdad
                              ? 'bg-[#0AA896] text-white'
                              : 'bg-teal-50 border border-[#0AA896]/30 text-[#0AA896]'
                          }`}
                        >
                          <UserCheck className="h-5 w-5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="block text-sm font-black text-[#094A57]">
                            Paciente Adulto
                          </span>
                          <span className="mt-1 block text-xs text-gray-500 font-medium">
                            18 años o más (a nombre propio)
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className={labelClass}>
                      Tipo documento *
                      <select
                        value={formData.tipoDocumento}
                        onChange={(e) => {
                          const nuevoTipo = e.target.value as TipoDocumento;
                          setFormData((prev) => ({
                            ...prev,
                            tipoDocumento: nuevoTipo,
                            numeroDocumento: limpiarEntradaDocumento(
                              prev.numeroDocumento,
                              nuevoTipo,
                            ),
                          }));
                          if (errorFormulario) setErrorFormulario(null);
                        }}
                        className={inputClass}
                      >
                        {formData.esMenorEdad ? (
                          <>
                            <option value="TI">TI - Tarjeta Identidad</option>
                            <option value="RC">RC - Registro Civil</option>
                            <option value="PA">PA - Pasaporte</option>
                          </>
                        ) : (
                          <>
                            <option value="CC">CC - Cédula</option>
                            <option value="CE">CE - Extranjería</option>
                            <option value="PA">PA - Pasaporte</option>
                          </>
                        )}
                      </select>
                    </label>

                    <label className={`sm:col-span-2 ${labelClass}`}>
                      Número de documento *
                      <input
                        type="text"
                        required
                        maxLength={REGLAS_DOCUMENTO_COLOMBIA[formData.tipoDocumento].max}
                        value={formData.numeroDocumento}
                        onChange={(e) =>
                          actualizarCampo('numeroDocumento', limpiarEntradaDocumento(e.target.value, formData.tipoDocumento))
                        }
                        placeholder={
                          REGLAS_DOCUMENTO_COLOMBIA[formData.tipoDocumento].soloNumeros
                            ? `Solo números (${REGLAS_DOCUMENTO_COLOMBIA[formData.tipoDocumento].min}–${REGLAS_DOCUMENTO_COLOMBIA[formData.tipoDocumento].max} dígitos)`
                            : `Alfanumérico (${REGLAS_DOCUMENTO_COLOMBIA[formData.tipoDocumento].min}–${REGLAS_DOCUMENTO_COLOMBIA[formData.tipoDocumento].max} caracteres)`
                        }
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Nombres *
                      <input
                        type="text"
                        required
                        value={formData.nombres}
                        onChange={(e) =>
                          actualizarCampo('nombres', e.target.value)
                        }
                        placeholder="Nombres del paciente"
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Apellidos *
                      <input
                        type="text"
                        required
                        value={formData.apellidos}
                        onChange={(e) =>
                          actualizarCampo('apellidos', e.target.value)
                        }
                        placeholder="Apellidos del paciente"
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Fecha de nacimiento *
                      <input
                        type="date"
                        required
                        min={formData.esMenorEdad ? fechaMinimaMenor : undefined}
                        max={formData.esMenorEdad ? hoyColombia : fechaMaximaAdulto}
                        value={formData.fechaNacimiento}
                        onChange={(e) => {
                          const valor = e.target.value;
                          if (valor) {
                            const edadNueva = calcularEdadDesdeFecha(valor);
                            if (formData.esMenorEdad && edadNueva !== null && edadNueva >= 18) {
                              actualizarCampo('fechaNacimiento', '');
                              setErrorFormulario(
                                'Para pacientes pediátricos (Niño / Adolescente) no puedes escoger una fecha con 18 años o más. Te recomendamos elegir una fecha posterior a ' +
                                  fechaMinimaMenor +
                                  ' o seleccionar "Paciente Adulto".',
                              );
                              return;
                            }
                            if (!formData.esMenorEdad && edadNueva !== null && edadNueva < 18) {
                              actualizarCampo('fechaNacimiento', '');
                              setErrorFormulario(
                                'Para Paciente Adulto debes escoger una fecha igual o anterior a ' +
                                  fechaMaximaAdulto +
                                  ' (18 años o más). Si es menor de edad, selecciona "Niño / Adolescente".',
                              );
                              return;
                            }
                          }
                          actualizarCampo('fechaNacimiento', valor);
                        }}
                        className={inputClass}
                      />
                      {edadCalculada !== null ? (
                        <span className="mt-1 block text-[11px] text-[#136A7B]">
                          Edad calculada: {edadCalculada} años
                        </span>
                      ) : (
                        <span className="mt-1 block text-[10.5px] text-slate-500">
                          {formData.esMenorEdad
                            ? 'Solo fechas para menores de 18 años.'
                            : 'Solo fechas para mayores de 18 años.'}
                        </span>
                      )}
                    </label>

                    <label className={labelClass}>
                      Género
                      <select
                        value={formData.genero}
                        onChange={(e) =>
                          actualizarCampo('genero', e.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="Femenino">Femenino</option>
                        <option value="Masculino">Masculino</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </label>

                    <label className={labelClass}>
                      Ciudad *
                      <input
                        type="text"
                        required
                        value={formData.ciudad}
                        onChange={(e) =>
                          actualizarCampo('ciudad', e.target.value)
                        }
                        placeholder="Ej. Palmira"
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Tipo de remisión
                      <select
                        value={formData.tipoRemision}
                        onChange={(e) =>
                          actualizarCampo(
                            'tipoRemision',
                            e.target.value as TipoRemision,
                          )
                        }
                        className={inputClass}
                      >
                        <option value="PARTICULAR">Particular</option>
                        <option value="REMISION_EXTERNA">Remisión médica</option>
                        <option value="ESCOLAR">Remisión escolar</option>
                      </select>
                    </label>

                    {!formData.esMenorEdad && (
                      <>
                        <label className={labelClass}>
                          Teléfono celular *
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            value={formData.telefono}
                            onChange={(e) =>
                              actualizarCampo('telefono', limpiarEntradaTelefono(e.target.value))
                            }
                            placeholder="3001234567"
                            className={inputClass}
                          />
                        </label>

                        <label className={`sm:col-span-2 ${labelClass}`}>
                          Correo electrónico
                          <input
                            type="email"
                            value={formData.email}
                            onChange={(e) => {
                              actualizarCampo('email', e.target.value);
                              setEstadoEmailPaciente({ estado: 'IDLE' });
                            }}
                            onBlur={(e) =>
                              validarCorreoEnLinea(e.target.value, setEstadoEmailPaciente)
                            }
                            placeholder="paciente@ejemplo.com"
                            className={`${inputClass} ${
                              estadoEmailPaciente.estado === 'ERROR'
                                ? '!border-rose-400'
                                : estadoEmailPaciente.estado === 'VALIDO'
                                  ? '!border-emerald-400'
                                  : ''
                            }`}
                          />
                          {estadoEmailPaciente.estado !== 'IDLE' && (
                            <span
                              className={`mt-1 block text-[11px] font-semibold ${
                                estadoEmailPaciente.estado === 'ERROR'
                                  ? 'text-rose-600'
                                  : estadoEmailPaciente.estado === 'VALIDO'
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {estadoEmailPaciente.mensaje}
                            </span>
                          )}
                        </label>
                      </>
                    )}
                  </div>
                </>
              )}

              {/* PASO 2 (SOLO MENOR): ACUDIENTE */}
              {formData.esMenorEdad && pasoActual === 2 && (
                <div className="space-y-4 rounded-2xl border border-[#DF9B78]/40 bg-gradient-to-br from-[#FFF9F5] via-[#FFF3EC] to-[#FBECE3] p-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DF9B78]/25 text-[#8C4320]">
                      <Users className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-[#8C4320]">
                        Datos del acudiente responsable
                      </h3>
                      <p className="text-[11px] text-[#8C4320]/80">
                        Obligatorio para pacientes menores de 18 años.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className={labelClass}>
                      Tipo doc. acudiente *
                      <select
                        value={formData.acudienteTipoDocumento}
                        onChange={(e) => {
                          const nuevoTipo = e.target.value as TipoDocumento;
                          setFormData((prev) => ({
                            ...prev,
                            acudienteTipoDocumento: nuevoTipo,
                            acudienteNumeroDocumento: limpiarEntradaDocumento(
                              prev.acudienteNumeroDocumento,
                              nuevoTipo,
                            ),
                          }));
                          if (errorFormulario) setErrorFormulario(null);
                        }}
                        className={inputClass}
                      >
                        <option value="CC">CC - Cédula</option>
                        <option value="CE">CE - Extranjería</option>
                        <option value="PA">PA - Pasaporte</option>
                      </select>
                    </label>

                    <label className={`sm:col-span-2 ${labelClass}`}>
                      Documento del acudiente *
                      <input
                        type="text"
                        required
                        maxLength={REGLAS_DOCUMENTO_COLOMBIA[formData.acudienteTipoDocumento].max}
                        value={formData.acudienteNumeroDocumento}
                        onChange={(e) =>
                          actualizarCampo(
                            'acudienteNumeroDocumento',
                            limpiarEntradaDocumento(e.target.value, formData.acudienteTipoDocumento),
                          )
                        }
                        placeholder={`Número de documento (${REGLAS_DOCUMENTO_COLOMBIA[formData.acudienteTipoDocumento].min}–${REGLAS_DOCUMENTO_COLOMBIA[formData.acudienteTipoDocumento].max})`}
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Nombres del acudiente *
                      <input
                        type="text"
                        required
                        value={formData.acudienteNombres}
                        onChange={(e) =>
                          actualizarCampo('acudienteNombres', e.target.value)
                        }
                        placeholder="Nombres"
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Apellidos del acudiente *
                      <input
                        type="text"
                        required
                        value={formData.acudienteApellidos}
                        onChange={(e) =>
                          actualizarCampo('acudienteApellidos', e.target.value)
                        }
                        placeholder="Apellidos"
                        className={inputClass}
                      />
                    </label>

                    <label className={labelClass}>
                      Parentesco *
                      <select
                        value={formData.acudienteParentesco}
                        onChange={(e) =>
                          actualizarCampo('acudienteParentesco', e.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="Madre">Madre</option>
                        <option value="Padre">Padre</option>
                        <option value="Abuelo/a">Abuelo/a</option>
                        <option value="Tío/a">Tío/a</option>
                        <option value="Tutor Legal">Tutor legal</option>
                      </select>
                    </label>

                    <label className={labelClass}>
                      Teléfono celular *
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={formData.acudienteTelefono}
                        onChange={(e) =>
                          actualizarCampo('acudienteTelefono', limpiarEntradaTelefono(e.target.value))
                        }
                        placeholder="3001234567"
                        className={inputClass}
                      />
                    </label>

                    <label className={`sm:col-span-2 ${labelClass}`}>
                      Correo electrónico del acudiente
                      <input
                        type="email"
                        value={formData.acudienteEmail}
                        onChange={(e) => {
                          actualizarCampo('acudienteEmail', e.target.value);
                          setEstadoEmailAcudiente({ estado: 'IDLE' });
                        }}
                        onBlur={(e) =>
                          validarCorreoEnLinea(e.target.value, setEstadoEmailAcudiente)
                        }
                        placeholder="acudiente@ejemplo.com"
                        className={`${inputClass} ${
                          estadoEmailAcudiente.estado === 'ERROR'
                            ? '!border-rose-400'
                            : estadoEmailAcudiente.estado === 'VALIDO'
                              ? '!border-emerald-400'
                              : ''
                        }`}
                      />
                      {estadoEmailAcudiente.estado !== 'IDLE' && (
                        <span
                          className={`mt-1 block text-[11px] font-semibold ${
                            estadoEmailAcudiente.estado === 'ERROR'
                              ? 'text-rose-600'
                              : estadoEmailAcudiente.estado === 'VALIDO'
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {estadoEmailAcudiente.mensaje}
                        </span>
                      )}
                    </label>
                  </div>
                </div>
              )}

              {/* PASO FINAL: SERVICIO, HORARIO Y MOTIVO */}
              {esUltimoPaso && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className={labelClass}>
                      Servicio clínico de interés *
                      <select
                        value={formData.servicioInteres}
                        onChange={(e) =>
                          actualizarCampo('servicioInteres', e.target.value)
                        }
                        className={inputClass}
                      >
                        {servicios.length > 0 ? (
                          servicios.map((srv) => (
                            <option key={srv.id} value={srv.nombre}>
                              {srv.nombre}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="Evaluación e intervención del lenguaje y del habla">
                              Evaluación e intervención del lenguaje y del habla
                            </option>
                            <option value="Terapia de deglución y motricidad orofacial">
                              Terapia de deglución y motricidad orofacial
                            </option>
                            <option value="Terapia de voz">Terapia de voz</option>
                            <option value="Control y seguimiento">
                              Control y seguimiento
                            </option>
                          </>
                        )}
                      </select>
                    </label>

                    <label className={labelClass}>
                      Jornada preferida *
                      <select
                        value={formData.jornadaPreferida}
                        onChange={(e) => cambiarJornada(e.target.value)}
                        className={inputClass}
                      >
                        <option value="Mañana (9:00 a.m. - 12:00 m.)">
                          Mañana (9:00 a.m. - 12:00 m.)
                        </option>
                        <option value="Tarde (2:00 p.m. - 5:15 p.m.)">
                          Tarde (2:00 p.m. - 5:15 p.m.)
                        </option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className={labelClass}>
                      Fecha disponible para la cita *
                      <input
                        type="date"
                        required
                        min={hoyColombia}
                        value={formData.fechaPreferida}
                        onChange={(e) => actualizarCampo('fechaPreferida', e.target.value)}
                        className={inputClass}
                      />
                    </label>

                    <div>
                      <label className={labelClass}>
                        Hora disponible del paciente *
                      </label>
                      <input
                        type="time"
                        required
                        min={esMananaSeleccionada ? '09:00' : '14:00'}
                        max={esMananaSeleccionada ? '12:00' : '17:15'}
                        value={formData.horaSugerida}
                        onChange={(e) => actualizarCampo('horaSugerida', e.target.value)}
                        className={inputClass}
                      />
                      <span className="mt-1 block text-[11px] font-semibold text-[#136A7B]">
                        {esMananaSeleccionada
                          ? 'Rango permitido: 09:00 a.m. a 12:00 m.'
                          : 'Rango permitido: 02:00 p.m. a 05:15 p.m.'}
                      </span>
                      {errorHoraEnVivo && (
                        <p className="mt-1 text-xs font-semibold text-rose-600">
                          {errorHoraEnVivo}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className={labelClass}>
                      Dirección de residencia{' '}
                      <span className="font-semibold text-slate-400">(opcional)</span>
                      <input
                        type="text"
                        value={formData.direccion}
                        onChange={(e) =>
                          actualizarCampo('direccion', e.target.value)
                        }
                        placeholder="Ej. Cra 19 # 22-31, Barrio Centro"
                        className={inputClass}
                      />
                    </label>

                    {formData.direccion.trim().length > 0 && (
                      <div className="rounded-2xl border border-[#0AA896]/30 bg-teal-50/60 p-3.5">
                        <span className="block text-[11px] font-black uppercase tracking-wider text-[#094A57]">
                          Modalidad de atención (para confirmar en WhatsApp)
                        </span>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <label
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition ${
                              formData.modalidadAtencion === 'CONSULTORIO'
                                ? 'border-[#0AA896] bg-white text-[#094A57] shadow-2xs'
                                : 'border-[#136A7B]/20 bg-white/70 text-slate-600 hover:bg-white'
                            }`}
                          >
                            <input
                              type="radio"
                              name="modalidadAtencion"
                              checked={formData.modalidadAtencion === 'CONSULTORIO'}
                              onChange={() =>
                                actualizarCampo('modalidadAtencion', 'CONSULTORIO')
                              }
                              className="accent-[#0AA896]"
                            />
                            <span>En consultorio (oficina)</span>
                          </label>

                          <label
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition ${
                              formData.modalidadAtencion === 'DOMICILIO'
                                ? 'border-[#0AA896] bg-white text-[#094A57] shadow-2xs'
                                : 'border-[#136A7B]/20 bg-white/70 text-slate-600 hover:bg-white'
                            }`}
                          >
                            <input
                              type="radio"
                              name="modalidadAtencion"
                              checked={formData.modalidadAtencion === 'DOMICILIO'}
                              onChange={() =>
                                actualizarCampo('modalidadAtencion', 'DOMICILIO')
                              }
                              className="accent-[#0AA896]"
                            />
                            <span>A domicilio</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  <label className={labelClass}>
                    Breve motivo de consulta *
                    <textarea
                      required
                      rows={3}
                      value={formData.motivoBreve}
                      onChange={(e) =>
                        actualizarCampo('motivoBreve', e.target.value)
                      }
                      placeholder="Describe brevemente la razón de la consulta..."
                      className={`${inputClass} resize-y`}
                    />
                  </label>
                </div>
              )}

              {errorFormulario && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorFormulario}</span>
                </div>
              )}

              {/* Controles de navegacion del wizard */}
              <div className="flex flex-col-reverse gap-3 border-t border-[#094A57]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                {pasoActual > 1 ? (
                  <button
                    type="button"
                    onClick={retrocederPaso}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#136A7B]/25 bg-white px-5 py-3 text-xs font-black text-[#094A57] hover:bg-slate-50 hover:-translate-x-0.5 transition-all active:scale-95 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Anterior
                  </button>
                ) : (
                  <div />
                )}

                {!esUltimoPaso ? (
                  <button
                    type="button"
                    onClick={avanzarPaso}
                    className="btn-sheen group inline-flex items-center justify-center gap-2 rounded-full bg-[#136A7B] hover:bg-[#0E5664] px-6 py-3.5 text-xs font-black text-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Siguiente paso</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={enviando}
                    className="btn-sheen flex items-center justify-center gap-2.5 rounded-full bg-[#25D366] hover:bg-[#20bd5a] px-6 py-3.5 text-sm font-black text-white shadow-[0_10px_25px_-4px_rgba(37,211,102,0.5)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-4px_rgba(37,211,102,0.6)] transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                  >
                    {enviando ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Registrando solicitud...</span>
                      </>
                    ) : (
                      <span>Registrar y enviar por WhatsApp</span>
                    )}
                  </button>
                )}
              </div>

              <p className="text-center text-[11px] font-medium text-slate-400">
                Navegación rápida: <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">Tab</kbd> / <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">Enter</kbd> para avanzar · <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">Alt</kbd> + <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">←</kbd>/<kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">→</kbd> cambiar de paso
              </p>
            </form>
          </section>

          {/* VISTA PREVIA DE WHATSAPP */}
          <aside className="hero-animate flex flex-col overflow-hidden rounded-3xl border border-[#136A7B]/20 bg-[#ECE5DD] shadow-[0_12px_30px_-6px_rgba(19,106,123,0.12)] lg:sticky lg:top-6 lg:col-span-5 lg:self-start" style={{ '--d': 3 } as React.CSSProperties}>
            <div className="flex items-center gap-3 bg-[#075E54] px-5 py-4 text-white shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#0AA896] to-[#136A7B] text-xs font-black border border-white/20">
                FN
              </div>
              <div>
                <h2 className="text-sm font-black tracking-tight leading-tight">
                  Consultorio FONELLA
                </h2>
                <p className="text-[11px] text-teal-200/90 font-medium flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Recepción · En línea</span>
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-col p-4 sm:p-5">
              <div className="mb-4 rounded-2xl border border-slate-300/80 bg-white/75 p-3.5">
                <p className="text-xs font-black text-[#094A57]">
                  Vista previa del mensaje
                </p>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 font-medium">
                  Al finalizar, tu pre-registro queda guardado en recepción y se
                  abre este resumen en WhatsApp.
                </p>
              </div>

              <div className="burbuja-entra flex-1 rounded-2xl rounded-tr-xs bg-[#DCF8C6] p-4 text-xs leading-relaxed text-gray-800 shadow-sm border border-emerald-300/50">
                <p className="whitespace-pre-wrap break-words font-medium">
                  {mensajePreview}
                </p>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#0AA896]/20 bg-white/80 p-3">
                <ShieldCheck className="h-4 w-4 text-[#0AA896] shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-gray-600 font-medium">
                  Tu solicitud quedará sujeta a confirmación de disponibilidad en
                  agenda por nuestro equipo.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
