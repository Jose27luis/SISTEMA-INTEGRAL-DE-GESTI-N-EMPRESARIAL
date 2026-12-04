import { z } from 'zod';
import { esquemaListaSubidas } from './uploads';

export const PROFUNDIDAD_MAXIMA_WORKSPACE = 5;

export const MAXIMO_COMENTARIO_WORKSPACE = 2000;

const idOpcional = z
  .string()
  .trim()
  .transform((valor) => (valor === '' ? null : valor))
  .pipe(z.uuid().nullable())
  .nullable();

const nombreCarpeta = z.string().trim().min(1, 'Ingrese el nombre de la carpeta.').max(80, 'Máximo 80 caracteres.');

export const esquemaFiltroWorkspace = z.object({
  usuarioId: z.uuid().optional(),
  carpetaId: z.uuid().optional(),
  archivados: z.enum(['1']).optional(),
});
export type FiltroWorkspace = z.infer<typeof esquemaFiltroWorkspace>;

export const esquemaCarpetaWorkspaceEntrada = z.object({
  nombre: nombreCarpeta,
  padreId: idOpcional,
});
export type CarpetaWorkspaceEntrada = z.infer<typeof esquemaCarpetaWorkspaceEntrada>;

export const esquemaNombreCarpetaWorkspace = z.object({ nombre: nombreCarpeta });
export type NombreCarpetaWorkspace = z.infer<typeof esquemaNombreCarpetaWorkspace>;

export const esquemaSubidaWorkspace = z.object({
  carpetaId: idOpcional,
  tareaId: idOpcional,
  subidaIds: esquemaListaSubidas.pipe(z.array(z.uuid()).min(1, 'Suba al menos un archivo.')),
});
export type SubidaWorkspace = z.infer<typeof esquemaSubidaWorkspace>;

export const esquemaEdicionArchivoWorkspace = z.object({
  nombre: z.string().trim().min(1, 'Ingrese el nombre del archivo.').max(180, 'Máximo 180 caracteres.'),
  carpetaId: idOpcional,
  tareaId: idOpcional,
});
export type EdicionArchivoWorkspace = z.infer<typeof esquemaEdicionArchivoWorkspace>;

export const esquemaComentarioWorkspaceEntrada = z.object({
  texto: z
    .string()
    .trim()
    .min(1, 'Escriba el comentario.')
    .max(MAXIMO_COMENTARIO_WORKSPACE, `Máximo ${String(MAXIMO_COMENTARIO_WORKSPACE)} caracteres.`),
});
export type ComentarioWorkspaceEntrada = z.infer<typeof esquemaComentarioWorkspaceEntrada>;

const esquemaPersona = z.object({ id: z.uuid(), nombre: z.string() });

export const esquemaTareaWorkspace = z.object({ id: z.uuid(), codigo: z.string(), titulo: z.string() });
export type TareaWorkspace = z.infer<typeof esquemaTareaWorkspace>;

export const esquemaRutaCarpetaWorkspace = z.object({ id: z.uuid(), ruta: z.string() });
export type RutaCarpetaWorkspace = z.infer<typeof esquemaRutaCarpetaWorkspace>;

export const esquemaCarpetaWorkspace = z.object({
  id: z.uuid(),
  nombre: z.string(),
  subcarpetas: z.number().int().nonnegative(),
  archivos: z.number().int().nonnegative(),
  creadoEn: z.string(),
  compartidaCon: z.number().int().nonnegative(),
});
export type CarpetaWorkspace = z.infer<typeof esquemaCarpetaWorkspace>;

export const esquemaCompartidaConmigo = z.object({
  carpetaId: z.uuid(),
  nombre: z.string(),
  propietario: esquemaPersona,
  compartidaEn: z.string(),
});
export type CompartidaConmigo = z.infer<typeof esquemaCompartidaConmigo>;

export const MAXIMO_PERSONAS_POR_COMPARTICION = 50;

export const esquemaComparticionEntrada = z.object({
  usuarioIds: z
    .array(z.uuid())
    .min(1, 'Marque al menos a una persona.')
    .max(MAXIMO_PERSONAS_POR_COMPARTICION, `Máximo ${String(MAXIMO_PERSONAS_POR_COMPARTICION)} personas por vez.`)
    .refine((ids) => new Set(ids).size === ids.length, 'Hay personas repetidas.'),
});
export type ComparticionEntrada = z.infer<typeof esquemaComparticionEntrada>;

export const esquemaComparticionWorkspace = z.object({
  id: z.uuid(),
  persona: esquemaPersona,
  compartidaEn: z.string(),
});
export type ComparticionWorkspace = z.infer<typeof esquemaComparticionWorkspace>;

export const esquemaArchivoWorkspace = z.object({
  id: z.uuid(),
  nombre: z.string(),
  archivoId: z.uuid(),
  mime: z.string(),
  tamanoBytes: z.number().int().nonnegative(),
  versionActual: z.number().int().positive(),
  actualizadoEn: z.string(),
  tarea: esquemaTareaWorkspace.nullable(),
  comentarios: z.number().int().nonnegative(),
  ruta: z.string().nullable(),
  archivadoEn: z.string().nullable(),
  motivoArchivo: z.string().nullable(),
});
export type ArchivoWorkspace = z.infer<typeof esquemaArchivoWorkspace>;

export const esquemaContenidoWorkspace = z.object({
  propietario: esquemaPersona,
  esPropio: z.boolean(),
  puedeEditar: z.boolean(),
  archivados: z.boolean(),
  carpeta: z.object({ id: z.uuid(), nombre: z.string(), padreId: z.uuid().nullable() }).nullable(),
  ruta: z.array(z.object({ id: z.uuid(), nombre: z.string() })),
  carpetas: z.array(esquemaCarpetaWorkspace),
  archivos: z.array(esquemaArchivoWorkspace),
  compartidas: z.array(esquemaCompartidaConmigo),
  comparticiones: z.array(esquemaComparticionWorkspace),
});
export type ContenidoWorkspace = z.infer<typeof esquemaContenidoWorkspace>;

export const esquemaOpcionesWorkspace = z.object({
  personas: z.array(esquemaPersona),
  companeros: z.array(esquemaPersona),
  tareas: z.array(esquemaTareaWorkspace),
  carpetas: z.array(esquemaRutaCarpetaWorkspace),
  puedeRevisar: z.boolean(),
});
export type OpcionesWorkspace = z.infer<typeof esquemaOpcionesWorkspace>;

export const esquemaVersionArchivoWorkspace = z.object({
  numero: z.number().int().positive(),
  archivoId: z.uuid(),
  nombre: z.string(),
  tamanoBytes: z.number().int().nonnegative(),
  cargadoEn: z.string(),
});

export const esquemaComentarioWorkspace = z.object({
  id: z.uuid(),
  autor: esquemaPersona,
  texto: z.string(),
  creadoEn: z.string(),
});
export type ComentarioWorkspace = z.infer<typeof esquemaComentarioWorkspace>;

export const esquemaDetalleArchivoWorkspace = esquemaArchivoWorkspace.extend({
  propietario: esquemaPersona,
  carpeta: esquemaRutaCarpetaWorkspace.nullable(),
  esPropio: z.boolean(),
  puedeEditar: z.boolean(),
  versiones: z.array(esquemaVersionArchivoWorkspace),
  listaComentarios: z.array(esquemaComentarioWorkspace),
});
export type DetalleArchivoWorkspace = z.infer<typeof esquemaDetalleArchivoWorkspace>;

export const esquemaResultadoSubidaWorkspace = z.object({
  nuevos: z.number().int().nonnegative(),
  versiones: z.number().int().nonnegative(),
});
export type ResultadoSubidaWorkspace = z.infer<typeof esquemaResultadoSubidaWorkspace>;

export const esquemaArchivoWorkspaceDeTarea = z.object({
  id: z.uuid(),
  nombre: z.string(),
  archivoId: z.uuid(),
  tamanoBytes: z.number().int().nonnegative(),
  versionActual: z.number().int().positive(),
  propietario: esquemaPersona,
  actualizadoEn: z.string(),
});
export type ArchivoWorkspaceDeTarea = z.infer<typeof esquemaArchivoWorkspaceDeTarea>;
