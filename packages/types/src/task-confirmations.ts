import { z } from 'zod';

export const TIPOS_CONFIRMACION = ['ARCHIVO', 'FOTO', 'NOTA', 'DATO', 'ENLACE'] as const;
export const esquemaTipoConfirmacion = z.enum(TIPOS_CONFIRMACION);
export type TipoConfirmacion = z.infer<typeof esquemaTipoConfirmacion>;

export const ETIQUETAS_CONFIRMACION: Record<TipoConfirmacion, string> = {
  ARCHIVO: 'Subir archivo',
  FOTO: 'Foto o captura',
  NOTA: 'Nota escrita',
  DATO: 'Dato o número',
  ENLACE: 'Enlace',
};

export const AYUDAS_CONFIRMACION: Record<TipoConfirmacion, string> = {
  ARCHIVO: 'Debe adjuntar un archivo: Word, Excel, PDF, respaldo .back u otro admitido.',
  FOTO: 'Debe subir una imagen: captura de pantalla o foto.',
  NOTA: 'Debe escribir qué hizo o cuál fue el resultado.',
  DATO: 'Debe ingresar un dato concreto que usted nombra, como el N° de constancia.',
  ENLACE: 'Debe pegar una dirección web: carpeta, expediente o publicación.',
};

export const CONFIRMACIONES_CON_ARCHIVO: readonly TipoConfirmacion[] = ['ARCHIVO', 'FOTO'];
export const MAXIMO_CONFIRMACIONES = 8;
export const MINIMO_NOTA_CONFIRMACION = 5;

const etiquetaOpcional = z
  .string()
  .trim()
  .max(120, 'Máximo 120 caracteres.')
  .transform((valor) => (valor === '' ? null : valor))
  .nullable()
  .default(null);

export const esquemaConfirmacionRequerida = z
  .object({ tipo: esquemaTipoConfirmacion, etiqueta: etiquetaOpcional })
  .superRefine((confirmacion, contexto) => {
    if (confirmacion.tipo === 'DATO' && (confirmacion.etiqueta === null || confirmacion.etiqueta.length < 2)) {
      contexto.addIssue({ code: 'custom', path: ['etiqueta'], message: 'Indique qué dato debe ingresar el responsable.' });
    }
  });
export type ConfirmacionRequerida = z.infer<typeof esquemaConfirmacionRequerida>;

export const esquemaListaConfirmaciones = z
  .array(esquemaConfirmacionRequerida)
  .max(MAXIMO_CONFIRMACIONES, `Máximo ${String(MAXIMO_CONFIRMACIONES)} confirmaciones por tarea.`)
  .default([]);

export const esquemaCumplirConfirmacion = z.object({
  valor: z
    .string()
    .trim()
    .max(2000, 'Máximo 2000 caracteres.')
    .transform((valor) => (valor === '' ? null : valor))
    .nullable()
    .default(null),
  subidaId: z
    .string()
    .trim()
    .transform((valor) => (valor === '' ? null : valor))
    .pipe(z.uuid().nullable())
    .nullable()
    .default(null),
});
export type CumplirConfirmacion = z.infer<typeof esquemaCumplirConfirmacion>;

export function errorDeValorConfirmacion(tipo: TipoConfirmacion, valor: string | null): string | null {
  if (CONFIRMACIONES_CON_ARCHIVO.includes(tipo)) {
    return null;
  }

  if (valor === null) {
    return tipo === 'NOTA' ? 'Escriba la nota.' : tipo === 'ENLACE' ? 'Pegue el enlace.' : 'Ingrese el dato.';
  }

  if (tipo === 'NOTA' && valor.length < MINIMO_NOTA_CONFIRMACION) {
    return `Escriba al menos ${String(MINIMO_NOTA_CONFIRMACION)} caracteres.`;
  }

  if (tipo === 'ENLACE' && !/^https?:\/\/[^\s/$.?#][^\s]*$/iu.test(valor)) {
    return 'Pegue una dirección completa, que empiece con http:// o https://.';
  }

  if (tipo === 'DATO' && valor.length > 200) {
    return 'Máximo 200 caracteres.';
  }

  return null;
}

export const esquemaConfirmacionTarea = z.object({
  id: z.uuid(),
  tipo: esquemaTipoConfirmacion,
  etiqueta: z.string().nullable(),
  cumplida: z.boolean(),
  valor: z.string().nullable(),
  archivo: z.object({ id: z.uuid(), nombre: z.string(), tamanoBytes: z.number().int().nonnegative() }).nullable(),
  cumplidaPor: z.string().nullable(),
  cumplidaEn: z.iso.datetime().nullable(),
});
export type ConfirmacionTarea = z.infer<typeof esquemaConfirmacionTarea>;

export function tituloDeConfirmacion(confirmacion: { tipo: TipoConfirmacion; etiqueta: string | null }): string {
  return confirmacion.etiqueta ?? ETIQUETAS_CONFIRMACION[confirmacion.tipo];
}
