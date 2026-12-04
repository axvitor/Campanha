import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { LogIn, LogOut } from 'lucide-react'
import { armazemClaude, armazemLocal, armazemSupabase, dentroDoClaude, supabase } from './dados/armazem'
import { LojaProvider, useLoja } from './dados/loja'
import { Painel } from './telas/Painel'
import { Botao, Campo, Janela, Sobrelinha } from './ui/componentes'

function Casca({ aoEntrar, aoSair }: { aoEntrar?: () => void; aoSair?: () => void }) {
  const { origem, erro } = useLoja()
  return (
    <main className="conteudo">
      <div className="barra-topo">
        <Sobrelinha>Feito por Melanie · Prazos</Sobrelinha>
        {aoEntrar && (
          <Botao estilo="texto" tamanho="s" icone={<LogIn size={16} />} onClick={aoEntrar}>
            Entrar para editar
          </Botao>
        )}
        {aoSair && (
          <Botao estilo="texto" tamanho="s" icone={<LogOut size={16} />} onClick={aoSair}>
            Sair
          </Botao>
        )}
      </div>
      {origem === 'local' && <div className="aviso">Modo de teste: os dados ficam só neste navegador até o banco online ser ligado.</div>}
      {erro && <div className="aviso erro">{erro}</div>}
      <Painel />
    </main>
  )
}

function Entrar({ aoFechar }: { aoFechar: () => void }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const entrar = async () => {
    setEnviando(true)
    setErro('')
    const { error } = await supabase!.auth.signInWithPassword({ email, password: senha })
    setEnviando(false)
    if (error) setErro('E-mail ou senha incorretos.')
    else aoFechar()
  }
  return (
    <Janela
      titulo="Entrar para editar"
      aoFechar={aoFechar}
      rodape={
        <>
          <Botao estilo="texto" onClick={aoFechar}>Cancelar</Botao>
          <Botao estilo="primario" disabled={enviando || !email || !senha} onClick={entrar}>
            Entrar
          </Botao>
        </>
      }
    >
      <form
        className="pilha"
        onSubmit={(e) => {
          e.preventDefault()
          void entrar()
        }}
      >
        <Campo rotulo="E-mail">
          <input className="entrada" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </Campo>
        <Campo rotulo="Senha">
          <input className="entrada" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </Campo>
        {erro && <p className="erro-texto">{erro}</p>}
        <button type="submit" hidden />
      </form>
    </Janela>
  )
}

/** Site público: qualquer pessoa vê; só quem entra pode mudar. */
function ComSupabase() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  const [entrando, setEntrando] = useState(false)
  const armazem = useMemo(() => armazemSupabase(supabase!), [])
  useEffect(() => {
    supabase!.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (sessao === undefined) return <div className="tela-cheia">Carregando…</div>
  return (
    <LojaProvider armazem={armazem} podeEditar={!!sessao}>
      <Casca aoEntrar={sessao ? undefined : () => setEntrando(true)} aoSair={sessao ? () => void supabase!.auth.signOut() : undefined} />
      {entrando && <Entrar aoFechar={() => setEntrando(false)} />}
    </LojaProvider>
  )
}

export default function App() {
  const armazem = useMemo(() => (dentroDoClaude ? armazemClaude() : armazemLocal()), [])
  if (supabase && !dentroDoClaude) return <ComSupabase />
  return (
    <LojaProvider armazem={armazem}>
      <Casca />
    </LojaProvider>
  )
}
