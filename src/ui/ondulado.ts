// Borda ondulada dos cartões ("borda rendada"), igual a FormaOndulada do app iOS
// (app/FeitoPorMelanie/DesignSystem/Componentes.swift).

export const ALTURA_ONDA = 5.5
const PASSO = 22

type Vetor = [number, number]

export function caminhoOndulado(largura: number, altura: number, raio = 16): string {
  const h = ALTURA_ONDA
  const x0 = h, y0 = h, x1 = largura - h, y1 = altura - h
  const w = x1 - x0, hh = y1 - y0
  if (w <= 0 || hh <= 0) return ''
  const rr = Math.min(Math.max(raio - h, 2), Math.min(w, hh) / 2)
  const retoX = w - 2 * rr, retoY = hh - 2 * rr
  const arco = (Math.PI / 2) * rr
  const total = 2 * retoX + 2 * retoY + 4 * arco
  const n = Math.max(8, Math.round(total / PASSO))

  const arcoEm = (cx: number, cy: number, a0: number) => (t: number): [Vetor, Vetor] => {
    const a = a0 + t / rr
    return [[cx + Math.cos(a) * rr, cy + Math.sin(a) * rr], [Math.cos(a), Math.sin(a)]]
  }
  const trechos: [number, (t: number) => [Vetor, Vetor]][] = [
    [retoX, (t) => [[x0 + rr + t, y0], [0, -1]]],
    [arco, arcoEm(x1 - rr, y0 + rr, -Math.PI / 2)],
    [retoY, (t) => [[x1, y0 + rr + t], [1, 0]]],
    [arco, arcoEm(x1 - rr, y1 - rr, 0)],
    [retoX, (t) => [[x1 - rr - t, y1], [0, 1]]],
    [arco, arcoEm(x0 + rr, y1 - rr, Math.PI / 2)],
    [retoY, (t) => [[x0, y1 - rr - t], [-1, 0]]],
    [arco, arcoEm(x0 + rr, y0 + rr, Math.PI)],
  ]
  const ponto = (s0: number): [Vetor, Vetor] => {
    let s = s0 % total
    for (const [comp, f] of trechos) {
      if (s <= comp) return f(s)
      s -= comp
    }
    return trechos[0][1](0)
  }

  const passo = total / n
  const k = h * 1.33 * 1.5
  let [ant, nAnt] = ponto(0)
  const f = (v: number) => v.toFixed(2)
  let d = `M${f(ant[0])} ${f(ant[1])}`
  for (let i = 1; i <= n; i++) {
    const [atual, nAtual] = ponto(i * passo)
    const meio = ponto((i - 0.5) * passo)[1]
    const c1: Vetor = [ant[0] + ((nAnt[0] + meio[0]) / 2) * k, ant[1] + ((nAnt[1] + meio[1]) / 2) * k]
    const c2: Vetor = [atual[0] + ((nAtual[0] + meio[0]) / 2) * k, atual[1] + ((nAtual[1] + meio[1]) / 2) * k]
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(atual[0])} ${f(atual[1])}`
    ant = atual
    nAnt = nAtual
  }
  return d + 'Z'
}
