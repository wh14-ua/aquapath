# Migración para el piloto (sin probar)

Esquema PostgreSQL para Supabase adaptado al modelo de AquaPathFinal (DF-45). **No se ha ejecutado**: AquaPathAlex probó su migración original con PGlite; esta es nueva y hay que probarla en un entorno de pruebas antes de usarla.

- Tablas: `obras`, `nodos`, `tramos` (con las medidas de S-07), `sentidos`, `codigos`, `incidencias`, `auditoria`.
- El público solo lee vistas: `tramos_publicos` (con `excepciones`: regla y alternativa), `sentidos_publicos` y `avisos_publicos`. Medidas únicamente de tramos validados o caducados (regla 3 de las especificaciones), con el estado efectivo calculado una sola vez en `tramos_efectivos` (IT-12, C-01 y C-05).
- Las incidencias (texto, contacto y foto) no se pueden leer sin autenticación.
- **Es un esquema de referencia, no un backend** (C-06): no hay funciones RPC ni disparadores con las transiciones. La escritura no se abre a nadie: debe hacerla un servicio con las transiciones de `src/dominio/estados.ts` y las operaciones de `src/nucleo/obra.ts`, con cuentas y roles.

Pendiente antes del piloto: autenticación del personal por obra, auditoría permanente, fotos en almacenamiento privado con plazo de borrado, copias y revisión jurídica. Nunca copiar una clave de servicio al navegador.

[Políticas de acceso de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
