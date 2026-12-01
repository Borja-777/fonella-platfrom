import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { HistoriasClinicasService } from './historias-clinicas.service';
import { CrearHistoriaClinicaDto } from './dto/crear-historia-clinica.dto';
import { ActualizarHistoriaClinicaDto } from './dto/actualizar-historia-clinica.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller(['historias-clinicas', 'historias'])
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.FONOAUDIOLOGA)
export class HistoriasClinicasController {
  private readonly logger = new Logger(HistoriasClinicasController.name);

  constructor(
    private readonly historiasClinicasService: HistoriasClinicasService,
  ) {}

  @Get()
  listarTodas(@Req() req: any, @Query('q') q?: string) {
    this.logger.log(
      `[AUDIT_CLINICO] LECTURA_LISTA usuario=${req.user?.id} ip=${req.ip}`,
    );
    return this.historiasClinicasService.listarTodas(q);
  }

  @Get('paciente/:pacienteId')
  obtenerPorPaciente(
    @Req() req: any,
    @Param('pacienteId', ParseUUIDPipe) pacienteId: string,
  ) {
    this.logger.log(
      `[AUDIT_CLINICO] LECTURA_PACIENTE usuario=${req.user?.id} paciente=${pacienteId} ip=${req.ip}`,
    );
    return this.historiasClinicasService.obtenerPorPaciente(pacienteId);
  }

  @Get(':id')
  obtenerPorId(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(
      `[AUDIT_CLINICO] LECTURA_HISTORIA usuario=${req.user?.id} historia=${id} ip=${req.ip}`,
    );
    return this.historiasClinicasService.obtenerPorId(id);
  }

  @Post()
  crear(@Req() req: any, @Body() dto: CrearHistoriaClinicaDto) {
    const usuarioId = req.user.id || req.user.sub;
    this.logger.log(
      `[AUDIT_CLINICO] CREACION_HISTORIA usuario=${usuarioId} paciente=${dto.pacienteId} ip=${req.ip}`,
    );
    return this.historiasClinicasService.crear(usuarioId, dto);
  }

  @Patch(':id')
  actualizar(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarHistoriaClinicaDto,
  ) {
    this.logger.log(
      `[AUDIT_CLINICO] ACTUALIZACION_HISTORIA usuario=${req.user?.id} historia=${id} ip=${req.ip}`,
    );
    return this.historiasClinicasService.actualizar(id, dto);
  }
}
