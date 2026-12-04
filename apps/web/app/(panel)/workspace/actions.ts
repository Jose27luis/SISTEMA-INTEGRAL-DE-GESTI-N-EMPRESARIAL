'use server';

import {
  esquemaCarpetaWorkspaceEntrada,
  esquemaComentarioWorkspaceEntrada,
  esquemaComparticionEntrada,
  esquemaEdicionArchivoWorkspace,
  esquemaMotivo,
  esquemaNombreCarpetaWorkspace,
  esquemaResultadoSubidaWorkspace,
  esquemaSubidaWorkspace,
} from '@sige/types';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { solicitarApi } from '@/lib/api';
import {
  type EstadoFormulario,
  estadoConError,
  estadoDesdeProblemas,
  estadoExitoso,
  leerLista,
  leerTexto,
  valoresDeFormulario,
} from '@/lib/form-state';

const ERROR_IDENTIFICADOR = estadoConError({ mensaje: 'Elemento no válido.', errores: [] });

function idValido(id: string): boolean {
  return z.uuid().safeParse(id).success;
}

function refrescar(): void {
  revalidatePath('/workspace', 'layout');
  revalidatePath('/tareas', 'layout');
}

export async function crearCarpeta(_anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  const valores = valoresDeFormulario(datos);
  const entrada = esquemaCarpetaWorkspaceEntrada.safeParse({
    nombre: leerTexto(datos, 'nombre'),
    padreId: leerTexto(datos, 'padreId'),
  });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi('/workspace/carpetas', {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: z.object({ id: z.uuid() }),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso(`Carpeta «${entrada.data.nombre}» creada.`);
}

export async function renombrarCarpeta(id: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!idValido(id)) {
    return ERROR_IDENTIFICADOR;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaNombreCarpetaWorkspace.safeParse({ nombre: leerTexto(datos, 'nombre') });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/workspace/carpetas/${id}`, { metodo: 'PUT', cuerpo: entrada.data, esquema: z.unknown() });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso('Carpeta renombrada.');
}

export async function archivarCarpeta(id: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!idValido(id)) {
    return ERROR_IDENTIFICADOR;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaMotivo.safeParse({ motivo: leerTexto(datos, 'motivo') });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/workspace/carpetas/${id}/archivo`, {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: z.unknown(),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso('Carpeta archivada junto con su contenido.');
}

export async function subirArchivos(_anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  const valores = valoresDeFormulario(datos);
  const entrada = esquemaSubidaWorkspace.safeParse({
    carpetaId: leerTexto(datos, 'carpetaId'),
    tareaId: leerTexto(datos, 'tareaId'),
    subidaIds: leerLista(datos, 'subidaIds').filter((valor) => valor !== ''),
  });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi('/workspace/archivos', {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: esquemaResultadoSubidaWorkspace,
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  const { nuevos, versiones } = resultado.datos;
  const partes = [
    nuevos === 0 ? null : `${String(nuevos)} ${nuevos === 1 ? 'archivo nuevo' : 'archivos nuevos'}`,
    versiones === 0 ? null : `${String(versiones)} ${versiones === 1 ? 'versión nueva' : 'versiones nuevas'}`,
  ].filter((parte) => parte !== null);

  return estadoExitoso(`Listo: ${partes.join(' y ')}.`);
}

export async function editarArchivo(id: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!idValido(id)) {
    return ERROR_IDENTIFICADOR;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaEdicionArchivoWorkspace.safeParse({
    nombre: leerTexto(datos, 'nombre'),
    carpetaId: leerTexto(datos, 'carpetaId'),
    tareaId: leerTexto(datos, 'tareaId'),
  });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/workspace/archivos/${id}`, { metodo: 'PUT', cuerpo: entrada.data, esquema: z.unknown() });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso('Cambios guardados.');
}

export async function archivarArchivo(id: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!idValido(id)) {
    return ERROR_IDENTIFICADOR;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaMotivo.safeParse({ motivo: leerTexto(datos, 'motivo') });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/workspace/archivos/${id}/archivo`, {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: z.unknown(),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  redirect(`/workspace/archivos/${id}`);
}

export async function comentarArchivo(id: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!idValido(id)) {
    return ERROR_IDENTIFICADOR;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaComentarioWorkspaceEntrada.safeParse({ texto: leerTexto(datos, 'texto') });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/workspace/archivos/${id}/comentarios`, {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: z.unknown(),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso('Comentario enviado.');
}

export async function compartirCarpeta(carpetaId: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!idValido(carpetaId)) {
    return ERROR_IDENTIFICADOR;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaComparticionEntrada.safeParse({ usuarioIds: leerLista(datos, 'usuarioIds') });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/workspace/carpetas/${carpetaId}/comparticiones`, {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: z.object({ compartidas: z.number().int().nonnegative() }),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  const { compartidas } = resultado.datos;

  return estadoExitoso(
    compartidas === 1
      ? 'Carpeta compartida con 1 persona. Recibió un aviso.'
      : `Carpeta compartida con ${String(compartidas)} personas. Cada una recibió un aviso.`,
  );
}

export async function dejarDeCompartir(carpetaId: string, comparticionId: string): Promise<EstadoFormulario> {
  if (!idValido(carpetaId) || !idValido(comparticionId)) {
    return ERROR_IDENTIFICADOR;
  }

  const resultado = await solicitarApi(`/workspace/carpetas/${carpetaId}/comparticiones/${comparticionId}/retiro`, {
    metodo: 'POST',
    esquema: z.unknown(),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, {});
  }

  refrescar();
  return estadoExitoso('Se dejó de compartir la carpeta.');
}
