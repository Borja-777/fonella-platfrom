import {
  Controller,
  Delete,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { RolUsuario } from "@prisma/client";
import { UsuariosService } from "./usuarios.service";
import { CrearPersonalDto } from "./dto/crear-personal.dto";
import { ActualizarEstadoDto } from "./dto/actualizar-estado.dto";
import { ActualizarPersonalDto } from "./dto/actualizar-personal.dto";
import { ActualizarPortalPublicoDto } from "./dto/actualizar-portal-publico.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";

@Controller("usuarios")
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  /**
   * Endpoint público para obtener las fotos de presentación y carrusel del portal
   * Ruta: GET /api/v1/usuarios/portal-publico
   */
  @Get("portal-publico")
  obtenerPortalPublico() {
    return this.usuariosService.obtenerPortalPublico();
  }

  /**
   * Endpoint para actualizar la foto de presentación y carrusel del portal público
   * Ruta: PATCH /api/v1/usuarios/portal-publico
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Patch("portal-publico")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  actualizarPortalPublico(@Body() dto: ActualizarPortalPublicoDto) {
    return this.usuariosService.actualizarPortalPublico(dto);
  }

  /**
   * Endpoint para registrar personal (asistente o fonoaudióloga)
   * Ruta: POST /api/v1/usuarios/personal
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Post("personal")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  @HttpCode(HttpStatus.CREATED)
  crearPersonal(@Body() dto: CrearPersonalDto) {
    return this.usuariosService.crearPersonal(dto);
  }

  /**
   * Endpoint para listar todo el personal clínico y administrativo
   * Ruta: GET /api/v1/usuarios/personal
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Get("personal")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  listarPersonal() {
    return this.usuariosService.listarPersonal();
  }

  /**
   * Endpoint para actualizar datos del personal y foto de perfil
   * Ruta: PATCH /api/v1/usuarios/personal/:id
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Patch("personal/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  actualizarPersonal(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: ActualizarPersonalDto,
  ) {
    return this.usuariosService.actualizarPersonal(id, dto);
  }

  /**
   * Endpoint para activar o desactivar una cuenta (Soft-delete)
   * Ruta: PATCH /api/v1/usuarios/personal/:id/estado
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Patch("personal/:id/estado")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  cambiarEstado(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: ActualizarEstadoDto,
  ) {
    return this.usuariosService.cambiarEstado(id, dto);
  }

  /**
   * Endpoint para reenviar correo de confirmación y activación
   * Ruta: POST /api/v1/usuarios/personal/:id/reenviar-activacion
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Post("personal/:id/reenviar-activacion")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  @HttpCode(HttpStatus.OK)
  reenviarActivacion(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
  ) {
    return this.usuariosService.reenviarActivacion(id);
  }

  /**
   * Endpoint para eliminar una cuenta de asistente o nueva fonoaudióloga (protege perfil de Bárbara)
   * Ruta: DELETE /api/v1/usuarios/personal/:id
   * Acceso: Solo FONOAUDIOLOGA
   */
  @Delete("personal/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  eliminarPersonal(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() req: { usuario: { id: string } },
  ) {
    return this.usuariosService.eliminarPersonal(id, req.usuario.id);
  }
}
