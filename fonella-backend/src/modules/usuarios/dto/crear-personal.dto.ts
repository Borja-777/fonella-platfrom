import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  Matches,
  MaxLength,
} from "class-validator";
import { RolUsuario } from "@prisma/client";

export class CrearPersonalDto {
  @IsString({ message: "El nombre completo debe ser una cadena de texto" })
  @IsNotEmpty({ message: "El nombre completo es obligatorio" })
  nombreCompleto!: string;

  @IsEmail({}, { message: "El formato de correo electrónico no es válido" })
  @IsNotEmpty({ message: "El correo electrónico es obligatorio" })
  email!: string;

  @IsString({ message: "La contraseña debe ser una cadena de texto" })
  @IsNotEmpty({ message: "La contraseña es obligatoria" })
  @MinLength(8, { message: "La contraseña debe tener al menos 8 caracteres" })
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,}$/,
    {
      message:
        "La contraseña debe contener al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial (!@#$%...).",
    },
  )
  password!: string;

  @IsEnum(RolUsuario, {
    message: "El rol debe ser FONOAUDIOLOGA o ASISTENTE",
  })
  @IsNotEmpty({ message: "El rol es obligatorio" })
  rol!: RolUsuario;

  @IsOptional()
  @IsString({ message: "El registro ReTHUS debe ser una cadena de texto" })
  registroRethus?: string;

  @IsOptional()
  @IsString({ message: "La URL de la foto de perfil debe ser una cadena de texto" })
  @MaxLength(7_000_000, {
    message: "La fotografía de perfil supera el tamaño máximo permitido.",
  })
  @Matches(/^(|https?:\/\/\S+|\/\S+|data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+)$/i, {
    message: "La fotografía de perfil debe ser una URL HTTP/HTTPS o imagen PNG/JPG/WEBP válida.",
  })
  fotoPerfilUrl?: string;
}
