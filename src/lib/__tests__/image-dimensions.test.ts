import { describe, it, expect } from 'vitest'
import {
  readImageDimensions,
  dimensionsWithinLimits,
  MAX_IMAGE_DIMENSION,
  MAX_IMAGE_PIXELS
} from '../image-dimensions'

function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  bytes[12] = 0x49 // IHDR
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function gifHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(10)
  bytes.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61], 0)
  bytes[6] = width & 0xff
  bytes[7] = width >> 8
  bytes[8] = height & 0xff
  bytes[9] = height >> 8
  return bytes
}

function jpegHeader(width: number, height: number): Uint8Array {
  // SOI, APP0 segment (skipped), then SOF0 with dimensions.
  const bytes = new Uint8Array(20)
  bytes.set([0xff, 0xd8], 0)
  bytes.set([0xff, 0xe0, 0x00, 0x04, 0x00, 0x00], 2)
  bytes.set([0xff, 0xc0, 0x00, 0x08, 0x08], 8)
  bytes[13] = height >> 8
  bytes[14] = height & 0xff
  bytes[15] = width >> 8
  bytes[16] = width & 0xff
  return bytes
}

function webpVp8xHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(32)
  bytes.set([0x52, 0x49, 0x46, 0x46], 0)
  bytes.set([0x57, 0x45, 0x42, 0x50], 8)
  bytes.set([0x56, 0x50, 0x38, 0x58], 12)
  const w = width - 1
  const h = height - 1
  bytes[24] = w & 0xff
  bytes[25] = (w >> 8) & 0xff
  bytes[26] = (w >> 16) & 0xff
  bytes[27] = h & 0xff
  bytes[28] = (h >> 8) & 0xff
  bytes[29] = (h >> 16) & 0xff
  return bytes
}

describe('readImageDimensions', () => {
  it('reads PNG, GIF, JPEG and WEBP headers', () => {
    expect(readImageDimensions(pngHeader(1200, 800), 'image/png')).toEqual({
      width: 1200,
      height: 800
    })
    expect(readImageDimensions(gifHeader(320, 240), 'image/gif')).toEqual({
      width: 320,
      height: 240
    })
    expect(readImageDimensions(jpegHeader(1024, 768), 'image/jpeg')).toEqual({
      width: 1024,
      height: 768
    })
    expect(readImageDimensions(webpVp8xHeader(640, 480), 'image/webp')).toEqual({
      width: 640,
      height: 480
    })
  })

  it('returns null for truncated headers', () => {
    expect(readImageDimensions(new Uint8Array(8), 'image/png')).toBeNull()
    expect(readImageDimensions(new Uint8Array(8), 'image/gif')).toBeNull()
    expect(readImageDimensions(new Uint8Array(4), 'image/jpeg')).toBeNull()
    expect(readImageDimensions(new Uint8Array(16), 'image/webp')).toBeNull()
  })
})

describe('dimensionsWithinLimits', () => {
  it('accepts normal images', () => {
    expect(dimensionsWithinLimits({ width: 1920, height: 1080 })).toBe(true)
  })

  it('rejects zero, oversized edges and decompression bombs', () => {
    expect(dimensionsWithinLimits({ width: 0, height: 100 })).toBe(false)
    expect(dimensionsWithinLimits({ width: MAX_IMAGE_DIMENSION + 1, height: 100 })).toBe(false)
    expect(dimensionsWithinLimits({ width: 8000, height: 8000 })).toBe(false)
    expect(dimensionsWithinLimits({ width: 4000, height: 4000 })).toBe(
      4000 * 4000 <= MAX_IMAGE_PIXELS
    )
  })
})
