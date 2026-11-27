UPDATE "usuarios" SET "nombre" = upper("nombre") WHERE "nombre" <> upper("nombre");

UPDATE "trabajadores"
SET "nombres" = upper("nombres"), "apellidos" = upper("apellidos")
WHERE "nombres" <> upper("nombres") OR "apellidos" <> upper("apellidos");
