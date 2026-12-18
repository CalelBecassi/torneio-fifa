// Motor do torneio: todas as regras do domínio, sem banco, rede ou tela.
// O vocabulário segue o GLOSSARY.md.

export interface Participante {
  /** Identificador estável: o nome pode mudar, o id não. */
  id: string;
  nome: string;
}

/** Estado completo de um torneio, como é guardado e lido. */
export interface EstadoTorneio {
  /** Versão do formato do estado, para migrações futuras. */
  versao: 1;
  nome: string;
  participantes: Participante[];
  /** Número usado para gerar o id do próximo participante. */
  proximoIdParticipante: number;
}

export type CodigoDeErro =
  | "nome-obrigatorio"
  | "nome-do-participante-obrigatorio"
  | "nome-duplicado"
  | "participante-inexistente";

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
  return sucesso({ versao: 1, nome: nomeLimpo, participantes: [], proximoIdParticipante: 1 });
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
    participantes,
    proximoIdParticipante: Math.max(bruto.proximoIdParticipante ?? 1, maiorId + 1),
  };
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

export function adicionarParticipante(estado: EstadoTorneio, nome: string): Resultado {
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
  if (!estado.participantes.some((p) => p.id === id)) {
    return falha("participante-inexistente", "Esse participante não existe mais.");
  }
  return sucesso({ ...estado, participantes: estado.participantes.filter((p) => p.id !== id) });
}
