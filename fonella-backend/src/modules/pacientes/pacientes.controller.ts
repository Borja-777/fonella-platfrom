import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { RolUsuario } from "@prisma/client";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import {
  ActualizarPacienteDto,
  CrearPacienteDto,
} from "./dto/crear-paciente.dto";
import { PacientesService } from "./pacientes.service";

/**
 * Controlador del módulo de pacientes (/api/v1/pacientes).
 * Permite a la fonoaudióloga y a la asistente buscar y registrar pacientes y acudientes.
 */
@Controller("pacientes")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.FONOAUDIOLOGA, RolUsuario.ASISTENTE)
export class PacientesController {
  constructor(private readonly pacientesService: PacientesService) {}

  /** GET /api/v1/pacientes?q=...&incluirInactivos=true — Búsqueda predictiva por nombre, apellido o documento. */
  @Get()
  buscar(
    @Query("q") q?: string,
    @Query("incluirInactivos") incluirInactivos?: string,
    @Req() req?: { user?: { rol?: RolUsuario } },
  ) {
    return this.pacientesService.buscar(
      q,
      req?.user?.rol,
      incluirInactivos === "true",
    );
  }

  /** GET /api/v1/pacientes/acudiente/:numeroDocumento — Consulta un acudiente para reutilizarlo. */
  @Get("acudiente/:numeroDocumento")
  buscarAcudiente(@Param("numeroDocumento") numeroDocumento: string) {
    return this.pacientesService.buscarAcudientePorDocumento(numeroDocumento);
  }

  /** GET /api/v1/pacientes/:id — Consulta el detalle de un paciente por UUID. */
  @Get(":id")
  obtenerPorId(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() req?: { user?: { rol?: RolUsuario } },
  ) {
    return this.pacientesService.obtenerPorId(id, req?.user?.rol);
  }

  /** POST /api/v1/pacientes — Registra un paciente nuevo y su acudiente si aplica. */
  @Post()
  crear(@Body() dto: CrearPacienteDto) {
    return this.pacientesService.crear(dto);
  }

  /** PATCH /api/v1/pacientes/:id — Actualiza datos de un paciente y su acudiente. */
  @Patch(":id")
  actualizar(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: ActualizarPacienteDto,
  ) {
    return this.pacientesService.actualizar(id, dto);
  }

  /** PATCH /api/v1/pacientes/:id/estado — Activa o desactiva un paciente. */
  @Patch(":id/estado")
  cambiarEstado(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body("estado") estado: "ACTIVO" | "INACTIVO",
  ) {
    return this.pacientesService.cambiarEstado(id, estado);
  }

  /** DELETE /api/v1/pacientes/:id — Elimina (inactiva) un paciente del directorio activo. */
  @Delete(":id")
  eliminar(@Param("id", new ParseUUIDPipe({ version: "4" })) id: string) {
    return this.pacientesService.eliminar(id);
  }
}
