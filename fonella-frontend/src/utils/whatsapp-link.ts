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
}

export function generarLinkContactoGeneral(): string {
  const mensaje = 'Hola Fonella, deseo recibir orientación general sobre sus servicios de fonoaudiología.';
  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}

export function generarLinkConsultaServicio(nombreServicio: string): string {
  const mensaje = `Hola Fonella, estoy interesado(a) en recibir información y tarifas sobre el servicio: *${nombreServicio}*.`;
  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}

export function generarLinkConsultaJuguete(nombreJuguete: string, codigoSku: string): string {
  const mensaje = `Hola Fonella, me interesa adquirir el juguete didáctico *${nombreJuguete}* (Ref: ${codigoSku}). ¿Tienen unidades disponibles?`;
  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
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
    `• *Motivo:* ${datos.motivoBreve}\n\n` +
    `Quedo atento(a) a la disponibilidad en agenda. ¡Gracias!`;

  return `https://wa.me/${WHATSAPP_FONELLA}?text=${encodeURIComponent(mensaje)}`;
}
