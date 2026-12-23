import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import type { AllowedImageType } from '@/lib/validation'

const EXTENSIONS: Record<AllowedImageType, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif'
}

/**
 * Directory uploads are written to. Defaults to `public/uploads` so files are
 * served statically at `/uploads/<key>`; override with `UPLOAD_DIR` (the
 * directory must still be reachable at that URL).
 */
export function uploadDir(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')
}

/** Public URL for a stored key. */
export function publicUrlFor(key: string): string {
  return `/uploads/${key}`
}

/**
 * Sniff the real image type from the leading bytes, independent of the
 * client-supplied MIME type. Returns null when the bytes are not a supported
 * image format.
 */
export function detectImageMime(bytes: Uint8Array): AllowedImageType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif'
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return 'image/webp'
  }
  return null
}

/**
 * Persist an uploaded image to the storage directory. `mimeType` must already
 * be a validated {@link AllowedImageType}; the caller is responsible for
 * checking the size before calling.
 */
export async function saveUpload(
  data: Buffer,
  mimeType: AllowedImageType
): Promise<{ key: string; url: string }> {
  const key = `${crypto.randomUUID()}${EXTENSIONS[mimeType]}`
  const dir = uploadDir()
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, key), data)
  return { key, url: publicUrlFor(key) }
}
