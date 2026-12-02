import { KeyRound, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { volverAMiCuenta } from '@/app/(panel)/actions';
import { BotonEnvio } from '@/components/submit-button';

export function AvisoAccesoMaestro({ usuario, por }: { usuario: string; por: string }): ReactNode {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 bg-dorado px-4 py-2.5 text-marino sm:px-8"
    >
      <p className="flex items-center gap-2 text-sm">
        <KeyRound aria-hidden="true" className="size-4 shrink-0" />
        <span>
          Acceso maestro: está usando la cuenta de <strong>{usuario}</strong>. Lo que haga queda registrado a nombre
          de {por}.
        </span>
      </p>
      <form action={volverAMiCuenta}>
        <BotonEnvio textoPendiente="Volviendo…" variante="secundario">
          <LogOut aria-hidden="true" className="size-4" />
          Volver a mi cuenta
        </BotonEnvio>
      </form>
    </div>
  );
}
