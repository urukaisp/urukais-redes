# Plan del MVP — Urukais Redes

**Estado:** propuesta para aprobación. Esta planificación no incluye implementación.

## Resultado que buscamos

Una persona puede crear una cuenta, iniciar sesión, vincular dos cuentas sociales aprobadas, ver cuáles están conectadas y un resumen básico de actividad permitido por sus APIs, desconectarlas y revisar un historial de acciones. El producto corre localmente con Docker Compose y tiene pruebas del flujo principal y de aislamiento entre usuarios.

## No objetivos del MVP

- Crear/publicar/programar contenido.
- Prometer sincronización en tiempo real o métricas uniformes.
- Soportar todas las redes o todas las clases de cuenta.
- Organizaciones, múltiples roles, administración general avanzada.
- Microservicios, Kafka, Kubernetes o analítica de negocio sofisticada.

## Paquetes de trabajo del equipo

| Frente | Trabajo | Entregable / salida |
|---|---|---|
| Producto | Definir persona objetivo, problema, recorrido, éxito y límites de MVP | Brief aprobado y métricas de éxito |
| Integraciones | Evaluar APIs, tipos de cuenta, OAuth, scopes, cuotas, aprobaciones y revocación de candidatos | Matriz comparativa y dos proveedores viables |
| Arquitectura | Validar monolito modular, contratos, datos, despliegue y decisiones pendientes | ADRs, diagramas y OpenAPI preliminar |
| Seguridad/privacidad | Modelar amenazas, sesiones, cifrado de tokens, retención, borrado y auditoría | Checklist de controles y riesgos aceptados |
| UX/UI | Diseñar onboarding, estados vacíos, conexión/desconexión, dashboard y errores OAuth | Flujos y prototipo revisable |
| Calidad/DevOps | Definir Compose, CI, tests, migraciones, health checks, logs y backup | Criterios de salida y entorno reproducible |

Los frentes pueden trabajar en paralelo sobre decisiones, pero el desarrollo de integraciones depende de la validación oficial de APIs y scopes.

## Fases y puertas de decisión

### Fase 0 — Descubrimiento y alcance
- Acordar usuario objetivo y caso de uso prioritario.
- Decidir si basta una vista de lectura o si publicar es requisito esencial.
- Elegir dos proveedores candidatos basándose en usuarios y viabilidad, no popularidad solamente.
- Definir una métrica norte (por ejemplo, usuarios que conectan dos cuentas y vuelven a consultar el panel).

**Puerta:** no iniciar integración hasta que alcance y viabilidad del proveedor estén documentados.

### Fase 1 — Diseño aprobado
- Arquitectura modular, modelo de datos, contratos de API y UX.
- Evaluación de privacidad y amenazas.
- Matriz por proveedor: API disponible, permisos mínimos, aprobación, cuotas, cuentas elegibles, datos visibles y desconexión.

**Puerta:** aprobación de producto, seguridad y arquitectura.

### Fase 2 — Fundamentos de producto
- Estructura web/API, configuración local Docker Compose, migraciones y CI.
- Registro/login, sesión segura, perfil, autorización por propietario y pruebas.

**Aceptación:** un usuario puede autenticarse; la suite comprueba que no puede acceder a recursos de otro.

### Fase 3 — Primer proveedor y panel
- Flujo OAuth de punta a punta, almacenamiento seguro, estado y desconexión.
- Resumen honesto de datos disponibles con fecha de sincronización.
- Auditoría mínima y estados de error/revocación.

**Aceptación:** pruebas con sandbox/desarrollo del proveedor; `state` inválido/reutilizado se rechaza; no hay tokens en logs; desconexión elimina o revoca según capacidad documentada.

### Fase 4 — Segundo proveedor y endurecimiento
- Reutilizar interfaz del adaptador sin forzar falsa equivalencia de capacidades.
- Pruebas de integración, accesibilidad básica, seguridad y límites de tasa.
- Guía de despliegue y operación; revisión de backups y observabilidad.

**Aceptación de MVP:** flujos principales pasan; proveedores autorizados y límites comunicados; entorno reproducible; riesgos conocidos registrados; no hay secretos en el repositorio.

### Fase 5 — Después del MVP
- Validar necesidad de programación antes de implementarla.
- Para publicar: colas/worker, idempotencia, reintentos, estados y políticas de contenido/medios.
- Añadir equipos/roles, notificaciones, analítica y administración según evidencia de uso.

## Historias de usuario mínimas

1. Como persona usuaria, quiero registrarme e iniciar sesión para acceder a mi espacio.
2. Quiero iniciar la conexión OAuth de una red y entender qué permisos estoy concediendo.
3. Quiero ver mis conexiones, estado y última actualización.
4. Quiero desconectar una red y saber qué datos se borran/revocan.
5. Quiero consultar actividad disponible sin confundir información ausente con cero actividad.
6. Quiero ver un historial básico de cambios de conexión.

## Riesgos y mitigaciones

- **API o permiso no disponible:** validar antes de construir; mantener proveedor alternativo.
- **Aprobación de aplicación lenta:** diseñar una capa de sandbox/mock y no prometer fecha pública sin aprobación.
- **Tokens comprometidos:** cifrado, mínimo privilegio, rotación, redacción de logs y respuesta a incidentes.
- **Métricas incompatibles:** mostrar fuente y frescura; no normalizar sin semántica acordada.
- **Alcance excesivo:** excluir scheduler, admin avanzado y microservicios hasta validar necesidad.

## Temas que necesitan decisión del propietario

- ¿El objetivo principal son creadores individuales, marcas o agencias?
- ¿La publicación programada debe estar dentro del MVP o puede esperar?
- ¿Qué dos redes usan primero los usuarios objetivo?
- ¿Qué datos concretos debe incluir el dashboard inicial?
- ¿Se necesitan equipos y roles desde el primer lanzamiento?
- ¿Qué jurisdicción y política de retención se esperan?
