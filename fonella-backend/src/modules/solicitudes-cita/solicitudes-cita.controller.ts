import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  ActualizarSolicitudCitaDto,
  AprobarSolicitudCitaDto,
  CrearSolicitudCitaDto,
} from './dto/solicitudes-cita.dto';
import { SolicitudesCitaService } from './solicitudes-cita.service';

@Controller('solicitudes-cita')
export class SolicitudesCitaController {
  constructor(
    private readonly solicitudesCitaService: SolicitudesCitaService,
  ) {}

  /** POST /api/v1/solicitudes-cita — Endpoint publico desde el formulario web. */
  @Post()
  crearPublica(@Body() dto: CrearSolicitudCitaDto) {
    return this.solicitudesCitaService.crearPublica(dto);
  }

  /** GET /api/v1/solicitudes-cita — Lista solicitudes web en la bandeja del panel. */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  listar() {
    return this.solicitudesCitaService.listar();
  }

  /** PATCH /api/v1/solicitudes-cita/:id — Edita una solicitud web antes de aprobarla. */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  actualizar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: ActualizarSolicitudCitaDto,
  ) {
    return this.solicitudesCitaService.actualizar(id, dto);
  }

  /** POST /api/v1/solicitudes-cita/:id/aprobar — Convierte el pre-registro en paciente oficial. */
  @Post(':id/aprobar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  aprobar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: AprobarSolicitudCitaDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.solicitudesCitaService.aprobar(id, dto, req.user.id);
  }

  /** DELETE /api/v1/solicitudes-cita/:id — Elimina o descarta una solicitud web. */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  eliminar(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.solicitudesCitaService.eliminar(id);
  }
}
