import type { ISODate } from './tipos'

// Todas as contas são feitas em UTC para não sofrer com horário de verão.

export function paraData(iso: ISODate): Date {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}

export function paraISO(data: Date): ISODate {
  return data.toISOString().slice(0, 10)
}

/** Hoje no fuso de São Paulo. */
export function hojeISO(): ISODate {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export function somarDias(iso: ISODate, dias: number): ISODate {
  const d = paraData(iso)
  d.setUTCDate(d.getUTCDate() + dias)
  return paraISO(d)
}

/** Diferença em dias corridos: b - a. */
export function diferencaDias(a: ISODate, b: ISODate): number {
  return Math.round((paraData(b).getTime() - paraData(a).getTime()) / 86_400_000)
}

export function diaDaSemana(iso: ISODate): number {
  return paraData(iso).getUTCDay()
}

export function maiorData(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b
}

/** Soma meses mantendo o dia; se o mês não tiver esse dia, usa o último dia do mês. */
export function somarMeses(iso: ISODate, meses: number): ISODate {
  const [a, m, d] = iso.split('-').map(Number)
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1))
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate()
  alvo.setUTCDate(Math.min(d, ultimo))
  return paraISO(alvo)
}

// ---------- Feriados ----------

export interface Feriado {
  chave: string
  data: ISODate
  nome: string
  /** Ponto facultativo (pode ser desligado nos ajustes). */
  facultativo?: boolean
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function pascoa(ano: number): ISODate {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

export function feriadosNacionais(ano: number): Feriado[] {
  const fixo = (mmdd: string, chave: string, nome: string): Feriado => ({ chave, data: `${ano}-${mmdd}`, nome })
  const p = pascoa(ano)
  return [
    fixo('01-01', 'confraternizacao', 'Confraternização Universal'),
    { chave: 'carnaval-seg', data: somarDias(p, -48), nome: 'Carnaval (segunda)', facultativo: true },
    { chave: 'carnaval-ter', data: somarDias(p, -47), nome: 'Carnaval (terça)', facultativo: true },
    { chave: 'sexta-santa', data: somarDias(p, -2), nome: 'Sexta-feira Santa' },
    fixo('04-21', 'tiradentes', 'Tiradentes'),
    fixo('05-01', 'trabalho', 'Dia do Trabalho'),
    { chave: 'corpus-christi', data: somarDias(p, 60), nome: 'Corpus Christi', facultativo: true },
    fixo('09-07', 'independencia', 'Independência do Brasil'),
    fixo('10-12', 'aparecida', 'Nossa Senhora Aparecida'),
    fixo('11-02', 'finados', 'Finados'),
    fixo('11-15', 'republica', 'Proclamação da República'),
    fixo('11-20', 'consciencia-negra', 'Dia da Consciência Negra'),
    fixo('12-25', 'natal', 'Natal'),
  ].sort((a, b) => a.data.localeCompare(b.data))
}

export interface Calendario {
  feriado(iso: ISODate): string | undefined
  ehDiaUtil(iso: ISODate): boolean
}

export function criarCalendario(config: { feriadosDesativados: string[]; feriadosExtras: { data: ISODate; nome: string }[] } = { feriadosDesativados: [], feriadosExtras: [] }): Calendario {
  const porAno = new Map<number, Map<ISODate, string>>()
  const desligados = new Set(config.feriadosDesativados)
  const doAno = (ano: number) => {
    let mapa = porAno.get(ano)
    if (!mapa) {
      mapa = new Map()
      for (const f of feriadosNacionais(ano)) if (!desligados.has(f.chave)) mapa.set(f.data, f.nome)
      for (const f of config.feriadosExtras) if (f.data.startsWith(`${ano}-`)) mapa.set(f.data, f.nome)
      porAno.set(ano, mapa)
    }
    return mapa
  }
  const feriado = (iso: ISODate) => doAno(Number(iso.slice(0, 4))).get(iso)
  return {
    feriado,
    ehDiaUtil(iso) {
      const dia = diaDaSemana(iso)
      return dia !== 0 && dia !== 6 && !feriado(iso)
    },
  }
}

/** O próprio dia, se for útil; senão o próximo dia útil. */
export function proximoDiaUtil(iso: ISODate, cal: Calendario): ISODate {
  let d = iso
  while (!cal.ehDiaUtil(d)) d = somarDias(d, 1)
  return d
}

export function diaUtilAnterior(iso: ISODate, cal: Calendario): ISODate {
  let d = iso
  while (!cal.ehDiaUtil(d)) d = somarDias(d, -1)
  return d
}

/**
 * Data limite de uma etapa. O dia de início conta como o 1º dia.
 * Ex.: começa segunda, 5 dias úteis → vence sexta.
 */
export function calcularLimite(inicio: ISODate, prazo: number, cal: Calendario): ISODate {
  const n = Math.max(1, Math.round(prazo))
  let d = proximoDiaUtil(inicio, cal)
  for (let contados = 1; contados < n; contados++) d = proximoDiaUtil(somarDias(d, 1), cal)
  return d
}

// ---------- Formatação ----------

const fmtCurta = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
const fmtLonga = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** "qui., 10 de dez." → "qui, 10 dez" */
export function formatarData(iso: ISODate): string {
  return fmtCurta.format(paraData(iso)).replace(/\./g, '').replace(' de ', ' ')
}

export function formatarDataLonga(iso: ISODate): string {
  return fmtLonga.format(paraData(iso))
}

export function formatarRelativo(iso: ISODate, hoje: ISODate): string {
  const d = diferencaDias(hoje, iso)
  if (d === 0) return 'hoje'
  if (d === 1) return 'amanhã'
  if (d === -1) return 'ontem'
  if (d > 0) return `em ${d} dias`
  return `há ${-d} dias`
}
