import crypto from 'node:crypto';
import fs from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import { Unzip, UnzipInflate } from 'fflate';

export const MAX_PACKAGE_UPLOAD_BYTES = 4 * 1024 ** 3 - 1;
export const MAX_PACKAGE_FILES = 20_000;
export const MAX_PACKAGE_UNPACKED_BYTES = 50 * 1024 ** 3;
export const PACKAGE_CHUNK_SIZE_BYTES = 65_536;

export interface ImportedPackageFile {
  relativePath: string;
  sizeBytes: number;
  sha256: string;
  chunks: number;
}

export interface InspectedZipPackage {
  files: ImportedPackageFile[];
  totalUnpackedBytes: number;
}

interface ZipDirectoryEntry {
  name: string;
  isDirectory: boolean;
  compressedSize: number;
  uncompressedSize: number;
  compression: number;
  localHeaderOffset: number;
}

function packageError(message: string): Error {
  return new Error(message);
}

/** Accept only relative Windows-safe file paths that can be reproduced by the native installer. */
export function isSafePackageRelativePath(rawPath: string): boolean {
  if (
    !rawPath ||
    rawPath.length > 1024 ||
    rawPath.startsWith('/') ||
    rawPath.includes('\\') ||
    rawPath.includes(':') ||
    /[\u0000-\u001f\u007f]/.test(rawPath) ||
    /[<>:"|?*]/.test(rawPath)
  ) {
    return false;
  }

  const segments = rawPath.split('/');
  if (segments.length === 0) return false;

  for (const segment of segments) {
    if (
      !segment ||
      segment === '.' ||
      segment === '..' ||
      segment.length > 255 ||
      segment.endsWith('.') ||
      segment.endsWith(' ') ||
      Buffer.byteLength(segment, 'utf8') > 255
    ) {
      return false;
    }

    const deviceName = segment.split('.')[0].toUpperCase();
    if (
      deviceName === 'CON' ||
      deviceName === 'PRN' ||
      deviceName === 'AUX' ||
      deviceName === 'NUL' ||
      /^COM[1-9]$/.test(deviceName) ||
      /^LPT[1-9]$/.test(deviceName)
    ) {
      return false;
    }
  }

  return true;
}

async function readAt(handle: FileHandle, position: number, length: number): Promise<Buffer> {
  if (!Number.isSafeInteger(position) || !Number.isSafeInteger(length) || position < 0 || length < 0) {
    throw packageError('La tabla central ZIP contiene offsets inválidos.');
  }
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await handle.read(buffer, 0, length, position);
  if (bytesRead !== length) throw packageError('El ZIP está truncado.');
  return buffer;
}

function decodeZipName(bytes: Buffer, utf8: boolean): string {
  if (utf8) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw packageError('El ZIP contiene un nombre de archivo UTF-8 inválido.');
    }
  }
  if (bytes.some((byte) => byte > 0x7f)) {
    throw packageError('Los nombres ZIP deben usar UTF-8 o caracteres ASCII.');
  }
  return bytes.toString('ascii');
}

/** Parse and validate ZIP32 central-directory metadata before streaming decompression. */
async function readZipDirectory(archivePath: string): Promise<ZipDirectoryEntry[]> {
  const stat = await fs.promises.stat(archivePath);
  if (!stat.isFile() || stat.size < 22 || stat.size > MAX_PACKAGE_UPLOAD_BYTES) {
    throw packageError('El archivo no es un ZIP válido o supera el límite de 4 GiB.');
  }

  const handle = await fs.promises.open(archivePath, 'r');
  try {
    const tailLength = Math.min(stat.size, 65_557);
    const tail = await readAt(handle, stat.size - tailLength, tailLength);
    let eocdIndex = -1;

    for (let i = tail.length - 22; i >= 0; i -= 1) {
      if (tail.readUInt32LE(i) !== 0x06054b50) continue;
      const commentLength = tail.readUInt16LE(i + 20);
      if (i + 22 + commentLength === tail.length) {
        eocdIndex = i;
        break;
      }
    }

    if (eocdIndex < 0) throw packageError('No se encontró el directorio central de un ZIP válido.');

    const diskNumber = tail.readUInt16LE(eocdIndex + 4);
    const centralDisk = tail.readUInt16LE(eocdIndex + 6);
    const entriesOnDisk = tail.readUInt16LE(eocdIndex + 8);
    const entryCount = tail.readUInt16LE(eocdIndex + 10);
    const centralSize = tail.readUInt32LE(eocdIndex + 12);
    const centralOffset = tail.readUInt32LE(eocdIndex + 16);
    const eocdAbsoluteOffset = stat.size - tailLength + eocdIndex;

    if (
      diskNumber !== 0 ||
      centralDisk !== 0 ||
      entriesOnDisk !== entryCount ||
      entryCount === 0 ||
      entryCount > MAX_PACKAGE_FILES
    ) {
      throw packageError('El ZIP está dividido en varios volúmenes o contiene demasiadas entradas.');
    }
    if (
      entryCount === 0xffff ||
      centralSize === 0xffffffff ||
      centralOffset === 0xffffffff
    ) {
      throw packageError('Los ZIP64 no están admitidos todavía. Usa un ZIP32 de menos de 4 GiB.');
    }
    if (centralSize <= 0 || centralSize > 64 * 1024 * 1024 || centralOffset + centralSize > eocdAbsoluteOffset) {
      throw packageError('El directorio central ZIP está fuera de los límites permitidos.');
    }

    const central = await readAt(handle, centralOffset, centralSize);
    const entries: ZipDirectoryEntry[] = [];
    const names = new Set<string>();
    const localOffsets = new Set<number>();
    let totalUnpackedBytes = 0;
    let cursor = 0;

    for (let index = 0; index < entryCount; index += 1) {
      if (cursor + 46 > central.length || central.readUInt32LE(cursor) !== 0x02014b50) {
        throw packageError('Entrada ZIP central corrupta o incompleta.');
      }

      const madeBy = central.readUInt16LE(cursor + 4);
      const flags = central.readUInt16LE(cursor + 8);
      const compression = central.readUInt16LE(cursor + 10);
      const compressedSize = central.readUInt32LE(cursor + 20);
      const uncompressedSize = central.readUInt32LE(cursor + 24);
      const nameLength = central.readUInt16LE(cursor + 28);
      const extraLength = central.readUInt16LE(cursor + 30);
      const commentLength = central.readUInt16LE(cursor + 32);
      const startDisk = central.readUInt16LE(cursor + 34);
      const externalAttributes = central.readUInt32LE(cursor + 38);
      const localHeaderOffset = central.readUInt32LE(cursor + 42);
      const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;

      if (recordEnd > central.length || nameLength === 0) {
        throw packageError('Una entrada ZIP tiene metadatos de longitud inválida.');
      }
      if (
        startDisk !== 0 ||
        compressedSize === 0xffffffff ||
        uncompressedSize === 0xffffffff ||
        localHeaderOffset === 0xffffffff
      ) {
        throw packageError('El ZIP contiene entradas ZIP64 o divididas que no son compatibles.');
      }
      if ((flags & (0x0001 | 0x0040 | 0x2000)) !== 0 || (flags & ~0x080e) !== 0) {
        throw packageError('El ZIP usa cifrado o indicadores de compresión no admitidos.');
      }
      if (compression !== 0 && compression !== 8) {
        throw packageError('El ZIP solo puede usar compresión Store o Deflate.');
      }

      const platform = (madeBy >>> 8) & 0xff;
      const unixMode = (externalAttributes >>> 16) & 0xffff;
      const unixType = unixMode & 0xf000;
      if (platform === 3 && unixType === 0xa000) {
        throw packageError('No se permiten enlaces simbólicos dentro de paquetes.');
      }
      if (platform === 3 && unixType !== 0 && unixType !== 0x8000 && unixType !== 0x4000) {
        throw packageError('El ZIP contiene un tipo de archivo especial no admitido.');
      }

      const nameBytes = central.subarray(cursor + 46, cursor + 46 + nameLength);
      const name = decodeZipName(nameBytes, (flags & 0x0800) !== 0);
      const trailingSlash = name.endsWith('/');
      const dosDirectory = (externalAttributes & 0x10) !== 0;
      const unixDirectory = platform === 3 && unixType === 0x4000;
      const isDirectory = trailingSlash || dosDirectory || unixDirectory;

      if (isDirectory !== trailingSlash || (unixDirectory && !trailingSlash)) {
        throw packageError('La entrada ZIP tiene indicadores de carpeta incoherentes.');
      }

      const cleanName = isDirectory ? name.slice(0, -1) : name;
      if (!isSafePackageRelativePath(cleanName)) {
        throw packageError('Ruta ZIP insegura o no compatible con Windows: ' + name);
      }

      const normalizedName = cleanName.toLowerCase();
      if (names.has(normalizedName)) {
        throw packageError('El ZIP contiene nombres duplicados o que colisionan en Windows: ' + cleanName);
      }
      names.add(normalizedName);

      if (isDirectory && (compressedSize !== 0 || uncompressedSize !== 0)) {
        throw packageError('Las entradas de carpeta ZIP deben estar vacías.');
      }
      if (!isDirectory) {
        if (uncompressedSize > MAX_PACKAGE_UNPACKED_BYTES || (compressedSize === 0 && uncompressedSize > 0)) {
          throw packageError('Una entrada ZIP supera el tamaño permitido.');
        }
        if (uncompressedSize > 64 * 1024 * 1024 && uncompressedSize / Math.max(1, compressedSize) > 500) {
          throw packageError('El ZIP contiene una relación de compresión excesiva.');
        }
        totalUnpackedBytes += uncompressedSize;
        if (totalUnpackedBytes > MAX_PACKAGE_UNPACKED_BYTES) {
          throw packageError('El contenido extraído supera el límite de 50 GiB.');
        }
      }

      if (localHeaderOffset + 30 > centralOffset || localOffsets.has(localHeaderOffset)) {
        throw packageError('El ZIP tiene cabeceras locales solapadas o fuera de rango.');
      }
      const localSignature = await readAt(handle, localHeaderOffset, 4);
      if (localSignature.readUInt32LE(0) !== 0x04034b50) {
        throw packageError('Una cabecera local ZIP no es válida.');
      }
      localOffsets.add(localHeaderOffset);

      entries.push({
        name,
        isDirectory,
        compressedSize,
        uncompressedSize,
        compression,
        localHeaderOffset,
      });
      cursor = recordEnd;
    }

    if (cursor !== central.length) {
      throw packageError('El directorio central ZIP contiene datos adicionales no reconocidos.');
    }

    return entries;
  } finally {
    await handle.close();
  }
}

/**
 * Streams ZIP entries through fflate and calculates a SHA-256 for every file.
 * No extracted file is stored in memory or written to the server filesystem.
 */
export async function inspectZipPackage(archivePath: string): Promise<InspectedZipPackage> {
  const entries = await readZipDirectory(archivePath);
  const entryByName = new Map(entries.map((entry) => [entry.name, entry]));
  const seenEntries = new Set<string>();
  const inspectedFiles = new Map<string, ImportedPackageFile>();
  let totalActualBytes = 0;
  let streamError: Error | null = null;

  const unzipper = new Unzip((file) => {
    if (streamError) return;
    const expected = entryByName.get(file.name);
    if (!expected) {
      streamError = packageError('El ZIP contiene una entrada que no coincide con su directorio central.');
      return;
    }
    if (seenEntries.has(file.name)) {
      streamError = packageError('El ZIP repite una entrada durante la extracción.');
      return;
    }
    seenEntries.add(file.name);

    if (file.compression !== expected.compression) {
      streamError = packageError('El método de compresión no coincide con los metadatos ZIP.');
      return;
    }
    if (
      (file.size !== undefined && file.size !== expected.compressedSize) ||
      (file.originalSize !== undefined && file.originalSize !== expected.uncompressedSize)
    ) {
      streamError = packageError('El tamaño de una entrada no coincide con el directorio central ZIP.');
      return;
    }

    const hash = crypto.createHash('sha256');
    let receivedBytes = 0;

    file.ondata = (error, data, final) => {
      if (streamError) return;
      if (error) {
        streamError = error;
        return;
      }
      if (data.byteLength > 0) {
        receivedBytes += data.byteLength;
        totalActualBytes += data.byteLength;
        if (receivedBytes > expected.uncompressedSize || totalActualBytes > MAX_PACKAGE_UNPACKED_BYTES) {
          streamError = packageError('El ZIP intenta extraer más datos de los declarados.');
          return;
        }
        hash.update(data);
      }
      if (final) {
        if (receivedBytes !== expected.uncompressedSize) {
          streamError = packageError('El tamaño extraído no coincide con el tamaño declarado.');
          return;
        }
        if (!expected.isDirectory) {
          inspectedFiles.set(file.name, {
            relativePath: file.name,
            sizeBytes: receivedBytes,
            sha256: hash.digest('hex'),
            chunks: Math.max(1, Math.ceil(receivedBytes / PACKAGE_CHUNK_SIZE_BYTES)),
          });
        }
      }
    };

    try {
      file.start();
    } catch (error) {
      streamError = error instanceof Error ? error : packageError('No se pudo leer una entrada ZIP.');
    }
  });

  unzipper.register(UnzipInflate);

  try {
    const input = fs.createReadStream(archivePath, { highWaterMark: 256 * 1024 });
    for await (const chunk of input) {
      if (streamError) break;
      unzipper.push(chunk, false);
    }
    if (streamError) throw streamError;
    unzipper.push(new Uint8Array(0), true);
    if (streamError) throw streamError;
  } catch (error) {
    throw packageError('No se pudo validar el ZIP: ' + (error instanceof Error ? error.message : 'error desconocido'));
  }

  if (seenEntries.size !== entries.length || inspectedFiles.size !== entries.filter((entry) => !entry.isDirectory).length) {
    throw packageError('El ZIP está incompleto o contiene entradas que no se pudieron verificar.');
  }
  if (inspectedFiles.size === 0) throw packageError('El ZIP no contiene archivos.');
  if (totalActualBytes !== entries.reduce((sum, entry) => sum + (entry.isDirectory ? 0 : entry.uncompressedSize), 0)) {
    throw packageError('El tamaño total extraído no coincide con el directorio central ZIP.');
  }

  return {
    files: Array.from(inspectedFiles.values()).sort((a, b) => a.relativePath.localeCompare(b.relativePath)),
    totalUnpackedBytes: totalActualBytes,
  };
}
