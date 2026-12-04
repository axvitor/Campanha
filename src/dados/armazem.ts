import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Campanha } from '../dominio/tipos'

export type Mudanca = { tipo: 'salvar'; campanha: Campanha } | { tipo: 'remover'; id: string }

/**
 * Onde as campanhas ficam guardadas.
 * - local: só neste navegador (para testar antes de ligar o banco).
 * - supabase: banco online, sincronizado em tempo real entre aparelhos.
 */
export interface Armazem {
  readonly nome: 'local' | 'supabase' | 'claude'
  carregar(): Promise<Campanha[]>
  aplicar(m: Mudanca): Promise<void>
  /** Avisa quando outro aparelho/aba mudou algo. Devolve a função para parar. */
  ouvir(aoMudar: (m: Mudanca) => void): () => void
}

export function aplicarNaLista(lista: Campanha[], m: Mudanca): Campanha[] {
  if (m.tipo === 'remover') return lista.filter((c) => c.id !== m.id)
  const i = lista.findIndex((c) => c.id === m.campanha.id)
  if (i < 0) return [...lista, m.campanha]
  const nova = [...lista]
  nova[i] = m.campanha
  return nova
}

// ---------- Local ----------

const CHAVE = 'prazos-melanie:campanhas'

export function armazemLocal(): Armazem {
  const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHAVE) : null
  const ler = (): Campanha[] => {
    try {
      return JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as Campanha[]
    } catch {
      return []
    }
  }
  return {
    nome: 'local',
    async carregar() {
      return ler()
    },
    async aplicar(m) {
      localStorage.setItem(CHAVE, JSON.stringify(aplicarNaLista(ler(), m)))
      canal?.postMessage(m)
    },
    ouvir(aoMudar) {
      if (!canal) return () => {}
      const fn = (e: MessageEvent<Mudanca>) => aoMudar(e.data)
      canal.addEventListener('message', fn)
      return () => canal.removeEventListener('message', fn)
    },
  }
}

// ---------- Supabase (ver supabase/schema.sql) ----------

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = url && chave ? createClient(url, chave) : null

export function armazemSupabase(cliente: SupabaseClient): Armazem {
  return {
    nome: 'supabase',
    async carregar() {
      const { data, error } = await cliente.from('campanhas').select('dados')
      if (error) throw error
      return (data as { dados: Campanha }[]).map((l) => l.dados)
    },
    async aplicar(m) {
      const { error } =
        m.tipo === 'salvar'
          ? await cliente.from('campanhas').upsert({ id: m.campanha.id, dados: m.campanha })
          : await cliente.from('campanhas').delete().eq('id', m.id)
      if (error) throw error
    },
    ouvir(aoMudar) {
      const canal = cliente
        .channel('campanhas')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'campanhas' }, (p) => {
          if (p.eventType === 'DELETE') {
            const id = (p.old as { id?: string }).id
            if (id) aoMudar({ tipo: 'remover', id })
          } else {
            aoMudar({ tipo: 'salvar', campanha: (p.new as { dados: Campanha }).dados })
          }
        })
        .subscribe()
      return () => void cliente.removeChannel(canal)
    },
  }
}

// ---------- Link do Claude (artifact com a capacidade "db") ----------
// Cada campanha é um documento em "campanhas/<id>". Sincroniza sozinho entre aparelhos.

interface DocSnap {
  id: string
  exists: boolean
  data(): Record<string, unknown> | undefined
}
interface DbClaude {
  doc(path: string): { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
  collection(path: string): {
    get(): Promise<{ docs: DocSnap[] }>
    onSnapshot(
      next: (s: { docChanges(): { type: 'added' | 'modified' | 'removed'; doc: DocSnap }[] }) => void,
      error?: (e: { code: string }) => void,
    ): () => void
  }
}
type JanelaClaude = { claude?: { use(nome: string): Promise<unknown> } }

/** Versão publicada como link do Claude: gerada com `npm run build:claude`. */
export const dentroDoClaude = import.meta.env.VITE_DESTINO === 'claude'

function comPrazo<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(msg)), ms))])
}

export function armazemClaude(): Armazem {
  let db: Promise<DbClaude> | null = null
  const obter = () =>
    (db ??= comPrazo(
      (async () => {
        // O Claude injeta window.claude logo depois que a página abre.
        for (let i = 0; i < 50 && !(window as unknown as JanelaClaude).claude?.use; i++) await new Promise((r) => setTimeout(r, 100))
        const c = (window as unknown as JanelaClaude).claude
        return c ? ((await c.use('db')) as DbClaude | null) : null
      })(),
      12_000,
      'Não foi possível conectar. Verifique a internet e recarregue.',
    ).then((d) => {
      if (!d) throw new Error('Entre na sua conta do Claude para ver as campanhas.')
      return d
    }))
  return {
    nome: 'claude',
    async carregar() {
      const d = await obter()
      const snap = await comPrazo(d.collection('campanhas').get(), 12_000, 'Não foi possível carregar. Verifique a internet e recarregue.')
      return snap.docs.filter((s) => s.exists).map((s) => s.data() as unknown as Campanha)
    },
    async aplicar(m) {
      const d = await obter()
      if (m.tipo === 'salvar') await d.doc(`campanhas/${m.campanha.id}`).set(m.campanha as unknown as Record<string, unknown>)
      else await d.doc(`campanhas/${m.id}`).delete()
    },
    ouvir(aoMudar) {
      let parar: (() => void) | null = null
      let ativo = true
      obter()
        .then((d) => {
          if (!ativo) return
          parar = d.collection('campanhas').onSnapshot((s) => {
            for (const ch of s.docChanges()) {
              if (ch.type === 'removed') aoMudar({ tipo: 'remover', id: ch.doc.id })
              else aoMudar({ tipo: 'salvar', campanha: ch.doc.data() as unknown as Campanha })
            }
          })
        })
        .catch(() => {})
      return () => {
        ativo = false
        parar?.()
      }
    },
  }
}
