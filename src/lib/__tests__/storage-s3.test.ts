// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mocks = vi.hoisted(() => ({ send: vi.fn() }))

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: vi.fn(() => ({ send: mocks.send })),
  PutObjectCommand: vi.fn((input: unknown) => ({ command: 'put', input })),
  DeleteObjectCommand: vi.fn((input: unknown) => ({ command: 'delete', input }))
}))

import { saveUpload, removeUpload } from '../storage'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

beforeEach(() => {
  vi.clearAllMocks()
  mocks.send.mockResolvedValue({})
})

afterEach(() => {
  for (const key of [
    'STORAGE_DRIVER',
    'S3_ENDPOINT',
    'S3_REGION',
    'S3_BUCKET',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
    'S3_PUBLIC_URL'
  ]) {
    delete process.env[key]
  }
})

function configureS3(overrides: Record<string, string> = {}) {
  process.env.STORAGE_DRIVER = 's3'
  process.env.S3_REGION = 'auto'
  process.env.S3_BUCKET = 'foundry-uploads'
  process.env.S3_ACCESS_KEY_ID = 'key'
  process.env.S3_SECRET_ACCESS_KEY = 'secret'
  Object.assign(process.env, overrides)
}

describe('S3-compatible storage driver', () => {
  it('uploads to the bucket and returns the public CDN URL', async () => {
    configureS3({ S3_PUBLIC_URL: 'https://cdn.example.com/' })
    const { key, url } = await saveUpload(PNG, 'image/png')
    expect(key).toMatch(/\.png$/)
    expect(url).toBe(`https://cdn.example.com/${key}`)
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        command: 'put',
        input: expect.objectContaining({
          Bucket: 'foundry-uploads',
          Key: key,
          ContentType: 'image/png'
        })
      })
    )
  })

  it('derives a bucket URL from the endpoint when no public URL is set', async () => {
    configureS3({ S3_ENDPOINT: 'https://s3.example.com/' })
    const { key, url } = await saveUpload(PNG, 'image/png')
    expect(url).toBe(`https://s3.example.com/foundry-uploads/${key}`)
  })

  it('uses the AWS virtual-hosted URL when no endpoint or public URL is set', async () => {
    configureS3()
    const { url } = await saveUpload(PNG, 'image/png')
    expect(url).toMatch(/^https:\/\/foundry-uploads\.s3\.auto\.amazonaws\.com\//)
  })

  it('deletes objects from the bucket', async () => {
    configureS3()
    await removeUpload('abc.png')
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        command: 'delete',
        input: expect.objectContaining({ Bucket: 'foundry-uploads', Key: 'abc.png' })
      })
    )
  })

  it('throws a clear error when S3 is selected but credentials are missing', async () => {
    process.env.STORAGE_DRIVER = 's3'
    await expect(saveUpload(PNG, 'image/png')).rejects.toThrow(/S3_BUCKET/)
  })
})
