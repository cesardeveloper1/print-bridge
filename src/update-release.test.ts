import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checksumMatches,
  isNewer,
  parseChecksumFile,
  parseVersion,
  resolveChecksumAsset,
  resolveInstallerAsset,
  versionLabel,
  type ReleaseInfo,
} from './update-release';

const checksum =
  '5d41402abc4b2a76b9719d911017c5925d41402abc4b2a76b9719d911017c592';

function releaseWithAssets(assets?: ReleaseInfo['assets']): ReleaseInfo {
  return {
    tag_name: 'print-bridge-1.5.1',
    html_url: 'https://github.com/cesardeveloper1/print-bridge/releases/tag/print-bridge-1.5.1',
    assets,
  };
}

describe('update-release', () => {
  it('parseVersion acepta los formatos de tag usados en releases', () => {
    assert.deepEqual(parseVersion('print-bridge-1.5.0'), [1, 5, 0]);
    assert.deepEqual(parseVersion('print-bridge-v1.5.1'), [1, 5, 1]);
    assert.deepEqual(parseVersion('print-1.5.2'), [1, 5, 2]);
    assert.deepEqual(parseVersion('v1.5.3'), [1, 5, 3]);
    assert.deepEqual(parseVersion('1.5.4'), [1, 5, 4]);
    assert.deepEqual(parseVersion('release-del-viernes'), [0, 0, 0]);
  });

  it('versionLabel devuelve solo la versión', () => {
    assert.equal(versionLabel('print-bridge-v1.5.1'), '1.5.1');
    assert.equal(versionLabel('1.5.1'), '1.5.1');
  });

  it('isNewer compara solo hacia adelante', () => {
    assert.equal(isNewer([1, 5, 0], [1, 4, 1]), true);
    assert.equal(isNewer([1, 4, 1], [1, 5, 0]), false);
    assert.equal(isNewer([1, 4, 1], [1, 4, 1]), false);
    assert.equal(isNewer([2, 0, 0], [1, 9, 9]), true);
  });

  it('resolveInstallerAsset solo devuelve el setup en Windows', () => {
    const release = releaseWithAssets([
      {
        name: 'maxy-print-bridge-setup.exe',
        browser_download_url: 'https://example.com/setup.exe',
        size: 1024,
      },
      {
        name: 'maxy-print-bridge-win.exe',
        browser_download_url: 'https://example.com/portable.exe',
      },
    ]);

    assert.equal(resolveInstallerAsset(release, 'win32')?.name, 'maxy-print-bridge-setup.exe');
    assert.equal(resolveInstallerAsset(release, 'darwin'), null);
    assert.equal(resolveInstallerAsset(releaseWithAssets(), 'win32'), null);
  });

  it('resolveChecksumAsset encuentra el .sha256 del instalador', () => {
    const release = releaseWithAssets([
      {
        name: 'maxy-print-bridge-setup.exe.sha256',
        browser_download_url: 'https://example.com/setup.exe.sha256',
      },
    ]);

    assert.equal(
      resolveChecksumAsset(release)?.name,
      'maxy-print-bridge-setup.exe.sha256',
    );
    assert.equal(resolveChecksumAsset(releaseWithAssets()), null);
  });

  it('parseChecksumFile extrae el hex y rechaza contenido inválido', () => {
    assert.equal(
      parseChecksumFile(`${checksum}  maxy-print-bridge-setup.exe\n`),
      checksum,
    );
    assert.equal(parseChecksumFile('no-es-un-hash'), null);
    assert.equal(parseChecksumFile(''), null);
  });

  it('checksumMatches compara en minúsculas y sin espacios', () => {
    assert.equal(checksumMatches(checksum.toUpperCase(), `${checksum}  setup.exe`), true);
    assert.equal(
      checksumMatches('0'.repeat(64), `${checksum}  setup.exe`),
      false,
    );
    assert.equal(checksumMatches(checksum, 'contenido-invalido'), false);
  });
});
