'use client';

import { Campo } from '@sige/ui/components';
import Link from 'next/link';
import { type ReactNode, useActionState } from 'react';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';

interface PropiedadesFormularioCuenta {
  accion: (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;
  nombre: string;
  correo: string;
  trabajadorId: string | null;
}

export function FormularioCuenta({ accion, nombre, correo, trabajadorId }: PropiedadesFormularioCuenta): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);

  return (
    <form action={accionFormulario} className="flex flex-col gap-4">
      <MensajeFormulario estado={estado} />
      {trabajadorId === null ? (
        <Campo
          id="nombre-usuario"
          name="nombre"
          etiqueta="Nombre completo"
          required
          minLength={3}
          maxLength={150}
          defaultValue={estado.exito ? nombre : (estado.valores.nombre ?? nombre)}
          error={estado.errores.nombre}
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <input type="hidden" name="nombre" value={nombre} />
          <span className="text-sm font-medium text-tinta">Nombre completo</span>
          <span className="flex h-11 items-center rounded-md border border-borde bg-fondo px-3 text-sm text-tinta">{nombre}</span>
          <span className="text-xs text-apagado">
            Se toma de la ficha de personal.{' '}
            <Link href={`/personal/${trabajadorId}`} className="font-semibold text-marino-claro hover:underline">
              Editar en la ficha
            </Link>
          </span>
        </div>
      )}
      <Campo
        id="correo-usuario"
        name="correo"
        type="email"
        etiqueta="Correo de acceso"
        ayuda="Con este correo ingresa al sistema."
        autoComplete="off"
        required
        maxLength={150}
        defaultValue={estado.exito ? correo : (estado.valores.correo ?? correo)}
        error={estado.errores.correo}
      />
      <BotonEnvio textoPendiente="Guardando…" className="self-start">
        Guardar datos
      </BotonEnvio>
    </form>
  );
}
