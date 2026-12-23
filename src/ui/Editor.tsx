import { useMemo, useRef } from 'react'

const TOKENS = /(\/\/[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(const|let|for|of|if|else|await|async|function|return|while|true|false|new|throw|try|catch)\b|\b(0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b|\b(car|print|sleep)\b/g
const KINDS = ['comment', 'string', 'keyword', 'number', 'builtin']

function highlight(code: string) {
  const out: React.ReactNode[] = []
  let at = 0
  for (const match of code.matchAll(TOKENS)) {
    if (match.index > at) out.push(code.slice(at, match.index))
    const kind = KINDS[match.slice(1).findIndex((g) => g !== undefined)]
    out.push(<span key={match.index} className={`t-${kind}`}>{match[0]}</span>)
    at = match.index + match[0].length
  }
  out.push(code.slice(at), '\n')
  return out
}

interface Props { value: string; errorLine?: number; onChange(value: string): void; onRun(): void }

/** Editor leve: um textarea transparente por cima do código colorido. */
export function Editor({ value, errorLine, onChange, onRun }: Props) {
  const area = useRef<HTMLTextAreaElement>(null)
  const colored = useMemo(() => highlight(value), [value])
  const count = value.split('\n').length

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      onRun()
    }
    // Esc e depois Tab sai do editor, para quem navega só com o teclado.
    if (e.key === 'Escape') area.current?.setAttribute('data-leave', '')
    else if (e.key === 'Tab' && !e.shiftKey && !area.current?.hasAttribute('data-leave')) {
      e.preventDefault()
      const el = e.currentTarget
      el.setRangeText('  ', el.selectionStart, el.selectionEnd, 'end')
      onChange(el.value)
    } else if (e.key !== 'Shift') area.current?.removeAttribute('data-leave')
  }

  return (
    <div className="editor">
      <div className="editor-inner">
        <ol aria-hidden="true">{Array.from({ length: count }, (_, i) => <li key={i} className={errorLine === i + 1 ? 'error' : ''}>{i + 1}</li>)}</ol>
        <div className="code">
          <pre aria-hidden="true">{colored}</pre>
          <textarea
            ref={area}
            aria-label="Código. Aperte Esc e Tab para sair do editor."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </div>
      </div>
    </div>
  )
}
