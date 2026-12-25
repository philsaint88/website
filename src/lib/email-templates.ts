/**
 * Transactional email templates. Every interpolated value is HTML-escaped; the
 * plain-text alternative is always sent alongside the HTML body.
 */

export type EmailContent = {
  subject: string
  text: string
  html: string
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function layout(title: string, intro: string, url: string, cta: string, footnote: string): string {
  const safeUrl = escapeHtml(url)
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f6f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e2e8f0;">
            <tr><td style="font-size:14px;font-weight:600;color:#4f46e5;letter-spacing:0.08em;text-transform:uppercase;">Foundry</td></tr>
            <tr><td style="padding-top:16px;font-size:22px;font-weight:600;">${escapeHtml(title)}</td></tr>
            <tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(intro)}</td></tr>
            <tr>
              <td style="padding-top:24px;">
                <a href="${safeUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:10px;">${escapeHtml(cta)}</a>
              </td>
            </tr>
            <tr>
              <td style="padding-top:20px;font-size:12px;line-height:1.6;color:#64748b;word-break:break-all;">
                ${escapeHtml(footnote)}<br />
                ${safeUrl}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function verificationEmail(url: string): EmailContent {
  return {
    subject: 'Verify your email',
    text: `Verify your email address for Foundry: ${url}\n\nThis link expires in 1 hour. If you did not create an account you can ignore this message.`,
    html: layout(
      'Confirm your email',
      'Welcome to Foundry! Confirm your email address to finish creating your account and start building.',
      url,
      'Verify email',
      'This link expires in 1 hour. If you did not create an account you can ignore this email.'
    )
  }
}

export function passwordResetEmail(url: string): EmailContent {
  return {
    subject: 'Reset your password',
    text: `Reset your Foundry password: ${url}\n\nThis link expires in 30 minutes. If you did not request a reset you can ignore this message.`,
    html: layout(
      'Reset your password',
      'We received a request to reset your Foundry password. Choose a new one using the button below.',
      url,
      'Reset password',
      'This link expires in 30 minutes. If you did not request a reset you can ignore this email.'
    )
  }
}
