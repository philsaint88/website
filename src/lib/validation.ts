import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72
export const PASSWORD_HASH_ROUNDS = 12

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Enter a valid email address')
  .max(254, 'Enter a valid email address')
  .refine((value) => EMAIL_PATTERN.test(value), { message: 'Enter a valid email address' })

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)

export const registerSchema = z.object({
  name: z.string().trim().max(120).optional().default(''),
  email: emailSchema,
  password: passwordSchema
})

export const forgotPasswordSchema = z.object({
  email: emailSchema
})

export const resendVerificationSchema = z.object({
  email: emailSchema
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(128),
  password: passwordSchema
})

export const checkoutSchema = z.object({
  planId: z.string().min(1).max(64)
})

export const siteNameSchema = z.string().trim().min(1, 'Site name is required').max(100)

export const templateApplySchema = z.object({
  templateId: z.string().min(1).max(64)
})

/** Accepted image MIME types for asset uploads. */
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number]

/** Maximum size of a single uploaded image. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

const MAX_UPLOAD_MB = MAX_UPLOAD_BYTES / 1024 / 1024

export const uploadSchema = z.object({
  mimeType: z
    .string()
    .refine((value) => (ALLOWED_IMAGE_TYPES as readonly string[]).includes(value), {
      message: `Unsupported image type. Allowed: ${ALLOWED_IMAGE_TYPES.join(', ')}.`
    }),
  size: z
    .number()
    .int()
    .positive('Empty upload.')
    .max(MAX_UPLOAD_BYTES, `Image must be ${MAX_UPLOAD_MB} MB or smaller.`)
})

export type RegisterInput = z.infer<typeof registerSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
