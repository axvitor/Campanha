import { useState } from 'react'
import { useLoja } from '../dados/loja'
import { criarCampanha } from '../dominio/campanhas'
import { Botao, Campo, Janela } from '../ui/componentes'

export function CriarCampanha({ aoFechar, aoCriar }: { aoFechar: () => void; aoCriar?: (nome: string) => void }) {
  const { hoje, cal, salvar } = useLoja()
  const [nome, setNome] = useState('')
  const [inicio, setInicio] = useState(hoje)
  const [descricao, setDescricao] = useState('')
  const valido = nome.trim() && inicio

  const criar = () => {
    if (!valido) return
    salvar(criarCampanha({ nome, descricao, inicio }, cal))
    aoCriar?.(nome.trim())
    aoFechar()
  }

  return (
    <Janela
      titulo="Criar campanha"
      aoFechar={aoFechar}
      rodape={
        <>
          <Botao estilo="texto" onClick={aoFechar}>Cancelar</Botao>
          <Botao estilo="primario" disabled={!valido} onClick={criar}>
            Criar
          </Botao>
        </>
      }
    >
      <form
        className="pilha"
        onSubmit={(e) => {
          e.preventDefault()
          criar()
        }}
      >
        <Campo rotulo="Nome">
          <input className="entrada" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Campanha de Natal" />
        </Campo>
        <Campo rotulo="Início" dica="A criação de copies começa nesta data.">
          <input className="entrada" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </Campo>
        <Campo rotulo="Descrição">
          <textarea className="entrada" rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </Campo>
        <button type="submit" hidden />
      </form>
    </Janela>
  )
}
