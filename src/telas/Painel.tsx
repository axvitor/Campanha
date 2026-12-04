import { useCallback, useMemo, useState } from 'react'
import { Check, ChevronDown, Plus, Trash2, Undo2, X } from 'lucide-react'
import { useLoja } from '../dados/loja'
import { APROVACAO, ETAPAS, avancar, desfazer, nomesAcao, reprovar, situacao, type Situacao } from '../dominio/campanhas'
import { formatarData, formatarRelativo } from '../dominio/datas'
import type { Campanha } from '../dominio/tipos'
import { Aviso, Botao, Cartao, Etiqueta, SecaoTitulo, Segmento } from '../ui/componentes'
import { CriarCampanha } from './CriarCampanha'

type Aba = 'ativas' | 'atrasadas' | 'historico'
interface AvisoEstado {
  texto: string
  antes?: Campanha
}

const fmtDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const dataCurta = (iso: string) => fmtDia.format(new Date(`${iso}T12:00:00Z`))

export function Painel() {
  const { campanhas, hoje, cal, salvar, podeEditar } = useLoja()
  const [aba, setAba] = useState<Aba>('ativas')
  const [criando, setCriando] = useState(false)
  const [aviso, setAviso] = useState<AvisoEstado | null>(null)
  const fecharAviso = useCallback(() => setAviso(null), [])

  const itens = useMemo(() => campanhas.map((c) => ({ c, s: situacao(c, hoje, cal) })), [campanhas, hoje, cal])
  const ativas = itens.filter((i) => !i.s.concluida).sort((a, b) => a.c.etapaLimite.localeCompare(b.c.etapaLimite))
  const atrasadas = ativas.filter((i) => i.s.atrasada)
  const historico = itens.filter((i) => i.s.concluida).sort((a, b) => b.s.conclusaoPrevista.localeCompare(a.s.conclusaoPrevista))
  const lista = aba === 'ativas' ? ativas : aba === 'atrasadas' ? atrasadas : historico

  const rotulo = (texto: string, n: number, alerta = false) => (
    <>
      {texto} <span className={`contagem ${alerta && n ? 'alerta' : ''}`}>{n}</span>
    </>
  )

  return (
    <>
      <header className="cabecalho">
        <h1>Campanhas</h1>
        {podeEditar && (
        <Botao estilo="primario" icone={<Plus size={18} strokeWidth={2.75} />} onClick={() => setCriando(true)}>
          Criar campanha
        </Botao>
        )}
      </header>

      <Segmento
        rotulo="Mostrar"
        valor={aba}
        aoMudar={setAba}
        opcoes={[
          { valor: 'ativas', rotulo: rotulo('Ativas', ativas.length) },
          { valor: 'atrasadas', rotulo: rotulo('Atrasadas', atrasadas.length, true) },
          { valor: 'historico', rotulo: rotulo('Histórico', historico.length) },
        ]}
      />

      {lista.length === 0 ? (
        <div className="vazio">
          <strong>
            {aba === 'ativas' && (campanhas.length === 0 ? 'Nenhuma campanha ainda' : 'Nada em andamento')}
            {aba === 'atrasadas' && 'Tudo em dia'}
            {aba === 'historico' && 'Nenhuma campanha concluída'}
          </strong>
          <p>
            {aba === 'ativas' && (podeEditar ? 'Crie uma campanha para acompanhar as etapas e os prazos.' : 'As campanhas em andamento aparecem aqui.')}
            {aba === 'atrasadas' && 'Nenhuma etapa passou do prazo.'}
            {aba === 'historico' && 'As campanhas publicadas aparecem aqui.'}
          </p>
          {aba === 'ativas' && campanhas.length === 0 && podeEditar && (
            <Botao estilo="primario" icone={<Plus size={18} strokeWidth={2.75} />} onClick={() => setCriando(true)}>
              Criar campanha
            </Botao>
          )}
        </div>
      ) : (
        <div className="lista">
          {lista.map(({ c, s }) => (
            <CartaoCampanha
              key={c.id}
              c={c}
              s={s}
              aoAgir={(nova, texto) => {
                salvar(nova)
                setAviso({ texto, antes: c })
              }}
            />
          ))}
        </div>
      )}

      {criando && (
        <CriarCampanha
          aoFechar={() => setCriando(false)}
          aoCriar={(nome) => {
            setAba('ativas')
            setAviso({ texto: `"${nome}" criada` })
          }}
        />
      )}
      {aviso && (
        <Aviso
          texto={aviso.texto}
          acao={aviso.antes ? 'Desfazer' : undefined}
          aoAgir={() => aviso.antes && salvar(aviso.antes)}
          aoFechar={fecharAviso}
        />
      )}
    </>
  )
}

function CartaoCampanha({ c, s, aoAgir }: { c: Campanha; s: Situacao; aoAgir: (nova: Campanha, texto: string) => void }) {
  const { hoje, cal, salvar, remover, podeEditar } = useLoja()
  const [aberto, setAberto] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const etapa = ETAPAS[c.etapa]

  return (
    <Cartao alerta={s.atrasada}>
      <div className="campanha">
        <div className="campanha-topo">
          <div className="campanha-info">
            <h3>{c.nome}</h3>
            {etapa ? (
              <p>
                Etapa {c.etapa + 1} de {ETAPAS.length} · <strong>{etapa.nome}</strong> · {etapa.responsavel}
              </p>
            ) : (
              <p>Publicada em {formatarData(s.conclusaoPrevista)}</p>
            )}
          </div>
          <div className="campanha-prazo">
            {s.concluida ? (
              <Etiqueta tipo="concluida">Concluída</Etiqueta>
            ) : s.atrasada ? (
              <Etiqueta tipo="atrasada">
                Atrasada {s.diasAtraso} {s.diasAtraso === 1 ? 'dia' : 'dias'}
              </Etiqueta>
            ) : s.aguardando ? (
              <Etiqueta tipo="espera">Começa {formatarData(c.etapaInicio)}</Etiqueta>
            ) : (
              <Etiqueta tipo="prazo">No prazo</Etiqueta>
            )}
            {!s.concluida && (
              <span className={s.atrasada ? 'vencido' : ''}>
                Prazo {formatarData(c.etapaLimite)} · {formatarRelativo(c.etapaLimite, hoje)}
              </span>
            )}
          </div>
        </div>

        <ol className="progresso" aria-label="Etapas">
          {ETAPAS.map((e, i) => (
            <li key={e.nome} className={s.etapas[i].estado + (i === c.etapa && s.atrasada ? ' atrasada' : '')}>
              <span>{e.nome}</span>
            </li>
          ))}
        </ol>

        <div className="campanha-acoes">
          {!podeEditar ? null : c.etapa === APROVACAO ? (
            <>
              <Botao estilo="primario" icone={<Check size={17} strokeWidth={3} />} onClick={() => aoAgir(avancar(c, hoje, cal), 'Campanha aprovada')}>
                Aprovado
              </Botao>
              <Botao estilo="destrutivo" icone={<X size={17} strokeWidth={2.5} />} onClick={() => aoAgir(reprovar(c, hoje, cal), 'Reprovada: voltou para os criativos')}>
                Reprovado
              </Botao>
            </>
          ) : (
            etapa && (
              <Botao estilo="primario" icone={<Check size={17} strokeWidth={3} />} onClick={() => aoAgir(avancar(c, hoje, cal), `${etapa.nome}: feito`)}>
                {etapa.botao}
              </Botao>
            )
          )}
          <Botao estilo="texto" className={`ver-mais ${aberto ? 'aberto' : ''}`} icone={<ChevronDown size={18} />} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
            {aberto ? 'Fechar' : 'Detalhes'}
          </Botao>
        </div>

        {aberto && (
          <div className="detalhes">
            {c.descricao && <p className="descricao">{c.descricao}</p>}

            <SecaoTitulo>Etapas</SecaoTitulo>
            <table className="tabela">
              <tbody>
                {ETAPAS.map((e, i) => {
                  const d = s.etapas[i]
                  return (
                    <tr key={e.nome} className={d.estado}>
                      <td>
                        <strong>{e.nome}</strong>
                        <small>
                          {e.responsavel} · {e.prazo} dias úteis
                        </small>
                      </td>
                      <td>
                        {d.estado === 'feita' && <>Feita em {formatarData(d.feitaEm!)}</>}
                        {d.estado === 'atual' && (
                          <>
                            {formatarData(d.inicio)} → {formatarData(d.limite)}
                          </>
                        )}
                        {d.estado === 'futura' && (
                          <span className="previsto">
                            Previsto {formatarData(d.inicio)} → {formatarData(d.limite)}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <SecaoTitulo>Histórico</SecaoTitulo>
            <ul className="historico">
              <li>
                <time>{dataCurta(c.criadaEm.slice(0, 10))}</time>
                <span>Campanha criada · início {formatarData(c.inicio)}</span>
              </li>
              {c.acoes.map((a, i) => (
                <li key={a.em}>
                  <time>{dataCurta(a.data)}</time>
                  <span>
                    {ETAPAS[a.etapa].nome}: <strong className={a.tipo}>{nomesAcao[a.tipo]}</strong>
                  </span>
                  {podeEditar && i === c.acoes.length - 1 && (
                    <Botao estilo="texto" tamanho="s" icone={<Undo2 size={15} />} onClick={() => salvar(desfazer(c))}>
                      Desfazer
                    </Botao>
                  )}
                </li>
              ))}
            </ul>

            {podeEditar && <div className="rodape-detalhes">
              {excluindo ? (
                <>
                  <span className="pergunta">Excluir de vez? Não dá para desfazer.</span>
                  <Botao estilo="texto" tamanho="s" onClick={() => setExcluindo(false)}>
                    Cancelar
                  </Botao>
                  <Botao estilo="destrutivo" tamanho="s" icone={<Trash2 size={15} />} onClick={() => remover(c.id)}>
                    Excluir
                  </Botao>
                </>
              ) : (
                <Botao estilo="destrutivo" tamanho="s" icone={<Trash2 size={15} />} onClick={() => setExcluindo(true)}>
                  Excluir campanha
                </Botao>
              )}
            </div>}
          </div>
        )}
      </div>
    </Cartao>
  )
}
