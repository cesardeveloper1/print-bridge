export type VersionTuple = [number, number, number];

export interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size?: number;
}

export interface ReleaseInfo {
  tag_name: string;
  html_url: string;
  assets?: ReleaseAsset[];
}

const WINDOWS_INSTALLER = 'maxy-print-bridge-setup.exe';

function stripTagPrefix(tag: string): string {
  return tag
    .trim()
    .replace(/^(?:print[-_]?bridge|print)[-_]?v?/i, '')
    .replace(/^v(?=\d)/i, '');
}

export function parseVersion(tag: string): VersionTuple {
  const match = stripTagPrefix(tag).match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return [0, 0, 0];
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function versionLabel(tag: string): string {
  return stripTagPrefix(tag) || 'latest';
}

export function isNewer(
  remote: VersionTuple,
  local: VersionTuple,
): boolean {
  for (let i = 0; i < 3; i++) {
    if (remote[i] > local[i]) return true;
    if (remote[i] < local[i]) return false;
  }
  return false;
}

export function resolveInstallerAsset(
  release: ReleaseInfo,
  platform: string,
): ReleaseAsset | null {
  if (platform !== 'win32') return null;
  return release.assets?.find((asset) => asset.name === WINDOWS_INSTALLER) ?? null;
}

export function resolveChecksumAsset(
  release: ReleaseInfo,
  installerName = WINDOWS_INSTALLER,
): ReleaseAsset | null {
  const checksumName = `${installerName}.sha256`;
  return release.assets?.find((asset) => asset.name === checksumName) ?? null;
}

export function parseChecksumFile(content: string): string | null {
  const first = content.trim().split(/\s+/)[0] ?? '';
  return /^[a-f0-9]{64}$/i.test(first) ? first.toLowerCase() : null;
}

export function checksumMatches(actualHex: string, checksumContent: string): boolean {
  const expected = parseChecksumFile(checksumContent);
  return expected !== null && expected === actualHex.trim().toLowerCase();
}
