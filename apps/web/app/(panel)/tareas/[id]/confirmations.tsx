'use client';

import { AYUDAS_CONFIRMACION, type ConfirmacionTarea, ETIQUETAS_CONFIRMACION, type TipoConfirmacion, tituloDeConfirmacion } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { AreaTexto, Campo } from '@sige/ui/components';
import { Camera, Check, CircleCheckBig, ExternalLink, FileUp, Hash, Link2, type LucideIcon, NotebookPen } from 'lucide-react';
import { type ReactNode, useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { ArchivoAdjunto } from '@/components/file-viewer';
import { CargadorArchivos } from '@/components/file-uploader';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';
import { formatearFechaHora } from '@/lib/format';

type AccionFormulario = (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;

const ICONOS: Record<TipoConfirmacion, LucideIcon> = {
  ARCHIVO: FileUp,
  FOTO: Camera,
  NOTA: NotebookPen,
  DATO: Hash,
  ENLACE: Link2,
};

function ValorCumplido({ confirmacion }: { confirmacion: ConfirmacionTarea }): ReactNode {
  if (confirmacion.archivo !== null) {
    return <ArchivoAdjunto id={confirmacion.archivo.id} nombre={confirmacion.archivo.nombre} tamanoBytes={confirmacion.archivo.tamanoBytes} />;
  }

  if (confirmacion.valor === null) {
    return <p className="text-sm text-apagado">El archivo ya no está disponible.</p>;
  }

  if (confirmacion.tipo === 'ENLACE') {
    return (
      <a
        href={confirmacion.valor}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium break-all text-marino-claro hover:underline"
      >
        <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
        {confirmacion.valor}
      </a>
    );
  }

  return (
    <p className={cn('text-sm whitespace-pre-line text-tinta', confirmacion.tipo === 'DATO' && 'font-mono text-base font-semibold')}>
      {confirmacion.valor}
    </p>
  );
}

function FormularioConfirmacion({
  confirmacion,
  accion,
  alGuardar,
}: {
  confirmacion: ConfirmacionTarea;
  accion: AccionFormulario;
  alGuardar: () => void;
}): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);
  const titulo = tituloDeConfirmacion(confirmacion);
  const alGuardarActual = useRef(alGuardar);

  useEffect(() => {
    alGuardarActual.current = alGuardar;
  }, [alGuardar]);

  useEffect(() => {
    if (estado.exito) {
      alGuardarActual.current();
    }
  }, [estado]);

  return (
    <form action={accionFormulario} className="flex flex-col gap-3">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      {confirmacion.tipo === 'NOTA' ? (
        <AreaTexto
          id={`valor-${confirmacion.id}`}
          name="valor"
          etiqueta={titulo}
          rows={3}
          maxLength={2000}
          defaultValue={estado.valores.valor ?? confirmacion.valor ?? undefined}
          error={estado.errores.valor}
        />
      ) : confirmacion.tipo === 'DATO' || confirmacion.tipo === 'ENLACE' ? (
        <Campo
          id={`valor-${confirmacion.id}`}
          name="valor"
          type={confirmacion.tipo === 'ENLACE' ? 'url' : 'text'}
          etiqueta={titulo}
          ayuda={confirmacion.tipo === 'ENLACE' ? 'Dirección completa, con https://' : undefined}
          maxLength={confirmacion.tipo === 'DATO' ? 200 : 2000}
          defaultValue={estado.valores.valor ?? confirmacion.valor ?? undefined}
          error={estado.errores.valor}
        />
      ) : (
        <CargadorArchivos
          nombre="subidaIds"
          etiqueta={titulo}
          ayuda={confirmacion.tipo === 'FOTO' ? 'Una imagen PNG, JPG o WEBP.' : 'Un archivo de hasta 200 MB.'}
          maximo={1}
          error={estado.errores.subidaIds}
        />
      )}
      <BotonEnvio textoPendiente="Guardando…" variante="secundario" className="self-start">
        Guardar
      </BotonEnvio>
    </form>
  );
}

function FilaConfirmacion({
  confirmacion,
  accion,
  indice,
}: {
  confirmacion: ConfirmacionTarea;
  accion: AccionFormulario | null;
  indice: number;
}): ReactNode {
  const [editando, setEditando] = useState(false);
  const Icono = ICONOS[confirmacion.tipo];
  const mostrarFormulario = accion !== null && (!confirmacion.cumplida || editando);

  return (
    <li
      className={cn(
        'rounded-lg border p-3 transition-colors motion-safe:animate-entrar',
        confirmacion.cumplida ? 'border-verde/30 bg-verde-suave/40' : 'border-borde bg-superficie',
      )}
      style={{ animationDelay: `${String(indice * 50)}ms` }}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            confirmacion.cumplida ? 'bg-verde text-superficie' : 'bg-fondo text-marino',
          )}
        >
          {confirmacion.cumplida ? <Check className="size-5 motion-safe:animate-pop" strokeWidth={3} /> : <Icono className="size-4" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-tinta">
              {tituloDeConfirmacion(confirmacion)}
              {confirmacion.etiqueta === null ? null : (
                <span className="ml-2 text-xs font-normal text-apagado">{ETIQUETAS_CONFIRMACION[confirmacion.tipo]}</span>
              )}
            </p>
            {confirmacion.cumplida && accion !== null ? (
              <button
                type="button"
                onClick={() => {
                  setEditando((actual) => !actual);
                }}
                className="text-xs font-semibold text-marino-claro hover:underline"
              >
                {editando ? 'Cancelar' : 'Cambiar'}
              </button>
            ) : null}
          </div>
          {confirmacion.cumplida && !editando ? (
            <>
              <ValorCumplido confirmacion={confirmacion} />
              <p className="text-xs text-apagado">
                {confirmacion.cumplidaPor ?? ''}
                {confirmacion.cumplidaEn === null ? '' : ` · ${formatearFechaHora(confirmacion.cumplidaEn)}`}
              </p>
            </>
          ) : mostrarFormulario ? (
            <FormularioConfirmacion
              confirmacion={confirmacion}
              accion={accion}
              alGuardar={() => {
                setEditando(false);
              }}
            />
          ) : (
            <p className="text-sm text-apagado">Pendiente. {AYUDAS_CONFIRMACION[confirmacion.tipo]}</p>
          )}
        </div>
      </div>
    </li>
  );
}

function BotonHecho({ texto }: { texto: string }): ReactNode {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-verde px-6 text-base font-semibold text-superficie shadow-sm transition-all hover:-translate-y-0.5 hover:bg-verde-oscuro hover:shadow-md disabled:opacity-60 motion-safe:animate-latido"
    >
      <CircleCheckBig aria-hidden="true" className="size-5" />
      {pending ? 'Un momento…' : texto}
    </button>
  );
}

interface PropiedadesConfirmacion {
  confirmaciones: ConfirmacionTarea[];
  acciones: Record<string, AccionFormulario> | null;
  hecho: (() => Promise<EstadoFormulario>) | null;
  puedeMarcarHecha: boolean;
  requiereAprobacion: boolean;
  pendientes: string[];
}

export function PanelConfirmacion({
  confirmaciones,
  acciones,
  hecho,
  puedeMarcarHecha,
  requiereAprobacion,
  pendientes,
}: PropiedadesConfirmacion): ReactNode {
  return (
    <div className="flex flex-col gap-4">
      {confirmaciones.length === 0 ? (
        <p className="text-sm text-apagado">
          Esta tarea solo pide confirmar que está hecha: no hay que adjuntar ni escribir nada.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {confirmaciones.map((confirmacion, indice) => (
            <FilaConfirmacion
              key={confirmacion.id}
              confirmacion={confirmacion}
              accion={acciones?.[confirmacion.id] ?? null}
              indice={indice}
            />
          ))}
        </ol>
      )}
      {hecho === null ? null : <FormularioHecho accion={hecho} puede={puedeMarcarHecha} requiereAprobacion={requiereAprobacion} pendientes={pendientes} />}
    </div>
  );
}

function FormularioHecho({
  accion,
  puede,
  requiereAprobacion,
  pendientes,
}: {
  accion: () => Promise<EstadoFormulario>;
  puede: boolean;
  requiereAprobacion: boolean;
  pendientes: string[];
}): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);

  if (!puede) {
    return (
      <div className="rounded-lg border border-dashed border-borde px-4 py-3 text-sm">
        <p className="font-medium text-tinta">Para marcarla como hecha falta:</p>
        <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-apagado">
          {pendientes.map((pendiente) => (
            <li key={pendiente}>{pendiente}</li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <form action={accionFormulario} className="flex flex-col items-start gap-2 border-t border-borde pt-4">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <BotonHecho texto="Hecho" />
      <p className="text-xs text-apagado">
        {requiereAprobacion ? 'La tarea pasa a revisión y el revisor recibe el aviso.' : 'La tarea queda terminada.'}
      </p>
    </form>
  );
}
