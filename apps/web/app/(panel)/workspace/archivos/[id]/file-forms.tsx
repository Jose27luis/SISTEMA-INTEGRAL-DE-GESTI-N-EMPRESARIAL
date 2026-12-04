'use client';

import { MAXIMO_COMENTARIO_WORKSPACE, type RutaCarpetaWorkspace, type TareaWorkspace } from '@sige/types';
import { AreaTexto, Campo, Seleccion } from '@sige/ui/components';
import { type ReactNode, useActionState, useEffect, useId, useState } from 'react';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL } from '@/lib/form-state';
import { comentarArchivo, editarArchivo } from '../../actions';

export function FormularioComentario({ archivoId }: { archivoId: string }): ReactNode {
  const [estado, accion] = useActionState(comentarArchivo.bind(null, archivoId), ESTADO_INICIAL);
  const id = useId();
  const [vueltas, setVueltas] = useState(0);

  useEffect(() => {
    if (estado.exito) {
      setVueltas((actual) => actual + 1);
    }
  }, [estado]);

  return (
    <form action={accion} className="flex flex-col gap-3">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <AreaTexto
        key={vueltas}
        id={`${id}-texto`}
        name="texto"
        etiqueta="Nuevo comentario"
        rows={3}
        maxLength={MAXIMO_COMENTARIO_WORKSPACE}
        required
        defaultValue={estado.exito ? '' : estado.valores.texto}
        error={estado.errores.texto}
      />
      <BotonEnvio textoPendiente="Enviando…" className="self-start">
        Comentar
      </BotonEnvio>
    </form>
  );
}

export function FormularioEdicion({
  archivo,
  carpetas,
  tareas,
}: {
  archivo: { id: string; nombre: string; carpetaId: string | null; tarea: TareaWorkspace | null };
  carpetas: RutaCarpetaWorkspace[];
  tareas: TareaWorkspace[];
}): ReactNode {
  const [estado, accion] = useActionState(editarArchivo.bind(null, archivo.id), ESTADO_INICIAL);
  const id = useId();
  const opcionesTarea =
    archivo.tarea === null || tareas.some(({ id: tareaId }) => tareaId === archivo.tarea?.id) ? tareas : [archivo.tarea, ...tareas];

  return (
    <form action={accion} className="flex flex-col gap-4">
      <MensajeFormulario estado={estado} />
      <Campo
        id={`${id}-nombre`}
        name="nombre"
        etiqueta="Nombre"
        ayuda="Mantenga la misma extensión del archivo."
        maxLength={180}
        required
        defaultValue={estado.valores.nombre ?? archivo.nombre}
        error={estado.errores.nombre}
      />
      <Seleccion
        id={`${id}-carpeta`}
        name="carpetaId"
        etiqueta="Carpeta"
        buscable
        defaultValue={estado.valores.carpetaId ?? archivo.carpetaId ?? ''}
        error={estado.errores.carpetaId}
      >
        <option value="">Raíz del Workspace</option>
        {carpetas.map((carpeta) => (
          <option key={carpeta.id} value={carpeta.id}>
            {carpeta.ruta}
          </option>
        ))}
      </Seleccion>
      <Seleccion
        id={`${id}-tarea`}
        name="tareaId"
        etiqueta="Tarea relacionada"
        buscable
        defaultValue={estado.valores.tareaId ?? archivo.tarea?.id ?? ''}
        error={estado.errores.tareaId}
      >
        <option value="">Sin tarea</option>
        {opcionesTarea.map((tarea) => (
          <option key={tarea.id} value={tarea.id}>
            {tarea.codigo} · {tarea.titulo}
          </option>
        ))}
      </Seleccion>
      <BotonEnvio textoPendiente="Guardando…" className="self-start">
        Guardar cambios
      </BotonEnvio>
    </form>
  );
}
