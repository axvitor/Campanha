// Componentes do design system Feito por Melanie (equivalentes aos de
// app/FeitoPorMelanie/DesignSystem/Componentes.swift). Telas usam só estes componentes e os tokens de index.css.
import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { ALTURA_ONDA, caminhoOndulado } from './ondulado'

/** primario/coral: fundo coral, texto branco · suave: coral clarinho · texto: sem fundo · destrutivo: cogumelo clarinho */
type Estilo = 'primario' | 'suave' | 'texto' | 'destrutivo'
type Tamanho = 'l' | 'm' | 's'

export function Botao({
  estilo = 'suave',
  tamanho = 'm',
  icone,
  children,
  className = '',
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { estilo?: Estilo; tamanho?: Tamanho; icone?: ReactNode }) {
  return (
    <button type="button" className={`botao ${estilo} t-${tamanho} ${children ? '' : 'circular'} ${className}`} {...resto}>
      {icone}
      {children}
    </button>
  )
}

/** Cartão branco com a borda ondulada do app. */
export function Cartao({ children, className = '', alerta }: { children: ReactNode; className?: string; alerta?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tam, setTam] = useState<[number, number]>([0, 0])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => setTam([el.offsetWidth, el.offsetHeight])
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return (
    <div ref={ref} className={`cartao ${alerta ? 'alerta' : ''} ${className}`} style={{ padding: ALTURA_ONDA }}>
      <svg className="cartao-forma" width={tam[0]} height={tam[1]} aria-hidden>
        <path d={caminhoOndulado(tam[0], tam[1])} />
      </svg>
      <div className="cartao-conteudo">{children}</div>
    </div>
  )
}

export type TipoEtiqueta = 'atrasada' | 'prazo' | 'espera' | 'concluida'

/** Etiqueta: bolinha + texto sobre fundo claro (Etiqueta do app). */
export function Etiqueta({ tipo, children }: { tipo: TipoEtiqueta; children: ReactNode }) {
  return (
    <span className={`etiqueta ${tipo}`}>
      <i aria-hidden />
      {children}
    </span>
  )
}

export function Segmento<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
}: {
  opcoes: { valor: T; rotulo: ReactNode }[]
  valor: T
  aoMudar: (v: T) => void
  rotulo: string
}) {
  return (
    <div className="segmento" role="tablist" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" role="tab" aria-selected={o.valor === valor} onClick={() => aoMudar(o.valor)}>
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

export function SecaoTitulo({ children }: { children: ReactNode }) {
  return <h4 className="secao-titulo">{children}</h4>
}

export function Sobrelinha({ children }: { children: ReactNode }) {
  return <small className="sobrelinha">{children}</small>
}

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: ReactNode; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      {children}
      {dica && <small>{dica}</small>}
    </label>
  )
}

/** Aviso (toast) do app: fundo folha clarinho, texto verde, ação opcional. */
export function Aviso({ texto, acao, aoAgir, aoFechar }: { texto: string; acao?: string; aoAgir?: () => void; aoFechar: () => void }) {
  useEffect(() => {
    const t = setTimeout(aoFechar, 5000)
    return () => clearTimeout(t)
  }, [texto, aoFechar])
  return (
    <div className="aviso-toast" role="status">
      <span>{texto}</span>
      {acao && (
        <button
          type="button"
          onClick={() => {
            aoAgir?.()
            aoFechar()
          }}
        >
          {acao}
        </button>
      )}
    </div>
  )
}

export function Janela({
  titulo,
  aoFechar,
  children,
  rodape,
}: {
  titulo: ReactNode
  aoFechar: () => void
  children: ReactNode
  rodape?: ReactNode
}) {
  const ref = useRef(aoFechar)
  ref.current = aoFechar
  useEffect(() => {
    const fn = (e: KeyboardEvent) => e.key === 'Escape' && ref.current()
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])
  return (
    <div className="fundo-escuro" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="janela" role="dialog" aria-modal="true">
        <div className="topo-janela">
          <h2>{titulo}</h2>
          <Botao estilo="texto" icone={<X size={20} />} aria-label="Fechar" onClick={aoFechar} />
        </div>
        <div className="corpo-janela">{children}</div>
        {rodape && <div className="base-janela">{rodape}</div>}
      </div>
    </div>
  )
}
