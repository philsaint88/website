import { BlockView } from './BlockView'
import { siteThemeStyle, type BuilderNode } from './types'

export function Preview({ nodes }: { nodes: BuilderNode[] }) {
  if (!nodes.length) {
    return <p className="text-sm text-slate-500">Nothing to preview yet.</p>
  }
  return (
    <div className="light public-site space-y-6 rounded-2xl p-4" style={siteThemeStyle(nodes)}>
      {nodes.map((node) => (
        <BlockView key={node.id} node={node} surface="editor" />
      ))}
    </div>
  )
}
