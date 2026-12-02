'use server';

import { esquemaEdicionPublicacion, esquemaPublicacionEntrada } from '@sige/types';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { solicitarApi } from '@/lib/api';
import {
  type EstadoFormulario,
  estadoConError,
  estadoDesdeProblemas,
  estadoExitoso,
  leerCasilla,
  leerLista,
  leerOpcional,
  leerTexto,
  valoresDeFormulario,
} from '@/lib/form-state';

const ERROR_PUBLICACION = estadoConError({ mensaje: 'Publicación no válida.', errores: [] });

function leerPublicacion(datos: FormData): Record<string, unknown> {
  return {
    titulo: leerTexto(datos, 'titulo'),
    texto: leerTexto(datos, 'texto'),
    enlace: leerTexto(datos, 'enlace'),
    paraTodos: leerCasilla(datos, 'paraTodos'),
    rolIds: leerCasilla(datos, 'paraTodos') ? [] : leerLista(datos, 'rolIds'),
    usuarioId: leerOpcional(datos, 'usuarioId'),
  };
}

function refrescar(): void {
  revalidatePath('/personal', 'layout');
  revalidatePath('/inicio');
}

export async function crearPublicacion(_anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  const valores = valoresDeFormulario(datos);
  const entrada = esquemaPublicacionEntrada.safeParse({
    ...leerPublicacion(datos),
    subidaId: leerLista(datos, 'subidaIds')[0],
  });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi('/publicaciones-inicio', {
    metodo: 'POST',
    cuerpo: entrada.data,
    esquema: z.object({ id: z.uuid() }),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso('Imagen publicada en Inicio.');
}

export async function editarPublicacion(id: string, _anterior: EstadoFormulario, datos: FormData): Promise<EstadoFormulario> {
  if (!z.uuid().safeParse(id).success) {
    return ERROR_PUBLICACION;
  }

  const valores = valoresDeFormulario(datos);
  const entrada = esquemaEdicionPublicacion.safeParse({
    ...leerPublicacion(datos),
    subidaId: leerLista(datos, 'subidaIds')[0] ?? null,
  });

  if (!entrada.success) {
    return estadoDesdeProblemas(entrada.error.issues, valores);
  }

  const resultado = await solicitarApi(`/publicaciones-inicio/${id}`, {
    metodo: 'PUT',
    cuerpo: entrada.data,
    esquema: z.unknown(),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, valores);
  }

  refrescar();
  return estadoExitoso('Publicación actualizada.');
}

export async function cambiarEstadoPublicacion(id: string, activa: boolean): Promise<EstadoFormulario> {
  if (!z.uuid().safeParse(id).success) {
    return ERROR_PUBLICACION;
  }

  const resultado = await solicitarApi(`/publicaciones-inicio/${id}/${activa ? 'publicacion' : 'retiro'}`, {
    metodo: 'POST',
    esquema: z.unknown(),
  });

  if (!resultado.ok) {
    return estadoConError(resultado.error, {});
  }

  refrescar();
  return estadoExitoso(activa ? 'La publicación volvió a Inicio.' : 'Publicación retirada de Inicio.');
}
