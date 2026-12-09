import {
  Injectable,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import * as nodemailer from "nodemailer";
import * as dns from "dns";
import { isIP } from "net";
import { RolUsuario } from "@prisma/client";

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private escaparHtml(valor: string): string {
    return String(valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  private esHostPublicoValido(host: string): boolean {
    const limpio = host.trim().toLowerCase().replace(/\.$/, "");
    if (!limpio || limpio.length > 253) return false;
    if (isIP(limpio) !== 0) return false;
    if (
      limpio === "localhost" ||
      limpio.endsWith(".local") ||
      limpio.endsWith(".internal") ||
      limpio.endsWith(".arpa")
    ) {
      return false;
    }
    return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(limpio);
  }

  /**
   * Valida sintaxis y verifica pasivamente por DNS que el dominio tenga registros MX públicos válidos.
   */
  async validarDominioEmail(email: string): Promise<void> {
    const emailLimpio = email.trim().toLowerCase();
    const partes = emailLimpio.split("@");

    if (partes.length !== 2 || !partes[0] || !partes[1]) {
      throw new BadRequestException("El formato del correo electrónico ingresado no es válido.");
    }

    const dominio = partes[1];

    // Dominios internos o simulados permitidos para desarrollo
    const dominiosPermitidosDev = ["fonella.co", "fonella.com", "localhost"];
    if (dominiosPermitidosDev.includes(dominio)) {
      return;
    }

    if (!this.esHostPublicoValido(dominio)) {
      throw new BadRequestException(
        `El dominio del correo ("@${dominio}") no es válido para recibir mensajes.`,
      );
    }

    // Verificación DNS pasiva de registros MX (sin conexiones TCP activas para evitar SSRF)
    try {
      const records = await Promise.race([
        dns.promises.resolveMx(dominio),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("TIMEOUT_DNS")), 4000),
        ),
      ]);

      const mxValidos = (records || []).filter((r) =>
        this.esHostPublicoValido(r.exchange),
      );

      if (mxValidos.length === 0) {
        throw new BadRequestException(
          `El dominio del correo ("@${dominio}") no cuenta con servidores de correo (registros MX) válidos para recibir mensajes.`,
        );
      }
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      if (
        error.code === "ENOTFOUND" ||
        error.code === "ENODATA" ||
        error.code === "SERVFAIL"
      ) {
        throw new BadRequestException(
          `El correo ingresado no es válido: el dominio "@${dominio}" no existe en internet o no está habilitado para recibir correos.`,
        );
      }

      this.logger.warn(`Advertencia al verificar MX de ${dominio}: ${error.message}`);
    }
  }

  /**
   * Crea y retorna el transportador de correo Nodemailer
   */
  private obtenerTransporter(): nodemailer.Transporter {
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "").trim();

    if (!smtpUser || !smtpPass) {
      this.logger.error(
        "âŒ [Nodemailer] Credenciales SMTP no configuradas en el archivo .env (SMTP_USER o SMTP_PASS ausentes).",
      );
      throw new HttpException(
        "El servicio de envÃ­o de correos no estÃ¡ configurado en el servidor.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = parseInt(process.env.SMTP_PORT || "465", 10);
    const secure = port === 465;

    return nodemailer.createTransport({
      host,
      port,
      secure,
      connectionTimeout: 2500,
      greetingTimeout: 2500,
      socketTimeout: 4000,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
  }

  /**
   * EnvÃ­a el correo electrÃ³nico con enlace de confirmaciÃ³n y activaciÃ³n de cuenta
   */
  async enviarEmailConfirmacion(
    destinatario: string,
    nombre: string,
    enlace: string,
    rol: RolUsuario = RolUsuario.FONOAUDIOLOGA,
  ): Promise<void> {
    const transporter = this.obtenerTransporter();
    const smtpUser = process.env.SMTP_USER?.trim();

    const esFono = rol === RolUsuario.FONOAUDIOLOGA;
    const etiquetaRol = esFono
      ? "Especialista Titular y Administradora"
      : "Asistente de RecepciÃ³n y CoordinaciÃ³n";

    const asunto = esFono
      ? "Confirma tu cuenta de Administradora - FONELLA Portal ClÃ­nico"
      : "Activa tu cuenta de Colaborador(a) - FONELLA Portal ClÃ­nico";

    const plantillaHtml = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #FAF6F0; border-radius: 20px; overflow: hidden; border: 1px solid #DF9B78; box-shadow: 0 10px 25px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #136A7B, #0AA896); padding: 30px 20px; text-align: center; color: white;">
          <div style="background-color: #FAF6F0; display: inline-block; padding: 6px 20px; border-radius: 14px; margin-bottom: 12px; border: 1px solid rgba(223, 155, 120, 0.4);">
            <span style="font-size: 22px; font-weight: 900; letter-spacing: 2px;">
              <span style="color: #0AA896;">F</span><span style="color: #5A96C8;">O</span><span style="color: #0AA896;">N</span><span style="color: #DF9B78;">E</span><span style="color: #0AA896;">L</span><span style="color: #5A96C8;">L</span><span style="color: #0AA896;">A</span>
            </span>
          </div>
          <h1 style="margin: 0; font-size: 20px; font-weight: 800;">ConfirmaciÃ³n y ActivaciÃ³n de Cuenta</h1>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #EAF5F6; opacity: 0.9;">Centro Integral de FonoaudiologÃ­a</p>
        </div>
        <div style="padding: 32px 28px; background-color: #FFFFFF;">
          <p style="font-size: 15px; color: #1E293B; margin-top: 0;">Â¡Hola, <strong>${this.escaparHtml(nombre)}</strong>!</p>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            Se ha creado una cuenta para ti en el <strong>Portal ClÃ­nico de FONELLA</strong> con el rol de <strong>${etiquetaRol}</strong>.
          </p>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            Para verificar tu direcciÃ³n de correo electrÃ³nico y activar de forma segura tu acceso al sistema, por favor haz clic en el siguiente botÃ³n:
          </p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${this.escaparHtml(enlace)}" target="_blank" style="background: linear-gradient(to right, #136A7B, #0AA896); color: #FFFFFF; font-weight: 800; font-size: 14px; text-decoration: none; padding: 14px 30px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 14px rgba(19, 106, 123, 0.3);">
              Confirmar y Activar mi Cuenta
            </a>
          </div>
          <div style="background-color: #FAF6F0; border-left: 4px solid #DF9B78; padding: 12px 16px; border-radius: 0 10px 10px 0; margin-top: 24px;">
            <p style="margin: 0; font-size: 12px; color: #64748B; line-height: 1.5;">
              ðŸ”’ <strong>Seguridad ClÃ­nica:</strong> Este enlace estarÃ¡ disponible durante <strong>24 horas</strong>. Una vez confirmado tu correo, tu cuenta quedarÃ¡ activa de inmediato para iniciar sesiÃ³n.
            </p>
          </div>
          <p style="font-size: 11px; color: #94A3B8; margin-top: 20px; line-height: 1.4;">
            Si el botÃ³n no funciona, copia y pega el siguiente enlace en tu navegador:<br />
            <a href="${this.escaparHtml(enlace)}" style="color: #0AA896; word-break: break-all;">${this.escaparHtml(enlace)}</a>
          </p>
        </div>
        <div style="background-color: #F5ECDD; padding: 16px; text-align: center; font-size: 11px; color: #78716C; border-top: 1px solid #DF9B78;">
          Â© 2026 FONELLA â€¢ Centro Integral de FonoaudiologÃ­a â€¢ Portal ClÃ­nico Seguro
        </div>
      </div>
    `;

    try {
      await transporter.sendMail({
        from:
          process.env.SMTP_FROM ||
          `"FONELLA Portal ClÃ­nico" <${smtpUser}>`,
        to: destinatario,
        subject: asunto,
        html: plantillaHtml,
      });

      this.logger.log(`âœ… [Nodemailer] Correo de activaciÃ³n enviado con Ã©xito a: ${destinatario}`);
    } catch (error: any) {
      this.logger.error(
        `âŒ [Nodemailer] Error al despachar correo a ${destinatario}: ${error.message}`,
        error.stack,
      );
      throw new HttpException(
        "No fue posible enviar el correo de activación en este momento. Intenta nuevamente más tarde.",
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * EnvÃ­a el correo de recuperaciÃ³n de contraseÃ±a
   */
  async enviarEmailRecuperacion(
    destinatario: string,
    nombre: string,
    enlace: string,
  ): Promise<void> {
    const transporter = this.obtenerTransporter();
    const smtpUser = process.env.SMTP_USER?.trim();

    const plantillaHtml = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #FAF6F0; border-radius: 20px; overflow: hidden; border: 1px solid #DF9B78; box-shadow: 0 10px 25px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #136A7B, #0AA896); padding: 30px 20px; text-align: center; color: white;">
          <div style="background-color: #FAF6F0; display: inline-block; padding: 6px 20px; border-radius: 14px; margin-bottom: 12px; border: 1px solid rgba(223, 155, 120, 0.4);">
            <span style="font-size: 22px; font-weight: 900; letter-spacing: 2px;">
              <span style="color: #0AA896;">F</span><span style="color: #5A96C8;">O</span><span style="color: #0AA896;">N</span><span style="color: #DF9B78;">E</span><span style="color: #0AA896;">L</span><span style="color: #5A96C8;">L</span><span style="color: #0AA896;">A</span>
            </span>
          </div>
          <h1 style="margin: 0; font-size: 20px; font-weight: 800;">RecuperaciÃ³n de ContraseÃ±a</h1>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #EAF5F6; opacity: 0.9;">Centro Integral de FonoaudiologÃ­a</p>
        </div>
        <div style="padding: 32px 28px; background-color: #FFFFFF;">
          <p style="font-size: 15px; color: #1E293B; margin-top: 0;">Hola, <strong>${this.escaparHtml(nombre)}</strong></p>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            Hemos recibido una solicitud para restablecer la contraseÃ±a de acceso a tu cuenta en el <strong>Portal ClÃ­nico de FONELLA</strong>.
          </p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${this.escaparHtml(enlace)}" target="_blank" style="background: linear-gradient(to right, #136A7B, #0AA896); color: #FFFFFF; font-weight: 800; font-size: 14px; text-decoration: none; padding: 14px 30px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 14px rgba(19, 106, 123, 0.3);">
              Restablecer mi ContraseÃ±a
            </a>
          </div>
          <div style="background-color: #FAF6F0; border-left: 4px solid #DF9B78; padding: 12px 16px; border-radius: 0 10px 10px 0; margin-top: 24px;">
            <p style="margin: 0; font-size: 12px; color: #64748B; line-height: 1.5;">
              â±ï¸ <strong>Seguridad ClÃ­nica:</strong> Este enlace es de un solo uso y expirarÃ¡ en <strong>15 minutos</strong>. Si tÃº no solicitaste este cambio, puedes ignorar este mensaje.
            </p>
          </div>
        </div>
        <div style="background-color: #F5ECDD; padding: 16px; text-align: center; font-size: 11px; color: #78716C; border-top: 1px solid #DF9B78;">
          Â© 2026 FONELLA â€¢ Centro Integral de FonoaudiologÃ­a â€¢ Portal ClÃ­nico Seguro
        </div>
      </div>
    `;

    try {
      await transporter.sendMail({
        from:
          process.env.SMTP_FROM ||
          `"FONELLA Portal ClÃ­nico" <${smtpUser}>`,
        to: destinatario,
        subject: "RecuperaciÃ³n de ContraseÃ±a - FONELLA Portal ClÃ­nico",
        html: plantillaHtml,
      });

      this.logger.log(`âœ… [Nodemailer] Correo de recuperaciÃ³n enviado con Ã©xito a: ${destinatario}`);
    } catch (error: any) {
      this.logger.error(
        `âŒ [Nodemailer] Error al despachar correo a ${destinatario}: ${error.message}`,
        error.stack,
      );
      throw new HttpException(
        "No fue posible enviar el correo de recuperación en este momento. Intenta nuevamente más tarde.",
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async enviarInformeClinicoPdf(params: {
    destinatario: string;
    nombrePaciente: string;
    numeroExpediente: string;
    nombreTipoInforme: string;
    diagnosticoCie10: string;
    urlDescargaTemporal: string;
    pdfBuffer: Buffer;
    pdfFilename: string;
  }): Promise<{ enviadoPorSmtp: boolean }> {
    const plantillaHtml = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; border-radius: 16px; overflow: hidden; border: 1px solid #E5E7EB; background-color: #FFFFFF;">
        <div style="background-color: #136A7B; padding: 24px 28px; border-bottom: 4px solid #DF9B78;">
          <h1 style="margin: 0; color: #FFFFFF; font-size: 22px; letter-spacing: 1px;">FONELLA</h1>
          <p style="margin: 4px 0 0; color: #D1FAE5; font-size: 12px;">Consultorio Especializado en Fonoaudiología Integral</p>
        </div>
        <div style="padding: 28px; color: #1F2937; line-height: 1.6; font-size: 14px;">
          <p style="margin-top: 0;">Estimada familia de <strong>${this.escaparHtml(params.nombrePaciente)}</strong>,</p>
          <p>Adjunto a este correo encontrará el <strong>${this.escaparHtml(params.nombreTipoInforme)}</strong> oficial emitido por Fonella.</p>
          <div style="background-color: #FBF8F2; border-left: 4px solid #19AF9C; padding: 14px 16px; border-radius: 8px; margin: 18px 0; font-size: 13px;">
            <div><strong>Expediente Clínico:</strong> ${this.escaparHtml(params.numeroExpediente)}</div>
            <div><strong>Diagnóstico CIE-10:</strong> ${this.escaparHtml(params.diagnosticoCie10)}</div>
            <div><strong>Archivo Adjunto:</strong> ${this.escaparHtml(params.pdfFilename)}</div>
          </div>
          <p style="font-size: 12.5px; color: #4B5563;">
            También puede descargarlo directamente mediante este enlace seguro (válido por 15 minutos):<br/>
            <a href="${this.escaparHtml(params.urlDescargaTemporal)}" style="color: #136A7B; font-weight: bold;">Descargar Informe Oficial PDF</a>
          </p>
          <p style="margin-bottom: 0; margin-top: 22px;">
            Quedo atenta a cualquier inquietud.<br/>
            Cordialmente,<br/>
            <strong style="color: #136A7B;">Dra. Bárbara Ccucho Delgado</strong><br/>
            <span style="font-size: 12px; color: #6B7280;">Fonoaudióloga Especialista • RETHUS 760014829</span>
          </p>
        </div>
        <div style="background-color: #F5ECDD; padding: 14px; text-align: center; font-size: 11px; color: #78716C; border-top: 1px solid #DF9B78;">
          © 2026 FONELLA • Documento Clínico Confidencial • Ley 1581 de 2012
        </div>
      </div>
    `;

    const brevoApiKey = process.env.BREVO_API_KEY?.trim();
    if (brevoApiKey) {
      const senderEmail =
        process.env.BREVO_SENDER_EMAIL?.trim() ||
        process.env.SMTP_USER?.trim();
      const senderName =
        process.env.BREVO_SENDER_NAME?.trim() || 'FONELLA Portal Clínico';

      if (!senderEmail) {
        this.logger.warn(
          '⚠️ BREVO_API_KEY está configurada pero falta BREVO_SENDER_EMAIL o SMTP_USER.',
        );
      } else {
        try {
          const res = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
              'api-key': brevoApiKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              sender: { name: senderName, email: senderEmail },
              to: [{ email: params.destinatario, name: params.nombrePaciente }],
              subject: `Informe Fonoaudiológico - ${params.nombrePaciente} - Fonella`,
              htmlContent: plantillaHtml,
              attachment: [
                {
                  name: params.pdfFilename,
                  content: params.pdfBuffer.toString('base64'),
                },
              ],
            }),
          });

          if (res.ok) {
            this.logger.log(
              `✅ Informe PDF (${this.escaparHtml(params.pdfFilename)}) enviado vía Brevo (HTTPS 443) a ${params.destinatario}`,
            );
            return { enviadoPorSmtp: true };
          }

          const detalle = await res.text();
          this.logger.warn(
            `⚠️ Falló envío vía Brevo (HTTP ${res.status}): ${detalle.slice(0, 200)}`,
          );
        } catch (error) {
          const detalle =
            error instanceof Error ? error.message : 'Error de red con Brevo';
          this.logger.warn(`⚠️ Falló envío vía Brevo (${detalle}).`);
        }
      }
    }

    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (resendApiKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from:
              process.env.RESEND_FROM?.trim() ||
              process.env.SMTP_FROM?.trim() ||
              'FONELLA Portal Clínico <onboarding@resend.dev>',
            to: [params.destinatario],
            subject: `Informe Fonoaudiológico - ${params.nombrePaciente} - Fonella`,
            html: plantillaHtml,
            attachments: [
              {
                filename: params.pdfFilename,
                content: params.pdfBuffer.toString('base64'),
              },
            ],
          }),
        });

        if (res.ok) {
          this.logger.log(
            `✅ Informe PDF (${this.escaparHtml(params.pdfFilename)}) enviado vía Resend a ${params.destinatario}`,
          );
          return { enviadoPorSmtp: true };
        }

        const detalle = await res.text();
        this.logger.warn(
          `⚠️ Falló envío vía Resend (HTTP ${res.status}): ${detalle.slice(0, 200)}`,
        );
      } catch (error) {
        const detalle =
          error instanceof Error ? error.message : 'Error de red con Resend';
        this.logger.warn(`⚠️ Falló envío vía Resend (${detalle}).`);
      }
    }

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "").trim();

    if (!smtpUser || !smtpPass) {
      this.logger.warn(
        `SMTP/Resend no configurado; se usará fallback mailto para ${params.destinatario}`,
      );
      return { enviadoPorSmtp: false };
    }

    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      connectionTimeout: 2500,
      greetingTimeout: 2500,
      socketTimeout: 4000,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || `"FONELLA Portal Clínico" <${smtpUser}>`,
        to: params.destinatario,
        subject: `Informe Fonoaudiológico - ${params.nombrePaciente} - Fonella`,
        html: plantillaHtml,
        attachments: [
          {
            filename: params.pdfFilename,
            content: params.pdfBuffer,
            contentType: "application/pdf",
          },
        ],
      });

      this.logger.log(
        `✅ Informe PDF (${this.escaparHtml(params.pdfFilename)}) enviado por correo a ${params.destinatario}`,
      );
      return { enviadoPorSmtp: true };
    } catch (error: any) {
      this.logger.warn(
        `⚠️ Falló envío SMTP en producción (${error?.code || error?.message}); activando fallback para ${params.destinatario}`,
      );
      return { enviadoPorSmtp: false };
    }
  }
}