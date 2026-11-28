# PRP 013: Actualización instalable desde el menú del bridge

> **Proyecto:** `print-bridge`  
> **Fecha:** 2026-11-28  
> **Rama:** `feat/thermal-cash-change`, creada desde `origin/main`  
> **Estado:** implementado y pusheado; PR https://github.com/cesardeveloper1/print-bridge/pull/1.  
> **Sale junto con:** [PRP 012](012--vuelto-efectivo-en-boletas-termicas.md) en el release `print-bridge-1.5.0`.  
> **Productores:** [ssgg 459](../../ssgg/PRPs/459--boletas-termicas-vuelto-efectivo.md) · [panel 447](../../panel-admin-ag360ai/PRPs/447--boletas-termicas-vuelto-efectivo.md)

## 1. Project Overview

Aprovechar que el fix del vuelto obliga a publicar un release nuevo para que esa misma versión traiga la capacidad de descargar e instalar futuras versiones desde el propio bridge. El menú del tray ya tiene `Buscar actualizaciones…`, pero hoy solo avisa y abre la página del release en el navegador.

Estimación: 1 día incluyendo descarga segura, verificación, tests y QA del flujo.

## 2. Problem Statement

`electron/update-check.ts` consulta `/releases/latest`, compara la versión del tag con `app.getVersion()` y muestra una notificación. Al hacer clic, `shell.openExternal(release.html_url)` abre GitHub: el usuario debe descargar el instalador y ejecutarlo a mano.

Además:

- no hay `electron-updater` ni configuración `publish` en `electron-builder.yml`;
- no se genera `latest.yml`;
- los scripts de build usan `--publish never`;
- no existe chequeo automático al iniciar;
- la página web de configuración (`src/settings-server.ts`) no tiene botón de actualización; el botón está solo en el menú del tray (`electron/main.ts:152`).

Como vamos a liberar `1.5.0` de todos modos por el PRP 012, conviene que esa versión instale las siguientes sin ir al navegador.

## 3. Success Criteria

- `Buscar actualizaciones…` detecta un release más nuevo y ofrece `Descargar e instalar`.
- En Windows, con un clic descarga `maxy-print-bridge-setup.exe` desde los `assets` del release y ejecuta el instalador NSIS.
- Si no hay versión nueva, notifica `Ya tienes la versión más reciente`.
- Si falla GitHub, la red, la descarga o el checksum, notifica el error, escribe en `bridge.log` y deja el bridge funcionando.
- Opcionalmente, al iniciar se hace una comprobación silenciosa que avisa sin bloquear el arranque.
- macOS y Linux conservan el comportamiento actual de abrir el release: la instalación automática de DMG/AppImage queda fuera de este PRP.
- El release `print-bridge-1.5.0` incluye PRP 012 y PRP 013; la versión de `package.json` pasa de `1.4.1` a `1.5.0`.

## 4. User Stories (Jobs-to-be-Done)

- Como cajero, quiero actualizar el bridge desde el ícono sin salir de la caja ni buscar un enlace.
- Como soporte, quiero que la versión con el vuelto se instale igual que las futuras, con un solo clic.
- Como mantenedor, quiero que la descarga se verifique antes de ejecutarse y que los fallos queden en el log.

## 5. Functional Requirements

- **FR-001:** Extraer la lógica pura (`parseVersion`, `isNewer`, selección de asset y verificación de checksum) a `src/update-release.ts`, sin imports de Electron, para poder probarla con `node:test`.
- **FR-002:** Extender el tipo del release con `assets: Array<{ name: string; browser_download_url: string; size?: number }>`.
- **FR-003:** En `win32`, seleccionar el asset `maxy-print-bridge-setup.exe`; en otras plataformas, mantener `shell.openExternal(release.html_url)`.
- **FR-004:** Reutilizar/extraer `downloadWithRedirects` de `src/win-pdf-print.ts` a un util compartido; descargar a `configDir()/updates/<versión>.exe.tmp`, con timeout de 30 s y borrado del temporal ante error.
- **FR-005:** Publicar y verificar `maxy-print-bridge-setup.exe.sha256` en el release; el workflow genera el archivo y `action-gh-release` lo adjunta. Si no coincide, no ejecutar nada.
- **FR-006:** Confirmar con `dialog.showMessageBox` (`Descargar e instalar` / `Más tarde`) antes de descargar; en modo silencioso usar `Notification` y abrir el mismo diálogo al hacer clic.
- **FR-007:** Descargar → verificar → notificar `Instalando…` → `spawn(installer, ['/S'], { detached: true, stdio: 'ignore' })` → `app.quit()`.
- **FR-008:** Registrar cada paso con `fileLog` (check, asset elegido, bytes descargados, checksum, error).
- **FR-009:** En `app.whenReady()`, tras `startBridge()`, programar `checkForUpdates(true)` una sola vez con un retraso no bloqueante (p. ej. 30 s), respetando `showNotifications`.
- **FR-010:** Subir `package.json` a `1.5.0`; el tag del release será `print-bridge-1.5.0`.
- **FR-011:** Añadir `npm run test:update` que ejecute el test del módulo puro, e incluirlo en `npm test`.

## 6. Non-Functional Requirements

- Solo HTTPS a `api.github.com` y al `browser_download_url` devuelto por GitHub; sin tokens.
- Sin dependencias nuevas de runtime: `fs`, `path`, `https`, `crypto` y `child_process` ya están en Node/Electron.
- La descarga no bloquea el WebSocket ni la cola de impresión.
- Sin PII en logs: solo versión, asset, tamaño y resultado.
- Un release, un chequeo silencioso por sesión; sin reintentos en bucle ante 403 de GitHub.

## 7. Technical Constraints

- `electron/update-check.ts` importa `app`, `Notification` y `shell`; por eso la lógica verificable va en `src/update-release.ts`.
- `configDir()` y `BridgeUserConfig` viven en `src/config-store.ts`; `showNotifications` decide si se muestran avisos.
- `src/win-pdf-print.ts` ya implementa redirects HTTP para SumatraPDF; no duplicar ese código.
- `electron-builder.yml` fija `nsis.artifactName: maxy-print-bridge-setup.${ext}` y `oneClick: false`, `perMachine: false`.
- El workflow `.github/workflows/print-bridge-release.yml` ya adjunta `release/maxy-print-bridge-setup.exe`.
- No hay `latest.yml`: se descarta `electron-updater` en este PRP para no cambiar el pipeline de publicación.

## 8. Data Requirements

```json
{
  "tag_name": "print-bridge-1.5.1",
  "html_url": "https://github.com/cesardeveloper1/print-bridge/releases/tag/print-bridge-1.5.1",
  "assets": [
    {
      "name": "maxy-print-bridge-setup.exe",
      "browser_download_url": "https://github.com/.../releases/download/print-bridge-1.5.1/maxy-print-bridge-setup.exe",
      "size": 95409152
    },
    {
      "name": "maxy-print-bridge-setup.exe.sha256",
      "browser_download_url": "https://github.com/.../releases/download/print-bridge-1.5.1/maxy-print-bridge-setup.exe.sha256"
    }
  ]
}
```

El archivo `.sha256` contiene `<hex>  maxy-print-bridge-setup.exe`.

## 9. UI/UX Requirements

Sin cambios en la página web de configuración. El menú del tray mantiene `Buscar actualizaciones…`; al haber versión nueva se muestra un diálogo con la versión y el tamaño. Los avisos silenciosos usan notificación y respetan `Mostrar notificaciones`.

## 10. Risks & Assumptions

| Riesgo | Mitigación |
|---|---|
| GitHub API sin autenticar (60 req/h) | Un chequeo por sesión; errores 403 solo en log. |
| Instalador sin firmar / SmartScreen | Checksum SHA-256; el usuario sigue confirmando el diálogo de Windows. |
| El bridge se reemplaza a sí mismo | `spawn(..., { detached: true })` y `app.quit()` tras el evento `spawn`; el NSIS termina y relanza si `runAfterFinish`. |
| Descarga parcial | Descarga a `.tmp`, verificación y borrado en `finally`. |
| Falsa positiva de versión | `parseVersion` tolera `print-1.5.0`, `print-bridge-v1.5.0` y `1.5.0`. |
| Mac/Linux sin auto-install | Mantener `openExternal`; documentado como continuación futura. |

Supuesto: el release público de GitHub es la única fuente de instaladores y el usuario tiene permisos para instalar en su perfil.

## 11. Out of Scope

- `electron-updater`, `latest.yml`, actualizaciones incrementales y `quitAndInstall()`.
- Instalación automática en macOS/Linux.
- Descargar sin confirmación del usuario.
- Cambios al contrato térmico, al render de tickets, al WebSocket o al token.
- Mover el botón a la página web de configuración.
- Firmar el instalador o cambiar el pipeline de firma.

## 12. Validation

```bash
npm test
npm run build:electron
```

- `npm test`: 17/17 aprobados (10 del contrato térmico + 7 nuevos de `update-release`).
- `npm run test:update`: 7/7 aprobados.
- `npm run build:electron`: aprobado; `tsc -p tsconfig.electron.json` y copiado de assets sin errores.
- Tests nuevos en `src/update-release.test.ts`: comparación de versiones, selección de asset por plataforma, parseo y validación de SHA-256.
- QA manual pendiente: con un release de prueba, verificar `Descargar e instalar`, `Más tarde`, sin versión nueva, error de red y checksum inválido.
- `workflow_dispatch` pendiente: comprobar que el artifact incluye el `.sha256`.

## 13. Entrega y release

Archivos a tocar:

- `src/update-release.ts` (nuevo)
- `src/update-release.test.ts` (nuevo)
- `src/download-with-redirects.ts` (nuevo, extraído de `src/win-pdf-print.ts`)
- `src/win-pdf-print.ts` (importa el util extraído)
- `electron/update-check.ts`
- `electron/main.ts`
- `package.json` (versión `1.5.0` y script `test:update`)
- `package-lock.json` (versión `1.5.0`)
- `.github/workflows/print-bridge-release.yml` (generar y adjuntar `.sha256`)

Sin commit ni push. El release `print-bridge-1.5.0` contiene PRP 012 + PRP 013. Esa primera versión se instala manualmente; las siguientes se instalan desde el tray.
