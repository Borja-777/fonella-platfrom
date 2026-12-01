import { Injectable, Logger } from '@nestjs/common';
import { EstadoNotificacion } from '@prisma/client';
import { NotificacionAdapter, ResultadoEnvio } from './notificacion.adapter';

/**
 * Adaptador para envío de recordatorios por SMS.
 * Soporta Twilio SMS o Hablame.co cuando existen credenciales en variables de entorno;
 * en desarrollo local opera en modo simulación trazable.
 */
@Injectable()
export class SmsAdapter implements NotificacionAdapter {
  readonly canal = 'SMS' as const;
  private readonly logger = new Logger(SmsAdapter.name);

  estaConfigurado(): boolean {
    const tieneTwilio = Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_SMS_FROM,
    );
    const tieneHablame = Boolean(
      process.env.HABLAME_API_KEY &&
        process.env.HABLAME_ACCOUNT &&
        process.env.HABLAME_TOKEN,
    );
    return tieneTwilio || tieneHablame;
  }

  async enviar(telefonoE164: string, mensaje: string): Promise<ResultadoEnvio> {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromSms = process.env.TWILIO_SMS_FROM;

    if (sid && authToken && fromSms) {
      try {
        const auth = Buffer.from(`${sid}:${authToken}`).toString('base64');
        const bodyTexto = process.env.TWILIO_SMS_TEMPLATE_BODY || mensaje;
        const body = new URLSearchParams({
          From: fromSms,
          To: telefonoE164,
          Body: bodyTexto,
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
            proveedor: 'TWILIO_SMS',
            detalleError: `HTTP ${res.status}: ${detalle.slice(0, 200)}`,
          };
        }
        return {
          exito: true,
          estado: EstadoNotificacion.ENVIADO,
          proveedor: 'TWILIO_SMS',
        };
      } catch (err) {
        return {
          exito: false,
          estado: EstadoNotificacion.FALLIDO,
          proveedor: 'TWILIO_SMS',
          detalleError:
            err instanceof Error ? err.message : 'Error de red con Twilio SMS',
        };
      }
    }

    const hablameKey = process.env.HABLAME_API_KEY;
    const hablameAccount = process.env.HABLAME_ACCOUNT;
    const hablameToken = process.env.HABLAME_TOKEN;

    if (hablameKey && hablameAccount && hablameToken) {
      try {
        const res = await fetch('https://api103.hablame.co/api/sms/v3/send/marketing', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            account: hablameAccount,
            apiKey: hablameKey,
            token: hablameToken,
          },
          body: JSON.stringify({
            toNumber: telefonoE164.replace(/^\+/, ''),
            sms: mensaje,
          }),
        });
        if (!res.ok) {
          const detalle = await res.text();
          return {
            exito: false,
            estado: EstadoNotificacion.FALLIDO,
            proveedor: 'HABLAME_SMS',
            detalleError: `HTTP ${res.status}: ${detalle.slice(0, 200)}`,
          };
        }
        return {
          exito: true,
          estado: EstadoNotificacion.ENVIADO,
          proveedor: 'HABLAME_SMS',
        };
      } catch (err) {
        return {
          exito: false,
          estado: EstadoNotificacion.FALLIDO,
          proveedor: 'HABLAME_SMS',
          detalleError:
            err instanceof Error ? err.message : 'Error de red con Hablame.co',
        };
      }
    }

    // Modo simulación local: permite validar fallo de cobertura si el número termina en 9999
    if (telefonoE164.endsWith('9999')) {
      this.logger.warn(
        `[SIMULACIÓN FALLO SMS] Error de cobertura para ${telefonoE164}.`,
      );
      return {
        exito: false,
        estado: EstadoNotificacion.FALLIDO,
        proveedor: 'SIMULACION_LOCAL',
        detalleError: 'Falla de cobertura en pasarela SMS (simulación controlada)',
      };
    }

    this.logger.log(`[SIMULACIÓN SMS -> ${telefonoE164}]: ${mensaje}`);
    return {
      exito: true,
      estado: EstadoNotificacion.SIMULADO,
      proveedor: 'SIMULACION_LOCAL',
    };
  }
}
