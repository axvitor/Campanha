import { calcularLimite, diferencaDias, maiorData, proximoDiaUtil, somarDias, type Calendario } from './datas'
import type { Acao, Campanha, ISODate, TipoAcao } from './tipos'

/** O fluxo fixo de toda campanha. Prazos em dias úteis. */
export const ETAPAS = [
  { nome: 'Criação de copies', prazo: 5, responsavel: 'Bel', botao: 'Feito' },
  { nome: 'Criação de criativos', prazo: 10, responsavel: 'Ju', botao: 'Feito' },
  { nome: 'Aprovação', prazo: 3, responsavel: 'Você', botao: 'Aprovado' },
  { nome: 'Publicação', prazo: 5, responsavel: 'Bel', botao: 'Publicado' },
] as const

export const APROVACAO = 2
export const CRIATIVOS = 1
export const CONCLUIDA = ETAPAS.length

function iniciar(c: Campanha, etapa: number, data: ISODate, cal: Calendario): Campanha {
  if (etapa >= CONCLUIDA) return { ...c, etapa }
  const inicio = proximoDiaUtil(data, cal)
  return { ...c, etapa, etapaInicio: inicio, etapaLimite: calcularLimite(inicio, ETAPAS[etapa].prazo, cal) }
}

export function criarCampanha(
  d: { nome: string; descricao: string; inicio: ISODate },
  cal: Calendario,
  agora = new Date().toISOString(),
): Campanha {
  const base: Campanha = {
    id: crypto.randomUUID(),
    nome: d.nome.trim(),
    descricao: d.descricao.trim(),
    inicio: d.inicio,
    etapa: 0,
    etapaInicio: d.inicio,
    etapaLimite: d.inicio,
    acoes: [],
    criadaEm: agora,
  }
  return iniciar(base, 0, d.inicio, cal)
}

function registrar(c: Campanha, tipo: TipoAcao, hoje: ISODate): Acao {
  return { em: new Date().toISOString(), data: hoje, etapa: c.etapa, tipo, antes: { etapa: c.etapa, etapaInicio: c.etapaInicio, etapaLimite: c.etapaLimite } }
}

/**
 * Botão "Feito" / "Aprovado" / "Publicado": conclui a etapa atual.
 * A próxima começa no dia útil seguinte e o prazo conta a partir daí.
 */
export function avancar(c: Campanha, hoje: ISODate, cal: Calendario): Campanha {
  if (c.etapa >= CONCLUIDA) return c
  const acao = registrar(c, c.etapa === APROVACAO ? 'aprovado' : 'feito', hoje)
  return { ...iniciar(c, c.etapa + 1, somarDias(hoje, 1), cal), acoes: [...c.acoes, acao] }
}

/** Botão "Reprovado": volta para a criação de criativos, com o prazo cheio de novo. */
export function reprovar(c: Campanha, hoje: ISODate, cal: Calendario): Campanha {
  if (c.etapa !== APROVACAO) return c
  const acao = registrar(c, 'reprovado', hoje)
  return { ...iniciar(c, CRIATIVOS, somarDias(hoje, 1), cal), acoes: [...c.acoes, acao] }
}

/** Desfaz o último clique (caso tenha sido por engano). */
export function desfazer(c: Campanha): Campanha {
  const ultima = c.acoes[c.acoes.length - 1]
  if (!ultima) return c
  return { ...c, ...ultima.antes, acoes: c.acoes.slice(0, -1) }
}

export interface DatasEtapa {
  inicio: ISODate
  limite: ISODate
  /** Data em que foi concluída (última vez). */
  feitaEm: ISODate | null
  estado: 'feita' | 'atual' | 'futura'
}

export interface Situacao {
  concluida: boolean
  /** A etapa atual ainda não começou (início no futuro). */
  aguardando: boolean
  atrasada: boolean
  diasAtraso: number
  etapas: DatasEtapa[]
  conclusaoPrevista: ISODate
}

export function situacao(c: Campanha, hoje: ISODate, cal: Calendario): Situacao {
  const concluida = c.etapa >= CONCLUIDA
  const etapas: DatasEtapa[] = []
  let fim: ISODate | null = null
  ETAPAS.forEach((e, i) => {
    const feitas = c.acoes.filter((a) => a.etapa === i && a.tipo !== 'reprovado')
    const ultimaFeita = feitas[feitas.length - 1]
    if (i < c.etapa && ultimaFeita) {
      etapas.push({ inicio: ultimaFeita.antes.etapaInicio, limite: ultimaFeita.antes.etapaLimite, feitaEm: ultimaFeita.data, estado: 'feita' })
      fim = ultimaFeita.data
    } else if (i === c.etapa) {
      etapas.push({ inicio: c.etapaInicio, limite: c.etapaLimite, feitaEm: null, estado: 'atual' })
      fim = maiorData(c.etapaLimite, hoje)
    } else {
      // Previsão: começa depois do fim (real ou previsto) da anterior.
      const inicio = proximoDiaUtil(fim ? somarDias(fim, 1) : c.inicio, cal)
      const limite = calcularLimite(inicio, e.prazo, cal)
      etapas.push({ inicio, limite, feitaEm: null, estado: 'futura' })
      fim = limite
    }
  })
  const diasAtraso = !concluida && c.etapaLimite < hoje ? diferencaDias(c.etapaLimite, hoje) : 0
  return {
    concluida,
    aguardando: !concluida && c.etapaInicio > hoje,
    atrasada: diasAtraso > 0,
    diasAtraso,
    etapas,
    conclusaoPrevista: concluida ? (c.acoes[c.acoes.length - 1]?.data ?? c.etapaLimite) : etapas[etapas.length - 1].limite,
  }
}

export const nomesAcao: Record<TipoAcao, string> = {
  feito: 'Feito',
  aprovado: 'Aprovado',
  reprovado: 'Reprovado',
}
