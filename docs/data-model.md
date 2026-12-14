# Especificación del modelo de datos

**Estado:** diseño propuesto para implementación; decisiones de producto confirmadas: creadores individuales, lectura solamente, YouTube + Instagram profesional, métricas básicas. Las capacidades y campos externos siguen condicionados a aprobación/API disponible.

## Convenciones

- PostgreSQL; UUID como PK; timestamps `timestamptz` almacenados en UTC.
- Migraciones versionadas; FK explícitas; borrado en cascada sólo donde se documenta.
- No persistir tokens en texto plano, URLs, auditorías, métricas o logs.
- Importante: “seguidores” no es equivalente entre proveedores. YouTube tiene suscriptores y ciertas métricas pueden depender de autorizaciones/propiedad; Instagram Insights aplica a cuentas profesionales y métricas elegibles. Devolver valores y nombres nativos, evitando agregados engañosos.

## Entidades

### `users`

| Campo | Tipo sugerido | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `email` | `citext` o `varchar` normalizado | `NOT NULL UNIQUE`; validar y normalizar en aplicación |
| `password_hash` | `text` | `NOT NULL`; hash adaptativo (Argon2id preferible), nunca contraseña recuperable |
| `full_name` | `text` | opcional o requerido por UX |
| `created_at`, `updated_at` | `timestamptz` | `NOT NULL`, UTC |

Para borrado de usuario, definir el flujo de limpieza de conexiones/tokens y retención mínima de auditoría; no confiar en cascadas ciegas que conserven credenciales.

### `social_accounts`

| Campo | Tipo sugerido | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `user_id` | `uuid` | FK `users(id) ON DELETE CASCADE`, índice |
| `provider` | enum/controlado | `youtube` o `instagram` |
| `provider_account_id` | `text` | identificador estable retornado por proveedor; `NOT NULL` |
| `username` | `text` | nullable; puede no existir/no ser estable |
| `display_name` | `text` | nullable |
| `avatar_url` | `text` | nullable; URL externa no confiable |
| `status` | enum/controlado | `active`, `expired`, `revoked`, `error` |
| `last_synced_at` | `timestamptz` | nullable |
| `created_at`, `updated_at` | `timestamptz` | `NOT NULL` |

**Restricciones:** `UNIQUE(provider, provider_account_id)` es la propuesta de MVP para evitar que una identidad social se vincule a distintos usuarios. Confirmar que la política de producto prohíbe compartir/gestionar la misma cuenta desde usuarios separados. Añadir `UNIQUE(user_id, provider, provider_account_id)` sólo si se decide permitir titularidad compartida; no imponer ambos criterios sin una regla de producto. Índice `(user_id, provider)`.

### `oauth_credentials`

Separada de metadatos de perfil para limitar acceso. Relación 1:1 mediante `social_account_id` como PK y FK `ON DELETE CASCADE`.

| Campo | Tipo sugerido | Reglas |
|---|---|---|
| `social_account_id` | `uuid` | PK/FK |
| `access_token_ciphertext` | `bytea` | AEAD cifrado, no texto plano |
| `access_token_nonce` | `bytea` | nonce único por clave según algoritmo |
| `access_token_auth_tag` | `bytea` | etiqueta de autenticación GCM |
| `access_token_key_version` | `text` | identificador de versión/clave administrada |
| `refresh_token_ciphertext` | `bytea` | nullable; sólo si el proveedor emite token renovable |
| `refresh_token_nonce` | `bytea` | nullable |
| `refresh_token_auth_tag` | `bytea` | nullable |
| `refresh_token_key_version` | `text` | nullable |
| `scopes` | `text[]` | scopes realmente concedidos, no solicitados |
| `expires_at` | `timestamptz` | nullable si no hay expiración conocida |
| `updated_at` | `timestamptz` | `NOT NULL` |

AES-256-GCM puede ser aceptable con gestión correcta, pero no guardar una clave estática junto a la base de datos. En producción, resolver claves mediante KMS/secret manager, versionarlas, planear rotación y autenticar contexto (AAD, por ejemplo ID de cuenta y proveedor). Los tokens de proveedores son distintos del refresh token de sesión de Urukais.

### `account_snapshots`

| Campo | Tipo sugerido | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `social_account_id` | `uuid` | FK `ON DELETE CASCADE`, índice |
| `subscribers_count` | `bigint` | nullable; campo nativo YouTube, no convertir silenciosamente |
| `followers_count` | `bigint` | nullable; sólo si elegible y devuelto por Instagram |
| `total_posts_count` | `bigint` | nullable; definir por proveedor qué recursos cuenta |
| `total_views_count` | `bigint` | nullable; sólo si la API permite obtenerlo para esta identidad |
| `captured_at` | `timestamptz` | `NOT NULL` |

Añadir `UNIQUE(social_account_id, captured_at)` si cada captura es única al instante; índice `(social_account_id, captured_at DESC)`. No hacer `COALESCE(..., 0)` en la API para datos ausentes: cero y desconocido son estados distintos. Las métricas pueden no tener la misma definición ni ventana temporal entre proveedores.

### `recent_posts`

| Campo | Tipo sugerido | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `social_account_id` | `uuid` | FK `ON DELETE CASCADE` |
| `provider_post_id` | `text` | `NOT NULL` |
| `title_or_caption` | `text` | nullable; limitar/filtrar contenido recibido |
| `media_type` | texto controlado | nullable para tipos no mapeables; guardar también `provider_media_type` si se necesita preservar semántica |
| `permalink` | `text` | nullable |
| `thumbnail_url` | `text` | nullable; URL externa |
| `views_count`, `likes_count`, `comments_count` | `bigint` | nullable, no inferir cero |
| `published_at` | `timestamptz` | nullable si no viene de la API |
| `synced_at` | `timestamptz` | `NOT NULL` |

Restricción `UNIQUE(social_account_id, provider_post_id)`; índice `(social_account_id, published_at DESC)`. El MVP mantiene hasta 5 elementos por cuenta mediante sincronización acotada/limpieza transaccional; API de feed con `limit` acotado puede devolver hasta 10 por usuario (5 por proveedor/conexión) con orden global. No todos los campos/tipos existen en ambos proveedores.

### `audit_logs`

| Campo | Tipo sugerido | Reglas |
|---|---|---|
| `id` | `uuid` | PK |
| `user_id` | `uuid` | nullable para eventos previos a autenticación; FK con política de borrado definida |
| `action` | enum/controlado | `login`, `connect_account`, `disconnect_account`, `sync_error`, `token_refreshed` |
| `provider` | enum nullable | proveedor asociado |
| `metadata` | `jsonb` | sólo allowlist de campos no sensibles; nunca tokens/códigos OAuth |
| `ip_address` | `inet` | opcional; retención limitada y justificada |
| `created_at` | `timestamptz` | `NOT NULL` |

Índice `(user_id, created_at DESC)`. No registrar IP por defecto salvo necesidad documentada; evitar guardar cuerpos completos de errores externos, URLs OAuth, identificadores sensibles o datos personales innecesarios. Considerar tabla/eventos append-only y política de retención.

## Sesiones de Urukais

El refresh token de sesión no debe mezclarse con `oauth_credentials`. Si se opta por refresh JWT en cookie, definir tabla `auth_sessions` con hash del refresh token (no guardar token claro), usuario, expiración, revocación/rotación y metadatos mínimos. Rotar refresh tokens en cada uso, detectar reutilización y revocar la familia de sesión. Cookies: `HttpOnly`, `Secure` en producción, `SameSite` apropiado y protección CSRF para operaciones mutativas. Access JWT corto. La API no debe aceptar refresh token por query string ni loguearlo.

## Retención / borrado

- Desconectar: revocar token si API lo soporta; eliminar credenciales y datos sincronizados asociados; registrar auditoría mínima sin token.
- Borrar usuario: borrar conexiones, credenciales, snapshots y posts; aplicar política documentada a audit logs (anonimizar o conservar base mínima según obligación aplicable).
- Programar política de expiración para snapshots/posts antiguos; no acumular datos sin uso.
