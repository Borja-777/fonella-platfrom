import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  CanalNotificacion,
  EstadoCita,
  EstadoNotificacion,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SmsAdapter } from './adapters/sms.adapter';
import { WhatsAppAdapter } from './adapters/whatsapp.adapter';

const DIRECCION_CONSULTORIO_DEFAULT =
  process.env.CONSULTORIO_DIRECCION ||
  'Centro Integral de Fonoaudiología Fonella (Palmira, Valle del Cauca)';

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsAppAdapter: WhatsAppAdapter,
    private readonly smsAdapter: SmsAdapter,
  ) {}

  /** Normaliza un teléfono colombiano a formato E.164 (+57...). */
  private normalizarTelefonoColombia(raw?: string | null): string | null {
    if (!raw) return null;
    const digitos = raw.replace(/\D/g, '');
    if (!digitos) return null;
    if (digitos.startsWith('57') && digitos.length >= 12) {
      return `+${digitos}`;
    }
    if (digitos.length === 10) {
      return `+57${digitos}`;
    }
    return `+${digitos}`;
  }

  /** Formatea una fecha/hora en zona horaria de Colombia (America/Bogota). */
  private formatearHoraColombia(fecha: Date): string {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(fecha);
  }

  private formatearFechaColombia(fecha: Date): string {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(fecha);
  }

  /** Construye la plantilla completa de WhatsApp Web con fecha, hora, dirección y política. */
  private construirPlantillaWhatsApp(params: {
    nombrePaciente: string;
    fechaHora: Date;
    servicio: string;
  }): string {
    const fechaTexto = this.formatearFechaColombia(params.fechaHora);
    const horaTexto = this.formatearHoraColombia(params.fechaHora);
    return (
      `Hola, le saludamos de *Fonella - Centro Integral de Fonoaudiología*. ` +
      `Le recordamos la cita de *${params.nombrePaciente}* (${params.servicio}) ` +
      `para el *${fechaTexto}* a las *${horaTexto}*.\n\n` +
      `📍 *Dirección:* ${DIRECCION_CONSULTORIO_DEFAULT}\n` +
      `📋 *Política de confirmación:* Por favor confirme su asistencia respondiendo a este mensaje. ` +
      `En caso de requerir cancelación o reprogramación, recuerde hacerlo con al menos 24 horas de anticipación.`
    );
  }

  /**
   * Planificador automático (Cron cada 15 minutos) para despachar recordatorios
   * de 24 horas y refuerzo de 2 horas a citas activas (CONFIRMADA).
   */
  @Cron('*/15 * * * *')
  async ejecutarRecordatoriosProgramados() {
    const ahora = new Date();
    const limite24h = new Date(ahora.getTime() + 24 * 60 * 60 * 1000 + 15 * 60 * 1000);
    const limite2h = new Date(ahora.getTime() + 2 * 60 * 60 * 1000 + 15 * 60 * 1000);

    // Solo citas CONFIRMADA (Escenario 3: omite canceladas, reprogramadas viejas o cerradas)
    const citasActivas = await this.prisma.cita.findMany({
      where: {
        estado: EstadoCita.CONFIRMADA,
        horaInicio: {
          gte: ahora,
          lte: limite24h,
        },
        OR: [{ recordatorio24hEnviado: false }, { recordatorio2hEnviado: false }],
      },
      include: {
        paciente: {
          include: {
            acudientes: {
              include: { acudiente: true },
              orderBy: { esPrincipal: 'desc' },
            },
          },
        },
        servicio: true,
      },
      orderBy: { horaInicio: 'asc' },
    });

    let procesadas24h = 0;
    let procesadas2h = 0;

    for (const cita of citasActivas) {
      const telefonoRaw =
        cita.paciente.acudientes?.[0]?.acudiente?.telefonoPrincipal ||
        cita.paciente.telefonoContacto;
      const telefonoE164 = this.normalizarTelefonoColombia(telefonoRaw);
      if (!telefonoE164) continue;

      const nombrePaciente = `${cita.paciente.nombres} ${cita.paciente.apellidos}`;
      const horaStr = this.formatearHoraColombia(cita.horaInicio);
      const estaEnVentana2h = cita.horaInicio <= limite2h;

      // Escenario 2: refuerzo 2 horas antes
      if (estaEnVentana2h && !cita.recordatorio2hEnviado) {
        const mensaje2h = `Fonella: En 2 horas (${horaStr}) tiene programada la sesión de fonoaudiología de ${nombrePaciente}. ¡Lo esperamos puntualmente!`;
        await this.despacharConFallback({
          citaId: cita.id,
          tipo: '2H',
          telefonoE164,
          mensaje: mensaje2h,
        });
        procesadas2h++;
      } else if (!estaEnVentana2h && !cita.recordatorio24hEnviado) {
        // Escenario 1: primer recordatorio 24 horas antes
        const mensaje24h = `Fonella: Le recordamos la cita de ${nombrePaciente} para mañana a las ${horaStr}. Por favor confirme su asistencia respondiendo a este mensaje o notifique con tiempo cualquier novedad.`;
        await this.despacharConFallback({
          citaId: cita.id,
          tipo: '24H',
          telefonoE164,
          mensaje: mensaje24h,
        });
        procesadas24h++;
      }
    }

    if (procesadas24h > 0 || procesadas2h > 0) {
      this.logger.log(
        `Barrido automático completado: ${procesadas24h} recordatorio(s) 24h y ${procesadas2h} refuerzo(s) 2h.`,
      );
    }

    return {
      evaluadas: citasActivas.length,
      procesadas24h,
      procesadas2h,
      ejecutadoEn: ahora.toISOString(),
    };
  }

  /**
   * Despacha usando Adapter Pattern: intenta WhatsApp primero; si falla, registra
   * el fallo en bitácora y reintenta automáticamente por SMS (Escenario 4).
   */
  private async despacharConFallback(params: {
    citaId: string;
    tipo: '24H' | '2H' | 'MANUAL';
    telefonoE164: string;
    mensaje: string;
    canalPreferido?: 'WHATSAPP' | 'SMS';
  }) {
    const primario =
      params.canalPreferido === 'SMS' ? this.smsAdapter : this.whatsAppAdapter;
    const alternativo =
      params.canalPreferido === 'SMS' ? this.whatsAppAdapter : this.smsAdapter;

    const resultadoPrimario = await primario.enviar(
      params.telefonoE164,
      params.mensaje,
    );

    let huboFallo = !resultadoPrimario.exito;
    let ultimoError = resultadoPrimario.detalleError || null;
    let canalFinal: CanalNotificacion = primario.canal;

    const registros = [
      {
        citaId: params.citaId,
        tipo: params.tipo,
        canal: primario.canal,
        estado: resultadoPrimario.estado,
        telefonoDestino: params.telefonoE164,
        mensaje: params.mensaje,
        proveedor: resultadoPrimario.proveedor,
        detalleError: resultadoPrimario.detalleError || null,
      },
    ];

    let envioExitoso = resultadoPrimario.exito;

    // Escenario 4: si falla el canal primario, intenta automáticamente por el alternativo
    if (!resultadoPrimario.exito) {
      const resultadoAlternativo = await alternativo.enviar(
        params.telefonoE164,
        params.mensaje,
      );
      registros.push({
        citaId: params.citaId,
        tipo: params.tipo,
        canal: alternativo.canal,
        estado: resultadoAlternativo.estado,
        telefonoDestino: params.telefonoE164,
        mensaje: params.mensaje,
        proveedor: resultadoAlternativo.proveedor,
        detalleError: resultadoAlternativo.detalleError || null,
      });

      if (resultadoAlternativo.exito) {
        envioExitoso = true;
        canalFinal = alternativo.canal;
        ultimoError = `Falló ${primario.canal} (${resultadoPrimario.detalleError || 'error de entrega'}); enviado por ${alternativo.canal}.`;
      } else {
        huboFallo = true;
        ultimoError = `Fallaron ${primario.canal} y ${alternativo.canal}.`;
      }
    }

    // Persistencia atómica e idempotente en base de datos
    await this.prisma.$transaction(async (tx) => {
      await tx.registroNotificacion.createMany({ data: registros });

      const dataCita: Record<string, unknown> = {
        falloNotificacion: huboFallo,
        ultimoErrorNotificacion: ultimoError,
      };

      if (envioExitoso) {
        dataCita.canalNotificacion = canalFinal;
        if (params.tipo === '24H' || params.tipo === 'MANUAL') {
          dataCita.recordatorio24hEnviado = true;
        }
        if (params.tipo === '2H') {
          dataCita.recordatorio2hEnviado = true;
        }
      }

      await tx.cita.update({
        where: { id: params.citaId },
        data: dataCita,
      });
    });

    return {
      envioExitoso,
      huboFallo,
      canalFinal: envioExitoso ? canalFinal : null,
      ultimoError,
    };
  }

  /**
   * Lista las citas activas en las próximas 24 horas con su enlace wa.me prellenado
   * para la bandeja operativa de la secretaria (GET /citas/recordatorios-dia-siguiente).
   */
  async listarRecordatoriosDiaSiguiente() {
    const ahora = new Date();
    const limite24h = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);

    const citas = await this.prisma.cita.findMany({
      where: {
        estado: EstadoCita.CONFIRMADA,
        horaInicio: {
          gte: ahora,
          lte: limite24h,
        },
      },
      include: {
        paciente: {
          include: {
            acudientes: {
              include: { acudiente: true },
              orderBy: { esPrincipal: 'desc' },
            },
          },
        },
        servicio: true,
      },
      orderBy: { horaInicio: 'asc' },
    });

    return citas.map((cita) => {
      const acudiente = cita.paciente.acudientes?.[0]?.acudiente;
      const telefonoRaw =
        acudiente?.telefonoPrincipal || cita.paciente.telefonoContacto;
      const telefonoE164 = this.normalizarTelefonoColombia(telefonoRaw);
      const nombrePaciente = `${cita.paciente.nombres} ${cita.paciente.apellidos}`;
      const plantillaWhatsApp = this.construirPlantillaWhatsApp({
        nombrePaciente,
        fechaHora: cita.horaInicio,
        servicio: cita.servicio.nombre,
      });
      const numeroWa = telefonoE164 ? telefonoE164.replace(/^\+/, '') : '';
      const whatsappUrl = numeroWa
        ? `https://wa.me/${numeroWa}?text=${encodeURIComponent(plantillaWhatsApp)}`
        : null;

      return {
        id: cita.id,
        fecha: cita.fecha,
        horaInicio: cita.horaInicio,
        horaFin: cita.horaFin,
        estado: cita.estado,
        recordatorio24hEnviado: cita.recordatorio24hEnviado,
        recordatorio2hEnviado: cita.recordatorio2hEnviado,
        canalNotificacion: cita.canalNotificacion,
        falloNotificacion: cita.falloNotificacion,
        ultimoErrorNotificacion: cita.ultimoErrorNotificacion,
        paciente: {
          id: cita.paciente.id,
          nombres: cita.paciente.nombres,
          apellidos: cita.paciente.apellidos,
          tipoDocumento: cita.paciente.tipoDocumento,
          numeroDocumento: cita.paciente.numeroDocumento,
        },
        acudiente: acudiente
          ? {
              nombres: acudiente.nombres,
              apellidos: acudiente.apellidos,
              telefonoPrincipal: acudiente.telefonoPrincipal,
            }
          : null,
        servicio: cita.servicio.nombre,
        telefonoDestino: telefonoE164 || telefonoRaw || 'Sin teléfono',
        plantillaWhatsApp,
        whatsappUrl,
      };
    });
  }

  /** Despacha manualmente un recordatorio para una cita específica. */
  async enviarRecordatorioManual(
    citaId: string,
    canal: 'WHATSAPP' | 'SMS' = 'WHATSAPP',
  ) {
    const cita = await this.prisma.cita.findUnique({
      where: { id: citaId },
      include: {
        paciente: {
          include: {
            acudientes: {
              include: { acudiente: true },
              orderBy: { esPrincipal: 'desc' },
            },
          },
        },
        servicio: true,
      },
    });
    if (!cita) {
      throw new NotFoundException('La cita solicitada no existe.');
    }
    if (cita.estado !== EstadoCita.CONFIRMADA) {
      throw new BadRequestException(
        'Solo se pueden enviar recordatorios a citas activas (CONFIRMADA).',
      );
    }

    const telefonoRaw =
      cita.paciente.acudientes?.[0]?.acudiente?.telefonoPrincipal ||
      cita.paciente.telefonoContacto;
    const telefonoE164 = this.normalizarTelefonoColombia(telefonoRaw);
    if (!telefonoE164) {
      throw new BadRequestException(
        'El paciente o su acudiente no tienen un número telefónico válido.',
      );
    }

    const mensaje = this.construirPlantillaWhatsApp({
      nombrePaciente: `${cita.paciente.nombres} ${cita.paciente.apellidos}`,
      fechaHora: cita.horaInicio,
      servicio: cita.servicio.nombre,
    });

    return this.despacharConFallback({
      citaId: cita.id,
      tipo: 'MANUAL',
      telefonoE164,
      mensaje,
      canalPreferido: canal,
    });
  }

  /**
   * Marca operativamente una cita como "Recordatorio Enviado" luego de que la
   * secretaria abre WhatsApp Web prellenado desde la bandeja de Agenda.
   */
  async marcarRecordatorioWhatsAppWeb(citaId: string) {
    const cita = await this.prisma.cita.findUnique({
      where: { id: citaId },
      include: {
        paciente: {
          include: {
            acudientes: {
              include: { acudiente: true },
              orderBy: { esPrincipal: 'desc' },
            },
          },
        },
        servicio: true,
      },
    });
    if (!cita) {
      throw new NotFoundException('La cita solicitada no existe.');
    }

    const telefonoRaw =
      cita.paciente.acudientes?.[0]?.acudiente?.telefonoPrincipal ||
      cita.paciente.telefonoContacto;
    const telefonoE164 =
      this.normalizarTelefonoColombia(telefonoRaw) || telefonoRaw || 'N/A';

    const mensaje = this.construirPlantillaWhatsApp({
      nombrePaciente: `${cita.paciente.nombres} ${cita.paciente.apellidos}`,
      fechaHora: cita.horaInicio,
      servicio: cita.servicio.nombre,
    });

    const canalNuevo =
      cita.canalNotificacion === CanalNotificacion.SMS
        ? CanalNotificacion.DUAL
        : CanalNotificacion.WHATSAPP;

    await this.prisma.$transaction(async (tx) => {
      await tx.registroNotificacion.create({
        data: {
          citaId: cita.id,
          tipo: 'MANUAL',
          canal: CanalNotificacion.WHATSAPP,
          estado: EstadoNotificacion.ENVIADO,
          telefonoDestino: telefonoE164,
          mensaje,
          proveedor: 'WHATSAPP_WEB_OPERATIVO',
        },
      });
      await tx.cita.update({
        where: { id: cita.id },
        data: {
          recordatorio24hEnviado: true,
          canalNotificacion: canalNuevo,
          falloNotificacion: false,
          ultimoErrorNotificacion: null,
        },
      });
    });

    return { ok: true, canalNotificacion: canalNuevo };
  }

  /**
   * Calcula la fecha límite (UTC) para la limpieza semanal de la bitácora:
   * - La semana va de Lunes a Sábado.
   * - El Sábado a medianoche (Domingo 00:00 hora Colombia UTC-5) se elimina todo lo de la semana.
   */
  private obtenerCorteLimpiezaSemanalColombia(): Date {
    const ahoraColombia = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const diaSemana = ahoraColombia.getUTCDay(); // 0 = Domingo, 1 = Lunes .. 6 = Sábado
    const anio = ahoraColombia.getUTCFullYear();
    const mes = ahoraColombia.getUTCMonth();
    const dia = ahoraColombia.getUTCDate();

    // Si es domingo (ya pasó sábado medianoche), el corte es hoy 00:00 Colombia (05:00 UTC)
    // Si es lunes..sábado, el corte es el lunes de esta semana 00:00 Colombia (05:00 UTC)
    const diasARestar = diaSemana === 0 ? 0 : diaSemana - 1;
    return new Date(Date.UTC(anio, mes, dia - diasARestar, 5, 0, 0, 0));
  }

  /** Elimina automáticamente los registros de la bitácora cada sábado a medianoche (domingo 00:00 Colombia). */
  @Cron('0 0 * * 0', { timeZone: 'America/Bogota' })
  async limpiarBitacoraSemanal(): Promise<number> {
    const corte = this.obtenerCorteLimpiezaSemanalColombia();
    const { count } = await this.prisma.registroNotificacion.deleteMany({
      where: { enviadoEn: { lt: corte } },
    });
    if (count > 0) {
      this.logger.log(
        `Limpieza semanal de bitácora: ${count} registro(s) eliminados anteriores a ${corte.toISOString()}.`,
      );
    }
    return count;
  }

  /** Elimina manualmente registros seleccionados de la bitácora por sus IDs. */
  async eliminarRegistrosBitacora(ids: string[]) {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const idsValidos = ids.filter((id) => typeof id === 'string' && uuidRegex.test(id));
    if (idsValidos.length === 0) {
      return { eliminados: 0 };
    }
    const { count } = await this.prisma.registroNotificacion.deleteMany({
      where: { id: { in: idsValidos } },
    });
    return { eliminados: count };
  }

  /** Lista la bitácora reciente de notificaciones y estado de los adaptadores. */
  async listarBitacora() {
    await this.limpiarBitacoraSemanal();

    const registros = await this.prisma.registroNotificacion.findMany({
      include: {
        cita: {
          select: {
            id: true,
            fecha: true,
            horaInicio: true,
            estado: true,
            paciente: {
              select: {
                nombres: true,
                apellidos: true,
                numeroDocumento: true,
              },
            },
          },
        },
      },
      orderBy: { enviadoEn: 'desc' },
      take: 200,
    });

    return {
      canales: {
        whatsappConfigurado: this.whatsAppAdapter.estaConfigurado(),
        smsConfigurado: this.smsAdapter.estaConfigurado(),
      },
      registros,
    };
  }
}
