import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { detectImageMime, publicUrlFor, saveUpload, uploadDir } from '../storage'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const GIF = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
const WEBP = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])
const TEXT = Buffer.from('just some plain text')

describe('detectImageMime', () => {
  it('detects PNG, JPEG, GIF and WEBP signatures', () => {
    expect(detectImageMime(PNG)).toBe('image/png')
    expect(detectImageMime(JPEG)).toBe('image/jpeg')
    expect(detectImageMime(GIF)).toBe('image/gif')
    expect(detectImageMime(WEBP)).toBe('image/webp')
  })

  it('returns null for non-image content and truncated buffers', () => {
    expect(detectImageMime(TEXT)).toBeNull()
    expect(detectImageMime(Buffer.from([0x89, 0x50]))).toBeNull()
    expect(detectImageMime(Buffer.alloc(0))).toBeNull()
  })
})

describe('uploadDir', () => {
  it('defaults to public/uploads when UPLOAD_DIR is unset', () => {
    const previous = process.env.UPLOAD_DIR
    delete process.env.UPLOAD_DIR
    expect(uploadDir()).toBe(path.join(process.cwd(), 'public', 'uploads'))
    if (previous !== undefined) process.env.UPLOAD_DIR = previous
  })

  it('honours an explicit UPLOAD_DIR', () => {
    const previous = process.env.UPLOAD_DIR
    process.env.UPLOAD_DIR = 'C:\\tmp\\custom-uploads'
    expect(uploadDir()).toBe('C:\\tmp\\custom-uploads')
    if (previous !== undefined) process.env.UPLOAD_DIR = previous
    else delete process.env.UPLOAD_DIR
  })
})

describe('saveUpload', () => {
  let dir: string

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'uploads-'))
    process.env.UPLOAD_DIR = dir
  })

  afterAll(async () => {
    delete process.env.UPLOAD_DIR
    await rm(dir, { recursive: true, force: true })
  })

  it('writes the file, keeps the bytes intact and returns a public url', async () => {
    const { key, url } = await saveUpload(PNG, 'image/png')
    expect(key).toMatch(/\.png$/)
    expect(url).toBe(publicUrlFor(key))
    expect(url).toBe(`/uploads/${key}`)
    expect((await readFile(path.join(dir, key))).equals(PNG)).toBe(true)
  })

  it('derives the extension from the mime type', async () => {
    expect((await saveUpload(JPEG, 'image/jpeg')).key).toMatch(/\.jpg$/)
    expect((await saveUpload(WEBP, 'image/webp')).key).toMatch(/\.webp$/)
    expect((await saveUpload(GIF, 'image/gif')).key).toMatch(/\.gif$/)
  })

  it('generates a unique key per upload', async () => {
    const first = await saveUpload(PNG, 'image/png')
    const second = await saveUpload(PNG, 'image/png')
    expect(first.key).not.toBe(second.key)
  })
})
