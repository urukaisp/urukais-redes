# Evaluación inicial de proveedores sociales

**Fecha de consulta:** 14 de diciembre de 2026. **Estado:** revisión preliminar de documentación oficial; no sustituye validación de endpoints, revisión legal ni aprobación de aplicaciones.

## Hallazgo ejecutivo

No conviene elegir una red sólo porque su nombre aparezca en el alcance inicial. Para un producto orientado a creadores y un MVP de lectura, **Instagram profesional** y **YouTube** son candidatos razonables para una evaluación técnica acotada, pero todavía no están aprobados como integraciones: hay que definir los datos exactos del dashboard, verificar scopes y comprobar los procesos de revisión para el caso de uso comercial. X presenta una dependencia explícita del nivel de acceso/precio; TikTok requiere revisión de aplicación para acceso y sus herramientas de publicación tienen auditoría/restricciones. No se encontró evidencia oficial suficiente en esta pasada para comparar LinkedIn, por lo que queda pendiente, no descartado.

## Evidencia oficial consultada

### YouTube / Google

- La guía de YouTube Data API indica que las operaciones que insertan, actualizan o borran requieren autorización del usuario; algunas lecturas admiten solicitudes sin autorización para datos públicos. La API usa cuotas, con coste distinto por método. La cuota publicada en la guía puede cambiar y debe comprobarse en Google Cloud Console antes de estimar capacidad. [YouTube Data API: Getting started](https://developers.google.com/youtube/v3/getting-started)
- Google requiere solicitar el alcance mínimo y señala que scopes sensibles/restringidos pueden requerir verificación antes de uso en producción. La verificación depende de scopes y caso de uso. [Google OAuth: Sensitive scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) · [OAuth 2.0 policies](https://developers.google.com/identity/protocols/oauth2/policies)
- **Implicación:** potencialmente adecuado para datos de canales/vídeos que el usuario autorice, pero hay que seleccionar endpoints/scopes concretos y presupuestar cuota y verificación. No se debe inferir que cualquier métrica privada estará disponible.

### Instagram / Meta

- La documentación de Instagram Platform describe APIs para cuentas profesionales (Business/Creator), incluidas publicaciones, insights, comentarios y mensajes según configuración y permisos. No es una integración general de perfiles personales. [Instagram Platform overview](https://developers.facebook.com/docs/instagram-platform/overview/)
- La guía de Insights indica que los datos corresponden a cuentas profesionales y requiere permisos específicos. También distingue acceso estándar para cuentas propias/administradas y acceso avanzado cuando la aplicación atiende cuentas profesionales de terceros. [Instagram Insights](https://developers.facebook.com/docs/instagram-platform/insights/)
- **Implicación:** buena correspondencia con el segmento creador si el MVP exige cuentas profesionales, pero limita elegibilidad; confirmar revisión de Meta, permisos, configuración de login y qué insights están disponibles para el caso concreto.

### X

- La documentación oficial presenta acceso a la API por niveles/productos y limita el acceso de acuerdo con el producto vigente. La página ha cambiado su esquema comercial, por lo que no conviene reutilizar precios o límites de resultados antiguos: confirmar la oferta actual, coste, cuotas y endpoints requeridos directamente antes de decidir. [X Developer Platform](https://developer.x.com/en/docs/x-api)
- **Implicación:** riesgo de coste y disponibilidad para un MVP; sólo candidato si usuarios objetivo lo priorizan y el coste de endpoints concretos es aceptable.

### TikTok

- La FAQ oficial de desarrolladores indica que se debe enviar la aplicación para revisión y que el acceso a APIs depende de aprobación. [TikTok developer app review FAQ](https://developers.tiktok.com/doc/getting-started-faq)
- Las directrices de Content Sharing señalan que clientes no auditados tienen restricciones de visibilidad y controles de publicación; la auditoría es necesaria para levantar restricciones aplicables a la publicación directa. [TikTok Content Sharing Guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines)
- **Implicación:** no parece la ruta más simple para un MVP de sólo lectura; reevaluar si publicar en TikTok se convierte en requisito central y después de comprobar los productos/scope pertinentes.

### LinkedIn

- **Pendiente de investigación oficial específica.** Antes de decidir, verificar en documentación oficial actual qué productos y permisos permiten obtener los datos del dashboard para usuarios externos, así como la aprobación de acceso.

## Matriz de decisión preliminar

| Candidato | Ajuste a creadores | Restricciones documentadas | Estado para MVP |
|---|---|---|---|
| Instagram profesional | Alto si el usuario tiene cuenta Creator/Business | No cubre cuentas personales; permisos/revisión según acceso y funcionalidad | Investigar primero; no aprobado |
| YouTube | Alto para creadores con canal | Scopes/consentimiento, verificación Google posible y cuotas por método | Investigar primero; no aprobado |
| X | Puede ser relevante para ciertos perfiles | Acceso y costes dependen del producto/nivel vigente | Mantener como alternativa tras confirmar coste |
| TikTok | Alto para creadores de vídeo | Acceso sujeto a revisión; restricciones/auditoría importantes para publicación directa | No priorizar para MVP de lectura hasta verificar API |
| LinkedIn | Puede ser relevante para profesionales B2B | Capacidades/permisos aún no evaluados | Pendiente de evidencia |
| Facebook Pages | Depende del segmento y de gestión de páginas | Requiere evaluación separada; no asumir equivalencia con Instagram | Pendiente de evidencia |

## Recomendación provisional

Evaluar técnicamente **Instagram profesional + YouTube** como pareja inicial sólo si entrevistas confirman que una parte importante del segmento usa ambos. Preparar un prototipo de autorización con datos de prueba/desarrollo y listar campos exactos que se necesitan. Si las aprobaciones o scopes requeridos hacen inviable una plataforma, volver a la matriz y sustituirla; no ampliar permisos para salvar una hipótesis de producto.

## Próxima investigación requerida

Para cada candidato final, documentar en una ADR con enlaces oficiales y fecha:

1. Endpoints y campos exactos del dashboard, scopes mínimos y si cada dato es público o requiere consentimiento.
2. Elegibilidad por tipo de cuenta y requisitos de propiedad/roles.
3. Pasos de revisión, verificación, prueba y publicación de la app.
4. Límites/cuotas/precios vigentes por endpoint, no estimaciones generales.
5. Caducidad, renovación y revocación de tokens; política de almacenamiento/borrado.
6. Datos permitidos para almacenar, mostrar y conservar, y obligaciones de auditoría/compliance.
7. Plan alternativo si la aplicación no obtiene aprobación.
