'use client';

import { KeyRound } from 'lucide-react';
import { type ReactNode, useState, useTransition } from 'react';
import { entrarConAccesoMaestro } from '@/app/(panel)/actions';

export function BotonAccesoMaestro({ usuarioId, nombre }: { usuarioId: string; nombre: string }): ReactNode {
  const [confirmando, setConfirmando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => {
          setConfirmando(true);
        }}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-dorado bg-dorado/10 px-4 text-sm font-semibold text-marino hover:bg-dorado/20"
      >
        <KeyRound aria-hidden="true" className="size-4" />
        Acceso maestro
      </button>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-lg border border-dorado bg-dorado/10 p-3 motion-safe:animate-entrar">
      <p className="text-sm text-tinta">
        Va a entrar al sistema como <strong>{nombre}</strong> y verá todo lo que ve esa persona. Lo que haga queda
        registrado en la auditoría como hecho por usted en su nombre.
      </p>
      {mensaje === null ? null : (
        <p role="alert" className="text-sm font-medium text-rojo">
          {mensaje}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            iniciar(async () => {
              const resultado = await entrarConAccesoMaestro(usuarioId);
              setMensaje(resultado.mensaje);
            });
          }}
          className="inline-flex min-h-11 items-center rounded-md bg-marino px-4 text-sm font-semibold text-white hover:bg-marino-medio disabled:opacity-60"
        >
          {pendiente ? 'Entrando…' : 'Entrar a su cuenta'}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirmando(false);
            setMensaje(null);
          }}
          className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold text-apagado hover:text-marino"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
