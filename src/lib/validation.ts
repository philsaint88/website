import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8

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
  .max(72, 'Password must be at most 72 characters')

export const registerSchema = z.object({
  name: z.string().trim().max(120).optional().default(''),
  email: emailSchema,
  password: passwordSchema
})

export const forgotPasswordSchema = z.object({
  email: emailSchema
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(128),
  password: passwordSchema
})

export const checkoutSchema = z.object({
  planId: z.string().min(1).max(64)
})

export const templateApplySchema = z.object({
  templateId: z.string().min(1).max(64)
})

export type RegisterInput = z.infer<typeof registerSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
