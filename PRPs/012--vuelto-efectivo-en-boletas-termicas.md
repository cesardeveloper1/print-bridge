# PRP 012: Vuelto en efectivo dentro del contrato térmico v1

> **Proyecto:** `print-bridge`  
> **Fecha:** 2026-11-28  
> **Rama:** `feat/thermal-cash-change`, creada desde `origin/main`  
> **Estado:** implementado y pusheado; PR https://github.com/cesardeveloper1/print-bridge/pull/1. Se publica en `print-bridge-1.5.0` junto con el [PRP 013](013--actualizacion-in-app-desde-el-tray.md).  
> **Deriva de:** [PRP 011](011--portable-thermal-ticket-contract.md)  
> **Productores:** [ssgg 459](../../ssgg/PRPs/459--boletas-termicas-vuelto-efectivo.md) · [panel 447](../../panel-admin-ag360ai/PRPs/447--boletas-termicas-vuelto-efectivo.md)

## 1. Project Overview

Extender el contrato portable v1 para que la boleta `full` pueda imprimir el monto recibido y el vuelto de pagos en efectivo, sin cambiar la versión ni romper a los productores que hoy solo envían `paymentLabel`.

Estimación: medio día incluyendo contrato, render, fixture y snapshot.

## 2. Problem Statement

El bridge imprime únicamente `Pago: ${payload.paymentLabel}`. Aunque el panel y el PDF ya calculan `Recibido`/`Vuelto`, el payload térmico no tenía dónde llevar esos datos y el builder no los renderizaba. El resultado es una boleta en efectivo que no dice cuánto vuelto se debe.

## 3. Success Criteria

- `ThermalPrintPayload`, validador runtime y JSON Schema aceptan `cashReceivedAmount?` y `changeAmount?`.
- Un ticket `full` con ambos campos imprime `Pago: Efectivo`, `Recibido` y `Vuelto` en el bloque de totales.
- Un ticket `kitchen` nunca imprime ese bloque.
- Un payload sin los campos nuevos produce exactamente el mismo ticket que antes.
- Fixture y snapshot canónicos cubren el caso de vuelto.
- La suite de contrato pasa sin regresiones.

## 4. User Stories (Jobs-to-be-Done)

- Como cajero, quiero ver el vuelto en la boleta para saber cuánto devolver sin depender del panel.
- Como soporte, quiero que el contrato térmico y el PDF digan lo mismo para los tres orígenes de orden.
- Como mantenedor, quiero un fixture que detecte cambios involuntarios en el render del vuelto.

## 5. Functional Requirements

- **FR-001:** Añadir `cashReceivedAmount?: number` y `changeAmount?: number` a `src/types.ts`, `src/contract-validation.ts` y `docs/contracts/thermal-print-v1.schema.json`.
- **FR-002:** `showPayment` debe activarse cuando existe `paymentLabel` o cualquiera de los campos nuevos.
- **FR-003:** Mantener la línea `Pago: ...` solo si `paymentLabel` existe.
- **FR-004:** Imprimir `Recibido` cuando `cashReceivedAmount > 0`, usando el formateador `money` y la moneda del payload.
- **FR-005:** Imprimir `Vuelto` cuando `changeAmount > 0`, con el mismo formato.
- **FR-006:** Excluir ambos campos de tickets `kitchen`.
- **FR-007:** Añadir `docs/contracts/fixtures/cash-change-80.json` y su snapshot `docs/contracts/expected/cash-change-80.txt`.
- **FR-008:** Añadir una prueba que verifique que el desglose no aparece en tickets de cocina.

## 6. Non-Functional Requirements

- Contrato sigue siendo `version: 1`; los campos nuevos son opcionales y retrocompatibles.
- El builder permanece puro: sin filesystem, SO, red ni impresora.
- Determinismo: la hora viene de `createdAt`/`printedAt` del payload.
- El default de moneda sigue siendo `S/` cuando `currencySymbol` no viene.
- Sin cambios en el settings UI, WebSocket, token ni enumeración de impresoras.

## 7. Technical Constraints

- El JSON Schema tiene `additionalProperties: false`, por lo que debe actualizarse junto con el tipo y el validador.
- `contract-validation.ts` valida números opcionales con una lista explícita; ahí se registran los campos nuevos.
- `docs/contracts/README.md` permite campos opcionales dentro de v1.
- `node-thermal-printer` sigue confinado al adaptador ESC/POS.

## 8. Data Requirements

```json
{
  "paymentLabel": "Efectivo",
  "cashReceivedAmount": 50,
  "changeAmount": 13,
  "currencySymbol": "S/"
}
```

`cashReceivedAmount` indica el monto declarado. `changeAmount` solo se envía cuando supera el total; el bridge no recalcula ni vuelve a redondear.

## 9. UI/UX Requirements

No se agrega UI en Electron. El único cambio visible es el papel: las líneas `Recibido` y `Vuelto` aparecen después de `Pago`, antes del divisor final.

## 10. Risks & Assumptions

| Riesgo | Mitigación |
|---|---|
| Productor antiguo no envía campos | Campos opcionales; snapshot `full-80` sin cambios. |
| Solo llega uno de los dos campos | Se imprime el que esté presente y sea `> 0`. |
| Cambio de ancho/wrap | La nueva línea usa el mismo par `leftRight` que Subtotal/Total. |
| Falta QA físico | Snapshot semántico cubre el render; impresión real queda pendiente. |

Supuesto: el productor calcula y redondea el vuelto; el bridge es solo renderer.

## 11. Out of Scope

- Versión 2 del contrato.
- Cambiar `paymentLabel` o inventar nuevas etiquetas de pago.
- Recalcular vuelto en el bridge.
- Modificar la creación de órdenes, el PDF o el panel.
- Bluetooth/USB/TCP móvil o abrir el bridge a la LAN.

## 12. Validation

```bash
npm test
```

- `npm run build` incluido: TypeScript sin errores.
- `node --test dist/ticket-builder.test.js`: 10 pruebas aprobadas, 0 fallos.
- Snapshots: `full-80`, `cash-change-80`, `kitchen-58`, `long-text-58`, `hidden-sections-80`.

## 13. Entrega

Archivos tocados:

- `src/types.ts`
- `src/contract-validation.ts`
- `src/ticket-builder.ts`
- `src/ticket-builder.test.ts`
- `docs/contracts/thermal-print-v1.schema.json`
- `docs/contracts/fixtures/cash-change-80.json` (nuevo)
- `docs/contracts/expected/cash-change-80.txt` (nuevo)

Sin commit ni push; cambios listos en `feat/thermal-cash-change` para revisión conjunta con ssgg 459 y panel 447. Se entregan en el release `print-bridge-1.5.0` junto con el PRP 013: esa versión se instala una vez de forma manual y habilita la instalación desde el tray para las siguientes.
