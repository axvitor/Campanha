import { describe, expect, it } from 'vitest'
import { calcularLimite, criarCalendario, feriadosNacionais } from './datas'
import { avancar, criarCampanha, desfazer, reprovar, situacao } from './campanhas'

const cal = criarCalendario()

describe('dias úteis', () => {
  it('conta o dia de início: segunda + 5 dias úteis = sexta', () => {
    expect(calcularLimite('2026-12-07', 5, cal)).toBe('2026-12-11')
  })
  it('pula fim de semana e feriado (Natal 25/12)', () => {
    expect(calcularLimite('2026-12-21', 5, cal)).toBe('2026-12-28')
  })
  it('início no sábado vai para segunda', () => {
    expect(calcularLimite('2026-12-05', 1, cal)).toBe('2026-12-07')
  })
  it('Sexta-feira Santa 2027 = 26/03', () => {
    expect(feriadosNacionais(2027).find((f) => f.chave === 'sexta-santa')!.data).toBe('2027-03-26')
  })
})

describe('fluxo da campanha', () => {
  const c = criarCampanha({ nome: 'Natal', descricao: '', inicio: '2026-12-07' }, cal)

  it('começa nas copies com 5 dias úteis', () => {
    expect([c.etapa, c.etapaInicio, c.etapaLimite]).toEqual([0, '2026-12-07', '2026-12-11'])
  })

  it('etapas futuras têm previsão e não contam como atraso', () => {
    const s = situacao(c, '2026-12-08', cal)
    expect(s.atrasada).toBe(false)
    expect(s.etapas[1]).toMatchObject({ inicio: '2026-12-14', limite: '2026-12-28', estado: 'futura' })
  })

  it('fica atrasada depois do prazo da etapa atual', () => {
    expect(situacao(c, '2026-12-14', cal)).toMatchObject({ atrasada: true, diasAtraso: 3 })
  })

  it('Feito inicia a próxima etapa no dia útil seguinte', () => {
    const d = avancar(c, '2026-12-09', cal)
    expect([d.etapa, d.etapaInicio, d.etapaLimite]).toEqual([1, '2026-12-10', '2026-12-23'])
    expect(d.acoes[0]).toMatchObject({ tipo: 'feito', etapa: 0, data: '2026-12-09' })
  })

  it('Reprovado volta para criativos com 10 dias úteis', () => {
    let d = avancar(c, '2026-12-09', cal)
    d = avancar(d, '2026-12-18', cal)
    expect(d.etapa).toBe(2)
    d = reprovar(d, '2026-12-22', cal)
    expect([d.etapa, d.etapaInicio, d.etapaLimite]).toEqual([1, '2026-12-23', '2027-01-07'])
    expect(d.acoes.map((a) => a.tipo)).toEqual(['feito', 'feito', 'reprovado'])
  })

  it('Aprovado e Publicado concluem', () => {
    let d = c
    for (const dia of ['2026-12-09', '2026-12-18', '2026-12-21', '2026-12-28']) d = avancar(d, dia, cal)
    const s = situacao(d, '2027-02-01', cal)
    expect(s.concluida).toBe(true)
    expect(s.atrasada).toBe(false)
    expect(d.acoes.map((a) => a.tipo)).toEqual(['feito', 'feito', 'aprovado', 'feito'])
    expect(s.etapas.map((e) => e.feitaEm)).toEqual(['2026-12-09', '2026-12-18', '2026-12-21', '2026-12-28'])
  })

  it('desfazer volta exatamente ao estado anterior', () => {
    const d = avancar(c, '2026-12-09', cal)
    expect(desfazer(d)).toEqual(c)
  })
})
