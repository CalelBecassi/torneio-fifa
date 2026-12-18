// Camada fina de dados: guarda e entrega o estado do torneio e cuida do login.
// Não contém regras do domínio; essas ficam no motor do torneio.

import { createClient, type Session } from "@supabase/supabase-js";
import { lerEstado, type EstadoTorneio } from "../motor/torneio";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !chave) {
  throw new Error(
    "Faltam VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (veja .env.example).",
  );
}

// persistSession (padrão) mantém o organizador logado entre visitas.
const supabase = createClient(url, chave);

export interface TorneioGuardado {
  id: string;
  estado: EstadoTorneio;
}

/** O torneio atual, ou null se ainda não existe nenhum. */
export async function carregarTorneioAtual(): Promise<TorneioGuardado | null> {
  const { data, error } = await supabase
    .from("torneios")
    .select("id, estado")
    .eq("atual", true)
    .maybeSingle();
  if (error) throw error;
  return data ? { id: data.id as string, estado: lerEstado(data.estado) } : null;
}

/** Guarda um torneio novo como o atual. */
export async function guardarNovoTorneio(estado: EstadoTorneio): Promise<TorneioGuardado> {
  const { data, error } = await supabase
    .from("torneios")
    .insert({ estado, atual: true })
    .select("id, estado")
    .single();
  if (error) throw error;
  return { id: data.id as string, estado: lerEstado(data.estado) };
}

/**
 * Guarda um torneio novo no lugar do atual. O anterior continua no banco, só deixa
 * de ser o atual. Precisa ser nesta ordem: o banco aceita no máximo um torneio atual.
 */
export async function substituirTorneioAtual(
  anteriorId: string,
  estado: EstadoTorneio,
): Promise<TorneioGuardado> {
  const { data, error } = await supabase
    .from("torneios")
    .update({ atual: false })
    .eq("id", anteriorId)
    .eq("atual", true)
    .select("id");
  if (error) throw error;
  // Sem login, ou se o anterior já não era o atual (outro aparelho criou um antes).
  if (!data || data.length === 0) throw new Error("O torneio atual mudou ou falta entrar como organizador.");
  try {
    return await guardarNovoTorneio(estado);
  } catch (erro) {
    // Sem o novo, o anterior volta a ser o atual, para o link não ficar vazio.
    await supabase.from("torneios").update({ atual: true }).eq("id", anteriorId);
    throw erro;
  }
}

/** Guarda o novo estado de um torneio que já existe. */
export async function salvarTorneio(id: string, estado: EstadoTorneio): Promise<void> {
  const { data, error } = await supabase
    .from("torneios")
    .update({ estado })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  // Sem login, as regras de acesso fazem o update não alcançar nenhuma linha.
  if (!data || data.length === 0) throw new Error("Nada foi salvo: entre como organizador.");
}

/**
 * Avisa sempre que algum torneio muda, para a página recarregar o atual.
 * Também avisa se a conexão em tempo real caiu ou voltou. Chamar uma única vez.
 */
export function assinarMudancas(callbacks: {
  aoMudar: () => void;
  aoMudarConexao: (conectado: boolean) => void;
}): void {
  let jaConectou = false;
  // Ao abrir, a conexão costuma cair e voltar uma vez enquanto o login é lido:
  // só avisa que está sem conexão se ela não vier logo.
  const limiteInicial = setTimeout(() => {
    if (!jaConectou) callbacks.aoMudarConexao(false);
  }, 10_000);
  supabase
    .channel("torneios")
    .on("postgres_changes", { event: "*", schema: "public", table: "torneios" }, () => callbacks.aoMudar())
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(limiteInicial);
        // Ao reconectar, pode ter havido mudanças enquanto a conexão estava fora.
        if (jaConectou) callbacks.aoMudar();
        jaConectou = true;
        callbacks.aoMudarConexao(true);
      } else if (jaConectou) {
        callbacks.aoMudarConexao(false);
      }
    });
}

export async function entrar(email: string, senha: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) throw error;
}

export async function sair(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Avisa sempre que o organizador entra ou sai (inclusive a sessão já salva, ao abrir). */
export function aoMudarSessao(callback: (sessao: Session | null) => void): void {
  supabase.auth.onAuthStateChange((_evento, sessao) => callback(sessao));
}
