# Urukais Redes

Plataforma para centralizar cuentas sociales, consultar actividad desde un panel unificado y, en fases posteriores, planificar publicaciones y revisar métricas.

## Vista previa

<p align="center">
  <img src="assets/branding/urukais-redes-mark.webp" alt="Símbolo de Urukais Redes" width="112" />
</p>

<p align="center">
  <img src="assets/branding/dashboard-hero.webp" alt="Ilustración de Urukais Redes" width="100%" />
</p>

**Demo en vivo:** [urukaisp.github.io/urukais-redes](https://urukaisp.github.io/urukais-redes/)

> Panel visual de demostración. Las cifras mostradas en la demo son ficticias; todavía no representan datos de cuentas conectadas.

> **Estado:** backend base y demo visual implementados. El MVP acordado es para creadores individuales, sólo lectura, con YouTube + cuentas profesionales de Instagram y métricas básicas. Auth, health check, OAuth de YouTube y endpoints de lectura del dashboard están implementados; Instagram y la conexión de la UI al backend siguen pendientes. YouTube requiere credenciales OAuth propias y configurar el redirect URI local. No usar credenciales reales hasta revisar los controles de seguridad.

## Visión

Ayudar a personas y equipos a gestionar su presencia social desde un único lugar, con integraciones desacopladas, permisos claros y una base que permita crecer sin empezar con una arquitectura distribuida innecesariamente compleja.

## Alcance acordado del MVP

- Creadores individuales; registro, inicio/cierre de sesión y perfil básico.
- Conectar/desconectar YouTube y cuentas profesionales de Instagram mediante OAuth.
- Dashboard de sólo lectura con métricas básicas por plataforma; no sumar audiencias heterogéneas.
- Auditoría mínima de conexiones y sincronizaciones.
- Desarrollo reproducible con Docker Compose.

La disponibilidad exacta de cada métrica depende de scopes concedidos, tipo de cuenta, endpoints vigentes y aprobación de cada proveedor.

**Fuera del MVP:** publicación programada/publicación automática, analítica avanzada, notificaciones multicanal, panel administrativo completo, microservicios, Kubernetes y soporte garantizado para todos los tipos de cuenta/plataforma. El diseño debe permitir añadirlos por fases.

## Principios de arquitectura

- Empezar como **monolito modular** con límites de dominio explícitos; extraer servicios sólo ante una necesidad operativa demostrable.
- No prometer una capacidad social hasta confirmar que la API, los permisos, el tipo de cuenta y la revisión de la plataforma la soportan.
- OAuth con mínimo privilegio, secretos fuera del código, cifrado de tokens y revocación/borrado al desconectar.
- API versionada, pruebas automatizadas, migraciones y observabilidad desde el comienzo.
- PostgreSQL como fuente de verdad; Redis para estado OAuth efímero y límites de tasa en la configuración inicial. No añadir broker/colas hasta que la sincronización asíncrona lo requiera.

## Stack candidato

- Web: Next.js + TypeScript.
- API: NestJS + TypeScript (monolito modular inicialmente).
- Datos: PostgreSQL.
- Docker Compose para desarrollo; CI y despliegue se concretan tras validar requisitos.
- Redis para estado OAuth efímero y límites de tasa; añadir workers/colas sólo cuando el producto incorpore sincronización asíncrona. Kubernetes no forma parte del MVP.

Ver [Arquitectura](docs/architecture.md), [Modelo de datos](docs/data-model.md), [Contrato API](docs/api-spec.md) y [recursos de marca](docs/brand-assets.md).

## Desarrollo local (infraestructura inicial)

```sh
cp .env.example .env
# Cambia las contraseñas y genera una clave local nueva:
openssl rand -hex 32
# Pega el resultado en OAUTH_ENCRYPTION_KEY dentro de .env
docker compose up --build -d
```

Compose levanta PostgreSQL, Redis y el backend NestJS. Comprueba disponibilidad con `curl http://localhost:4000/api/v1/health`; la respuesta verifica consultas reales a PostgreSQL y Redis. Auth incluye registro/login Argon2id, JWT de acceso, refresh token opaco rotatorio en cookie `HttpOnly` y `GET /api/v1/users/me`. Nginx está preparado para enrutar al frontend/API, pero aún no se incluye en Compose.

El frontend también se ejecuta en Docker, así que no hace falta instalar Node.js/npm en el host. Si ya tienes el `.env` preparado, basta con:

```sh
git pull --ff-only origin arena/11281426-urukais-redes
docker compose up --build -d frontend
```

Abre `http://localhost:3000` en el navegador. Para iniciar todo el stack de una vez, usa `docker compose up --build -d`. Los valores del dashboard son ficticios; la UI todavía no está conectada al backend.

### Configurar OAuth de YouTube (opcional)

1. Crea un cliente OAuth de tipo aplicación web en Google Cloud y habilita YouTube Data API v3.
2. Registra exactamente `http://localhost:4000/api/v1/integrations/youtube/callback` como URI de redirección autorizada.
3. Pega `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env`; si el consentimiento está en modo de pruebas, añade tu cuenta Google como usuario de prueba.
4. Reinicia el backend: `docker compose up --build -d backend`.

La integración solicita sólo `youtube.readonly`. Instagram sigue pendiente. No compartas `.env`, secretos OAuth, tokens ni URLs de autorización que contengan `state`.

Las migraciones de `backend/database/migrations` se ejecutan automáticamente sólo al crear un volumen PostgreSQL vacío; tras modificar el esquema en una base existente, usa una herramienta de migraciones y no borres datos para reejecutar el init. El valor de ejemplo para la clave de cifrado no es seguro: reemplázalo siempre.

## Plan de trabajo

1. Alinear alcance, usuarios objetivo, proveedores y requisitos de privacidad.
2. Validar APIs, OAuth, scopes, límites y aprobaciones de los dos proveedores elegidos.
3. Aprobar arquitectura, modelo de datos, amenazas y criterios de aceptación.
4. Implementar y probar el esqueleto de producto y el primer flujo vertical.
5. Añadir el segundo proveedor, endurecer seguridad y preparar despliegue.
6. Medir uso y decidir siguientes capacidades.

## Estado de decisiones

Cerradas: público objetivo individual; MVP de sólo lectura; proveedores YouTube e Instagram profesional; métricas básicas mostradas por red. Siguen pendientes antes de producción: países/idiomas, hosting, política de retención/borrado y aprobación de las aplicaciones OAuth. El esquema inicial está en `backend/database/migrations/001_initial_schema.sql`; el contrato está en `docs/api-spec.md`.

## Contribuir

Por ahora, las contribuciones deben centrarse en cerrar decisiones de producto y validar integraciones. No añadir credenciales, tokens, datos personales reales ni secretos al repositorio.
