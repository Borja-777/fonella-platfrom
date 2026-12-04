import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { NotificacionesService } from './notificaciones.service';

@Controller('notificaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
export class NotificacionesController {
  constructor(private readonly notificacionesService: NotificacionesService) {}

  /** GET /api/v1/notificaciones — Bitácora de envíos y estado de adaptadores. */
  @Get()
  listarBitacora() {
    return this.notificacionesService.listarBitacora();
  }

  /** POST /api/v1/notificaciones/procesar — Dispara manualmente el barrido de 24h y 2h. */
  @Post('procesar')
  ejecutarBarrido() {
    return this.notificacionesService.ejecutarRecordatoriosProgramados();
  }

  /** POST /api/v1/notificaciones/citas/:citaId — Envía recordatorio manual por canal. */
  @Post('citas/:citaId')
  enviarManual(
    @Param('citaId', new ParseUUIDPipe({ version: '4' })) citaId: string,
    @Body() body: { canal?: 'WHATSAPP' | 'SMS' },
  ) {
    return this.notificacionesService.enviarRecordatorioManual(
      citaId,
      body?.canal === 'SMS' ? 'SMS' : 'WHATSAPP',
    );
  }

  /** POST /api/v1/notificaciones/citas/:citaId/marcar-whatsapp — Marca como enviado tras abrir WhatsApp Web. */
  @Post('citas/:citaId/marcar-whatsapp')
  marcarWhatsAppWeb(
    @Param('citaId', new ParseUUIDPipe({ version: '4' })) citaId: string,
  ) {
    return this.notificacionesService.marcarRecordatorioWhatsAppWeb(citaId);
  }

  /** DELETE /api/v1/notificaciones/bitacora — Elimina manualmente registros seleccionados de la bitácora. */
  @Delete('bitacora')
  eliminarRegistrosBitacora(@Body() body: { ids?: string[] }) {
    return this.notificacionesService.eliminarRegistrosBitacora(
      Array.isArray(body?.ids) ? body.ids : [],
    );
  }
}
