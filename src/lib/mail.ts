import nodemailer, { type Transporter } from 'nodemailer'
import { env } from '@/lib/env'
import { verificationEmail, passwordResetEmail } from '@/lib/email-templates'

let transporter: Transporter | null = null

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST) return null
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: false,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined
    })
  }
  return transporter
}

export async function sendMail(options: {
  to: string
  subject: string
  text: string
  html?: string
}): Promise<void> {
  const client = getTransporter()
  if (!client) throw new Error('SMTP is not configured (SMTP_HOST is missing)')
  await client.sendMail({
    from: env.EMAIL_FROM ?? 'no-reply@example.com',
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html
  })
}

export function sendVerificationEmail(email: string, url: string): Promise<void> {
  const content = verificationEmail(url)
  return sendMail({ to: email, ...content })
}

export function sendPasswordResetEmail(email: string, url: string): Promise<void> {
  const content = passwordResetEmail(url)
  return sendMail({ to: email, ...content })
}
