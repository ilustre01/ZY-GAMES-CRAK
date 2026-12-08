import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { inspectZipPackage, isSafePackageRelativePath } from './gamePackageImport';

test('package relative paths reject traversal and Windows-special names', () => {
  assert.equal(isSafePackageRelativePath('Game.exe'), true);
  assert.equal(isSafePackageRelativePath('data/assets/file.bin'), true);
  assert.equal(isSafePackageRelativePath('../outside.exe'), false);
  assert.equal(isSafePackageRelativePath('data/../../outside.exe'), false);
  assert.equal(isSafePackageRelativePath('C:/Games/Game.exe'), false);
  assert.equal(isSafePackageRelativePath('data\\outside.exe'), false);
  assert.equal(isSafePackageRelativePath('data/CON.txt'), false);
  assert.equal(isSafePackageRelativePath('data/name. '), false);
});

test('ZIP importer streams valid files and creates a per-file SHA-256 manifest', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'zy-crak-import-'));
  try {
    const archivePath = path.join(directory, 'authorized-build.zip');
    const executable = Buffer.from('ZY CRAK fixture executable bytes');
    const asset = strToU8('asset fixture');
    await fs.writeFile(archivePath, zipSync({
      'Game.exe': executable,
      'assets/readme.txt': asset,
    }));

    const result = await inspectZipPackage(archivePath);
    assert.equal(result.files.length, 2);
    assert.deepEqual(
      result.files.map((file) => file.relativePath).sort(),
      ['Game.exe', 'assets/readme.txt']
    );
    assert.equal(result.totalUnpackedBytes, executable.length + asset.length);
    assert.match(result.files.find((file) => file.relativePath === 'Game.exe')?.sha256 || '', /^[a-f0-9]{64}$/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('ZIP importer rejects path traversal entries before publication', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'zy-crak-import-bad-'));
  try {
    const archivePath = path.join(directory, 'unsafe.zip');
    await fs.writeFile(archivePath, zipSync({
      '../outside.exe': strToU8('not allowed'),
    }));
    await assert.rejects(() => inspectZipPackage(archivePath), /Ruta ZIP insegura/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('ZIP importer rejects truncated and non-ZIP payloads', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'zy-crak-import-truncated-'));
  try {
    const archivePath = path.join(directory, 'broken.zip');
    await fs.writeFile(archivePath, Buffer.from('not a zip'));
    await assert.rejects(() => inspectZipPackage(archivePath), /ZIP válido/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
