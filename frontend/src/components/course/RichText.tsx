import type { ReactNode } from 'react'
import katex from 'katex'

// Block-level tokens: fenced code blocks, $$...$$ display math, or \[...\] display math.
const BLOCK_TOKEN_RE =
  /```([a-zA-Z0-9_-]*)\r?\n?([\s\S]*?)```|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g

// Inline tokens: `code`, $$math$$, \(math\), $math$, or **bold**.
const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\$\$[^$\n]+?\$\$|\\\([^)\n]+?\\\)|(?<!\\)\$(?!\s)(?:[^\s$\n]|[^\s$\n][^$\n]*?[^\s$\n])\$(?!\d)|\*\*[^*\n]+\*\*)/g

function renderKatexHtml(rawExpr: string, displayMode: boolean): string {
  // Prefix empty group when expression starts with ', ^, or _ (e.g. "$' / \neg$") so KaTeX renders cleanly.
  const normalized = rawExpr.trim().replace(/^(['^_])/, '{}$1')
  return katex.renderToString(normalized, {
    displayMode,
    throwOnError: false,
    trust: false,
    strict: 'ignore',
  })
}

function MathSpan({
  expr,
  displayMode = false,
}: {
  expr: string
  displayMode?: boolean
}) {
  const html = renderKatexHtml(expr, displayMode)
  if (displayMode) {
    return (
      <div
        className="overflow-x-auto py-1.5 text-center"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }
  return (
    <span
      className="inline-block align-baseline"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

export function InlineRichText({ text }: { text: string }) {
  const nodes: ReactNode[] = []
  let lastIndex = 0

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const start = match.index ?? 0
    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start))
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`code-${start}`}
          className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground"
        >
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('$$') && token.endsWith('$$')) {
      nodes.push(
        <MathSpan key={`dmath-${start}`} expr={token.slice(2, -2)} displayMode />,
      )
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      nodes.push(
        <MathSpan key={`pmath-${start}`} expr={token.slice(2, -2)} />,
      )
    } else if (token.startsWith('$') && token.endsWith('$')) {
      nodes.push(
        <MathSpan key={`imath-${start}`} expr={token.slice(1, -1)} />,
      )
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`bold-${start}`}
          className="font-semibold text-foreground"
        >
          <InlineRichText text={token.slice(2, -2)} />
        </strong>,
      )
    }
    lastIndex = start + token.length
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return <>{nodes}</>
}

export function RichBlockText({
  text,
  paragraphClassName = 'text-base leading-relaxed text-foreground/90',
}: {
  text: string
  paragraphClassName?: string
}) {
  const blocks: ReactNode[] = []
  let lastIndex = 0

  const pushParagraphs = (chunk: string, keyPrefix: string) => {
    chunk.split(/\n{2,}/).forEach((para, idx) => {
      const trimmed = para.trim()
      if (!trimmed) return
      const lines = trimmed.split('\n')
      blocks.push(
        <p key={`${keyPrefix}-${idx}`} className={paragraphClassName}>
          {lines.map((line, lIdx) => (
            <span key={`${keyPrefix}-${idx}-l-${lIdx}`}>
              {lIdx > 0 ? <br /> : null}
              <InlineRichText text={line} />
            </span>
          ))}
        </p>,
      )
    })
  }

  for (const match of text.matchAll(BLOCK_TOKEN_RE)) {
    const start = match.index ?? 0
    const before = text.slice(lastIndex, start).trim()
    if (before) {
      pushParagraphs(before, `p-${start}`)
    }

    if (match[2] !== undefined) {
      const lang = match[1]?.trim()
      const code = match[2].replace(/^\n+|\n+$/g, '')
      blocks.push(
        <div
          key={`pre-${start}`}
          className="overflow-x-auto rounded-xl border border-border bg-muted/75 p-3.5"
        >
          {lang ? (
            <div className="mb-1.5 font-mono text-[11px] font-medium uppercase text-muted-foreground">
              {lang}
            </div>
          ) : null}
          <pre className="font-mono text-xs leading-relaxed text-foreground sm:text-[13px]">
            <code>{code}</code>
          </pre>
        </div>,
      )
    } else {
      const mathExpr = match[3] ?? match[4] ?? ''
      blocks.push(
        <MathSpan key={`bmath-${start}`} expr={mathExpr} displayMode />,
      )
    }
    lastIndex = start + match[0].length
  }

  const tail = text.slice(lastIndex).trim()
  if (tail) {
    pushParagraphs(tail, 'tail')
  }

  return <div className="flex flex-col gap-2.5">{blocks}</div>
}
