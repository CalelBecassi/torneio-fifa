// Motor do torneio: todas as regras do domínio, sem banco, rede ou tela.
// O vocabulário segue o GLOSSARY.md.

export interface Participante {
  /** Identificador estável: o nome pode mudar, o id não. */
  id: string;
  nome: string;
}

/** Um confronto entre dois participantes (ids). A ordem dos dois só serve para exibição. */
export interface Partida {
  id: string;
  primeiro: string;
  segundo: string;
}

export interface Rodada {
  numero: number;
  partidas: Partida[];
  /** Id do participante de folga, quando o número de participantes é ímpar. */
  folga: string | null;
}

/** inscricoes: a lista de participantes ainda pode mudar. em-andamento: as rodadas foram geradas. */
export type Fase = "inscricoes" | "em-andamento";

/** Estado completo de um torneio, como é guardado e lido. */
export interface EstadoTorneio {
  /** Versão do formato do estado, para migrações futuras. */
  versao: 1;
  nome: string;
  fase: Fase;
  participantes: Participante[];
  /** Número usado para gerar o id do próximo participante. */
  proximoIdParticipante: number;
  /** Geradas (com o sorteio já aplicado) ao iniciar; nunca recalculadas. */
  rodadas: Rodada[];
}

/** Fonte de aleatoriedade: devolve um número em [0, 1), como Math.random. */
export type Aleatorio = () => number;

export type CodigoDeErro =
  | "nome-obrigatorio"
  | "nome-do-participante-obrigatorio"
  | "nome-duplicado"
  | "participante-inexistente"
  | "torneio-ja-comecou"
  | "participantes-insuficientes";

export interface ErroDeRegra {
  codigo: CodigoDeErro;
  mensagem: string;
}

export type Resultado =
  | { ok: true; estado: EstadoTorneio }
  | { ok: false; erro: ErroDeRegra };

function falha(codigo: CodigoDeErro, mensagem: string): Resultado {
  return { ok: false, erro: { codigo, mensagem } };
}

function sucesso(estado: EstadoTorneio): Resultado {
  return { ok: true, estado };
}

// ── Torneio ──────────────────────────────────────────────────────────────

/** Cria um torneio novo. O nome é obrigatório e espaços nas pontas são removidos. */
export function criarTorneio(nome: string): Resultado {
  const nomeLimpo = nome.trim();
  if (nomeLimpo === "") return falha("nome-obrigatorio", "Dê um nome ao torneio.");
  return sucesso({
    versao: 1,
    nome: nomeLimpo,
    fase: "inscricoes",
    participantes: [],
    proximoIdParticipante: 1,
    rodadas: [],
  });
}

/**
 * Lê um estado guardado, completando campos que versões antigas não tinham.
 * Torneios criados antes do cadastro de participantes não têm a lista.
 */
export function lerEstado(guardado: unknown): EstadoTorneio {
  const bruto = (guardado ?? {}) as Partial<EstadoTorneio>;
  const participantes = Array.isArray(bruto.participantes) ? bruto.participantes : [];
  const maiorId = participantes.reduce((maior, p) => Math.max(maior, Number(p.id.replace(/^p/, "")) || 0), 0);
  return {
    versao: 1,
    nome: String(bruto.nome ?? ""),
    fase: bruto.fase === "em-andamento" ? "em-andamento" : "inscricoes",
    participantes,
    proximoIdParticipante: Math.max(bruto.proximoIdParticipante ?? 1, maiorId + 1),
    rodadas: Array.isArray(bruto.rodadas) ? bruto.rodadas : [],
  };
}

export function faseDoTorneio(estado: EstadoTorneio): Fase {
  return estado.fase;
}

// ── Início e rodadas ─────────────────────────────────────────────────────

/** Embaralha uma cópia da lista (Fisher-Yates) com a fonte de aleatoriedade dada. */
function embaralhar<T>(lista: readonly T[], aleatorio: Aleatorio): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/**
 * Gera um turno de pontos corridos pelo método do círculo: o primeiro fica fixo e os
 * demais giram. Com número ímpar, uma vaga vazia vira a folga de cada rodada, então
 * cada participante folga exatamente uma vez.
 */
function gerarTurno(ids: readonly string[]): Rodada[] {
  const vagas: (string | null)[] = ids.length % 2 === 0 ? [...ids] : [...ids, null];
  const total = vagas.length;
  const rodadas: Rodada[] = [];
  for (let r = 0; r < total - 1; r++) {
    const partidas: Partida[] = [];
    let folga: string | null = null;
    for (let i = 0; i < total / 2; i++) {
      const a = vagas[i]!;
      const b = vagas[total - 1 - i]!;
      if (a === null || b === null) {
        folga = a ?? b;
        continue;
      }
      // Alterna quem aparece primeiro, para ninguém ficar sempre do mesmo lado.
      const [primeiro, segundo] = (r + i) % 2 === 0 ? [a, b] : [b, a];
      partidas.push({ id: `r${r + 1}-${partidas.length + 1}`, primeiro, segundo });
    }
    rodadas.push({ numero: r + 1, partidas, folga });
    // Gira todos menos o primeiro.
    vagas.splice(1, 0, vagas.pop()!);
  }
  return rodadas;
}

/**
 * Inicia o torneio: sorteia a ordem dos confrontos, gera as rodadas e trava a lista
 * de participantes. Precisa de pelo menos 2 participantes.
 */
export function iniciarTorneio(estado: EstadoTorneio, aleatorio: Aleatorio): Resultado {
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", "O torneio já começou.");
  if (estado.participantes.length < 2) {
    return falha("participantes-insuficientes", "Cadastre pelo menos 2 participantes para iniciar.");
  }
  const sorteados = embaralhar(
    estado.participantes.map((p) => p.id),
    aleatorio,
  );
  return sucesso({ ...estado, fase: "em-andamento", rodadas: gerarTurno(sorteados) });
}

export function rodadas(estado: EstadoTorneio): readonly Rodada[] {
  return estado.rodadas;
}

/** O nome atual de um participante, a partir do id usado nas partidas. */
export function nomeDoParticipante(estado: EstadoTorneio, id: string): string {
  return estado.participantes.find((p) => p.id === id)?.nome ?? "?";
}

/** O título mostrado no topo da página. */
export function tituloDoTorneio(estado: EstadoTorneio): string {
  return estado.nome;
}

// ── Participantes ────────────────────────────────────────────────────────

/** Os participantes, na ordem em que foram cadastrados. */
export function participantes(estado: EstadoTorneio): readonly Participante[] {
  return estado.participantes;
}

function mesmoNome(a: string, b: string): boolean {
  return a.localeCompare(b, "pt-BR", { sensitivity: "accent" }) === 0;
}

/** Valida um nome de participante; ignora o próprio participante ao renomear. */
function validarNome(estado: EstadoTorneio, nome: string, ignorarId?: string): ErroDeRegra | string {
  const nomeLimpo = nome.trim().replace(/\s+/g, " ");
  if (nomeLimpo === "") {
    return { codigo: "nome-do-participante-obrigatorio", mensagem: "Digite o nome do participante." };
  }
  const repetido = estado.participantes.find((p) => p.id !== ignorarId && mesmoNome(p.nome, nomeLimpo));
  if (repetido) {
    return {
      codigo: "nome-duplicado",
      mensagem: `Já existe um participante chamado "${repetido.nome}". Use um nome diferente, como "${nomeLimpo} 2".`,
    };
  }
  return nomeLimpo;
}

const LISTA_TRAVADA = "A lista de participantes não muda depois que o torneio começa.";

export function adicionarParticipante(estado: EstadoTorneio, nome: string): Resultado {
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  const validado = validarNome(estado, nome);
  if (typeof validado !== "string") return { ok: false, erro: validado };
  const novo: Participante = { id: `p${estado.proximoIdParticipante}`, nome: validado };
  return sucesso({
    ...estado,
    participantes: [...estado.participantes, novo],
    proximoIdParticipante: estado.proximoIdParticipante + 1,
  });
}

export function renomearParticipante(estado: EstadoTorneio, id: string, novoNome: string): Resultado {
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  if (!estado.participantes.some((p) => p.id === id)) {
    return falha("participante-inexistente", "Esse participante não existe mais.");
  }
  const validado = validarNome(estado, novoNome, id);
  if (typeof validado !== "string") return { ok: false, erro: validado };
  return sucesso({
    ...estado,
    participantes: estado.participantes.map((p) => (p.id === id ? { ...p, nome: validado } : p)),
  });
}

export function removerParticipante(estado: EstadoTorneio, id: string): Resultado {
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  if (!estado.participantes.some((p) => p.id === id)) {
    return falha("participante-inexistente", "Esse participante não existe mais.");
  }
  return sucesso({ ...estado, participantes: estado.participantes.filter((p) => p.id !== id) });
}
