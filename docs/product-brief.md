# Brief de producto — Urukais Redes

**Versión:** 0.1 · **Estado:** propuesta para validar · **Fase:** descubrimiento

## Problema

Las personas que mantienen presencia en varias redes deben cambiar de plataforma para comprobar qué cuentas siguen conectadas y revisar la actividad disponible. Urukais Redes quiere ofrecer un único punto de acceso con información clara sobre la fuente y frescura de cada dato.

## Usuario inicial recomendado

**Creador/a independiente o profesional autónomo/a** que administra sus propias cuentas. Es un segmento inicial más acotado que agencias y equipos: permite validar conexión, confianza y utilidad del panel antes de construir permisos, espacios de trabajo y administración multiusuario.

## Propuesta de valor

“Conecta tus perfiles sociales compatibles y consulta desde un panel qué cuentas están activas y qué actividad autorizada está disponible, sin tener que cambiar de plataforma.”

No se promete publicación, métricas idénticas entre redes ni acceso a toda la información de las cuentas.

## Alcance recomendado

### Incluido en el MVP
- Alta, acceso, cierre de sesión y perfil básico.
- Conexión OAuth y desconexión para dos integraciones aprobadas.
- Listado de conexiones con proveedor, identidad pública disponible, estado y fecha de última consulta.
- Una vista de resumen que sólo muestre campos que ambos proveedores permitan obtener de forma fiable; donde no exista equivalencia, presentar tarjetas específicas por proveedor.
- Historial de eventos de seguridad/gestión visibles para el propietario.
- Controles básicos de seguridad, límites y borrado documentado.
- Docker Compose para entorno de desarrollo.

### Excluido inicialmente
- Crear, editar o programar publicaciones; publicar en nombre del usuario.
- Bandeja unificada de comentarios o mensajes.
- Analítica avanzada o comparaciones engañosas entre plataformas.
- Equipos, invitaciones, roles personalizados y panel admin completo.
- Aplicación móvil, Kubernetes y microservicios independientes.

## Métrica de éxito inicial

Validar que usuarios del segmento objetivo pueden completar una conexión con comprensión de permisos y volver a consultar el panel. Instrumentar sólo eventos necesarios y agregados; acordar umbrales después de entrevistas/piloto, no inventarlos antes de tener línea base.

## No objetivos y principios UX
- Mostrar estado desconocido/error como tal, nunca como cero.
- Mostrar fuente y momento de actualización junto a datos externos.
- Explicar permisos solicitados y cómo desconectar/eliminar datos.
- Mantener una alternativa clara si un proveedor revoca acceso o limita cuotas.

## Hipótesis por validar con usuarios
1. Cambiar entre redes para revisar actividad es un problema frecuente y relevante.
2. Las personas confiarán en conectar cuentas si el uso de tokens y permisos es transparente.
3. Un resumen de lectura aporta suficiente valor inicial sin publicación programada.
4. El usuario inicial puede operar su propio espacio sin colaboración de equipo.

## Guion breve de descubrimiento
- ¿Qué redes gestionas y con qué frecuencia revisas cada una?
- ¿Qué tarea repetitiva te gustaría resolver desde un único panel?
- ¿Qué datos mirarías primero y qué decisión tomarías con ellos?
- ¿Qué permisos te sentirías cómodo/a concediendo? ¿Qué te haría desconfiar?
- ¿La publicación programada es imprescindible para probar el producto? ¿Por qué?
- ¿Gestionas cuentas de clientes o sólo las tuyas?
