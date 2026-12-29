import type { ReactNode } from 'react'
import {
  convertBacktickMath,
  normalizeMathText,
  renderKatexHtml,
  splitPlainMathSegments,
  VIET_CHAR_RE,
} from '@/components/course/mathParser'

const MATH_ENV_PATTERN =
  'cases|dcases|rcases|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|smallmatrix|aligned|align\\*?|gathered|gather\\*?|equation\\*?|array'

const LATEX_CMD_RE =
  /\\(?:frac|dfrac|tfrac|sqrt|sum|prod|int|iint|lim|log|ln|sin|cos|tan|cot|sec|csc|lor|land|neg|lnot|implies|iff|Rightarrow|Leftarrow|Leftrightarrow|rightarrow|leftarrow|leftrightarrow|to|mapsto|forall|exists|in|notin|ni|subset|subseteq|supset|supseteq|cup|cap|setminus|emptyset|varnothing|leq|le|geq|ge|neq|ne|approx|equiv|cong|sim|propto|times|cdot|div|pm|mp|circ|oplus|otimes|infty|partial|nabla|bar|overline|underline|hat|tilde|vec|dot|ddot|mathbb|mathcal|mathrm|mathbf|text|binom|choose|pmod|mod|left|right|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Phi|Psi|Omega)\b/

const CODE_LIKE_RE =
  /https?:\/\/|[A-Za-z]:\\|\b(?:npm|pnpm|yarn|git|docker|curl|const|let|var|function|import|export)\b/

const HAS_EXPLICIT_MATH_RE =
  /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<!\\)\$(?!\$)[^$\n]+?(?<!\\)\$|\\begin\{/

// Block-level tokens: fenced code blocks, $$...$$, \[...\], single-$ wrapped \begin{env}, or standalone \begin{env}.
const BLOCK_TOKEN_RE = new RegExp(
  [
    '```([a-zA-Z0-9_-]*)\\r?\\n?([\\s\\S]*?)```',
    '\\$\\$([\\s\\S]+?)\\$\\$',
    '\\\\\\[([\\s\\S]+?)\\\\\\]',
    `(?<!\\\\)\\$\\s*(\\\\begin\\{(?:${MATH_ENV_PATTERN})\\}[\\s\\S]*?\\\\end\\{(?:${MATH_ENV_PATTERN})\\})\\s*(?<!\\\\)\\$`,
    `(\\\\begin\\{(?:${MATH_ENV_PATTERN})\\}[\\s\\S]*?\\\\end\\{(?:${MATH_ENV_PATTERN})\\})`,
  ].join('|'),
  'g',
)

// Inline tokens: `code`, $$math$$, \[math\], \begin{env}...\end{env}, \(math\), $math$, **bold**, *italic*.
const INLINE_TOKEN_RE = new RegExp(
  [
    '`[^`\\n]+`',
    '\\$\\$[\\s\\S]+?\\$\\$',
    '\\\\\\[[\\s\\S]+?\\\\\\]',
    `(?<!\\\\)\\$\\s*\\\\begin\\{(?:${MATH_ENV_PATTERN})\\}[\\s\\S]*?\\\\end\\{(?:${MATH_ENV_PATTERN})\\}\\s*(?<!\\\\)\\$`,
    `\\\\begin\\{(?:${MATH_ENV_PATTERN})\\}[\\s\\S]*?\\\\end\\{(?:${MATH_ENV_PATTERN})\\}`,
    '\\\\\\((?:(?!\\\\\\)|\\n\\n)[\\s\\S])+?\\\\\\)',
    '(?<!\\\\)\\$(?!\\$)(?:\\\\\\$|[^$\\n])+?(?<!\\\\)\\$(?!\\d)',
    '\\*\\*[^*\\n]+?\\*\\*',
    '(?<!\\*)\\*(?!\\s)[^*\\n]+?(?<!\\s)\\*(?!\\*)',
  ].join('|'),
  'g',
)

function isInvalidInlineDollarMath(inner: string): boolean {
  const trimmed = inner.trim()
  if (!trimmed) return true
  // Reject prose currency ranges like "$5 đến $10" or "$50 - $100"
  if (
    /^\d[\d.,]*\s+(?:đến|tới|hoặc|và|hay|to|or|and|-|–)\b/i.test(trimmed) &&
    !/[\\^_=<>]/.test(trimmed)
  ) {
    return true
  }
  // Reject unclosed-dollar prose swallow containing multiple Vietnamese words outside \text{...}
  if (
    VIET_CHAR_RE.test(trimmed) &&
    !/\\(?:text|mathrm|mbox|textbf|textit)\b/.test(trimmed) &&
    (trimmed.match(/\s+/g)?.length ?? 0) >= 2
  ) {
    return true
  }
  return false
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
      <span
        className="katex-block my-2 block overflow-x-auto rounded-xl border border-border/75 bg-muted/40 px-4 py-3 text-center text-foreground"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }
  return (
    <span
      className="katex-inline"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function renderPlainTextWithAutoMath(
  chunk: string,
  keyPrefix: string,
): ReactNode[] {
  const segments = splitPlainMathSegments(chunk)
  return segments.map((seg, idx) =>
    seg.type === 'math' ? (
      <MathSpan
        key={`${keyPrefix}-am-${idx}`}
        expr={seg.value}
        displayMode={seg.displayMode}
      />
    ) : (
      <span key={`${keyPrefix}-tx-${idx}`}>{seg.value}</span>
    ),
  )
}

export function InlineRichText({ text }: { text: string }) {
  const normalizedText = normalizeMathText(text)
  const nodes: ReactNode[] = []
  let lastIndex = 0

  for (const match of normalizedText.matchAll(INLINE_TOKEN_RE)) {
    const start = match.index ?? 0
    if (start > lastIndex) {
      nodes.push(
        ...renderPlainTextWithAutoMath(
          normalizedText.slice(lastIndex, start),
          `pre-${start}`,
        ),
      )
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      const inner = token.slice(1, -1)
      const mathFromTick = convertBacktickMath(inner)
      if (mathFromTick) {
        nodes.push(<MathSpan key={`tmath-${start}`} expr={mathFromTick} />)
      } else {
        nodes.push(
          <code
            key={`code-${start}`}
            className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground"
          >
            {inner}
          </code>,
        )
      }
    } else if (token.startsWith('$$') && token.endsWith('$$')) {
      nodes.push(
        <MathSpan key={`dmath-${start}`} expr={token.slice(2, -2)} displayMode />,
      )
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      nodes.push(
        <MathSpan key={`bmath-${start}`} expr={token.slice(2, -2)} displayMode />,
      )
    } else if (token.startsWith('$') && token.includes('\\begin{') && token.endsWith('$')) {
      nodes.push(
        <MathSpan key={`senv-${start}`} expr={token.slice(1, -1)} displayMode />,
      )
    } else if (token.startsWith('\\begin{')) {
      nodes.push(<MathSpan key={`env-${start}`} expr={token} displayMode />)
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      nodes.push(
        <MathSpan key={`pmath-${start}`} expr={token.slice(2, -2)} />,
      )
    } else if (token.startsWith('$') && token.endsWith('$')) {
      const inner = token.slice(1, -1)
      if (isInvalidInlineDollarMath(inner)) {
        nodes.push(
          ...renderPlainTextWithAutoMath(token, `raw-${start}`),
        )
      } else {
        nodes.push(<MathSpan key={`imath-${start}`} expr={inner} />)
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`bold-${start}`}
          className="font-semibold text-foreground"
        >
          <InlineRichText text={token.slice(2, -2)} />
        </strong>,
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`em-${start}`} className="italic">
          <InlineRichText text={token.slice(1, -1)} />
        </em>,
      )
    }
    lastIndex = start + token.length
  }

  if (lastIndex < normalizedText.length) {
    nodes.push(
      ...renderPlainTextWithAutoMath(
        normalizedText.slice(lastIndex),
        `tail-${lastIndex}`,
      ),
    )
  }
  return <>{nodes}</>
}

export function RichBlockText({
  text,
  paragraphClassName = 'text-base leading-relaxed text-foreground/90',
  preferMath = false,
}: {
  text: string
  paragraphClassName?: string
  preferMath?: boolean
}) {
  const normalizedText = normalizeMathText(text)
  const blocks: ReactNode[] = []
  let lastIndex = 0

  const renderLine = (line: string, key: string): ReactNode => {
    const trimmedLine = line.trim()
    if (
      preferMath &&
      trimmedLine &&
      !HAS_EXPLICIT_MATH_RE.test(trimmedLine) &&
      !CODE_LIKE_RE.test(trimmedLine) &&
      LATEX_CMD_RE.test(trimmedLine)
    ) {
      const colonIdx = trimmedLine.indexOf(':')
      if (colonIdx > 0 && colonIdx <= 60) {
        const prefix = trimmedLine.slice(0, colonIdx).trim()
        const rhs = trimmedLine.slice(colonIdx + 1).trim()
        if (
          prefix &&
          rhs &&
          !LATEX_CMD_RE.test(prefix) &&
          LATEX_CMD_RE.test(rhs) &&
          !VIET_CHAR_RE.test(rhs)
        ) {
          return (
            <span key={key} className="block">
              <strong className="font-semibold">{prefix}:</strong>{' '}
              <MathSpan expr={rhs} />
            </span>
          )
        }
      }

      if (!VIET_CHAR_RE.test(trimmedLine)) {
        return <MathSpan key={key} expr={trimmedLine} displayMode />
      }
    }

    return <InlineRichText key={key} text={line} />
  }

  const pushParagraphs = (chunk: string, keyPrefix: string) => {
    chunk.split(/\n{2,}/).forEach((para, idx) => {
      const trimmed = para.trim()
      if (!trimmed) return
      const lines = trimmed.split('\n')

      if (
        preferMath &&
        lines.length === 1 &&
        !HAS_EXPLICIT_MATH_RE.test(trimmed) &&
        !CODE_LIKE_RE.test(trimmed) &&
        LATEX_CMD_RE.test(trimmed) &&
        !VIET_CHAR_RE.test(trimmed)
      ) {
        blocks.push(
          <MathSpan
            key={`${keyPrefix}-${idx}-auto`}
            expr={trimmed}
            displayMode
          />,
        )
        return
      }

      blocks.push(
        <p key={`${keyPrefix}-${idx}`} className={paragraphClassName}>
          {lines.map((line, lIdx) => (
            <span key={`${keyPrefix}-${idx}-l-${lIdx}`}>
              {lIdx > 0 ? <br /> : null}
              {renderLine(line, `${keyPrefix}-${idx}-c-${lIdx}`)}
            </span>
          ))}
        </p>,
      )
    })
  }

  for (const match of normalizedText.matchAll(BLOCK_TOKEN_RE)) {
    const start = match.index ?? 0
    const before = normalizedText.slice(lastIndex, start).trim()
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
      const mathExpr = match[3] ?? match[4] ?? match[5] ?? match[6] ?? ''
      blocks.push(
        <MathSpan key={`bmath-${start}`} expr={mathExpr} displayMode />,
      )
    }
    lastIndex = start + match[0].length
  }

  const tail = normalizedText.slice(lastIndex).trim()
  if (tail) {
    pushParagraphs(tail, 'tail')
  }

  return <div className="flex min-w-0 flex-col gap-2.5">{blocks}</div>
}
