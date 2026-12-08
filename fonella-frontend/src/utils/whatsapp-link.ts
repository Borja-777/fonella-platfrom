// ============================================================================
// GENERADOR DE DEEP LINKS DE WHATSAPP (HU-06, HU-07, HU-08, HU-09)
// Sanitiza y construye enlaces https://wa.me/ sin costo de API
// ============================================================================

const WHATSAPP_FONELLA = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '573104686733';

export interface DatosSolicitudCita {
  esMenorEdad: boolean;
  nombrePaciente: string;
  documentoPaciente?: string;
  edadPaciente: string;
  telefono: string;
  email?: string;
  nombreAcudiente?: string;
  parentescoAcudiente?: string;
  servicioInteres: string;
  duracionMinutos: number;
  motivoBreve: string;
  jornadaPreferida: string;
  fechaPreferida?: string;
  horaSugerida?: string;
  direccion?: string;
  modalidadAtencion?: 'CONSULTORIO' | 'DOMICILIO';
}

export function generarLinkContactoGeneral(): string {
  const mensaje = 'Hola Fonella, deseo recibir orientación general sobre sus servicios de fonoaudiología.';
  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}

export function generarLinkConsultaServicio(nombreServicio: string): string {
  const mensaje = `Hola Fonella, estoy interesado(a) en recibir información y tarifas sobre el servicio: *${nombreServicio}*.`;
  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}

export function generarLinkConsultaJuguete(
  nombreJuguete: string,
  codigoSku: string,
  opciones?: {
    cantidad?: number;
    nombreInteresado?: string;
    telefono?: string;
    enListaEspera?: boolean;
    precioUnitario?: number;
  },
): string {
  const cant = opciones?.cantidad ?? 1;
  const quien = opciones?.nombreInteresado
    ? `Soy *${opciones.nombreInteresado}*. `
    : '';
  const telLinea = opciones?.telefono
    ? `\n• *Tel. registrado:* ${opciones.telefono}`
    : '';

  if (opciones?.enListaEspera) {
    const mensaje = `Hola Fonella, ${quien}me interesa el juguete didáctico *${nombreJuguete}* (Ref: ${codigoSku}), pero actualmente aparece agotado. ¿Podrían avisarme cuando llegue nuevo stock? (Cantidad deseada: ${cant}).${telLinea}`;
    return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
  }

  const precioTxt =
    opciones?.precioUnitario !== undefined
      ? ` ($${(opciones.precioUnitario * cant).toLocaleString('es-CO')} COP total)`
      : '';
  const mensaje = `Hola Fonella, ${quien}me interesa adquirir *${cant} unidad(es)* del juguete didáctico *${nombreJuguete}* (Ref: ${codigoSku})${precioTxt}. ¿Cómo podemos coordinar la entrega?${telLinea}`;
  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}

export function generarLinkNotificarDisponibilidadJuguete(
  telefonoDestino: string,
  nombreInteresado: string,
  nombreJuguete: string,
  precioVenta: number,
): string {
  const soloDigitos = telefonoDestino.replace(/\D/g, '');
  const numero = soloDigitos.startsWith('57')
    ? soloDigitos
    : `57${soloDigitos}`;
  const mensaje = `¡Hola ${nombreInteresado}! Te saludamos de *FONELLA*. Queremos avisarte que ya tenemos nuevamente unidades disponibles de *${nombreJuguete}* ($${Number(precioVenta).toLocaleString('es-CO')} COP). ¿Te gustaría apartar el tuyo?`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export type TipoPlantillaSeguimientoJuguete =
  | 'CONFIRMAR_DISPONIBILIDAD'
  | 'RECORDATORIO_RECOGIDA'
  | 'ALTERNATIVA_TERAPEUTICA';

export function generarLinkSeguimientoConsultaJuguete(
  tipo: TipoPlantillaSeguimientoJuguete,
  datos: {
    telefono: string;
    nombreInteresado: string;
    nombreJuguete: string;
    cantidad: number;
    precioVenta: number;
    areaEstimulacion: string;
  },
): string {
  const soloDigitos = datos.telefono.replace(/\D/g, '');
  const numero = soloDigitos.startsWith('57')
    ? soloDigitos
    : `57${soloDigitos}`;
  const totalTxt = (Number(datos.precioVenta) * datos.cantidad).toLocaleString('es-CO');

  let mensaje = '';
  if (tipo === 'CONFIRMAR_DISPONIBILIDAD') {
    mensaje = `¡Hola ${datos.nombreInteresado}! Te saludamos de *FONELLA*. Recibimos tu consulta por *${datos.nombreJuguete}* (${datos.cantidad} un., total $${totalTxt} COP). Lo tenemos disponible en consultorio. ¿Qué día te queda bien pasar o coordinar la entrega?`;
  } else if (tipo === 'RECORDATORIO_RECOGIDA') {
    mensaje = `¡Hola ${datos.nombreInteresado}! Te recordamos desde *FONELLA* que tenemos apartado tu juguete *${datos.nombreJuguete}* (${datos.cantidad} un.). Nuestro horario de atención es de lunes a viernes (9:00 a.m.–12:00 m. y 2:00–6:00 p.m.) y sábados (9:00 a.m.–12:00 m.).`;
  } else {
    mensaje = `¡Hola ${datos.nombreInteresado}! Te saludamos de *FONELLA*. Mientras nos llega nuevamente *${datos.nombreJuguete}*, contamos con material terapéutico similar para el área de *${datos.areaEstimulacion}*. ¿Te gustaría que te recomendemos una alternativa?`;
  }

  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export function generarLinkSolicitudCitaAsistida(
  datos: DatosSolicitudCita
): string {
  const tipoPaciente = datos.esMenorEdad
    ? 'Paciente Pediátrico'
    : 'Paciente Adulto';

  const lineaDocumento = datos.documentoPaciente
    ? `• *Documento:* ${datos.documentoPaciente}\n`
    : '';

  const lineaCorreo = datos.email
    ? datos.esMenorEdad
      ? `• *Correo del acudiente:* ${datos.email}\n`
      : `• *Correo electrónico:* ${datos.email}\n`
    : '';

  const lineaAcudiente =
    datos.esMenorEdad && datos.nombreAcudiente
      ? `• *Acudiente:* ${datos.nombreAcudiente}${
          datos.parentescoAcudiente
            ? ` (${datos.parentescoAcudiente})`
            : ''
        }\n`
      : '';

  const edadTexto = datos.edadPaciente
    ? datos.edadPaciente.toLowerCase().includes('año')
      ? datos.edadPaciente
      : `${datos.edadPaciente} años`
    : '';

  const lineaFecha = datos.fechaPreferida
    ? `• *Fecha preferida:* ${datos.fechaPreferida}\n`
    : '';

  const lineaHora = datos.horaSugerida
    ? `• *Hora disponible:* ${datos.horaSugerida}\n`
    : '';

  const direccionLimpia = datos.direccion?.trim();
  const modalidadTexto =
    datos.modalidadAtencion === 'DOMICILIO'
      ? '\u{1F3E0} *A DOMICILIO*'
      : '\u{1F3E5} *EN CONSULTORIO (OFICINA)*';

  const lineaDireccion = direccionLimpia
    ? `• *Dirección:* ${direccionLimpia}\n• *Modalidad:* ${modalidadTexto}\n`
    : '';

  const mensaje =
    `Hola Consultorio FONELLA 👋.\n` +
    `Deseo agendar una cita fonoaudiológica:\n\n` +
    `• *Tipo:* ${tipoPaciente}\n` +
    `• *Paciente:* ${datos.nombrePaciente}${edadTexto ? ` (${edadTexto})` : ''}\n` +
    lineaDocumento +
    `• *Teléfono de contacto:* ${datos.telefono}\n` +
    lineaCorreo +
    lineaAcudiente +
    `• *Servicio:* ${datos.servicioInteres} (${datos.duracionMinutos} min)\n` +
    `• *Jornada preferida:* ${datos.jornadaPreferida}\n` +
    lineaFecha +
    lineaHora +
    lineaDireccion +
    `• *Motivo:* ${datos.motivoBreve}\n\n` +
    `Quedo atento(a) a la disponibilidad en agenda. ¡Gracias!`;

  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}
