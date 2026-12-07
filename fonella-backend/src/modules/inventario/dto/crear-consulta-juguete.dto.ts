import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";

export class CrearConsultaJugueteDto {
  @IsUUID("4", { message: "El ID del juguete debe ser un UUID válido" })
  @IsNotEmpty({ message: "El juguete es obligatorio" })
  jugueteId!: string;

  @IsString({ message: "El nombre debe ser texto" })
  @IsNotEmpty({ message: "Tu nombre es obligatorio" })
  @MaxLength(120, { message: "El nombre no puede superar 120 caracteres" })
  nombreInteresado!: string;

  @IsString({ message: "El teléfono debe ser texto" })
  @IsNotEmpty({ message: "El teléfono / WhatsApp es obligatorio" })
  @MaxLength(30, { message: "El teléfono no puede superar 30 caracteres" })
  telefono!: string;

  @IsInt({ message: "La cantidad debe ser un número entero" })
  @Min(1, { message: "La cantidad mínima es 1" })
  cantidadSolicitada!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: "La nota no puede superar 500 caracteres" })
  nota?: string;
}
