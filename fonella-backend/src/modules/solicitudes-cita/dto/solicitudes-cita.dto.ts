import { TipoDocumento, TipoRemision } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CrearSolicitudCitaDto {
  @IsBoolean()
  esMenorEdad: boolean;

  @IsEnum(TipoDocumento)
  tipoDocumento: TipoDocumento;

  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  numeroDocumento: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombres: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellidos: string;

  @IsDateString()
  fechaNacimiento: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  genero?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefonoContacto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ciudad?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string;

  @IsOptional()
  @IsEnum(TipoRemision)
  tipoRemision?: TipoRemision;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  institucionRemitente?: string;

  @IsOptional()
  @IsEnum(TipoDocumento)
  acudienteTipoDocumento?: TipoDocumento;

  @IsOptional()
  @IsString()
  @MaxLength(25)
  acudienteNumeroDocumento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  acudienteNombres?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  acudienteApellidos?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  acudienteParentesco?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  acudienteTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  acudienteEmail?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  servicioInteres: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  jornadaPreferida: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  horaSugerida: string;

  @IsOptional()
  @IsDateString()
  fechaAcordada?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  horaAcordada?: string;

  @IsString()
  @IsNotEmpty()
  motivoConsulta: string;
}

export class ActualizarSolicitudCitaDto {
  @IsOptional()
  @IsBoolean()
  esMenorEdad?: boolean;

  @IsOptional()
  @IsEnum(TipoDocumento)
  tipoDocumento?: TipoDocumento;

  @IsOptional()
  @IsString()
  @MaxLength(25)
  numeroDocumento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  nombres?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  apellidos?: string;

  @IsOptional()
  @IsDateString()
  fechaNacimiento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  genero?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefonoContacto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ciudad?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string;

  @IsOptional()
  @IsEnum(TipoRemision)
  tipoRemision?: TipoRemision;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  institucionRemitente?: string;

  @IsOptional()
  @IsEnum(TipoDocumento)
  acudienteTipoDocumento?: TipoDocumento;

  @IsOptional()
  @IsString()
  @MaxLength(25)
  acudienteNumeroDocumento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  acudienteNombres?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  acudienteApellidos?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  acudienteParentesco?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  acudienteTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  acudienteEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  servicioInteres?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  jornadaPreferida?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  horaSugerida?: string;

  @IsOptional()
  @IsString()
  fechaAcordada?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  horaAcordada?: string;

  @IsOptional()
  @IsString()
  motivoConsulta?: string;
}

export class AprobarSolicitudCitaDto {
  @IsUUID('4')
  servicioId: string;

  @IsString()
  @IsNotEmpty()
  fechaAcordada: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  horaAcordada: string;
}
