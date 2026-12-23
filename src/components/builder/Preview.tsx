import { BlockView } from './BlockView'
import type { BuilderNode } from './types'

export function Preview({ nodes }: { nodes: BuilderNode[] }) {
  if (!nodes.length) {
    return <p className="text-sm text-slate-500">Nothing to preview yet.</p>
  }
  return (
    <div className="space-y-6">
      {nodes.map((node) => (
        <BlockView key={node.id} node={node} surface="editor" />
      ))}
    </div>
  )
}
