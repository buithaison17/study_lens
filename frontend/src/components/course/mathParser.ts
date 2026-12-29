import katex from 'katex'

export interface MathSegment {
  type: 'text' | 'math'
  value: string
  displayMode?: boolean
}

const KATEX_MACROS: Record<string, string> = {
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\Z': '\\mathbb{Z}',
  '\\Q': '\\mathbb{Q}',
  '\\C': '\\mathbb{C}',
  '\\rank': '\\operatorname{rank}',
  '\\tr': '\\operatorname{tr}',
  '\\Span': '\\operatorname{span}',
  '\\diag': '\\operatorname{diag}',
  '\\lcm': '\\operatorname{lcm}',
  '\\Var': '\\operatorname{Var}',
  '\\Cov': '\\operatorname{Cov}',
}

const MANGLED_FORM_FEED_RE = new RegExp(
  `${String.fromCharCode(12)}([a-zA-Z])`,
  'g',
)
const MANGLED_BACKSPACE_RE = new RegExp(
  `${String.fromCharCode(8)}([a-zA-Z])`,
  'g',
)

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁺': '+',
  '⁻': '-',
  '⁼': '=',
  '⁽': '(',
  '⁾': ')',
  'ⁿ': 'n',
  'ⁱ': 'i',
  'ᵀ': 'T',
}

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  '₊': '+',
  '₋': '-',
  '₌': '=',
  '₍': '(',
  '₎': ')',
  'ₐ': 'a',
  'ₑ': 'e',
  'ₒ': 'o',
  'ₓ': 'x',
  'ᵢ': 'i',
  'ⱼ': 'j',
  'ₖ': 'k',
  'ₘ': 'm',
  'ₙ': 'n',
}

const UNICODE_LATEX_MAP: [RegExp, string][] = [
  [/ℝ/g, '\\mathbb{R}'],
  [/ℂ/g, '\\mathbb{C}'],
  [/ℤ/g, '\\mathbb{Z}'],
  [/ℚ/g, '\\mathbb{Q}'],
  [/ℕ/g, '\\mathbb{N}'],
  [/∬(?=[_^])/g, '\\iint'],
  [/∬/g, '\\iint '],
  [/∭(?=[_^])/g, '\\iiint'],
  [/∭/g, '\\iiint '],
  [/∮(?=[_^])/g, '\\oint'],
  [/∮/g, '\\oint '],
  [/∫(?=[_^])/g, '\\int'],
  [/∫/g, '\\int '],
  [/∑(?=[_^])/g, '\\sum'],
  [/∑/g, '\\sum '],
  [/∏(?=[_^])/g, '\\prod'],
  [/∏/g, '\\prod '],
  [/∞/g, '\\infty '],
  [/∂/g, '\\partial '],
  [/∇/g, '\\nabla '],
  [/≠/g, ' \\neq '],
  [/≤/g, ' \\leq '],
  [/≥/g, ' \\geq '],
  [/≈/g, ' \\approx '],
  [/≡/g, ' \\equiv '],
  [/≅/g, ' \\cong '],
  [/∼/g, ' \\sim '],
  [/∝/g, ' \\propto '],
  [/±/g, ' \\pm '],
  [/∓/g, ' \\mp '],
  [/×/g, ' \\times '],
  [/[·⋅]/g, ' \\cdot '],
  [/∘/g, ' \\circ '],
  [/⊕/g, ' \\oplus '],
  [/⊗/g, ' \\otimes '],
  [/⊥/g, ' \\perp '],
  [/∥/g, ' \\parallel '],
  [/∖/g, ' \\setminus '],
  [/∀/g, '\\forall '],
  [/∃/g, '\\exists '],
  [/∈/g, ' \\in '],
  [/∉/g, ' \\notin '],
  [/⊂/g, ' \\subset '],
  [/⊆/g, ' \\subseteq '],
  [/⊃/g, ' \\supset '],
  [/⊇/g, ' \\supseteq '],
  [/∪/g, ' \\cup '],
  [/∩/g, ' \\cap '],
  [/∅/g, '\\emptyset '],
  [/⇒/g, ' \\implies '],
  [/⇔/g, ' \\iff '],
  [/→/g, ' \\to '],
  [/←/g, ' \\leftarrow '],
  [/↔/g, ' \\leftrightarrow '],
  [/↦/g, ' \\mapsto '],
  [/¬/g, '\\neg '],
  [/∧/g, ' \\land '],
  [/∨/g, ' \\lor '],
  [/⊨/g, ' \\models '],
  [/⊢/g, ' \\vdash '],
  [/⟨/g, '\\langle '],
  [/⟩/g, ' \\rangle'],
  [/⌈/g, '\\lceil '],
  [/⌉/g, ' \\rceil'],
  [/⌊/g, '\\lfloor '],
  [/⌋/g, ' \\rfloor'],
  [/…/g, '\\dots '],
  [/°/g, '^\\circ '],
  [/″/g, "''"],
  [/′/g, "'"],
  [/−/g, '-'],
  [/λ/g, '\\lambda '],
  [/α/g, '\\alpha '],
  [/β/g, '\\beta '],
  [/γ/g, '\\gamma '],
  [/δ/g, '\\delta '],
  [/ε/g, '\\varepsilon '],
  [/ζ/g, '\\zeta '],
  [/η/g, '\\eta '],
  [/θ/g, '\\theta '],
  [/κ/g, '\\kappa '],
  [/μ/g, '\\mu '],
  [/ν/g, '\\nu '],
  [/ξ/g, '\\xi '],
  [/π/g, '\\pi '],
  [/ρ/g, '\\rho '],
  [/σ/g, '\\sigma '],
  [/τ/g, '\\tau '],
  [/φ/g, '\\varphi '],
  [/χ/g, '\\chi '],
  [/ψ/g, '\\psi '],
  [/ω/g, '\\omega '],
  [/Γ/g, '\\Gamma '],
  [/Δ/g, '\\Delta '],
  [/Θ/g, '\\Theta '],
  [/Λ/g, '\\Lambda '],
  [/Ξ/g, '\\Xi '],
  [/Π/g, '\\Pi '],
  [/Σ/g, '\\Sigma '],
  [/Φ/g, '\\Phi '],
  [/Ψ/g, '\\Psi '],
  [/Ω/g, '\\Omega '],
]

const MATH_KEYWORDS = new Set([
  'det',
  'rank',
  'dim',
  'ker',
  'im',
  'Im',
  'Re',
  'tr',
  'span',
  'diag',
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'lim',
  'exp',
  'sqrt',
  'max',
  'min',
  'sup',
  'inf',
  'gcd',
  'lcm',
  'mod',
  'Var',
  'Cov',
  'dt',
  'dx',
  'dy',
  'dz',
  'du',
  'dv',
])

const NON_MATH_SHORT_WORDS = new Set([
  'la',
  'va',
  'co',
  'do',
  'to',
  'in',
  'is',
  'of',
  'on',
  'at',
  'or',
  'by',
  'as',
  'if',
  'an',
  'no',
  'so',
  'up',
  'he',
  'we',
  'me',
  'my',
  'it',
  'be',
  'go',
  'us',
  'am',
  'id',
  'ok',
])

export const VIET_CHAR_RE =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]/

const WORD_CHAR_RE = new RegExp(`[A-Za-z0-9_${VIET_CHAR_RE.source.slice(1, -1)}]`)

const SUP_CHAR_RE = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᵀ]+/g
const SUB_CHAR_RE = /[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓᵢⱼₖₘₙ]+/g

const MATRIX_LITERAL_WITH_DIV_RE =
  /(\[\s*\[[^\]\n]+\](?:\s*,\s*\[[^\]\n]+\])+\s*\])(?:\s*\/\s*(\d+|[A-Za-z](?:_[A-Za-z0-9]+)?|\([^)\n]+\)))?/g

const URL_AT_RE = /^https?:\/\/\S+/
const MATRIX_EXPR_AT_RE =
  /^(?:([A-Za-z][A-Za-z0-9_]*(?:[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱᵀ*]|\^(?:\{[^}]+\}|-?[A-Za-z0-9]+))?)\s*=\s*)?(\[\s*\[[^\]\n]+\](?:\s*,\s*\[[^\]\n]+\])+\s*\])(?:\s*\/\s*(\d+|[A-Za-z](?:_[A-Za-z0-9]+)?|\([^)\n]+\)))?/

const EQUATION_LHS_AT_RE =
  /^(?:\|\|[^|\n]{1,40}\|\||<[^<>\n]{1,30},\s*[^<>\n]{1,30}>|lim(?:_(?:\{[^}]+\}|[a-zA-Z0-9->∞]+))?\s+[^=≠≤≥<>!\n]{1,32}|(?:det|rank|dim|ker|im|Im|tr)\s*(?:[A-Za-z][A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱᵀ₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙ]*(?:\([^)\n]{1,20}\))?)?|(?:[A-Za-zℝℂℤℚℕλαβγδεζηθκμνξπρστφχψωΔΣΠΩ](?:_(?:\{[^}]+\}|[0-9a-zA-Z]+)|\^(?:\{[^}]+\}|-?[0-9a-zA-Z]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱᵀ₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙ']+)*(?:\([^)\n]{1,25}\))?)(?:\s*[A-Za-z](?:_(?:\{[^}]+\}|[0-9a-zA-Z]+)|\^(?:\{[^}]+\}|-?[0-9a-zA-Z]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱᵀ₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙ']+)*)?)\s*(!=|<=|>=|[=≠≤≥<>≈≡∈∉⊂⊆⊥∥])\s*/

const PAREN_POWER_AT_RE =
  /^\([^()\n]{1,32}\)(?:\^(?:\{[^}\n]+\}|-?[0-9a-zA-Z]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+)/
const NORM_AT_RE = /^\|\|[^|\n]{1,40}\|\|/
const INNER_PROD_AT_RE = /^<[^<>\n]{1,30},\s*[^<>\n]{1,30}>/
const FUNC_SPACE_AT_RE =
  /^[CL](?:\^(?:\{[^}]+\}|[0-9a-zA-Z]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹])?\[[a-zA-Z0-9,\s]+\]/
const BLACKBOARD_AT_RE =
  /^[ℝℂℤℚℕ](?:\^(?:\{[^}]+\}|-?[0-9a-zA-Z]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+)?/
const INTEGRAL_SUM_AT_RE =
  /^[∫∬∭∮∑∏](?:_(?:\{[^}]+\}|[0-9a-zA-Z]+))?(?:\^(?:\{[^}]+\}|[0-9a-zA-Z]+))?/
const SUBSUP_VAR_AT_RE =
  /^[A-Za-zλαβγδεζηθκμνξπρστφχψω](?:_(?:\{[^}]+\}|\d+|[ijkmn])|\^(?:\{[^}]+\}|-?\d+|[ijkmnT])|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱᵀ₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙ]+)/
const NUM_POWER_AT_RE =
  /^\d+(?:\^(?:\{[^}]+\}|-?[0-9a-zA-Z]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+)/
const GREEK_AT_RE = /^[λαβγδεζηθκμνξπρστφχψωΓΔΘΛΞΠΣΦΨΩ]/

// Unambiguous LaTeX commands whose leading '\' may have been stripped by legacy JSON lenient parsing.
const STRIPPED_CMD_WORDS_RE =
  /(?<![\\a-zA-Z])(mathbb|mathcal|mathfrak|mathbf|mathrm|mathsf|mathtt|operatorname|overline|underline|widehat|widetilde|overbrace|underbrace|sqrt|frac|dfrac|tfrac|binom|boxed|Leftrightarrow|Rightarrow|Leftarrow|leftrightarrow|rightarrow|leftarrow|longrightarrow|longleftarrow|Longrightarrow|Longleftarrow|Longleftrightarrow|longmapsto|mapsto|implies|iff|equiv|approx|cong|simeq|propto|perp|parallel|subseteq|supseteq|subset|supset|notin|neq|leq|geq|forall|exists|nexists|emptyset|varnothing|setminus|bigcup|bigcap|infty|partial|nabla|langle|rangle|lceil|rceil|lfloor|rfloor|cdots|ldots|vdots|ddots|dots|oplus|otimes|times|cdot|circ|bullet|land|lor|lnot|neg|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|varpi|rho|varrho|sigma|varsigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega|sum|prod|coprod|iint|iiint|oint|int|limsup|liminf|lim|sup|inf|max|min|det|dim|ker|deg|gcd|lcm|exp|log|ln|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|pm|mp|div|cup|cap|quad|qquad)(?![a-zA-Z])/g

const GLUED_MATHBB_RE = /(?<![\\a-zA-Z])mathbb([RCZQN])(?![a-zA-Z])/g
const GLUED_GREEK_PAIR_RE =
  /(?<![\\a-zA-Z])(alpha|beta|gamma|delta|lambda|mu|sigma|omega|theta|phi|psi)(eta|alpha|beta|gamma|delta|lambda|mu|pi|rho|sigma|tau|phi|psi|omega|xi|nu|chi)(?![a-zA-Z])/g
const GLUED_GREEK_VAR_RE =
  /(?<![\\a-zA-Z])(alpha|beta|gamma|delta|lambda|theta|sigma|omega|varphi|varepsilon)([a-zA-Z])(?=[_^(\s+\-=,)]|$)/g
const GLUED_OP_NEXT_RE =
  /(?<![\\a-zA-Z])(Leftrightarrow|Rightarrow|Leftarrow|leftrightarrow|rightarrow|leftarrow|implies|iff|subseteq|supseteq|subset|supset|notin|neq|leq|geq|approx|equiv|times|cdot|oplus|otimes|forall|exists)(?=[0-9A-Za-z(\\[{])/g
const GLUED_GE_LE_RE = /(?<![\\a-zA-Z])(ge|le)(?=\s*[-+0-9(\\[{]|\s+[A-Za-z\\])/g
const GLUED_SUM_PROD_RE = /(?<![\\a-zA-Z])(sum|prod|int)(?=[a-zA-Z]_)/g

const CODE_IN_BACKTICK_RE =
  /https?:\/\/|[A-Za-z]:\\|\/\/|["'`]|;\s|\b(?:const|let|var|function|return|import|export|class|interface|type|async|await|SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|CREATE|DROP|ALTER|npm|pnpm|yarn|git|docker|curl|sudo|kubectl|python|java|gradle|http|localhost|true|false|null|undefined)\b|[a-z]{3,}_[a-z]{2,}/

const BACKTICK_MATH_SIGNAL_RE =
  /[∩∪⊕⊗≠≤≥∈∉⊂⊆⊃⊇ℝℂℤℚℕ∫∬∭∮∑∏√∞∂∇±×·∘⊥∥∖∀∃⇒⇔→←↔¬∧∨λαβγδεζηθκμνξπρστφχψωΔΣΠΩ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱᵀ₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙ]|(?:^|[^a-zA-Z0-9_])[A-Za-z](?:_(?:\{[^}]+\}|\d+|[ijkmn])|\^(?:\{[^}]+\}|-?[0-9a-zA-Z]+))|\[\s*\[[^\]]+\]\s*,|\|\|[^|]+\|\||<[^<>\n]+,\s*[^<>\n]+>|\b(?:det|rank|dim|ker|sqrt|lim)\b/

/**
 * Restores single-backslash LaTeX commands accidentally interpreted as JSON control
 * characters (\f, \b, \t, \r, \n+cmd) and normalizes double-escaped math delimiters.
 * Runs BEFORE block/line splitting so \neq split across lines is rejoined cleanly.
 */
export function normalizeMathText(raw: string): string {
  return raw
    .replace(MANGLED_FORM_FEED_RE, '\\f$1')
    .replace(MANGLED_BACKSPACE_RE, '\\b$1')
    .replace(
      /\t(imes|ext|heta|au|an|op|riangle|ilde|frac|iny|hin|hick|herefore|o(?![a-zA-Z]))/g,
      '\\t$1',
    )
    .replace(/\r(?!\n)(ight|ho|angle|ceil|floor|cases|m\b)/g, '\\r$1')
    .replace(
      /\r?\n(eq|eg|ot(?:in)?|abla|leq|geq|subseteq|subset|parallel|mid|sim|cong|approx)\b/g,
      ' \\n$1',
    )
    .replace(/(?<!\\)\\\\\(([\s\S]+?)\\\\\)/g, '\\($1\\)')
    .replace(/(?<!\\)\\\\\[([\s\S]+?)\\\\\]/g, '\\[$1\\]')
}

/**
 * Restores LaTeX commands inside math expressions whose leading backslash was
 * stripped by legacy lenient JSON parsing (e.g. "mathbb{R}", "eta(u,v)", "ge0",
 * "0Leftrightarrowu", "sum x_i", "alpha u_1"). Preserves \text{...} / \begin{...}.
 */
export function restoreStrippedLatexCommands(expr: string): string {
  // Split out protected segments (\text{...}, \mathrm{...}, \operatorname{...}, \begin{...}, \end{...})
  const protectedRe =
    /\\(?:text|textbf|textit|mathrm|mathsf|mathtt|operatorname|begin|end)\{[^}]*\}/g
  const parts: string[] = []
  let last = 0

  const fixPart = (segment: string): string => {
    let s = segment
    s = s.replace(GLUED_MATHBB_RE, '\\mathbb{$1}')
    s = s.replace(GLUED_GREEK_PAIR_RE, '\\$1 \\$2 ')
    s = s.replace(GLUED_GREEK_VAR_RE, '\\$1 $2')
    s = s.replace(GLUED_SUM_PROD_RE, '\\$1 ')
    s = s.replace(GLUED_OP_NEXT_RE, '\\$1 ')
    s = s.replace(GLUED_GE_LE_RE, '\\$1 ')
    s = s.replace(STRIPPED_CMD_WORDS_RE, (_m, cmd: string, off: number, str: string) => {
      const next = str[off + cmd.length] ?? ''
      return /[a-zA-Z0-9]/.test(next) ? `\\${cmd} ` : `\\${cmd}`
    })
    // Contextual short commands: "to" and "in" when surrounded by spaces inside math
    s = s.replace(/(?<=\s)to(?=\s)/g, '\\to')
    s = s.replace(/(?<=\s)in(?=\s+[\\A-Zℝℂℤℚℕ])/g, '\\in')
    return s
  }

  for (const m of expr.matchAll(protectedRe)) {
    const idx = m.index ?? 0
    if (idx > last) {
      parts.push(fixPart(expr.slice(last, idx)))
    }
    parts.push(m[0])
    last = idx + m[0].length
  }
  if (last < expr.length) {
    parts.push(fixPart(expr.slice(last)))
  }
  return parts.join('')
}

function findMatchingParen(str: string, openIdx: number): number {
  const open = str[openIdx]
  const close = open === '(' ? ')' : open === '[' ? ']' : '}'
  let depth = 0
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === open) depth++
    else if (str[i] === close) {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function replaceBalancedSqrt(input: string): string {
  let out = input
  const triggerRe = /(?:(?<!\\)sqrt|√)\s*\(/g
  let guard = 0
  while (guard++ < 20) {
    triggerRe.lastIndex = 0
    const m = triggerRe.exec(out)
    if (!m) break
    const openIdx = m.index + m[0].length - 1
    const closeIdx = findMatchingParen(out, openIdx)
    if (closeIdx === -1) break
    const inner = out.slice(openIdx + 1, closeIdx).trim()
    out = `${out.slice(0, m.index)}\\sqrt{${inner}}${out.slice(closeIdx + 1)}`
  }
  out = out.replace(/√([A-Za-z0-9]+)/g, '\\sqrt{$1}')
  return out
}

function replaceParenthesizedFractions(input: string): string {
  let out = input
  let guard = 0
  while (guard++ < 20) {
    const slashIdx = out.indexOf('/(')
    if (slashIdx === -1) break
    const closeDen = findMatchingParen(out, slashIdx + 1)
    if (closeDen === -1) break
    const den = out.slice(slashIdx + 2, closeDen).trim()

    let numStart = slashIdx
    if (slashIdx > 0 && out[slashIdx - 1] === ')') {
      let depth = 0
      for (let i = slashIdx - 1; i >= 0; i--) {
        if (out[i] === ')') depth++
        else if (out[i] === '(') {
          depth--
          if (depth === 0) {
            numStart = i
            break
          }
        }
      }
    } else {
      let i = slashIdx - 1
      while (i >= 0 && /[A-Za-z0-9_{}^\\!]/.test(out[i])) {
        i--
      }
      numStart = i + 1
    }

    if (numStart === slashIdx) break
    let num = out.slice(numStart, slashIdx).trim()
    if (num.startsWith('(') && num.endsWith(')')) {
      num = num.slice(1, -1).trim()
    }
    out = `${out.slice(0, numStart)}\\frac{${num}}{${den}}${out.slice(closeDen + 1)}`
  }
  return out
}

/**
 * Escapes literal set braces `{...}` into `\{...\}` while leaving LaTeX grouping
 * braces after `^`, `_`, or `\cmd` untouched (e.g. `W_1={(x,y,0)}` -> `W_1=\{(x,y,0)\}`).
 */
function escapeLiteralSetBraces(input: string): string {
  let out = ''
  const stack: boolean[] = [] // true = escaped set brace, false = LaTeX grouping brace

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === '\\' && i + 1 < input.length) {
      out += ch + input[i + 1]
      i++
      continue
    }
    if (ch === '{') {
      // Check what precedes this '{' (ignoring spaces)
      const prevTrimmed = out.trimEnd()
      const lastChar = prevTrimmed[prevTrimmed.length - 1] ?? ''
      const isLatexGroup =
        lastChar === '^' ||
        lastChar === '_' ||
        lastChar === '}' ||
        /\\[a-zA-Z]+$/.test(prevTrimmed)
      if (isLatexGroup) {
        stack.push(false)
        out += '{'
      } else {
        stack.push(true)
        out += '\\{'
      }
    } else if (ch === '}') {
      const wasSet = stack.pop()
      out += wasSet ? '\\}' : '}'
    } else {
      out += ch
    }
  }
  return out
}

function matrixLiteralToLatex(literal: string, divisor?: string): string {
  const trimmed = literal.trim()
  const inner =
    trimmed.startsWith('[') && trimmed.endsWith(']')
      ? trimmed.slice(1, -1)
      : trimmed
  const rowMatches = [...inner.matchAll(/\[([^\]\n]+)\]/g)]
  if (rowMatches.length < 2) return literal
  const rows = rowMatches.map((m) =>
    m[1]
      .split(',')
      .map((cell) => asciiMathToLatex(cell.trim()))
      .join(' & '),
  )
  const pmatrix = `\\begin{pmatrix} ${rows.join(' \\\\ ')} \\end{pmatrix}`
  if (divisor && divisor.trim()) {
    const cleanDiv = divisor.trim().replace(/^\((.*)\)$/, '$1')
    return `\\frac{1}{${asciiMathToLatex(cleanDiv)}}${pmatrix}`
  }
  return pmatrix
}

/**
 * Converts a plain-text / Unicode-mix math expression into clean LaTeX.
 */
export function asciiMathToLatex(rawExpr: string): string {
  let s = rawExpr.trim()
  if (!s) return s

  // 1. Nested matrix literals [[...],[...]] (with optional scalar divisor like /24)
  s = s.replace(MATRIX_LITERAL_WITH_DIV_RE, (_match, mat: string, div?: string) =>
    matrixLiteralToLatex(mat, div),
  )

  // 2. Unicode superscripts and subscripts
  s = s.replace(SUP_CHAR_RE, (seq) => {
    const mapped = [...seq].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('')
    return `^{${mapped}}`
  })
  s = s.replace(SUB_CHAR_RE, (seq) => {
    const mapped = [...seq].map((ch) => SUBSCRIPT_MAP[ch] ?? ch).join('')
    return `_{${mapped}}`
  })

  // 3. ASCII compound operators inside math (<=>, =>, ->, !=, <=, >=, ...)
  s = s
    .replace(/<=>/g, ' \\iff ')
    .replace(/=>/g, ' \\implies ')
    .replace(/->/g, ' \\to ')
    .replace(/!=/g, ' \\neq ')
    .replace(/<=/g, ' \\leq ')
    .replace(/>=/g, ' \\geq ')
    .replace(/\.\.\./g, '\\dots ')

  // 4. Norms ||...|| and inner products <a, b>
  s = s.replace(/\|\|([^|\n]+?)\|\|/g, '\\|$1\\|')
  s = s.replace(/<([^<>\n]+?),\s*([^<>\n]+?)>/g, '\\langle $1, $2 \\rangle')

  // 5. Balanced sqrt(...) and √(...)
  s = replaceBalancedSqrt(s)

  // 6. Parenthesized fractions like 1/(λ+3)
  s = replaceParenthesizedFractions(s)

  // 7. Escape literal set braces `{...}` (e.g. W_1={(x,y,0)}, {0}) while keeping ^{...}, _{...}, \cmd{...}
  s = escapeLiteralSetBraces(s)

  // 8. Standard math operator names (only when not already backslash-prefixed)
  s = s.replace(
    /(?<!\\)\b(det|dim|ker|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|log|ln|lim|exp|max|min|sup|inf|gcd)\b/g,
    '\\$1 ',
  )
  s = s.replace(/(?<!\\)\b(rank|tr|im|Im|Re|span|diag|lcm|Var|Cov)\b/g, '\\operatorname{$1} ')

  // 9. Thin space before differentials dt, dx, dy, dz, du, dv
  s = s.replace(/(\)|\d|[a-zA-Z}])\s*\b(d[txyzuv])\b/g, '$1\\,$2')

  // 10. Unicode math symbols & Greek letters
  for (const [pattern, replacement] of UNICODE_LATEX_MAP) {
    s = s.replace(pattern, replacement)
  }

  return s.replace(/\s{2,}/g, ' ').trim()
}

/**
 * Determines whether a backtick-wrapped inline token is actually a math expression
 * (e.g. `R^3`, `W_1={(x,y,0)}`, `W_1 ∩ W_4={0}`, `(3/2,1,0)≠0`) rather than code.
 */
export function convertBacktickMath(inner: string): string | null {
  const trimmed = inner.trim()
  if (!trimmed || CODE_IN_BACKTICK_RE.test(trimmed)) return null

  if (
    trimmed.length > 2 &&
    ((trimmed.startsWith('$') && trimmed.endsWith('$')) ||
      (trimmed.startsWith('\\(') && trimmed.endsWith('\\)')))
  ) {
    return trimmed.startsWith('$')
      ? trimmed.slice(1, -1).trim()
      : trimmed.slice(2, -2).trim()
  }

  if (/\\[a-zA-Z]+/.test(trimmed)) {
    return trimmed
  }

  if (!VIET_CHAR_RE.test(trimmed) && BACKTICK_MATH_SIGNAL_RE.test(trimmed)) {
    return asciiMathToLatex(trimmed)
  }

  return null
}

function isWordBoundaryBefore(text: string, idx: number): boolean {
  if (idx <= 0) return true
  return !WORD_CHAR_RE.test(text[idx - 1])
}

function isValidEquationLhs(lhsText: string): boolean {
  const trimmed = lhsText.trim()
  if (!trimmed) return false
  // Reject common 2-letter prose words mistakenly followed by '='
  if (/^[a-z]{2}$/i.test(trimmed) && NON_MATH_SHORT_WORDS.has(trimmed.toLowerCase())) {
    return false
  }
  return true
}

function scanMathRhs(text: string, startIdx: number): number {
  let i = startIdx
  let lastValidEnd = startIdx

  while (i < text.length) {
    const ch = text[i]

    if (ch === ' ') {
      i++
      continue
    }

    if (ch === '\n' || ch === ';' || ch === ':' || ch === '?') {
      break
    }

    // Factorial '!' immediately after a math token (n!, k!, (n-k)!); stop on sentence exclamation
    if (ch === '!') {
      if (i > startIdx && /[A-Za-z0-9)]/.test(text[i - 1]) && text[i + 1] !== '=') {
        i++
        lastValidEnd = i
        continue
      }
      break
    }

    // Ellipsis '...' inside math expressions (e.g. i_1 + ... + i_k)
    if (text.startsWith('...', i)) {
      i += 3
      lastValidEnd = i
      continue
    }

    // Period: allow decimal digits (e.g. 3.14), stop on sentence end
    if (ch === '.') {
      if (i + 1 < text.length && /\d/.test(text[i + 1])) {
        i++
        continue
      }
      break
    }

    // Comma: allow short list of numbers/signs like "-3,1" or "0, 1"
    if (ch === ',') {
      const restAfterComma = text.slice(i + 1)
      const numAfterComma = /^\s*-?\d+(?:\.\d+)?/.exec(restAfterComma)
      if (numAfterComma) {
        const afterNum = restAfterComma[numAfterComma[0].length] ?? ''
        if (!afterNum || !WORD_CHAR_RE.test(afterNum)) {
          i++
          continue
        }
      }
      break
    }

    const rest = text.slice(i)
    const sqrtM = /^(?:sqrt|√)\s*\(/.exec(rest)
    if (sqrtM) {
      const openIdx = i + sqrtM[0].length - 1
      const closeIdx = findMatchingParen(text, openIdx)
      if (closeIdx !== -1) {
        i = closeIdx + 1
        lastValidEnd = i
        continue
      }
      break
    }

    if (ch === '(' || ch === '[') {
      const closeIdx = findMatchingParen(text, i)
      if (closeIdx !== -1) {
        const inside = text.slice(i + 1, closeIdx)
        if (VIET_CHAR_RE.test(inside)) break
        i = closeIdx + 1
        lastValidEnd = i
        continue
      }
      break
    }

    if (text.startsWith('||', i)) {
      const closeNorm = text.indexOf('||', i + 2)
      if (closeNorm !== -1 && closeNorm - i <= 42) {
        i = closeNorm + 2
        lastValidEnd = i
        continue
      }
      break
    }

    const innerM = INNER_PROD_AT_RE.exec(rest)
    if (innerM) {
      i += innerM[0].length
      lastValidEnd = i
      continue
    }

    const numM = /^\d+(?:\.\d+)?/.exec(rest)
    if (numM) {
      i += numM[0].length
      lastValidEnd = i
      continue
    }

    if (ch === '→' || ch === '⇒' || ch === '⇔') {
      break
    }

    if (
      /[+\-−*/^_∫∬∭∮∑∏√∞∂∇≠≤≥≈≡≅∼∝±∓×·⋅∘⊕⊗⊥∥∖=∈∉⊂⊆⊃⊇∪∩∅ℝℂℤℚℕλαβγδεζηθκμνξπρστφχψωΓΔΘΛΞΠΣΦΨΩ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᵀ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓᵢⱼₖₘₙ'′″°…]/.test(
        ch,
      )
    ) {
      if (ch === '/' && text.startsWith('/...', i)) break
      i++
      if (!/[+\-−*/^_=≠≤≥≈≡]/.test(ch)) {
        lastValidEnd = i
      }
      continue
    }

    if (ch === '{') {
      const closeIdx = findMatchingParen(text, i)
      if (closeIdx !== -1) {
        const inside = text.slice(i + 1, closeIdx)
        if (VIET_CHAR_RE.test(inside)) break
        i = closeIdx + 1
        lastValidEnd = i
        continue
      }
      break
    }

    if (VIET_CHAR_RE.test(ch)) break
    const wordM = /^[A-Za-z]+/.exec(rest)
    if (wordM) {
      const word = wordM[0]
      const nextCh = text[i + word.length] ?? ''
      if (nextCh && VIET_CHAR_RE.test(nextCh)) break
      const isShortProduct =
        word.length === 2 && !NON_MATH_SHORT_WORDS.has(word.toLowerCase())
      if (word.length === 1 || MATH_KEYWORDS.has(word) || isShortProduct) {
        i += word.length
        lastValidEnd = i
        continue
      }
      break
    }

    break
  }

  return lastValidEnd
}

/**
 * Scans a plain-text chunk (already outside explicit $...$ LaTeX and `code`)
 * and upgrades ASCII/Unicode-mix math expressions into structured KaTeX segments.
 */
export function splitPlainMathSegments(text: string): MathSegment[] {
  const segments: MathSegment[] = []
  let plainStart = 0
  let i = 0

  const flushPlain = (endIdx: number) => {
    if (endIdx > plainStart) {
      segments.push({ type: 'text', value: text.slice(plainStart, endIdx) })
    }
  }

  while (i < text.length) {
    const rest = text.slice(i)

    // 1. Never touch URLs
    const urlM = URL_AT_RE.exec(rest)
    if (urlM) {
      i += urlM[0].length
      continue
    }

    if (isWordBoundaryBefore(text, i)) {
      // 2. Matrix literal or matrix assignment: A=[[1,2],[3,4]] or A⁻¹=[[9,-7],[-3,5]]/24
      const matM = MATRIX_EXPR_AT_RE.exec(rest)
      if (matM) {
        flushPlain(i)
        segments.push({
          type: 'math',
          value: asciiMathToLatex(matM[0]),
          displayMode: false,
        })
        i += matM[0].length
        plainStart = i
        continue
      }

      // 3. Parenthesized base with exponent: (-1)^{i_1 + ... + i_k} M, (a+b)^n
      const parenPowM = PAREN_POWER_AT_RE.exec(rest)
      if (parenPowM) {
        const afterPow = scanMathRhs(text, i + parenPowM[0].length)
        const end = Math.max(i + parenPowM[0].length, afterPow)
        flushPlain(i)
        segments.push({
          type: 'math',
          value: asciiMathToLatex(text.slice(i, end)),
        })
        i = end
        plainStart = i
        continue
      }

      // 4. Equation or relation: LHS = RHS, det=24, Ax=b, λ≠-3,1, <u, v> = 2u_1 v_1 + 5u_2 v_2
      const eqM = EQUATION_LHS_AT_RE.exec(rest)
      if (eqM) {
        const lhsRaw = eqM[0].slice(0, eqM[0].lastIndexOf(eqM[1]))
        if (isValidEquationLhs(lhsRaw)) {
          const rhsStart = i + eqM[0].length
          const rhsEnd = scanMathRhs(text, rhsStart)
          if (rhsEnd > rhsStart) {
            const expr = text.slice(i, rhsEnd)
            flushPlain(i)
            segments.push({
              type: 'math',
              value: asciiMathToLatex(expr),
              displayMode: false,
            })
            i = rhsEnd
            plainStart = i
            continue
          }
        }
      }

      // 5. Standalone norm ||f|| or inner product <u, v>
      const normM = NORM_AT_RE.exec(rest)
      if (normM) {
        flushPlain(i)
        segments.push({ type: 'math', value: asciiMathToLatex(normM[0]) })
        i += normM[0].length
        plainStart = i
        continue
      }

      const innerM = INNER_PROD_AT_RE.exec(rest)
      if (innerM) {
        flushPlain(i)
        segments.push({ type: 'math', value: asciiMathToLatex(innerM[0]) })
        i += innerM[0].length
        plainStart = i
        continue
      }

      // 6. Standalone sqrt(...) or √(...)
      const sqrtM = /^(?:sqrt|√)\s*\(/.exec(rest)
      if (sqrtM) {
        const openIdx = i + sqrtM[0].length - 1
        const closeIdx = findMatchingParen(text, openIdx)
        if (closeIdx !== -1) {
          flushPlain(i)
          segments.push({
            type: 'math',
            value: asciiMathToLatex(text.slice(i, closeIdx + 1)),
          })
          i = closeIdx + 1
          plainStart = i
          continue
        }
      }

      // 7. Standalone integral/sum/prod expression: ∫_a^b f(t)dt
      const intM = INTEGRAL_SUM_AT_RE.exec(rest)
      if (intM) {
        const exprEnd = scanMathRhs(text, i + intM[0].length)
        const end = Math.max(i + intM[0].length, exprEnd)
        flushPlain(i)
        segments.push({
          type: 'math',
          value: asciiMathToLatex(text.slice(i, end)),
        })
        i = end
        plainStart = i
        continue
      }

      // 8. Function space like C[a,b] or L^2[a,b]
      const spaceM = FUNC_SPACE_AT_RE.exec(rest)
      if (spaceM) {
        flushPlain(i)
        segments.push({ type: 'math', value: asciiMathToLatex(spaceM[0]) })
        i += spaceM[0].length
        plainStart = i
        continue
      }

      // 9. Blackboard bold: ℝ^2, ℝ, ℂ^n, ℤ, ℚ, ℕ
      const bbM = BLACKBOARD_AT_RE.exec(rest)
      if (bbM) {
        flushPlain(i)
        segments.push({ type: 'math', value: asciiMathToLatex(bbM[0]) })
        i += bbM[0].length
        plainStart = i
        continue
      }

      // 10. Standalone variable with subscript/superscript: A⁻¹, x₁, u_1, R^3
      const subSupM = SUBSUP_VAR_AT_RE.exec(rest)
      if (subSupM) {
        const endIdx = i + subSupM[0].length
        if (endIdx >= text.length || !WORD_CHAR_RE.test(text[endIdx])) {
          flushPlain(i)
          segments.push({ type: 'math', value: asciiMathToLatex(subSupM[0]) })
          i = endIdx
          plainStart = i
          continue
        }
      }

      // 11. Number with exponent: 2^n, 10⁻³
      const numPowM = NUM_POWER_AT_RE.exec(rest)
      if (numPowM) {
        const endIdx = i + numPowM[0].length
        if (endIdx >= text.length || !WORD_CHAR_RE.test(text[endIdx])) {
          flushPlain(i)
          segments.push({ type: 'math', value: asciiMathToLatex(numPowM[0]) })
          i = endIdx
          plainStart = i
          continue
        }
      }

      // 12. Standalone Greek symbol: λ, α, β, ...
      const greekM = GREEK_AT_RE.exec(rest)
      if (greekM) {
        flushPlain(i)
        segments.push({ type: 'math', value: asciiMathToLatex(greekM[0]) })
        i += greekM[0].length
        plainStart = i
        continue
      }
    }

    i++
  }

  flushPlain(text.length)
  return segments
}

export function renderKatexHtml(rawExpr: string, displayMode: boolean): string {
  const repaired = restoreStrippedLatexCommands(
    rawExpr
      .trim()
      .replace(
        /\n(eg|eq|ot(?:in)?|u|abla|i|leq|geq|subseteq|parallel)\b/g,
        '\\n$1',
      ),
  )
    // Prefix empty group when expression starts with ', ^, or _ (e.g. "$' / \neg$") so KaTeX renders cleanly.
    .replace(/^(['^_])/, '{}$1')

  return katex.renderToString(repaired, {
    displayMode,
    throwOnError: false,
    errorColor: '#b45309',
    trust: false,
    strict: 'ignore',
    macros: KATEX_MACROS,
  })
}
