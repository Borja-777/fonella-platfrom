import { CanalNotificacion, EstadoNotificacion } from '@prisma/client';

/** Resultado normalizado retornado por cualquier adaptador de mensajería. */
export interface ResultadoEnvio {
  exito: boolean;
  estado: EstadoNotificacion;
  proveedor: string;
  detalleError?: string;
}

/**
 * Contrato del Patrón Adapter para desacoplar NotificationService
 * de las pasarelas concretas de WhatsApp y SMS (HU - Notificaciones - 001).
 */
export interface NotificacionAdapter {
  readonly canal: Exclude<CanalNotificacion, 'DUAL'>;
  estaConfigurado(): boolean;
  enviar(telefonoE164: string, mensaje: string): Promise<ResultadoEnvio>;
}
