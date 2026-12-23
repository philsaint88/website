import { ImageResponse } from 'next/og'
import { siteConfig } from '@/lib/site'

export const alt = siteConfig.title
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: 'linear-gradient(135deg, #05070f 0%, #0d1122 55%, #141a30 100%)',
          color: 'white',
          fontFamily: 'sans-serif'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: 9999,
              background: 'linear-gradient(90deg, #818cf8, #e879f9)'
            }}
          />
          <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: -0.5 }}>Foundry</div>
        </div>
        <div
          style={{
            marginTop: 40,
            fontSize: 78,
            fontWeight: 700,
            letterSpacing: -2,
            lineHeight: 1.05,
            maxWidth: 940
          }}
        >
          Design and ship beautiful sites.
        </div>
        <div style={{ marginTop: 28, fontSize: 30, color: '#94a3b8', maxWidth: 840 }}>
          Drag-and-drop canvas, templates, subscriptions and publishing — in one flow.
        </div>
      </div>
    ),
    size
  )
}
