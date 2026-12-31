# PRP 015 — Configuración y envío a varias impresoras locales

**Proyecto** `print-bridge`, con integración en `panel-admin-ag360ai` y verificación en `ssgg` · **Estado** Implementado, con impresión física pendiente de validar · **Interfaz** [PRP 014](014--rediseno-configuracion-multiples-impresoras.md)

## 1. Resumen

Patrón A, ampliación del flujo local de impresión. Una sola instalación del bridge puede imprimir un pedido en varios destinos guardados. Cada destino decide si recibe el ticket completo, el de cocina o ambos.

## 2. Problema

`src/config-store.ts` guarda un solo destino. `src/bridge.ts` decide los tickets con un ajuste global y `src/format-ticket.ts` vuelve a leer el tipo de impresora y el ancho globales. En el panel, `localPrintBridge.ts` detecta un solo tipo de impresora y permite adjuntar un solo PDF. Una lista de nombres por sí sola dejaría sin resolver los formatos distintos y la identificación de fallos por destino.

## 3. Criterios de aceptación

- Tras actualizar, una configuración anterior sigue imprimiendo en el mismo destino, con el mismo tipo, ancho y selección automática. Arrancar desde cero configura un solo destino por defecto.
- Con dos térmicas configuradas, Caja recibe el ticket completo a 80 mm y Cocina el ticket de cocina a 58 mm. Con «Ambos», ese destino recibe exactamente un ticket de cada tipo.
- Una instalación mixta en Windows envía el PDF del tipo de ticket correcto a cada destino regular y ESC/POS al destino térmico.
- Si un destino falla, los demás se procesan. La respuesta refleja el resultado parcial y el bridge identifica qué destino y ticket fallaron.
- Un guardado durante una impresión afecta a pedidos posteriores. El pedido en curso termina con la configuración que recibió al entrar en la cola.
- Verificar panel nuevo con bridge anterior, bridge nuevo con panel anterior y ambos actualizados. Usar también un caso con un solo destino regular.

## 4. Historias de usuario

- Cuando entra un pedido, quiero que Caja y Cocina reciban los tickets que cada estación necesita.
- Si falla un equipo, quiero recibir los tickets de los otros equipos y saber cuál quedó pendiente.
- Cuando actualizo el bridge, quiero seguir imprimiendo con mi configuración actual desde el primer pedido.

## 5. Requisitos funcionales

- Cargar la configuración anterior como una lista de una entrada. Validar en el servidor local la lista completa antes de reemplazarla. Conservar la selección previa ante un error de validación o escritura.
- Para impresión automática, calcular los trabajos como destino × tipos de ticket seleccionados. Resolver una sola vez por pedido la configuración y la impresora del sistema cuando se utilice. Validar destinos duplicados al guardar cuando se puedan identificar y evitar envíos duplicados a la misma cola física con el mismo ticket si cambia la predeterminada del sistema.
- Pasar destino, tipo, ancho y contenido de cada ticket explícitamente a la cola y al formateador. Usar PDF para equipos regulares compatibles y ESC/POS para los térmicos. Aplicar los reintentos vigentes al trabajo individual.
- Esperar a que terminen todos los trabajos. Emitir un resultado agregado con estado por destino y ticket. El panel muestra cuándo hubo entregas correctas y fallidas en el mismo pedido. El log y la notificación de error identifican el destino afectado. Evitar reenvíos automáticos del pedido completo tras un fallo parcial.
- Para clientes actualizados, distinguir explícitamente entre impresión automática y manual. La acción manual del detalle de pedido imprime el tipo solicitado en el destino principal, que es el primero guardado. El ticket de prueba de la bandeja usa el principal. Los mensajes antiguos conservan su comportamiento anterior con el destino principal.
- Si la aplicación está en una plataforma para la que la impresión regular requiere un mecanismo actualmente no disponible, reflejarlo en la configuración y conservar la impresión térmica de esa plataforma.

## 6. Requisitos de calidad

- Mantener el guardado consistente ante cambios concurrentes desde la bandeja y desde la página. Los cambios de impresoras conservan las preferencias globales y viceversa.
- Reutilizar la cola de impresión y el diagnóstico existentes. Una avería de destino debe quedar acotada por los reintentos y tiempos de espera disponibles.
- Mantener el servidor en loopback y las comprobaciones actuales de origen y token. En el log usar identificadores operativos y errores, evitando incluir el contenido del ticket o del PDF.

## 7. Integración y validación

- **Bridge.** Ajustar `src/config-store.ts`, `src/settings-server.ts`, `src/bridge.ts`, `src/resolve-printer.ts` y `src/format-ticket.ts`. Revisar la impresora de prueba, los datos de estado y el menú en `electron/main.ts`. Exponer al panel los tipos de PDF requeridos para la impresión automática mediante capacidades aditivas. Conservar los campos anteriores de `GET /api/config` para el destino principal y el contrato WebSocket v1 para clientes anteriores.
- **Panel.** Ajustar `src/services/localPrintBridge.ts`, `src/contexts/SocketProvider.tsx` y la impresión manual en `src/pages/Orders/components/OrderDetailSidebar.tsx`. Consultar las capacidades vigentes, incluso después de cambiar la configuración local. Solicitar un PDF por cada tipo requerido y adjuntarlo por tipo. Cuando el bridge anterior solo pueda consumir `pdfBase64`, mantener ese flujo. Si falta un PDF, marcar el trabajo que lo necesita como fallido y continuar los disponibles. Verificar la interposición de actualizaciones entre consulta y envío.
- **SSGG.** Verificar que el payload del pedido y `/text-generation/order-ticket-from-order` dan los datos y PDFs de Completo y Cocina requeridos. La configuración de destinos pertenece a la instalación local del bridge. Reutilizar el endpoint existente y cambiar SSGG solo si la validación identifica una carencia concreta. Las rutas `/api/v3/printing/config` tienen otro contrato y no son la fuente de esta pantalla.
- **Verificación.** Ejecutar `npm test` y `npm run build:electron` del bridge e incorporar casos focalizados para migración, combinación de destinos, PDFs por tipo, resultado parcial y compatibilidad. Ejecutar las verificaciones del panel y hacer una prueba del flujo con dos térmicas y otra con térmica y láser en Windows. Anotar qué casos se verificaron con dispositivos físicos.

## 8. Datos

La configuración persiste una lista ordenada con identificador estable, nombre del dispositivo o predeterminada del sistema, `printerType`, `lineWidth`, `autoTicketType` y un nombre personalizado opcional para el título de la tarjeta. Las preferencias de inicio y notificaciones son globales. El resultado agregado debe distinguir éxito total, parcial y fallo total, manteniendo `ok` y `error` donde lo requiera el consumidor anterior.

## 9. Experiencia de usuario

Aplicar el [PRP 014](014--rediseno-configuracion-multiples-impresoras.md). Cuando el bridge recibe un pedido automático, el mismo pedido se distribuye a todos los destinos configurados y cada equipo recibe su formato. El estado de impresión manual indica el resultado del destino principal.

## 10. Riesgos y supuestos

- Una versión anterior del panel solo entiende un tipo y un PDF. Activar el despacho múltiple para mensajes que anuncien el contrato nuevo y mantener el despacho anterior para los demás.
- Los tiempos de cola pueden crecer con destinos que no responden. Revisar el tiempo de espera del cliente y evitar reportar un fallo definitivo mientras aún se procesan trabajos.
- La impresión manual y el ticket de prueba usan el primer destino, tal como se acordó.

## 11. Límite de alcance

Los destinos se administran por instalación. El enrutamiento se basa en el tipo de ticket del destino. La compatibilidad de PDF regular sigue las plataformas actualmente soportadas.

## 12. Decisiones pendientes

- El endpoint de SSGG admite ambos tipos de PDF. La integración del panel se verificó con respuestas simuladas para ticket completo y de cocina.
- Queda pendiente una prueba con dos impresoras térmicas y otra con una térmica y una láser en Windows.
