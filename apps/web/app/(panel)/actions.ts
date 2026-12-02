'use server';

import { esquemaSesionIniciada } from '@sige/types';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { solicitarApi } from '@/lib/api';
import {
  eliminarSesion,
  eliminarSesionOrigen,
  guardarSesion,
  guardarSesionOrigen,
  leerSesion,
  leerSesionOrigen,
} from '@/lib/session-cookie';

export async function cerrarSesion(): Promise<void> {
  const origen = await leerSesionOrigen();

  if (origen !== null) {
    await solicitarApi('/auth/acceso-maestro/salida', { metodo: 'POST', esquema: z.null() });
    await guardarSesion(origen.token, origen.expiraEn);
    await eliminarSesionOrigen();
  }

  await solicitarApi('/auth/salida', { metodo: 'POST', esquema: z.null() });
  await eliminarSesion();
  redirect('/ingresar?motivo=salida');
}

export async function entrarConAccesoMaestro(usuarioId: string): Promise<{ mensaje: string }> {
  if (!z.uuid().safeParse(usuarioId).success) {
    return { mensaje: 'Cuenta no válida.' };
  }

  const tokenPropio = await leerSesion();

  if (tokenPropio === null) {
    redirect('/ingresar');
  }

  const resultado = await solicitarApi(`/auth/acceso-maestro/${usuarioId}`, {
    metodo: 'POST',
    esquema: esquemaSesionIniciada,
  });

  if (!resultado.ok) {
    return { mensaje: resultado.error.mensaje };
  }

  await guardarSesionOrigen(tokenPropio, resultado.datos.expiraEn);
  await guardarSesion(resultado.datos.token, resultado.datos.expiraEn);
  redirect('/inicio');
}

export async function volverAMiCuenta(): Promise<void> {
  const origen = await leerSesionOrigen();

  await solicitarApi('/auth/acceso-maestro/salida', { metodo: 'POST', esquema: z.null() });

  if (origen === null) {
    await eliminarSesion();
    redirect('/ingresar?motivo=salida');
  }

  await guardarSesion(origen.token, origen.expiraEn);
  await eliminarSesionOrigen();
  redirect('/personal');
}
