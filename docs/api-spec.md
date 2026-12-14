# Especificación API REST — Urukais Redes

**Versión:** `/api/v1` · **Estado:** contrato propuesto para implementación. MVP: creadores individuales, sólo lectura, YouTube + Instagram profesional, métricas básicas.

## Reglas comunes

- JSON UTF-8; timestamps ISO 8601 UTC.
- Rutas de usuario autenticadas usan `Authorization: Bearer <access_token>`, salvo login/registro/callback.
- Refresh de sesión mediante cookie `HttpOnly`, nunca mediante JSON o URL. CORS limitado a origen web configurado; métodos mutativos con controles CSRF cuando se usen cookies.
- Todos los recursos se autorizan por propietario en servidor. UUID no constituye autorización.
- Respuestas de error: `{ "error": { "code": "...", "message": "...", "requestId": "..." } }`; no incluir trazas ni respuestas crudas de proveedores.
- Paginación/limit con máximos; rate limit documentado; endpoints externos con idempotencia y timeout.
- No hay endpoints de publicación en el MVP.

## Autenticación y perfil

### `POST /auth/register`

Body: `{ "email": "...", "password": "...", "fullName": "..." }`.

Respuesta `201`: perfil y access token breve; cookie de refresh de sesión segura. Validación de email/contraseña y límites de abuso. Nunca devolver ni registrar la contraseña/hash.

### `POST /auth/login`

Body: `{ "email": "...", "password": "..." }`.

Respuesta `200`: mismo formato de sesión que registro. Mensajes de error no deben permitir enumerar cuentas.

### `POST /auth/refresh`

Toma cookie de refresh de sesión, rota la sesión y devuelve un access token nuevo. `401` ante token inválido, expirado, revocado o reutilizado. Cookie con expiración y atributos seguros.

### `POST /auth/logout`

Revoca la sesión/familia activa, expira la cookie y responde `204`. Definir si logout global es endpoint aparte.

### `GET /users/me`

Respuesta `200`: `{ "id", "email", "fullName", "createdAt" }`.

## Integraciones OAuth

`provider` sólo admite `youtube` e `instagram`; validar enum antes de crear estado/redirección. Redirect URI fija registrada, nunca construida a partir de input arbitrario.

### `GET /integrations/:provider/connect`

Autenticado. Genera `state` aleatorio, de un solo uso y con TTL 10 minutos, guardado del lado servidor en Redis (usuario, proveedor, redirect intent permitido, PKCE/verifier si aplica). Redirige a la URL de autorización configurada. No poner secretos ni tokens en URL. Google y Meta pueden tener flujos/scopes distintos: adaptadores respectivos construyen la URL.

Respuestas: `302` a proveedor; `400` para provider no admitido; `429` para límite; error interno genérico si configuración ausente.

### `GET /integrations/:provider/callback`

Pública según el mecanismo de callback, pero el `state` debe resolver una transacción de conexión de usuario autenticado creada previamente. Consumir estado de Redis atómicamente una sola vez; validar proveedor, expiración y usuario; gestionar `error` de consentimiento del proveedor; intercambiar código server-to-server.

Tras intercambio: consultar identidad permitida, verificarla, cifrar tokens, registrar scopes realmente concedidos y upsert de la conexión de acuerdo con la unicidad acordada. No aceptar `user_id` del callback. La primera sincronización debería ser una operación acotada; si falla, conservar conexión en estado recuperable y comunicar el error sin filtrar datos sensibles.

Callback redirige a una ruta web fija (`/settings/connections?result=...`) con código de resultado opaco/no sensible. Nunca incluir access/refresh token o datos privados en query.

Errores: `state_invalid`, `state_expired`, `provider_denied`, `provider_unavailable`, `scope_missing`, `account_not_eligible`, `account_already_linked`. Registrar sólo acción/código normalizado.

### `GET /integrations`

Autenticado. Lista conexiones del usuario y estado de cada integración (`active`, `expired`, `revoked`, `error`, `not_connected`), proveedor, metadatos de perfil permitidos y `lastSyncedAt`. No devolver tokens, scopes secretos ni IDs internos innecesarios.

### `DELETE /integrations/:accountId`

Autenticado y propiedad obligatoria. Intenta revocación si proveedor la soporta; independiente del éxito remoto, borrar credenciales y datos locales conforme a política. Registrar resultado sin token. Respuesta `204` ante eliminación correcta; error transitorio de revocación puede reflejarse como warning interno, no debe impedir la limpieza local.

## Dashboard y sincronización

### `GET /dashboard/summary`

Autenticado. Retorna datos separados por conexión, valores nativos, y momento de captura:

```json
{
  "accounts": [
    {
      "provider": "youtube",
      "displayName": "Canal",
      "status": "active",
      "metrics": {
        "subscribers": { "value": 1200, "capturedAt": "2026-01-01T00:00:00Z" },
        "totalViews": null,
        "totalPosts": { "value": 42, "capturedAt": "2026-01-01T00:00:00Z" }
      }
    }
  ],
  "generatedAt": "2026-01-01T00:00:00Z"
}
```

Valor nulo significa no disponible/no autorizado/no consultado; distinguir motivos si resulta relevante mediante `availability` (`available`, `not_supported`, `permission_required`, `stale`, `unavailable`). No sumar seguidores de redes en una cifra total como si fueran personas únicas. Agregados opcionales sólo para cantidades cuya semántica y ventana coincidan, etiquetados claramente.

### `GET /dashboard/posts?provider=all&limit=10`

Autenticado. `provider`: `all|youtube|instagram`; `limit` entero 1–10. Devuelve hasta cinco posts por cuenta (máximo diez si sólo hay una cuenta por proveedor), paginación futura con cursor si necesario. Campos disponibles por proveedor y `publishedAt`, `syncedAt`; no asumir likes/views disponibles ni convertir ausentes en cero. Si se admiten múltiples cuentas del mismo proveedor, fijar la regla de límite por cuenta.

### `POST /dashboard/sync`

Autenticado. Solicita sincronización manual de cuentas del usuario; rate limit inicial sugerido de una solicitud por usuario cada cinco minutos. Respuesta `202` con `{ "status": "queued|started", "requestedAt": "..." }` si asíncrono; o `200` con resultado si sincronización síncrona dentro de timeout definido. No se debe introducir una cola sólo por contrato: elegir modo según implementación y límites de APIs.

Sincronización debe usar datos almacenados en caché, paginar de forma acotada, respetar cuotas, evitar concurrencia duplicada e implementar idempotencia, timeout y backoff para errores transitorios. Actualizar estado de conexión sólo con señales fiables (no marcar tokens expirados ante fallos de red).

### `GET /audit-logs?limit=20&cursor=...`

Autenticado. Devuelve sólo eventos del usuario, campos no sensibles, limit máximo 100 y cursor opaco. Nunca exponer `metadata` arbitrario sin filtrado por allowlist.

## Códigos de estado

- `400`: formato/parámetro inválido.
- `401`: ausencia o invalidez de autenticación.
- `403`: sesión válida pero acción prohibida/propiedad no satisfecha (puede usarse `404` para no revelar existencia).
- `404`: recurso ausente.
- `409`: conflicto de cuenta ya vinculada/estado conflictivo.
- `429`: límite excedido; incluir `Retry-After`.
- `502/503`: proveedor externo no disponible o servicio temporalmente incapaz.

## Definiciones pendientes antes de congelar OpenAPI

1. Scopes/endpoints concretos para las métricas elegidas en cada proveedor y respuestas de sandbox.
2. Cookie domain, estrategia CSRF y expiración/rotación exactas de sesión.
3. Política de cuenta social ya asociada a otro usuario y escenarios de recuperación.
4. Criterios de sincronización automática/retención; MVP puede comenzar con sync al conectar y manual.
5. Significado uniforme (o ausencia de uniformidad) para `total_posts_count`, views y métricas por post.
