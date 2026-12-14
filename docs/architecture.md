# Arquitectura propuesta — Urukais Redes

**Estado:** borrador para revisión; no representa una implementación existente.

## 1. Objetivos y restricciones

La plataforma debe permitir a una persona autenticar su cuenta, vincular perfiles sociales de forma segura y consultar un resumen común. Debe soportar proveedores heterogéneos sin filtrar sus particularidades al resto del producto. El MVP optimiza por simplicidad operativa, seguridad y posibilidad de evolución; no por número de servicios desplegados.

Las plataformas sociales controlan sus APIs, permisos, límites, revisiones y políticas. La integración de cada proveedor debe quedar condicionada a verificar esos requisitos y no debe presuponer publicación automática, métricas o acceso a datos privados.

## 2. Vista lógica

```text
Navegador
   │ HTTPS / sesión segura
   ▼
Web Next.js ── API REST versionada (NestJS; monolito modular)
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
         PostgreSQL   Adaptadores   Auditoría
                      de proveedor
                         │ OAuth / APIs externas
                         ▼
               Proveedores sociales
```

En MVP, Web y API pueden ejecutarse como contenedores separados, pero los módulos de dominio viven en una sola aplicación API y se despliegan juntos. El navegador nunca debe recibir secretos de proveedor. Las credenciales de cliente OAuth se inyectan como secretos en el runtime.

## 3. Módulos de dominio

- **Identity & Access:** usuarios, sesiones, verificación y recuperación; autorización por propietario del recurso.
- **Social Connections:** iniciar/cerrar OAuth, validar `state` y PKCE cuando el proveedor lo soporte, asociar identidad remota, estado y scopes consentidos, renovación/revocación cuando esté soportada.
- **Provider adapters:** interfaz común con operaciones explícitas y capacidades declaradas. Mantener códigos, errores, límites y modelos externos dentro de cada adaptador.
- **Dashboard/Activity:** agregación de información permitida y con atribución de su origen/fecha de sincronización. No asumir que todos los proveedores ofrecen los mismos datos.
- **Audit:** eventos mínimos de seguridad y cambios importantes, sin registrar tokens, secretos ni contenido sensible innecesario.
- **Admin (posterior):** acceso restringido, permisos separados y trazabilidad de acciones administrativas.
- **Publishing/Scheduler, Notifications, Analytics (posteriores):** módulos futuros, no microservicios necesarios ahora.

## 4. Flujo OAuth (a validar por proveedor)

1. Usuario autenticado solicita conectar un proveedor.
2. API crea un `state` aleatorio de un solo uso, ligado a la sesión/usuario, con expiración; añade PKCE si procede.
3. Navegador redirige al consentimiento del proveedor usando sólo scopes necesarios.
4. Callback valida `state` y el intercambio se realiza servidor a servidor.
5. API verifica la identidad remota, cifra tokens antes de persistirlos y guarda scopes/expiración/estado.
6. Se registra evento de auditoría y se devuelve al usuario a una ruta permitida.
7. Al desconectar, se intenta revocar el token si el proveedor lo soporta, se eliminan credenciales almacenadas y se conserva únicamente la auditoría mínima según política de retención.

No confiar en `user_id`, redirect URL, cuenta remota ni scopes enviados por el cliente. Aplicar protección CSRF, allowlist estricta de redirect URI, límites de intentos y control de errores. Los detalles exactos dependerán de cada proveedor.

## 5. Datos iniciales (borrador)

- `users`: id, email normalizado, hash de contraseña (si se usa autenticación local), estado, timestamps.
- `sessions` o mecanismo equivalente: sesiones revocables con expiración; cookies `HttpOnly`, `Secure`, `SameSite` en producción.
- `social_connections`: id, owner user id, provider, remote account id, display metadata mínima, scopes, encrypted access/refresh tokens, expiraciones, status, timestamps.
- `audit_events`: actor, acción, recurso, resultado, timestamp y metadatos permitidos/no sensibles.

Restricciones: unicidad adecuada por usuario/proveedor/cuenta externa; claves foráneas; acceso siempre filtrado por propietario. Evitar guardar contraseñas sociales. Diseñar retención, exportación y borrado antes de producción. La gestión criptográfica de tokens (KMS/rotación/claves) debe definirse según el entorno de despliegue.

## 6. API inicial (propuesta)

Base `/api/v1`.

- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh` (si se adopta refresh), `GET /me`.
- `GET /connections` — sólo conexiones del usuario.
- `POST /connections/:provider/authorize` — inicia autorización, responde con URL/redirección controlada.
- `GET /oauth/:provider/callback` — callback registrado; validar state.
- `DELETE /connections/:id` — desconectar sólo recurso propio.
- `GET /dashboard/summary` — resumen de fuentes conectadas y estados de frescura.
- `GET /audit-events` — historial visible al usuario con paginación y filtrado permitido.

Definir contratos OpenAPI, errores estables, paginación y límites de tasa antes de implementar. Los endpoints admin no pertenecen al alcance inicial.

## 7. Seguridad, privacidad y operación

- TLS en despliegue; secretos exclusivamente en secret manager/variables inyectadas, nunca en Git o imagen Docker.
- Hash robusto de contraseña si aplica, protección contra abuso, rate limits, validación de entrada y política de sesión/revocación.
- Cifrado en reposo para tokens; evitar tokens en logs, trazas, URLs y mensajes de error.
- Menor privilegio OAuth, revisión de scopes, expiración/rotación, manejo de revocación y borrado.
- Separación de datos por usuario aplicada en servidor y cubierta por pruebas negativas.
- Logs estructurados y métricas operativas sin PII/token; health/readiness checks y backups probados.
- Docker con usuario no root cuando sea viable, imágenes fijadas/reproducibles y servicios no expuestos públicamente de forma innecesaria.
- Antes de producción: análisis de amenazas, política de privacidad/retención, respuesta a incidentes y revisión de obligaciones legales aplicables.

## 8. Evolución de infraestructura

**MVP:** Next.js, API NestJS modular, PostgreSQL, Docker Compose. Sin broker; tareas simples síncronas o comando local sólo si hacen falta.

**Fase de publicación:** añadir worker y cola (Redis/BullMQ o tecnología equivalente) con idempotencia, reintentos limitados, dead-letter/gestión de fallos y bloqueo de duplicados. La hora programada debe persistirse en UTC y mostrarse en zona horaria del usuario.

**Escala:** extraer componentes sólo si carga, aislamiento, disponibilidad o equipos lo justifican. Incorporar almacenamiento de objetos si se admiten medios, monitoreo/alertas y políticas de backup. Kubernetes es una opción futura tras medir necesidades; no es prerrequisito.

## 9. Decisiones pendientes

1. Dos proveedores iniciales: evaluar YouTube/Google, Meta, LinkedIn, X, TikTok o GitHub según caso de uso y facilidad de acceso a API.
2. ¿Dashboard de lectura solamente o publicación dentro del MVP?
3. ¿Uso individual o espacios/equipos con roles desde el día uno?
4. Autenticación local, proveedor de identidad externo o ambas.
5. Hosting, regiones, retención, exportación y borrado de datos.
6. Requisitos de aprobación de aplicaciones, cuotas y revisión por cada proveedor.

## 10. Criterios de aprobación de arquitectura

- Flujos de conexión/desconexión documentados para cada proveedor MVP y validación de requisitos oficiales.
- Diagrama de amenazas y decisiones de secretos/llaves aprobado.
- Modelo de datos y API versionada acordados.
- Límites explícitos del dashboard y criterios de éxito medibles.
- Plan de despliegue, backup, observabilidad y gestión de fallos revisado.
