import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  ActualizarServicioDto,
  CambiarVisibilidadServicioDto,
  CrearServicioDto,
} from './dto/servicios.dto';
import { ServiciosService } from './servicios.service';

@Controller('servicios')
export class ServiciosController {
  constructor(private readonly serviciosService: ServiciosService) {}

  /** GET /api/v1/servicios/publico — Catálogo público visible en el portal web (sin precios). */
  @Get('publico')
  listarPublicos() {
    return this.serviciosService.listarPublicos();
  }

  /** GET /api/v1/servicios — Lista todos los servicios activos para el panel de gestión. */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  listarPanel() {
    return this.serviciosService.listarPanel();
  }

  /** POST /api/v1/servicios — Crea un nuevo servicio terapéutico. */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  crear(@Body() dto: CrearServicioDto) {
    return this.serviciosService.crear(dto);
  }

  /** PATCH /api/v1/servicios/:id — Edita un servicio terapéutico existente. */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  actualizar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: ActualizarServicioDto,
  ) {
    return this.serviciosService.actualizar(id, dto);
  }

  /** PATCH /api/v1/servicios/:id/portal — Publica o deja de mostrar el servicio en el portal. */
  @Patch(':id/portal')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  cambiarVisibilidadPortal(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CambiarVisibilidadServicioDto,
  ) {
    return this.serviciosService.cambiarVisibilidadPortal(
      id,
      dto.publicadoPortal,
    );
  }

  /** DELETE /api/v1/servicios/:id — Elimina o retira un servicio terapéutico. */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
  eliminar(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.serviciosService.eliminar(id);
  }
}
