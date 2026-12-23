import { NextResponse } from 'next/server'
import { requireUser, AuthzError, type SessionUser } from '@/lib/authz'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'
import { rateLimit } from '@/lib/rate-limit'
import { uploadSchema, MAX_UPLOAD_BYTES } from '@/lib/validation'
import { saveUpload, detectImageMime } from '@/lib/storage'
import { readImageDimensions, dimensionsWithinLimits } from '@/lib/image-dimensions'

export async function POST(req: Request) {
  const requestId = requestIdFromHeaders(req.headers)
  let user: SessionUser
  try {
    user = await requireUser()
  } catch (error) {
    if (error instanceof AuthzError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }

  const limit = await rateLimit(`upload:${user.id}`, 30, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many uploads. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    )
  }

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Attach an image file under the "file" field.' },
      { status: 400 }
    )
  }

  const parsed = uploadSchema.safeParse({ mimeType: file.type, size: file.size })
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid upload.' },
      { status: 400 }
    )
  }

  const data = Buffer.from(await file.arrayBuffer())
  // Never trust the declared size: enforce the cap on the actual bytes too.
  if (data.byteLength === 0) {
    return NextResponse.json({ error: 'Empty upload.' }, { status: 400 })
  }
  if (data.byteLength > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: 'Image is too large.' }, { status: 413 })
  }

  // Verify the real content type matches what the client claimed.
  const detected = detectImageMime(data)
  if (!detected || detected !== parsed.data.mimeType) {
    return NextResponse.json({ error: 'File contents are not a valid image.' }, { status: 400 })
  }

  // Bound dimensions so a small file cannot decode into a huge bitmap.
  const dimensions = readImageDimensions(data, detected)
  if (dimensions && !dimensionsWithinLimits(dimensions)) {
    return NextResponse.json(
      { error: 'Image dimensions are too large. Use an image under 40 megapixels.' },
      { status: 400 }
    )
  }

  try {
    const { key, url } = await saveUpload(data, detected)
    const asset = await prisma.asset.create({
      data: { ownerId: user.id, key, url, mimeType: detected, size: data.byteLength }
    })
    return NextResponse.json({ ok: true, asset: { id: asset.id, url: asset.url } })
  } catch (error) {
    logger.error('upload_failed', { requestId, userId: user.id, error })
    return NextResponse.json({ error: 'Could not store the upload.' }, { status: 500 })
  }
}
