# Registro de decisiones — Urukais Redes

Las decisiones marcadas como **propuesta** son supuestos para avanzar en diseño; no son autorización para implementar una integración ni afirmaciones de compatibilidad con APIs.

## D-001 — Empezar con arquitectura modular
- **Estado:** propuesta.
- **Decisión:** una API como monolito modular y una aplicación web; PostgreSQL como fuente de verdad.
- **Motivo:** menor carga operativa para validar el producto y límites explícitos para futuras extracciones.
- **Revisar si:** equipos independientes, requisitos de disponibilidad o carga justifican servicios separados.

## D-002 — Usuario inicial individual
- **Estado:** propuesta pendiente de validación con usuarios.
- **Decisión:** orientar el primer flujo a creadores/profesionales independientes que gestionan sus propias cuentas.
- **Consecuencia:** no diseñar roles de equipo como requisito de MVP; garantizar que el modelo pueda incorporar workspaces más adelante.

## D-003 — MVP de conexión y lectura
- **Estado:** propuesta pendiente de confirmación del propietario.
- **Decisión:** excluir publicación y programación del MVP. Incluir conexión/desconexión, estado e información de lectura aprobada.
- **Motivo:** reduce permisos, riesgos operativos y dependencias externas mientras se valida el valor del panel.
- **Revisar si:** entrevistas y piloto muestran que la publicación es requisito indispensable para adoptar el producto.

## D-004 — Dos proveedores por viabilidad, no por popularidad
- **Estado:** propuesta preliminar tras revisión de fuentes oficiales; requiere confirmación del propietario y validación técnica.
- **Decisión:** evaluar primero Instagram para cuentas profesionales y YouTube para canales, sólo si entrevistas confirman que coinciden con el segmento objetivo.
- **Evidencia inicial:** Instagram Platform limita varias capacidades a cuentas profesionales y permisos específicos; YouTube Data API tiene cuotas por método y Google puede exigir verificación para scopes sensibles/restringidos. X requiere verificar acceso/coste vigentes; TikTok requiere revisión de aplicación y tiene restricciones/auditoría relevantes para publicación. LinkedIn sigue sin evaluar.
- **Condición de salida:** definir campos del dashboard, scopes mínimos, endpoints, cuotas y aprobaciones oficiales para cada integración antes de implementar.
- **Nota:** GitHub sólo sería candidato si la necesidad de producto incluye perfiles/actividad de desarrolladores; no se considera equivalente a una red social de publicación general. Evidencias y enlaces: `docs/provider-evaluation.md`.

## D-005 — API REST y contratos explícitos
- **Estado:** propuesta.
- **Decisión:** API REST `/api/v1`, contratos OpenAPI, errores normalizados y adaptadores por proveedor.
- **Motivo:** interoperabilidad simple entre web y backend y pruebas de contrato accesibles.

## D-006 — Infraestructura inicial mínima
- **Estado:** propuesta.
- **Decisión:** Compose para desarrollo; PostgreSQL inicialmente. Sin Redis, broker ni Kubernetes hasta que una necesidad real (tareas diferidas, escala o aislamiento) lo requiera.

## D-007 — Sesión y autenticación
- **Estado:** pendiente de decisión técnica.
- **Alternativa a evaluar:** proveedor de identidad gestionado frente a autenticación propia. Si se mantiene autenticación propia, usar sesiones revocables en cookie segura; evitar persistir tokens de sesión en almacenamiento accesible a JavaScript.
- **Condición:** analizar recuperación de cuenta, MFA futuro, costes, residencia de datos y carga de mantenimiento antes de escoger.

## Próximas decisiones
1. El propietario confirma o cambia D-002 y D-003.
2. Producto concreta dashboard y segmento con entrevistas.
3. Integraciones investiga fuentes oficiales y entrega matriz de proveedores.
4. Seguridad/privacidad acuerda jurisdicción, retención, exportación y borrado.
5. Arquitectura decide autenticación y entrega contratos de datos/API revisables.
