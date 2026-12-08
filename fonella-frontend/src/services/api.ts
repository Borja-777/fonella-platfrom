const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export interface Usuario {
  id: string;
  nombreCompleto: string;
  email: string;
  rol: 'FONOAUDIOLOGA' | 'ASISTENTE';
  registroRethus?: string | null;
  fotoPerfilUrl?: string | null;
  ocultoEnPanel?: boolean;
  estado: 'ACTIVO' | 'INACTIVO';
  pendienteActivacion?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Juguete {
  id: string;
  codigoSku: string;
  nombre: string;
  descripcionTerapeutica: string;
  areaEstimulacion: string;
  edadSugerida: string;
  imagenUrl?: string;
  stockDisponible: number;
  stockMinimoAlerta: number;
  costoUnitario?: number;
  precioVenta: number;
  gananciaNetaUnitaria?: number;
  margenPorcentual?: number;
  publicadoCatalogo: boolean;
  estado: 'ACTIVO' | 'INACTIVO';
  createdAt?: string;
}

export interface JuguetePublico {
  id: string;
  codigoSku: string;
  nombre: string;
  descripcionTerapeutica: string;
  areaEstimulacion: string;
  edadSugerida: string;
  imagenUrl?: string;
  stockDisponible: number;
  precioVenta: number;
}

export type EstadoConsultaJuguete =
  | 'PENDIENTE'
  | 'LISTA_ESPERA'
  | 'ATENDIDA'
  | 'CONVERTIDA_VENTA';

export interface ConsultaJuguete {
  id: string;
  jugueteId: string;
  nombreInteresado: string;
  telefono: string;
  cantidadSolicitada: number;
  nota?: string | null;
  estado: EstadoConsultaJuguete;
  ventaId?: string | null;
  createdAt: string;
  updatedAt: string;
  juguete: {
    id: string;
    codigoSku: string;
    nombre: string;
    imagenUrl?: string;
    stockDisponible: number;
    precioVenta: number;
    areaEstimulacion: string;
  };
  atendidoPor?: {
    id: string;
    nombreCompleto: string;
  } | null;
}

export interface CrearConsultaJugueteData {
  jugueteId: string;
  nombreInteresado: string;
  telefono: string;
  cantidadSolicitada: number;
  nota?: string;
}

export interface CrearJugueteData {
  codigoSku: string;
  nombre: string;
  descripcionTerapeutica: string;
  areaEstimulacion: string;
  edadSugerida: string;
  imagenUrl?: string;
  stockDisponible: number;
  stockMinimoAlerta?: number;
  costoUnitario: number;
  precioVenta: number;
  publicadoCatalogo?: boolean;
}

export interface RegistrarVentaData {
  cantidad: number;
  metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';
  pacienteId?: string;
}

export interface VentaHistorial {
  id: string;
  jugueteId: string;
  cantidad: number;
  metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';
  precioUnitarioVenta: number;
  totalVenta: number;
  costoUnitarioSnapshot?: number;
  gananciaNeta?: number;
  fechaVenta: string;
  juguete: {
    id: string;
    codigoSku: string;
    nombre: string;
    imagenUrl?: string;
    areaEstimulacion: string;
  };
  vendidoPor: {
    id: string;
    nombreCompleto: string;
    rol: string;
  };
}

export interface EvaluacionOfa {
  labios: string;
  lengua: string;
  paladar: string;
  dientesOclusion: string;
  respiracion: string;
  deglucion: string;
  observacionesOfa?: string;
}

export interface Paciente {
  id: string;
  tipoDocumento: 'RC' | 'TI' | 'CC' | 'CE' | 'PA';
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  edad?: number;
  genero?: string | null;
  telefonoContacto: string;
  email?: string | null;
  ciudad?: string | null;
  direccion?: string | null;
  tipoRemision: TipoRemision;
  institucionRemitente?: string | null;
  profesionalRemitente?: string | null;
  totalFaltasTardias: number;
  estado?: 'ACTIVO' | 'INACTIVO';
  activo?: boolean;
  acudientes?: PacienteAcudienteRelacion[];
  historiaClinica?: {
    id: string;
    numeroExpediente: string;
    estado: 'BORRADOR' | 'CERRADA';
    diagnosticoCie10Codigo?: string;
    diagnosticoCie10Desc?: string;
    fechaApertura?: string;
  diasDesdeApertura?: number;
    requiereReevaluacion?: boolean;
  } | null;
}

export interface NotaEvolucion {
  id: string;
  historiaClinicaId: string;
  profesionalId: string;
  numeroSesion: number;
  fechaSesion: string;
  objetivosTrabajados: string;
  descripcionEvolucion: string;
  planSiguienteSesion?: string | null;
  createdAt: string;
}

export interface HistoriaClinica {
  id: string;
  numeroExpediente: string;
  pacienteId: string;
  creadoPorId: string;
  fechaApertura: string;
  motivoConsulta: string;
  antecedentesPerinatales?: string | null;
  evaluacionOfa: EvaluacionOfa;
  evaluacionHabla?: string | null;
  evaluacionLenguaje?: string | null;
  evaluacionVoz?: string | null;
  diagnosticoCie10Codigo: string;
  diagnosticoCie10Desc: string;
  planTratamiento: string;
  estado: 'BORRADOR' | 'CERRADA';
  diasDesdeApertura?: number;
  requiereReevaluacion?: boolean;
  createdAt: string;
  updatedAt: string;
  paciente: Paciente;
  creadoPor?: {
    id: string;
    nombreCompleto: string;
    registroRethus?: string | null;
  };
  _count?: {
    notasEvolucion: number;
    archivosAnexos: number;
  };
}

export interface LoginResponse {
  mensaje: string;
  usuario: Usuario;
}

export interface RecuperacionResponse {
  mensaje: string;
  email?: string;
  nombreCompleto?: string;
}

// ----------------------------------------------------------------------------
// Tipos del dominio de Pacientes y Agenda Clínica (Sprint 2)
// ----------------------------------------------------------------------------

export type TipoDocumento = 'RC' | 'TI' | 'CC' | 'CE' | 'PA';
export type TipoRemision = 'PARTICULAR' | 'REMISION_EXTERNA' | 'ESCOLAR';
export type EstadoCita =
  | 'CONFIRMADA'
  | 'ATENDIDA'
  | 'CANCELADA_A_TIEMPO'
  | 'CANCELADA_TARDIA'
  | 'INASISTENCIA';

export interface Acudiente {
  id: string;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  telefonoPrincipal: string;
  telefonoRespaldo?: string | null;
  email?: string | null;
}

export interface PacienteAcudienteRelacion {
  id: string;
  parentesco: string;
  esPrincipal: boolean;
  acudiente: Acudiente;
}

export interface CrearPacienteData {
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  genero?: string;
  telefonoContacto?: string;
  email?: string;
  ciudad?: string;
  direccion?: string;
  tipoRemision?: TipoRemision;
  institucionRemitente?: string;
  profesionalRemitente?: string;
  acudiente?: {
    tipoDocumento: TipoDocumento;
    numeroDocumento: string;
    nombres: string;
    apellidos: string;
    parentesco: string;
    telefonoPrincipal: string;
    telefonoRespaldo?: string;
    email?: string;
  };
}

export interface ServicioTerapeutico {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  publicoObjetivo: string;
  duracionMinutos: number;
  precioReferencia?: string | number;
  imagenUrl?: string | null;
  publicadoPortal?: boolean;
  estado?: 'ACTIVO' | 'INACTIVO';
  _count?: {
    citas: number;
  };
}

export interface Cita {
  id: string;
  pacienteId: string;
  servicioId: string;
  creadoPorId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: EstadoCita;
  recordatorio24hEnviado?: boolean;
  recordatorio2hEnviado?: boolean;
  canalNotificacion?: 'SMS' | 'WHATSAPP' | 'DUAL' | null;
  falloNotificacion?: boolean;
  ultimoErrorNotificacion?: string | null;
  motivoCancelacion?: string | null;
  fechaCancelacion?: string | null;
  cancelacionTardia?: boolean;
  paciente: Paciente;
  servicio: ServicioTerapeutico;
  creadoPor: {
    id: string;
    nombreCompleto: string;
    rol: string;
  };
}

export type FrecuenciaRepeticion =
  | 'NUNCA'
  | 'CADA_HORA'
  | 'CADA_DIA'
  | 'ENTRE_SEMANA'
  | 'FINES_DE_SEMANA'
  | 'CADA_SEMANA'
  | 'CADA_DOS_SEMANAS'
  | 'CADA_MES'
  | 'CADA_3_MESES'
  | 'CADA_6_MESES'
  | 'CADA_ANIO'
  | 'PERSONALIZADO';

export type UnidadPersonalizada = 'HORA' | 'DIA' | 'SEMANA' | 'MES' | 'ANIO';
export type TipoFinRepeticion = 'CANTIDAD' | 'FECHA';

export interface RepeticionCitaConfig {
  frecuencia: FrecuenciaRepeticion;
  tipoFin?: TipoFinRepeticion;
  cantidad?: number;
  fechaFin?: string;
  intervalo?: number;
  unidadPersonalizada?: UnidadPersonalizada;
  diasSemana?: number[];
}

export interface PrevisualizacionRepeticionCita {
  disponibles: Array<{ fecha: string; horaInicio: string }>;
  omitidas: Array<{ fecha: string; horaInicio: string; motivo: string }>;
}

export interface ResultadoCitasRecurrentes {
  citasCreadas: Cita[];
  totalCreadas: number;
  omitidas: Array<{ fecha: string; horaInicio: string; motivo: string }>;
}

export interface FranjaDisponibilidad {
  horaInicio: string;
  horaFin: string;
  jornada: 'MANANA' | 'TARDE';
  disponible: boolean;
  motivoNoDisponible: 'OCUPADA' | 'PASADA' | null;
  cita: Cita | null;
}

export interface RecordatorioDiaSiguiente {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: EstadoCita;
  recordatorio24hEnviado: boolean;
  recordatorio2hEnviado: boolean;
  canalNotificacion: 'SMS' | 'WHATSAPP' | 'DUAL' | null;
  falloNotificacion: boolean;
  ultimoErrorNotificacion: string | null;
  paciente: {
    id: string;
    nombres: string;
    apellidos: string;
    tipoDocumento: TipoDocumento;
    numeroDocumento: string;
  };
  acudiente: {
    nombres: string;
    apellidos: string;
    telefonoPrincipal: string;
  } | null;
  servicio: string;
  telefonoDestino: string;
  plantillaWhatsApp: string;
  whatsappUrl: string | null;
}

export interface RegistroNotificacionItem {
  id: string;
  citaId: string;
  tipo: string;
  canal: 'SMS' | 'WHATSAPP' | 'DUAL';
  estado: 'ENVIADO' | 'SIMULADO' | 'FALLIDO';
  telefonoDestino: string;
  mensaje: string;
  proveedor: string;
  detalleError: string | null;
  enviadoEn: string;
  cita: {
    id: string;
    fecha: string;
    horaInicio: string;
    estado: EstadoCita;
    paciente: {
      nombres: string;
      apellidos: string;
      numeroDocumento: string;
    };
  };
}

export interface BitacoraNotificaciones {
  canales: {
    whatsappConfigurado: boolean;
    smsConfigurado: boolean;
  };
  registros: RegistroNotificacionItem[];
}

export interface DisponibilidadDia {
  fecha: string;
  abierto: boolean;
  motivoCierre?: string;
  duracionFranjaMinutos?: number;
  bloqueReceso: { inicio: string; fin: string } | null;
  franjas: FranjaDisponibilidad[];
}

/**
 * Helper interno para centralizar peticiones autenticadas con cookie HttpOnly
 * y normalizar mensajes de error del backend (NestJS puede devolver string o string[]).
 */
async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const mensaje = Array.isArray(data.message)
      ? data.message.join(' ')
      : data.message;
    throw new Error(mensaje || 'Error en la comunicación con el servidor.');
  }
  return data as T;
}


export interface SolicitudCita {
  id: string;
  esMenorEdad: boolean;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  edad?: number;
  genero?: string | null;
  telefonoContacto?: string | null;
  email?: string | null;
  ciudad: string;
  direccion?: string | null;
  tipoRemision: TipoRemision;
  institucionRemitente?: string | null;
  acudienteTipoDocumento?: TipoDocumento | null;
  acudienteNumeroDocumento?: string | null;
  acudienteNombres?: string | null;
  acudienteApellidos?: string | null;
  acudienteParentesco?: string | null;
  acudienteTelefono?: string | null;
  acudienteEmail?: string | null;
  servicioInteres: string;
  jornadaPreferida: string;
  horaSugerida: string;
  fechaAcordada?: string | null;
  horaAcordada?: string | null;
  motivoConsulta: string;
  estado: 'PENDIENTE' | 'APROBADA' | 'DESCARTADA';
  pacienteCreadoId?: string | null;
  createdAt: string;
}

export interface CrearSolicitudCitaPayload {
  esMenorEdad: boolean;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  genero?: string;
  telefonoContacto?: string;
  email?: string;
  ciudad?: string;
  direccion?: string;
  tipoRemision?: TipoRemision;
  institucionRemitente?: string;
  acudienteTipoDocumento?: TipoDocumento;
  acudienteNumeroDocumento?: string;
  acudienteNombres?: string;
  acudienteApellidos?: string;
  acudienteParentesco?: string;
  acudienteTelefono?: string;
  acudienteEmail?: string;
  servicioInteres: string;
  jornadaPreferida: string;
  horaSugerida: string;
  fechaAcordada?: string;
  motivoConsulta: string;
}

export const apiService = {

  crearSolicitudCitaPublica(
    payload: CrearSolicitudCitaPayload,
  ): Promise<SolicitudCita> {
    return requestJson<SolicitudCita>('/solicitudes-cita', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listarSolicitudesCita(): Promise<SolicitudCita[]> {
    return requestJson<SolicitudCita[]>('/solicitudes-cita');
  },

  actualizarSolicitudCita(
    id: string,
    payload: Partial<SolicitudCita>,
  ): Promise<SolicitudCita> {
    return requestJson<SolicitudCita>(`/solicitudes-cita/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  aprobarSolicitudCita(
    id: string,
    payload: {
      servicioId?: string;
      fechaAcordada?: string;
      horaAcordada?: string;
    },
  ): Promise<{ mensaje: string; paciente: Paciente; cita: unknown }> {
    return requestJson<{ mensaje: string; paciente: Paciente; cita: unknown }>(
      `/solicitudes-cita/${id}/aprobar`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  eliminarSolicitudCita(id: string): Promise<{ id: string; mensaje: string }> {
    return requestJson<{ id: string; mensaje: string }>(
      `/solicitudes-cita/${id}`,
      {
        method: 'DELETE',
      },
    );
  },

  async login(email: string, password: string): Promise<LoginResponse> {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al iniciar sesión');
    }
    return data;
  },

  async solicitarRecuperacion(email: string): Promise<RecuperacionResponse> {
    const res = await fetch(`${API_URL}/auth/recuperar-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al procesar la solicitud');
    }
    return data;
  },

  async restablecerPassword(
    token: string,
    nuevaPassword: string,
  ): Promise<{ mensaje: string }> {
    const res = await fetch(`${API_URL}/auth/restablecer-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token, nuevaPassword }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al restablecer la contraseña');
    }
    return data;
  },

  async registroAdministrador(datos: {
    nombreCompleto: string;
    email: string;
    password: string;
    registroRethus?: string;
    fotoPerfilUrl?: string;
  }): Promise<{ mensaje: string; email: string; nombreCompleto: string }> {
    const res = await fetch(`${API_URL}/auth/registro-administrador`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al registrar administradora');
    }
    return data;
  },

  async confirmarCuenta(token: string): Promise<{ mensaje: string; usuario: Usuario }> {
    const res = await fetch(`${API_URL}/auth/confirmar-cuenta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al confirmar cuenta');
    }
    return data;
  },

  async getMe(): Promise<{ usuario: Usuario }> {
    const res = await fetch(`${API_URL}/auth/me`, {
      method: 'GET',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'No autorizado');
    }
    return data;
  },

  async logout(): Promise<void> {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  },

  async listarPersonal(): Promise<Usuario[]> {
    const res = await fetch(`${API_URL}/usuarios/personal`, {
      method: 'GET',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al obtener personal');
    }
    return data;
  },

  async crearPersonal(datos: {
    nombreCompleto: string;
    email: string;
    password: string;
    rol: 'FONOAUDIOLOGA' | 'ASISTENTE';
    registroRethus?: string;
    fotoPerfilUrl?: string;
  }): Promise<{ mensaje: string; usuario: Usuario }> {
    const res = await fetch(`${API_URL}/usuarios/personal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al registrar personal');
    }
    return data;
  },

  async actualizarPersonal(
    id: string,
    datos: {
      nombreCompleto?: string;
      email?: string;
      password?: string;
      rol?: 'FONOAUDIOLOGA' | 'ASISTENTE';
      registroRethus?: string;
      fotoPerfilUrl?: string;
      ocultoEnPanel?: boolean;
    },
  ): Promise<{ mensaje: string; usuario: Usuario }> {
    const res = await fetch(`${API_URL}/usuarios/personal/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al actualizar información');
    }
    return data;
  },

  async obtenerPortalPublico(): Promise<{
    fotoPresentacionUrl: string | null;
    carruselImagenes: { src: string; titulo: string; descripcion: string }[] | null;
  }> {
    const res = await fetch(`${API_URL}/usuarios/portal-publico`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return { fotoPresentacionUrl: null, carruselImagenes: null };
    }
    return res.json();
  },

  async actualizarPortalPublico(datos: {
    fotoPresentacionUrl?: string | null;
    carruselImagenes?: { src: string; titulo: string; descripcion: string }[] | null;
  }): Promise<{
    mensaje: string;
    fotoPresentacionUrl: string | null;
    carruselImagenes: { src: string; titulo: string; descripcion: string }[] | null;
  }> {
    const res = await fetch(`${API_URL}/usuarios/portal-publico`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al actualizar fotos del portal');
    }
    return data;
  },

  async cambiarEstado(
    id: string,
    estado: 'ACTIVO' | 'INACTIVO',
  ): Promise<{ mensaje: string; usuario: Usuario }> {
    const res = await fetch(`${API_URL}/usuarios/personal/${id}/estado`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ estado }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al cambiar estado');
    }
    return data;
  },

  async reenviarActivacionPersonal(id: string): Promise<{ mensaje: string }> {
    const res = await fetch(`${API_URL}/usuarios/personal/${id}/reenviar-activacion`, {
      method: 'POST',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al reenviar correo de activación');
    }
    return data;
  },

  async eliminarPersonal(id: string): Promise<{ id: string; mensaje: string }> {
    const res = await fetch(`${API_URL}/usuarios/personal/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al eliminar usuario del personal');
    }
    return data;
  },

  // --------------------------------------------------------------------------
  // MÓDULO DE INVENTARIO DIDÁCTICO Y MARGEN DE GANANCIA
  // --------------------------------------------------------------------------
  async getJuguetesPublicos(): Promise<JuguetePublico[]> {
    const res = await fetch(`${API_URL}/inventario/publico`, {
      method: 'GET',
      cache: 'no-store',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al consultar catálogo público de juguetes');
    }
    return data;
  },

  async crearConsultaJuguetePublica(
    datos: CrearConsultaJugueteData,
  ): Promise<ConsultaJuguete & { mensaje: string }> {
    const res = await fetch(`${API_URL}/inventario/publico/consultas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al registrar consulta de juguete');
    }
    return data;
  },

  async listarConsultasJuguetes(): Promise<ConsultaJuguete[]> {
    const res = await fetch(`${API_URL}/inventario/consultas`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al consultar solicitudes de juguetes');
    }
    return data;
  },

  async marcarConsultaJugueteAtendida(id: string): Promise<ConsultaJuguete> {
    const res = await fetch(`${API_URL}/inventario/consultas/${id}/atender`, {
      method: 'PATCH',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al marcar consulta como atendida');
    }
    return data;
  },

  async convertirConsultaJugueteEnVenta(
    id: string,
    datos: {
      metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';
      cantidad?: number;
      pacienteId?: string;
    },
  ): Promise<{
    consultaId: string;
    ventaId: string;
    jugueteId: string;
    nombre: string;
    cantidadVendida: number;
    stockRestante: number;
    totalVenta: number;
    mensaje: string;
  }> {
    const res = await fetch(`${API_URL}/inventario/consultas/${id}/convertir-venta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al convertir consulta en venta');
    }
    return data;
  },

  async getJuguetes(): Promise<Juguete[]> {
    const res = await fetch(`${API_URL}/inventario/juguetes`, {
      method: 'GET',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al consultar inventario de juguetes');
    }
    return data;
  },

  async crearJuguete(datos: CrearJugueteData): Promise<Juguete & { mensaje: string }> {
    const res = await fetch(`${API_URL}/inventario/juguetes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al registrar producto en inventario');
    }
    return data;
  },

  async actualizarJuguete(
    id: string,
    datos: Partial<CrearJugueteData>,
  ): Promise<Juguete & { mensaje: string }> {
    const res = await fetch(`${API_URL}/inventario/juguetes/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al actualizar juguete');
    }
    return data;
  },

  async eliminarJuguete(id: string): Promise<{ id: string; mensaje: string }> {
    const res = await fetch(`${API_URL}/inventario/juguetes/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al eliminar juguete del inventario');
    }
    return data;
  },

  async registrarVentaJuguete(
    id: string,
    datos: RegistrarVentaData,
  ): Promise<{
    ventaId: string;
    jugueteId: string;
    nombre: string;
    cantidadVendida: number;
    stockRestante: number;
    totalVenta: number;
    mensaje: string;
  }> {
    const res = await fetch(`${API_URL}/inventario/juguetes/${id}/venta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al procesar la venta');
    }
    return data;
  },

  async listarVentas(): Promise<VentaHistorial[]> {
    const res = await fetch(`${API_URL}/inventario/ventas`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al obtener historial de ventas');
    }
    return data;
  },

  async validarEmail(
    email: string,
  ): Promise<{ valido: boolean; email: string; mensaje: string }> {
    const res = await fetch(`${API_URL}/auth/validar-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        data.message || 'El correo electrónico ingresado no existe o no es válido.',
      );
    }
    return data;
  },

  // --------------------------------------------------------------------------
  // Endpoints de Pacientes y Acudientes (HU - Agenda - 001 / RN-06)
  // --------------------------------------------------------------------------

  /** Búsqueda predictiva de pacientes por nombre, apellido o número de documento. */
  buscarPacientes(q?: string, incluirInactivos = false): Promise<Paciente[]> {
    const params = new URLSearchParams();
    if (q?.trim()) params.set('q', q.trim());
    if (incluirInactivos) params.set('incluirInactivos', 'true');
    const qs = params.toString();
    return requestJson<Paciente[]>(`/pacientes${qs ? `?${qs}` : ''}`);
  },

  /** Alias compatible para el módulo de historias clínicas. */
  listarPacientes(q?: string): Promise<Paciente[]> {
    return this.buscarPacientes(q);
  },

  /** Consulta un acudiente existente por documento para reutilizarlo entre hermanos. */
  buscarAcudientePorDocumento(numeroDocumento: string): Promise<Acudiente> {
    return requestJson<Acudiente>(
      `/pacientes/acudiente/${encodeURIComponent(numeroDocumento.trim())}`,
    );
  },

  /** Registra un nuevo paciente (y su acudiente obligatorio si es menor de 18 años). */
  crearPaciente(datos: CrearPacienteData): Promise<Paciente> {
    return requestJson<Paciente>('/pacientes', {
      method: 'POST',
      body: JSON.stringify(datos),
    });
  },

  /** Actualiza los datos de un paciente existente (y su acudiente si aplica). */
  actualizarPaciente(
    id: string,
    datos: Partial<CrearPacienteData>,
  ): Promise<Paciente> {
    return requestJson<Paciente>(`/pacientes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    });
  },

  cambiarEstadoPaciente(
    id: string,
    estado: 'ACTIVO' | 'INACTIVO',
  ): Promise<{ id: string; estado: string; mensaje: string }> {
    return requestJson<{ id: string; estado: string; mensaje: string }>(
      `/pacientes/${id}/estado`,
      {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      },
    );
  },

  eliminarPaciente(id: string): Promise<{ id: string; mensaje: string }> {
    return requestJson<{ id: string; mensaje: string }>(`/pacientes/${id}`, {
      method: 'DELETE',
    });
  },

  // --------------------------------------------------------------------------
  // Endpoints de Agenda Clínica y Citas (HU - Agenda - 001, 002 y 003)
  // --------------------------------------------------------------------------

  /** Lista el catálogo de servicios terapéuticos activos. */
  listarServiciosCitas(): Promise<ServicioTerapeutico[]> {
    return requestJson<ServicioTerapeutico[]>('/citas/servicios');
  },

  /** Obtiene las franjas de 45 min y el bloque de receso para una fecha (YYYY-MM-DD). */
  obtenerDisponibilidadAgenda(fecha: string): Promise<DisponibilidadDia> {
    return requestJson<DisponibilidadDia>(
      `/citas/disponibilidad?fecha=${encodeURIComponent(fecha)}`,
    );
  },

  /** Lista citas por fecha puntual o rango (desde / hasta). */
  listarCitas(params?: {
    fecha?: string;
    desde?: string;
    hasta?: string;
  }): Promise<Cita[]> {
    const search = new URLSearchParams();
    if (params?.fecha) search.set('fecha', params.fecha);
    if (params?.desde) search.set('desde', params.desde);
    if (params?.hasta) search.set('hasta', params.hasta);
    const qs = search.toString();
    return requestJson<Cita[]>(`/citas${qs ? `?${qs}` : ''}`);
  },

  /** Agenda una nueva cita en consultorio (única o serie recurrente). */
  crearCita(datos: {
    pacienteId: string;
    servicioId: string;
    fecha: string;
    horaInicio: string;
    repeticion?: RepeticionCitaConfig;
  }): Promise<Cita | ResultadoCitasRecurrentes> {
    return requestJson<Cita | ResultadoCitasRecurrentes>('/citas', {
      method: 'POST',
      body: JSON.stringify(datos),
    });
  },

  /** Previsualiza qué ocurrencias están disponibles para una cita repetitiva. */
  previsualizarRepeticionCita(datos: {
    servicioId: string;
    fecha: string;
    horaInicio: string;
    repeticion: RepeticionCitaConfig;
  }): Promise<PrevisualizacionRepeticionCita> {
    return requestJson<PrevisualizacionRepeticionCita>(
      '/citas/previsualizar-repeticion',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
    );
  },

  /** Reprograma fecha y hora de una cita CONFIRMADA. */
  reprogramarCita(
    id: string,
    datos: { fecha: string; horaInicio: string },
  ): Promise<Cita> {
    return requestJson<Cita>(`/citas/${id}/reprogramar`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    });
  },

  /** Cancela una cita CONFIRMADA registrando motivo y aplicando regla de 24 horas. */
  cancelarCita(id: string, motivoCancelacion: string): Promise<Cita> {
    return requestJson<Cita>(`/citas/${id}/cancelar`, {
      method: 'PATCH',
      body: JSON.stringify({ motivoCancelacion }),
    });
  },

  /** Marca una cita CONFIRMADA como ATENDIDA o INASISTENCIA. */
  actualizarEstadoCita(
    id: string,
    estado: 'ATENDIDA' | 'INASISTENCIA',
  ): Promise<Cita> {
    return requestJson<Cita>(`/citas/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    });
  },

  // --------------------------------------------------------------------------
  // Endpoints de Notificaciones y Recordatorios (HU - Notificaciones - 001)
  // --------------------------------------------------------------------------

  /** Lista citas activas en las próximas 24h con plantilla WhatsApp prellenada. */
  listarRecordatoriosDiaSiguiente(): Promise<RecordatorioDiaSiguiente[]> {
    return requestJson<RecordatorioDiaSiguiente[]>(
      '/citas/recordatorios-dia-siguiente',
    );
  },

  /** Obtiene la bitácora de recordatorios enviados/simulados/fallidos y estado de canales. */
  listarBitacoraNotificaciones(): Promise<BitacoraNotificaciones> {
    return requestJson<BitacoraNotificaciones>('/notificaciones');
  },

  /** Ejecuta manualmente el barrido programado de 24h y 2h. */
  procesarRecordatoriosAutomaticos(): Promise<{
    evaluadas: number;
    procesadas24h: number;
    procesadas2h: number;
    ejecutadoEn: string;
  }> {
    return requestJson('/notificaciones/procesar', { method: 'POST' });
  },

  /** Envía un recordatorio manual por WhatsApp o SMS (con fallback automático). */
  enviarRecordatorioCita(
    citaId: string,
    canal: 'WHATSAPP' | 'SMS' = 'WHATSAPP',
  ): Promise<{
    envioExitoso: boolean;
    huboFallo: boolean;
    canalFinal: string | null;
    ultimoError: string | null;
  }> {
    return requestJson(`/notificaciones/citas/${citaId}`, {
      method: 'POST',
      body: JSON.stringify({ canal }),
    });
  },

  /** Marca operativamente la cita como recordatorio enviado tras abrir WhatsApp Web. */
  marcarRecordatorioWhatsApp(
    citaId: string,
  ): Promise<{ ok: boolean; canalNotificacion: string }> {
    return requestJson(`/notificaciones/citas/${citaId}/marcar-whatsapp`, {
      method: 'POST',
    });
  },

  /** Elimina manualmente registros seleccionados de la bitácora de envíos. */
  eliminarBitacoraNotificaciones(
    ids: string[],
  ): Promise<{ eliminados: number }> {
    return requestJson('/notificaciones/bitacora', {
      method: 'DELETE',
      body: JSON.stringify({ ids }),
    });
  },

  // --------------------------------------------------------------------------
  // Endpoints de Servicios Terapéuticos del Portal Público y Panel
  // --------------------------------------------------------------------------

  /** Obtiene los servicios activos publicados en el portal web (sin precios). */
  async listarServiciosPublicos(): Promise<ServicioTerapeutico[]> {
    const res = await fetch(`${API_URL}/servicios/publico`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error('No se pudieron cargar los servicios del portal.');
    }
    return res.json();
  },

  /** Lista todos los servicios activos para gestión en el panel administrativo. */
  listarServiciosPanel(): Promise<ServicioTerapeutico[]> {
    return requestJson<ServicioTerapeutico[]>('/servicios');
  },

  /** Crea un nuevo servicio terapéutico. */
  crearServicio(datos: {
    nombre: string;
    descripcion: string;
    imagenUrl?: string | null;
    publicadoPortal?: boolean;
    publicoObjetivo?: string;
    duracionMinutos?: number;
  }): Promise<ServicioTerapeutico> {
    return requestJson<ServicioTerapeutico>('/servicios', {
      method: 'POST',
      body: JSON.stringify(datos),
    });
  },

  /** Actualiza un servicio terapéutico existente. */
  actualizarServicio(
    id: string,
    datos: {
      nombre?: string;
      descripcion?: string;
      imagenUrl?: string | null;
      publicadoPortal?: boolean;
      publicoObjetivo?: string;
      duracionMinutos?: number;
    },
  ): Promise<ServicioTerapeutico> {
    return requestJson<ServicioTerapeutico>(`/servicios/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    });
  },

  /** Publica o retira un servicio del portal público. */
  cambiarVisibilidadPortalServicio(
    id: string,
    publicadoPortal: boolean,
  ): Promise<ServicioTerapeutico> {
    return requestJson<ServicioTerapeutico>(`/servicios/${id}/portal`, {
      method: 'PATCH',
      body: JSON.stringify({ publicadoPortal }),
    });
  },

  /** Elimina o retira un servicio terapéutico. */
  eliminarServicio(
    id: string,
  ): Promise<{ eliminado: boolean; tipo: string; mensaje: string }> {
    return requestJson(`/servicios/${id}`, {
      method: 'DELETE',
    });
  },

  // --------------------------------------------------------------------------
  // Endpoints de Historias Clínicas / Anamnesis (HU - Clínica - 003)
  // --------------------------------------------------------------------------

  async listarHistoriasClinicas(q?: string): Promise<HistoriaClinica[]> {
    const url = q
      ? `${API_URL}/historias-clinicas?q=${encodeURIComponent(q)}`
      : `${API_URL}/historias-clinicas`;
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al obtener historias clínicas');
    }
    return data;
  },

  async obtenerHistoriaPorPaciente(pacienteId: string): Promise<HistoriaClinica> {
    const res = await fetch(`${API_URL}/historias-clinicas/paciente/${pacienteId}`, {
      method: 'GET',
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al obtener historia clínica del paciente');
    }
    return data;
  },

  async crearHistoriaClinica(datos: {
    pacienteId: string;
    motivoConsulta: string;
    antecedentesPerinatales?: string;
    evaluacionOfa: EvaluacionOfa;
    evaluacionHabla?: string;
    evaluacionLenguaje?: string;
    evaluacionVoz?: string;
    diagnosticoCie10Codigo: string;
    diagnosticoCie10Desc: string;
    planTratamiento: string;
    estado?: 'BORRADOR' | 'CERRADA';
  }): Promise<HistoriaClinica> {
    const res = await fetch(`${API_URL}/historias-clinicas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al crear historia clínica');
    }
    return data;
  },

  async actualizarHistoriaClinica(
    id: string,
    datos: {
      motivoConsulta?: string;
      antecedentesPerinatales?: string;
      evaluacionOfa?: EvaluacionOfa;
      evaluacionHabla?: string;
      evaluacionLenguaje?: string;
      evaluacionVoz?: string;
      diagnosticoCie10Codigo?: string;
      diagnosticoCie10Desc?: string;
      planTratamiento?: string;
      estado?: 'BORRADOR' | 'CERRADA';
    },
  ): Promise<HistoriaClinica> {
    const res = await fetch(`${API_URL}/historias-clinicas/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Error al actualizar historia clínica');
    }
    return data;
  },
};

export const api = apiService;


// ==========================================

// ==========================================
// MÉTODOS CLÍNICOS Y DE INFORMES PDF (HU-003, HU-004, HU-005)
// ==========================================

export interface NotaEvolucion {
  id: string;
  historiaClinicaId: string;
  profesionalId: string;
  numeroSesion: number;
  fechaSesion: string;
  objetivosTrabajados: string;
  descripcionEvolucion: string;
  planSiguienteSesion?: string | null;
  createdAt: string;
}

export interface RespuestaEvoluciones {
  historia: HistoriaClinica;
  siguienteNumeroSesion: number;
  notas: NotaEvolucion[];
}

const API_CLINICA = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

async function fetchClinico<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const res = await fetch(`${API_CLINICA}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = Array.isArray(errData.message)
      ? errData.message.join(', ')
      : errData.message || `Error ${res.status}: ${res.statusText}`;
    throw new Error(msg);
  }
  return res.json();
}

Object.assign(apiService, {
  listarPacientes(q?: string): Promise<any[]> {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return fetchClinico<any[]>(`/pacientes${query}`);
  },
  crearPaciente(data: any): Promise<any> {
    return fetchClinico<any>('/pacientes', { method: 'POST', body: JSON.stringify(data) });
  },
  listarHistoriasClinicas(q?: string): Promise<any[]> {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return fetchClinico<any[]>(`/historias${query}`);
  },
  obtenerHistoriaPorPaciente(pacienteId: string): Promise<any> {
    return fetchClinico<any>(`/historias/paciente/${pacienteId}`);
  },
  crearHistoriaClinica(data: any): Promise<any> {
    return fetchClinico<any>('/historias', { method: 'POST', body: JSON.stringify(data) });
  },
  actualizarHistoriaClinica(id: string, data: any): Promise<any> {
    return fetchClinico<any>(`/historias/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  },
  listarEvoluciones(historiaId: string): Promise<any> {
    return fetchClinico<any>(`/historias/${historiaId}/evoluciones`);
  },
  crearNotaEvolucion(historiaId: string, data: any): Promise<any> {
    return fetchClinico<any>(`/historias/${historiaId}/evoluciones`, { method: 'POST', body: JSON.stringify(data) });
  },
  agregarAddendumEvolucion(historiaId: string, notaId: string, textoAddendum: string): Promise<any> {
    return fetchClinico<any>(`/historias/${historiaId}/evoluciones/${notaId}/addendum`, {
      method: 'POST',
      body: JSON.stringify({ textoAddendum }),
    });
  },
  async obtenerBlobInformePdf(
    historiaId: string,
    tipo: 'VALORACION_INICIAL' | 'PROGRESO_TRIMESTRAL' | 'ALTA' = 'VALORACION_INICIAL',
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await fetch(
      `${API_CLINICA}/historias/informes/${historiaId}/pdf?tipo=${encodeURIComponent(tipo)}`,
      { credentials: 'include' },
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = Array.isArray(errData.message)
        ? errData.message.join(', ')
        : errData.message || `Error ${res.status}: No se pudo generar el informe PDF`;
      throw new Error(msg);
    }

    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : `Informe_Fonella_${new Date().toISOString().split('T')[0]}.pdf`;
    const blob = await res.blob();
    return { blob, filename };
  },
});


// ==========================================
// MÓDULO ENVÍO DE INFORMES PDF (HU-006 / #18)
// ==========================================
Object.assign(apiService, {
  enviarInformePdf(
    historiaId: string,
    canal: 'WHATSAPP' | 'CORREO',
    tipo: 'VALORACION_INICIAL' | 'PROGRESO_TRIMESTRAL' | 'ALTA' = 'VALORACION_INICIAL',
  ): Promise<any> {
    return fetchClinico<any>(`/historias/informes/${historiaId}/enviar`, {
      method: 'POST',
      body: JSON.stringify({ canal, tipo }),
    });
  },
  listarBitacoraEnviosInforme(historiaId: string): Promise<any[]> {
    return fetchClinico<any[]>(`/historias/informes/${historiaId}/bitacora-envios`);
  },
});


// ==========================================
// MÓDULO ARCHIVOS MÉDICOS ADJUNTOS (HU-007 / #19)
// ==========================================
export interface ArchivoAdjuntoClinico {
  id: string;
  historiaClinicaId: string;
  titulo: string;
  fechaEstudio: string;
  nombreArchivo: string;
  archivoUuid: string;
  mimeType: string;
  tamanoBytes: number;
  tamanoMb: number;
  subidoPor: string;
  createdAt: string;
}

Object.assign(apiService, {
  listarAdjuntosHistoria(historiaId: string): Promise<ArchivoAdjuntoClinico[]> {
    return fetchClinico<ArchivoAdjuntoClinico[]>(`/historias/${historiaId}/adjuntos`);
  },
  async subirAdjuntoHistoria(
    historiaId: string,
    payload: { archivo: File; titulo: string; fechaEstudio: string },
  ): Promise<ArchivoAdjuntoClinico> {
    const formData = new FormData();
    formData.append('archivo', payload.archivo);
    formData.append('titulo', payload.titulo);
    formData.append('fechaEstudio', payload.fechaEstudio);

    const res = await fetch(`${API_CLINICA}/historias/${historiaId}/adjuntos`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = Array.isArray(errData.message)
        ? errData.message.join(', ')
        : errData.message || `Error ${res.status}: No se pudo adjuntar el archivo`;
      throw new Error(msg);
    }

    return res.json();
  },
  obtenerSignedUrlAdjunto(adjuntoId: string): Promise<{
    signedUrl: string;
    expiresIn: number;
    expiraEn: string;
    mimeType: string;
    meta: ArchivoAdjuntoClinico;
  }> {
    return fetchClinico(`/historias/adjuntos/${adjuntoId}/signed-url`);
  },
});