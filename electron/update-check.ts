import { createHash } from 'crypto';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { app, dialog, Notification, shell } from 'electron';
import { configDir, readUserConfig } from '../src/config-store';
import { fileLog } from '../src/file-logger';
import { downloadWithRedirects } from '../src/download-with-redirects';
import {
  checksumMatches,
  isNewer,
  parseChecksumFile,
  parseVersion,
  resolveChecksumAsset,
  resolveInstallerAsset,
  versionLabel,
  type ReleaseAsset,
  type ReleaseInfo,
} from '../src/update-release';

const GITHUB_REPO = 'cesardeveloper1/print-bridge';
const RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const REQUEST_TIMEOUT_MS = 15000;
const DOWNLOAD_TIMEOUT_MS = 30000;

let checkBusy = false;
let installBusy = false;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function requestHeaders(): Record<string, string> {
  return {
    'User-Agent': `Maxy-Print-Bridge/${app.getVersion()}`,
    Accept: 'application/vnd.github+json',
  };
}

function assertHttpsUrl(url: string, purpose: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`URL inválida para ${purpose}`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`Se esperaba HTTPS para ${purpose}`);
  }
}

async function fetchText(url: string): Promise<string> {
  assertHttpsUrl(url, 'consultar GitHub');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: requestHeaders(),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`GitHub devolvió ${res.status} al consultar ${url.split('/').pop() ?? 'el release'}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRelease(): Promise<ReleaseInfo> {
  const raw = await fetchText(RELEASES_API);
  let release: ReleaseInfo;
  try {
    release = JSON.parse(raw) as ReleaseInfo;
  } catch {
    throw new Error('GitHub devolvió una respuesta JSON inválida');
  }
  if (typeof release.tag_name !== 'string' || typeof release.html_url !== 'string') {
    throw new Error('El release de GitHub no incluye tag_name o html_url');
  }
  if (release.assets !== undefined && !Array.isArray(release.assets)) {
    throw new Error('El release de GitHub tiene un campo assets inválido');
  }
  return release;
}

function showNotification(
  title: string,
  body: string,
  onClick?: () => void,
): void {
  if (!Notification.isSupported()) return;
  if (readUserConfig().showNotifications === false) return;
  const notification = new Notification({ title, body });
  if (onClick) notification.on('click', () => void onClick());
  notification.show();
}

function showInfoDialog(title: string, message: string, detail?: string): void {
  void dialog.showMessageBox({
    type: 'info',
    title,
    message,
    detail,
    buttons: ['Aceptar'],
  });
}

function showErrorDialog(title: string, message: string): void {
  void dialog.showMessageBox({
    type: 'error',
    title,
    message,
    buttons: ['Cerrar'],
  });
}

function formatSize(bytes?: number): string {
  if (typeof bytes !== 'number' || bytes <= 0) return 'Tamaño no informado';
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

async function confirmInstall(version: string, size?: number): Promise<boolean> {
  const { response } = await dialog.showMessageBox({
    type: 'question',
    title: 'Actualización disponible',
    message: `Versión ${version} disponible`,
    detail: `Se descargará e instalará Maxy Print Bridge ${version} (${formatSize(size)}). El bridge se cerrará al iniciar la instalación.`,
    buttons: ['Descargar e instalar', 'Más tarde'],
    defaultId: 0,
    cancelId: 1,
  });
  return response === 0;
}

function sha256File(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

function launchInstaller(installerPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(installerPath, ['/S'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    child.once('error', reject);
  });
}

async function downloadAndInstall(
  release: ReleaseInfo,
  asset: ReleaseAsset,
  version: string,
): Promise<void> {
  const safeVersion = version.replace(/[^0-9A-Za-z.-]/g, '_');
  const updateDir = path.join(configDir(), 'updates', safeVersion);
  fs.mkdirSync(updateDir, { recursive: true });
  const tmpPath = path.join(updateDir, `${asset.name}.tmp`);
  const finalPath = path.join(updateDir, asset.name);

  try {
    assertHttpsUrl(asset.browser_download_url, 'descargar el instalador');
    fileLog.info(`update download start: ${version} ${asset.name} ${asset.browser_download_url}`);
    showNotification('Descargando actualización', `Versión ${version} (${formatSize(asset.size)}).`);
    await downloadWithRedirects(asset.browser_download_url, tmpPath, {
      label: 'instalador',
      timeoutMs: DOWNLOAD_TIMEOUT_MS,
    });
    const downloadedBytes = fs.statSync(tmpPath).size;
    fileLog.info(`update download ok: ${downloadedBytes} bytes`);

    const checksumAsset = resolveChecksumAsset(release, asset.name);
    if (!checksumAsset) {
      throw new Error('El release no incluye el archivo .sha256 del instalador');
    }
    const checksumContent = await fetchText(checksumAsset.browser_download_url);
    const expected = parseChecksumFile(checksumContent);
    if (!expected) {
      throw new Error('El archivo .sha256 del release no es válido');
    }
    const actual = await sha256File(tmpPath);
    if (!checksumMatches(actual, checksumContent)) {
      throw new Error(`Checksum no coincide: esperado ${expected}, obtenido ${actual}`);
    }
    fileLog.info(`update checksum ok: ${actual}`);

    fs.renameSync(tmpPath, finalPath);
    showNotification(
      'Instalando actualización',
      `Versión ${version}. El bridge se cerrará en unos segundos.`,
    );
    fileLog.info(`update install start: ${finalPath}`);
    await launchInstaller(finalPath);
    fileLog.info('update install launched');
    app.quit();
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch { /* temporal ya borrado */ }
    throw err;
  }
}

async function promptAndInstall(
  release: ReleaseInfo,
  asset: ReleaseAsset,
  version: string,
): Promise<void> {
  if (installBusy) {
    showInfoDialog('Actualización en curso', 'Ya hay una actualización en proceso.');
    return;
  }
  installBusy = true;
  try {
    const proceed = await confirmInstall(version, asset.size);
    if (!proceed) {
      fileLog.info('update deferred by user');
      return;
    }
    await downloadAndInstall(release, asset, version);
  } catch (err) {
    const msg = errorMessage(err);
    fileLog.error(`update install failed: ${msg}`);
    showErrorDialog('No se pudo actualizar', msg);
  } finally {
    installBusy = false;
  }
}

export async function checkForUpdates(silent = false): Promise<void> {
  if (checkBusy) {
    if (!silent) {
      showInfoDialog('Actualización en curso', 'Ya se está verificando si hay una versión nueva.');
    }
    return;
  }
  checkBusy = true;

  try {
    fileLog.info(`update check start: silent=${silent}`);
    const release = await fetchRelease();
    const version = versionLabel(release.tag_name);
    const remote = parseVersion(release.tag_name);
    const local = parseVersion(`print-bridge-${app.getVersion()}`);

    if (!isNewer(remote, local)) {
      fileLog.info(`update check ok: ya está en la versión ${app.getVersion()}`);
      if (!silent) {
        showInfoDialog(
          'Maxy Print Bridge',
          'Ya tienes la versión más reciente.',
          `Versión instalada: ${app.getVersion()}`,
        );
      }
      return;
    }

    fileLog.info(`update available: ${release.tag_name}`);
    const asset = resolveInstallerAsset(release, process.platform);
    if (!asset) {
      fileLog.info(`update opens external release: ${release.html_url}`);
      if (silent) {
        showNotification(
          'Actualización disponible',
          `Versión ${version}. Haga clic para abrir el release.`,
          () => void shell.openExternal(release.html_url),
        );
      } else {
        await shell.openExternal(release.html_url);
      }
      return;
    }

    fileLog.info(`update asset selected: ${asset.name}`);
    if (silent) {
      showNotification(
        'Actualización disponible',
        `Versión ${version}. Haga clic para descargar e instalar.`,
        () => void promptAndInstall(release, asset, version),
      );
    } else {
      await promptAndInstall(release, asset, version);
    }
  } catch (err) {
    const msg = errorMessage(err);
    fileLog.warn(`update check failed: ${msg}`);
    if (silent) {
      showNotification('No se pudo verificar actualizaciones', msg);
    } else {
      showErrorDialog('No se pudo verificar actualizaciones', msg);
    }
  } finally {
    checkBusy = false;
  }
}
