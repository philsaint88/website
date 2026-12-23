import Image from 'next/image'
import type { BuilderNode } from './types'

export function NodeView({ node }: { node: BuilderNode }) {
  const props = node.props ?? {}
  if (node.type === 'text') {
    return <p className="text-base leading-relaxed text-slate-200">{props.content ?? 'Text'}</p>
  }
  if (node.type === 'button') {
    // Rendered as static content: this is a visual preview, not a working link.
    return (
      <span className="inline-block rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-sm font-medium text-white shadow-glow">
        {props.label ?? 'Button'}
      </span>
    )
  }
  if (node.type === 'image') {
    return (
      <Image
        className="rounded-xl border border-white/10"
        src={props.src ?? 'https://via.placeholder.com/600'}
        alt={props.alt ?? 'Image'}
        width={600}
        height={320}
      />
    )
  }
  return null
}

export function Preview({ nodes }: { nodes: BuilderNode[] }) {
  if (!nodes.length) {
    return <p className="text-sm text-slate-500">Nothing to preview yet.</p>
  }
  return (
    <div className="space-y-6">
      {nodes.map((node) => (
        <NodeView key={node.id} node={node} />
      ))}
    </div>
  )
}
