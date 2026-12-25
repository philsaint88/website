import type { AllowedImageType } from '@/lib/validation'

export type ImageDimensions = { width: number; height: number }

/** Largest single edge accepted for an uploaded image. */
export const MAX_IMAGE_DIMENSION = 8192
/** Largest pixel count accepted (guards against decompression bombs). */
export const MAX_IMAGE_PIXELS = 40_000_000

function u16be(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function u16le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

function u32be(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  )
}

function u24le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16)
}

function jpegDimensions(bytes: Uint8Array): ImageDimensions | null {
  let i = 2
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1
      continue
    }
    let marker = bytes[i + 1]
    if (marker === 0xff) {
      i += 1
      continue
    }
    i += 2
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (marker === 0xda) break
    if (i + 2 > bytes.length) break
    const segmentLength = u16be(bytes, i)
    if (segmentLength < 2) break
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    if (isSof) {
      if (i + 7 > bytes.length) break
      return { height: u16be(bytes, i + 3), width: u16be(bytes, i + 5) }
    }
    i += segmentLength
  }
  return null
}

function webpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 30) return null
  const fourcc = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15])
  if (fourcc === 'VP8 ') {
    return { width: u16le(bytes, 26) & 0x3fff, height: u16le(bytes, 28) & 0x3fff }
  }
  if (fourcc === 'VP8L') {
    if (bytes[20] !== 0x2f) return null
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | ((bytes[24] << 24) >>> 0)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  if (fourcc === 'VP8X') {
    return { width: u24le(bytes, 24) + 1, height: u24le(bytes, 27) + 1 }
  }
  return null
}

/**
 * Read the pixel dimensions from the image header without decoding the pixels.
 * Returns null when the header is truncated or unrecognised.
 */
export function readImageDimensions(
  bytes: Uint8Array,
  mimeType: AllowedImageType
): ImageDimensions | null {
  if (mimeType === 'image/png') {
    if (bytes.length < 24) return null
    return { width: u32be(bytes, 16), height: u32be(bytes, 20) }
  }
  if (mimeType === 'image/gif') {
    if (bytes.length < 10) return null
    return { width: u16le(bytes, 6), height: u16le(bytes, 8) }
  }
  if (mimeType === 'image/jpeg') return jpegDimensions(bytes)
  if (mimeType === 'image/webp') return webpDimensions(bytes)
  return null
}

/** True when the dimensions are positive and within the configured bounds. */
export function dimensionsWithinLimits(dims: ImageDimensions): boolean {
  if (dims.width < 1 || dims.height < 1) return false
  if (dims.width > MAX_IMAGE_DIMENSION || dims.height > MAX_IMAGE_DIMENSION) return false
  return dims.width * dims.height <= MAX_IMAGE_PIXELS
}
