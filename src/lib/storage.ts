import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import type { AllowedImageType } from '@/lib/validation'

const EXTENSIONS: Record<AllowedImageType, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif'
}

/**
 * Directory uploads are written to in local mode. Defaults to `public/uploads`
 * so files are served statically at `/uploads/<key>`; override with `UPLOAD_DIR`
 * (the directory must still be reachable at that URL).
 */
export function uploadDir(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')
}

/** Public URL for a locally stored key. */
export function publicUrlFor(key: string): string {
  return `/uploads/${key}`
}

type S3Config = {
  endpoint?: string
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  publicUrl?: string
}

function s3Config(): S3Config | null {
  if (process.env.STORAGE_DRIVER !== 's3') return null
  const region = process.env.S3_REGION || 'us-east-1'
  const bucket = process.env.S3_BUCKET
  const accessKeyId = process.env.S3_ACCESS_KEY_ID
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'STORAGE_DRIVER=s3 requires S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY'
    )
  }
  return {
    endpoint: process.env.S3_ENDPOINT,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicUrl: process.env.S3_PUBLIC_URL
  }
}

function s3Client(config: S3Config): S3Client {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: Boolean(config.endpoint),
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
  })
}

function s3PublicBase(config: S3Config): string {
  if (config.publicUrl) return config.publicUrl.replace(/\/$/, '')
  if (config.endpoint) return `${config.endpoint.replace(/\/$/, '')}/${config.bucket}`
  return `https://${config.bucket}.s3.${config.region}.amazonaws.com`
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
 * Persist an uploaded image. Uses S3-compatible object storage when
 * `STORAGE_DRIVER=s3` is configured, otherwise writes to the local upload
 * directory. `mimeType` must already be a validated {@link AllowedImageType};
 * the caller is responsible for checking the size and dimensions.
 */
export async function saveUpload(
  data: Buffer,
  mimeType: AllowedImageType
): Promise<{ key: string; url: string }> {
  const key = `${crypto.randomUUID()}${EXTENSIONS[mimeType]}`
  const config = s3Config()
  if (config) {
    const client = s3Client(config)
    await client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: data,
        ContentType: mimeType,
        CacheControl: 'public, max-age=31536000, immutable'
      })
    )
    return { key, url: `${s3PublicBase(config)}/${key}` }
  }

  const dir = uploadDir()
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, key), data)
  return { key, url: publicUrlFor(key) }
}

/** Delete a stored upload, tolerating a file that is already gone. */
export async function removeUpload(key: string): Promise<void> {
  const config = s3Config()
  if (config) {
    const client = s3Client(config)
    await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }))
    return
  }
  try {
    await unlink(path.join(uploadDir(), key))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}
