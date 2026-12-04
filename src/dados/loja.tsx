import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { criarCalendario, hojeISO, type Calendario } from '../dominio/datas'
import type { Campanha } from '../dominio/tipos'
import { aplicarNaLista, type Armazem, type Mudanca } from './armazem'

interface Loja {
  campanhas: Campanha[]
  hoje: string
  cal: Calendario
  origem: Armazem['nome']
  erro: string | null
  /** Falso para quem só está olhando o site público. */
  podeEditar: boolean
  salvar(c: Campanha): void
  remover(id: string): void
}

const Contexto = createContext<Loja | null>(null)
const cal = criarCalendario()

export function useLoja(): Loja {
  const l = useContext(Contexto)
  if (!l) throw new Error('useLoja fora do LojaProvider')
  return l
}

export function LojaProvider({ armazem, podeEditar = true, children }: { armazem: Armazem; podeEditar?: boolean; children: ReactNode }) {
  const [campanhas, setCampanhas] = useState<Campanha[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [hoje, setHoje] = useState(hojeISO)

  // Atualiza "hoje" se o dia virar com o app aberto.
  useEffect(() => {
    const t = setInterval(() => setHoje(hojeISO()), 60_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    armazem
      .carregar()
      .then(setCampanhas)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Erro ao carregar.'))
    return armazem.ouvir((m) => setCampanhas((l) => (l ? aplicarNaLista(l, m) : l)))
  }, [armazem])

  const enviar = useCallback(
    (m: Mudanca) => {
      setCampanhas((l) => (l ? aplicarNaLista(l, m) : l))
      armazem.aplicar(m).catch(() => setErro('Não foi possível salvar. Verifique a internet e tente de novo.'))
    },
    [armazem],
  )

  const loja = useMemo<Loja | null>(
    () =>
      campanhas && {
        campanhas,
        hoje,
        cal,
        origem: armazem.nome,
        erro,
        podeEditar,
        salvar: (campanha) => enviar({ tipo: 'salvar', campanha }),
        remover: (id) => enviar({ tipo: 'remover', id }),
      },
    [campanhas, hoje, armazem.nome, erro, podeEditar, enviar],
  )

  if (erro && !campanhas) return <div className="tela-cheia">{erro}</div>
  if (!loja) return <div className="tela-cheia">Carregando…</div>
  return <Contexto.Provider value={loja}>{children}</Contexto.Provider>
}
