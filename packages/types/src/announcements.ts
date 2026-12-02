import { z } from 'zod';

const textoOpcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, `Máximo ${String(maximo)} caracteres.`)
    .transform((valor) => (valor === '' ? null : valor))
    .nullable()
    .default(null);

export const esquemaEnlacePublicacion = textoOpcional(500).refine(
  (valor) => valor === null || /^https?:\/\/[^\s/$.?#][^\s]*$/iu.test(valor) || /^\/[^\s/][^\s]*$/u.test(valor) || valor === '/',
  'Pegue una dirección completa (https://…) o una ruta del sistema que empiece con /, por ejemplo /tareas.',
);

const esquemaBasePublicacion = z.object({
  titulo: textoOpcional(120),
  texto: textoOpcional(500),
  enlace: esquemaEnlacePublicacion,
  paraTodos: z.boolean(),
  rolIds: z.array(z.uuid()).max(50).default([]),
  usuarioId: z.uuid().nullable().default(null),
});

function validarDestinatarios(
  publicacion: { paraTodos: boolean; rolIds: string[]; usuarioId: string | null },
  contexto: z.RefinementCtx,
): void {
  if (!publicacion.paraTodos && publicacion.rolIds.length === 0 && publicacion.usuarioId === null) {
    contexto.addIssue({ code: 'custom', path: ['rolIds'], message: 'Indique a quién va dirigida la imagen.' });
  }
}

export const esquemaPublicacionEntrada = esquemaBasePublicacion
  .extend({ subidaId: z.uuid('Suba la imagen.') })
  .superRefine(validarDestinatarios);
export type PublicacionEntrada = z.infer<typeof esquemaPublicacionEntrada>;

export const esquemaEdicionPublicacion = esquemaBasePublicacion
  .extend({ subidaId: z.uuid().nullable().default(null) })
  .superRefine(validarDestinatarios);
export type EdicionPublicacion = z.infer<typeof esquemaEdicionPublicacion>;

export const esquemaPublicacionInicio = z.object({
  id: z.uuid(),
  archivoId: z.uuid(),
  titulo: z.string().nullable(),
  texto: z.string().nullable(),
  enlace: z.string().nullable(),
});
export type PublicacionInicio = z.infer<typeof esquemaPublicacionInicio>;

export const esquemaPublicacionGestion = esquemaPublicacionInicio.extend({
  nombreArchivo: z.string(),
  paraTodos: z.boolean(),
  roles: z.array(z.object({ id: z.uuid(), nombre: z.string() })),
  usuarioId: z.uuid().nullable(),
  activa: z.boolean(),
  creadaPor: z.string(),
  creadaEn: z.iso.datetime(),
  actualizadaEn: z.iso.datetime(),
  retiradaPor: z.string().nullable(),
  retiradaEn: z.iso.datetime().nullable(),
});
export type PublicacionGestion = z.infer<typeof esquemaPublicacionGestion>;

export const esquemaPublicacionesGestion = z.object({
  publicaciones: z.array(esquemaPublicacionGestion),
  roles: z.array(z.object({ id: z.uuid(), nombre: z.string() })),
});
export type PublicacionesGestion = z.infer<typeof esquemaPublicacionesGestion>;
