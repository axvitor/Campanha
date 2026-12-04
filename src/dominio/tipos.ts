/** Data sem horário, no formato AAAA-MM-DD (fuso de São Paulo). */
export type ISODate = string

export type TipoAcao = 'feito' | 'aprovado' | 'reprovado'

/** Um clique num botão da campanha, com o estado de antes (para poder desfazer). */
export interface Acao {
  em: string
  data: ISODate
  etapa: number
  tipo: TipoAcao
  antes: { etapa: number; etapaInicio: ISODate; etapaLimite: ISODate }
}

export interface Campanha {
  id: string
  nome: string
  descricao: string
  inicio: ISODate
  /** Índice da etapa atual (0 a 3). 4 = concluída. */
  etapa: number
  etapaInicio: ISODate
  etapaLimite: ISODate
  acoes: Acao[]
  criadaEm: string
}
