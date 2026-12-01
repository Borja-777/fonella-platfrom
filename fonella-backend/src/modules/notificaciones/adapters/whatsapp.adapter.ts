import { Injectable, Logger } from '@nestjs/common';
import { EstadoNotificacion } from '@prisma/client';
import { NotificacionAdapter, ResultadoEnvio } from './notificacion.adapter';

/**
 * Adaptador para envío de recordatorios por WhatsApp.
 * Soporta Meta WhatsApp Cloud API o Twilio WhatsApp cuando existen credenciales
 * en variables de entorno; en desarrollo local opera en modo simulación trazable.
 */
@Injectable()
export class WhatsAppAdapter implements NotificacionAdapter {
  readonly canal = 'WHATSAPP' as const;
  private readonly logger = new Logger(WhatsAppAdapter.name);

  estaConfigurado(): boolean {
    const tieneMeta = Boolean(
      process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
    );
    const tieneTwilio = Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_WHATSAPP_FROM,
    );
    return tieneMeta || tieneTwilio;
  }

  async enviar(telefonoE164: string, mensaje: string): Promise<ResultadoEnvio> {
    const tokenMeta = process.env.WHATSAPP_TOKEN;
    const phoneIdMeta = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (tokenMeta && phoneIdMeta) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${phoneIdMeta}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenMeta}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: telefonoE164.replace(/^\+/, ''),
              type: 'text',
              text: { body: mensaje },
            }),
          },
        );
        if (!res.ok) {
          const detalle = await res.text();
          return {
            exito: false,
            estado: EstadoNotificacion.FALLIDO,
            proveedor: 'META_CLOUD_API',
            detalleError: `HTTP ${res.status}: ${detalle.slice(0, 200)}`,
          };
        }
        return {
          exito: true,
          estado: EstadoNotificacion.ENVIADO,
          proveedor: 'META_CLOUD_API',
        };
      } catch (err) {
        return {
          exito: false,
          estado: EstadoNotificacion.FALLIDO,
          proveedor: 'META_CLOUD_API',
          detalleError:
            err instanceof Error ? err.message : 'Error de red con Meta Cloud API',
        };
      }
    }

    const sid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromWa = process.env.TWILIO_WHATSAPP_FROM;

    if (sid && authToken && fromWa) {
      try {
        const auth = Buffer.from(`${sid}:${authToken}`).toString('base64');
        const body = new URLSearchParams({
          From: fromWa.startsWith('whatsapp:') ? fromWa : `whatsapp:${fromWa}`,
          To: `whatsapp:${telefonoE164}`,
          Body: mensaje,
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: body.toString(),
          },
        );
        if (!res.ok) {
          const detalle = await res.text();
          return {
            exito: false,
            estado: EstadoNotificacion.FALLIDO,
            proveedor: 'TWILIO_WHATSAPP',
            detalleError: `HTTP ${res.status}: ${detalle.slice(0, 200)}`,
          };
        }
        return {
          exito: true,
          estado: EstadoNotificacion.ENVIADO,
          proveedor: 'TWILIO_WHATSAPP',
        };
      } catch (err) {
        return {
          exito: false,
          estado: EstadoNotificacion.FALLIDO,
          proveedor: 'TWILIO_WHATSAPP',
          detalleError:
            err instanceof Error ? err.message : 'Error de red con Twilio WhatsApp',
        };
      }
    }

    // Modo simulación local: permite validar fallo controlado si el número termina en 0000
    if (telefonoE164.endsWith('0000')) {
      this.logger.warn(
        `[SIMULACIÓN FALLO WHATSAPP] ${telefonoE164} no registrado en WhatsApp.`,
      );
      return {
        exito: false,
        estado: EstadoNotificacion.FALLIDO,
        proveedor: 'SIMULACION_LOCAL',
        detalleError: 'Número no registrado en WhatsApp (simulación controlada)',
      };
    }

    this.logger.log(`[SIMULACIÓN WHATSAPP -> ${telefonoE164}]: ${mensaje}`);
    return {
      exito: true,
      estado: EstadoNotificacion.SIMULADO,
      proveedor: 'SIMULACION_LOCAL',
    };
  }
}
