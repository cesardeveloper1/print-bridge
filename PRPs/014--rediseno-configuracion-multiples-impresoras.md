# PRP 014 — Rediseño de la configuración de impresoras

**Proyecto** `print-bridge` · **Estado** Implementado · **Dependencia** [PRP 015](015--impresion-local-multiples-impresoras.md)

## 1. Resumen

Patrón A, mejora de una pantalla existente. Rediseñar la configuración web local de Maxy Print Bridge para que el personal de caja o soporte pueda configurar una o varias impresoras. El boceto con los estados «Al abrir» y «Después de pulsar +» sirve de referencia para la interacción. El diseño final debe cuidar más el espaciado, la jerarquía y la legibilidad.

## 2. Problema

La página actual muestra el selector, el tipo, el ancho del papel y el ticket automático en bloques independientes. Cada opción se aplica hoy a una única impresora. Si se repiten esos bloques para dos equipos, resulta difícil identificar qué opciones corresponden a cada uno.

## 3. Criterios de aceptación

- Una instalación nueva o con una sola configuración guardada muestra una tarjeta de impresora y un bloque de ancho completo «+ Agregar impresora».
- Una activación del bloque agrega una tarjeta debajo de las existentes, mueve el foco a su selector y conserva los cambios sin guardar de las demás. El bloque queda al final.
- Se pueden guardar dos destinos con tipos, anchos y tickets diferentes. Recargar la página recupera ambos en el mismo orden.
- Los errores identifican la tarjeta o el campo correspondiente y conservan las ediciones. El éxito se muestra solo tras la confirmación del bridge.
- Verificar con teclado y en anchos de 360 y 1280 px. Los controles no se cortan y la pantalla carece de desplazamiento horizontal.

## 4. Historias de usuario

- Al conectar otra impresora, quiero encontrar dónde agregarla y reconocer sus ajustes sin perder los que ya guardé.
- Al configurar caja y cocina, quiero poder revisar qué ticket recibirá cada equipo antes de guardar.

## 5. Requisitos funcionales

- Presentar una tarjeta por destino con el selector del sistema y las opciones actuales de tipo, ancho de papel y ticket automático. Mantener `Térmica (ESC/POS)`, `Láser / Inkjet`, los anchos de 58, 80 y 112 mm y los tickets Completo, Cocina y Ambos. Mostrar el ancho cuando aplique a la impresión térmica.
- Mostrar «Editar nombre» junto al título de cada tarjeta. «Guardar cambios» guarda el nombre personalizado con sus ajustes. Al vaciar el nombre, la tarjeta vuelve a mostrar su título numerado.
- Mantener «Predeterminada del sistema» como opción explícita. El selector de una tarjeta nueva empieza sin elegir. Si un dispositivo previamente guardado ya no aparece en el listado, mostrar su nombre y estado para que el usuario lo pueda revisar.
- Permitir quitar una tarjeta adicional antes de guardar y mantener al menos una. La primera tarjeta determina el destino principal descrito en el PRP 015. Si se quita, la primera restante pasa a ocupar ese lugar.
- Usar un solo «Guardar cambios» para la lista. Mostrar carga inicial, error al cargar impresoras, validación, guardado en curso y confirmación sin desplazar el foco inesperadamente.
- Mantener el acceso desde «Impresión local» del panel y el menú del bridge. Inicio con el sistema y notificaciones siguen en el menú de la bandeja.

## 6. Requisitos de calidad

- Usar controles nativos o equivalentes accesibles, etiquetas asociadas, foco visible, objetivos táctiles de al menos 44 px para las acciones principales y mensajes accesibles. La selección debe distinguirse además del color.
- El estado al pulsar «Agregar impresora» se actualiza localmente y responde incluso si el listado de dispositivos se obtuvo con demora.

## 7. Referencias técnicas

- `print-bridge/src/settings-server.ts` sirve la página y los endpoints locales de configuración y listado.
- `panel-admin-ag360ai/src/pages/DatosMarca2/components/configs/LocalPrintingConfig.tsx` abre la página local. `print-bridge/electron/main.ts` controla preferencias de bandeja.
- Conservar el flujo local de lectura y guardado. Consumir la lista ordenada y los errores de validación del PRP 015.

## 8. Datos

La pantalla mantiene un borrador independiente por tarjeta con identificador estable, selección de dispositivo y ajustes. Al guardar entrega la lista completa. Mostrar el nombre del sistema permite reconocer impresoras incluso si dos equipos son del mismo modelo.

## 9. Diseño e interacción

- Una columna centrada, con encabezado compacto de Maxy Print Bridge, fondo neutro y el violeta del bridge como acento. Utilizar bordes suaves, una escala tipográfica clara y espaciado consistente.
- Cada tarjeta contiene su título y el selector de ancho completo. Agrupar las opciones de tipo, papel y ticket con sus etiquetas. En pantallas estrechas, dejar que las opciones se ajusten en varias líneas.
- El bloque «Agregar impresora» ocupa todo el ancho disponible, con superficie lavanda suave, borde visible y un «+» grande centrado encima del texto. Colocarlo entre las tarjetas y la acción de guardar.
- Mantener la información de diagnóstico en un pie discreto. Revisar visualmente una impresora, dos impresoras y un error de guardado.

## 10. Riesgos y supuestos

- Varias tarjetas abiertas aumentan el desplazamiento. Mantener títulos, controles y ayuda contextual breves, con la misma estructura en cada tarjeta.
- El boceto sirve para validar la interacción. La tipografía, la composición y el espaciado se refinan durante la implementación.

## 11. Límite de alcance

El rediseño se concentra en la página web local de configuración. El menú de bandeja conserva sus preferencias globales.

## 12. Decisiones pendientes

La revisión de producto del rediseño visual ocurre con los estados de una y dos tarjetas antes de cerrar la implementación.
