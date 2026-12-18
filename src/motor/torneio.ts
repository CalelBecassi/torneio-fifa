// Motor do torneio: todas as regras do domínio, sem banco, rede ou tela.
// O vocabulário segue o GLOSSARY.md.

import {
  MINIMO_POR_GRUPO,
  chaveDosGrupos,
  distribuirEmGrupos,
  gerarRodadasDosGrupos,
  gruposComClassificacao,
  rodadasComFolgas,
  type ConfrontoDaChave,
  type Grupo,
  type GrupoComClassificacao,
  type GrupoPorCriterios,
  type RodadaDosGrupos,
} from "./grupos";
import {
  comDecisaoDoTerceiro,
  comPlacar,
  comWO,
  semResultado,
  semWO,
  fasesDe,
  montarChave,
  ordemComFolgas,
  podioDe,
  situacaoDoTerceiroDe,
  type ChaveDoMataMata,
  type FalhaNaChave,
  type FaseDaChave,
  type Podio,
  type SituacaoDoTerceiro,
} from "./mata-mata";


export { cruzamentoDosGrupos } from "./grupos";
export type { ConfrontoDaChave, FolgaDeGrupo, Grupo, GrupoComClassificacao, PartidaDeGrupo, RodadaDosGrupos, VagaDaChave } from "./grupos";

export type { ChaveDoMataMata, DecisaoDoTerceiro, FaseDaChave, PartidaDaChave, Podio, SituacaoDoTerceiro } from "./mata-mata";

export interface Participante {
  /** Identificador estável: o nome pode mudar, o id não. */
  id: string;
  nome: string;
}

/** Gols de cada lado de uma partida. */
export interface Placar {
  primeiro: number;
  segundo: number;
}

/** Um confronto entre dois participantes (ids). A ordem dos dois só serve para exibição. */
export interface Partida {
  id: string;
  primeiro: string;
  segundo: string;
  /** null enquanto a partida não foi jogada. */
  placar: Placar | null;
  /** Id do participante que não jogou, quando a partida foi W.O.; null numa partida normal. */
  wo: string | null;
}

/** Uma linha da classificação. */
export interface LinhaClassificacao {
  /** Participantes empatados ocupam a mesma posição. */
  posicao: number;
  participanteId: string;
  nome: string;
  pontos: number;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  golsPro: number;
  golsContra: number;
  saldo: number;
}

export interface Rodada {
  numero: number;
  partidas: Partida[];
  /** Id do participante de folga, quando o número de participantes é ímpar. */
  folga: string | null;
}

/** turno-unico: cada par se enfrenta uma vez. turno-e-returno: cada par se enfrenta duas vezes. */
export type Modalidade = "turno-unico" | "turno-e-returno";

/**
 * Como o torneio é disputado. pontos-corridos: todos contra todos, em rodadas.
 * mata-mata: chave eliminatória sorteada no início. grupos-e-mata-mata: grupos sorteados
 * no início, cada um em pontos corridos interno, e depois um mata-mata com os 2 primeiros de cada.
 */
export type Formato = "pontos-corridos" | "mata-mata" | "grupos-e-mata-mata";

/** Quantos grupos tem um torneio de grupos e mata-mata. */
export type NumeroDeGrupos = 2 | 4 | 8;

/** O que o organizador escolhe ao criar o torneio e pode alterar durante as inscrições. */
export interface EscolhasDoTorneio {
  formato: Formato;
  /** Só tem efeito nos formatos com rodadas; nos demais fica guardada, sem uso. */
  modalidade: Modalidade;
  /** Só tem efeito nos grupos e mata-mata; nos demais fica guardado, sem uso. */
  numeroDeGrupos: NumeroDeGrupos;
}

/**
 * inscricoes: a lista de participantes ainda pode mudar. em-andamento: as rodadas foram geradas.
 * encerrado: o organizador encerrou o torneio; nada mais pode ser alterado.
 */
export type StatusDoTorneio = "inscricoes" | "em-andamento" | "encerrado";

/** Estado completo de um torneio, como é guardado e lido. */
export interface EstadoTorneio {
  /** Versão do formato do estado, para migrações futuras. */
  versao: 2;
  nome: string;
  formato: Formato;
  modalidade: Modalidade;
  /** Nos grupos e mata-mata; guardado (sem uso) nos demais formatos. */
  numeroDeGrupos: NumeroDeGrupos;
  status: StatusDoTorneio;
  participantes: Participante[];
  /** Número usado para gerar o id do próximo participante. */
  proximoIdParticipante: number;
  /**
   * Geradas (com o sorteio já aplicado) ao iniciar; nunca recalculadas. Nos grupos e
   * mata-mata, as rodadas de todos os grupos, numeradas em conjunto.
   */
  rodadas: Rodada[];
  /** Nos grupos e mata-mata, os grupos sorteados ao iniciar; nunca refeitos. Vazio nos demais. */
  grupos: Grupo[];
  /** A escolha do organizador para o empate no 1º lugar; null enquanto não escolheu. */
  desempate: DesempateDePosicao | null;
  /**
   * Nos grupos e mata-mata, os desempates dos grupos já começados (com sorteio ou placar).
   * Um empate que precisa de desempate e ainda não tem nada guardado é derivado na hora.
   */
  desempatesDosGrupos: DesempateDeGrupo[];
  /**
   * No mata-mata, a chave sorteada ao iniciar; nos grupos e mata-mata, a montada ao encerrar a
   * fase de grupos (null enquanto ela não foi encerrada). Com os resultados; nunca refeita.
   */
  chave: ChaveDoMataMata | null;
}

/**
 * Partida jogada só para decidir uma posição empatada, guardada fora das rodadas: não conta
 * pontos nem estatísticas. Se o placar empatar, os pênaltis decidem.
 */
export interface PartidaDeDesempate {
  id: string;
  primeiro: string;
  segundo: string;
  placar: Placar | null;
  /** Só existe quando o placar empatou; nunca empatado. */
  penaltis: Placar | null;
}

/** Como resolver um empate em tudo numa posição: com partida de desempate ou deixando a posição dividida. */
export type EscolhaDeDesempate = "partida-de-desempate" | "posicao-dividida";

/**
 * O que foi decidido para o empate em tudo numa posição de uma classificação (nos
 * pontos corridos, o 1º lugar). Guarda a posição e os empatados no momento da escolha:
 * se um placar corrigido desfizer esse empate, a escolha deixa de valer.
 */
export interface DesempateDePosicao {
  /** A posição da classificação que o desempate decide (1 = 1º lugar). */
  posicao: number;
  escolha: EscolhaDeDesempate;
  /** Ids dos empatados, na ordem da classificação. */
  empatados: string[];
  /** As partidas de desempate, na ordem em que devem ser jogadas. Vazia com posição dividida. */
  partidas: PartidaDeDesempate[];
  /**
   * Resultado do sorteio de desempate (3 ou mais empatados): os ids na ordem sorteada.
   * Guardado e nunca recalculado; null sem sorteio.
   */
  sorteio: string[] | null;
}

/**
 * A situação de uma posição de uma classificação (nos pontos corridos, o 1º lugar),
 * derivada da classificação e do desempate guardado.
 */
export type SituacaoDoDesempate =
  /** Não há empate em tudo na posição, ou ainda falta placar em alguma partida que conta. */
  | { tipo: "sem-empate" }
  /** Empate em tudo na posição: é preciso escolher como resolver. */
  | { tipo: "aguardando-escolha"; empatados: string[] }
  /** Partida de desempate escolhida com 3 ou mais empatados: falta o sorteio do mata-mata. */
  | { tipo: "aguardando-sorteio"; empatados: string[] }
  /** Partidas de desempate em andamento: falta placar em alguma. */
  | { tipo: "em-disputa"; empatados: string[]; partidas: PartidaDeDesempate[] }
  /** Resolvido: um campeão (partida de desempate) ou vários (posição dividida). */
  | {
      tipo: "resolvido";
      escolha: EscolhaDeDesempate;
      empatados: string[];
      /** Quem fica com a posição decidida (no 1º lugar, os campeões). */
      campeoes: string[];
      partidas: PartidaDeDesempate[];
    };

/** Fonte de aleatoriedade: devolve um número em [0, 1), como Math.random. */
export type Aleatorio = () => number;

export type CodigoDeErro =
  | "nome-obrigatorio"
  | "nome-do-participante-obrigatorio"
  | "nome-duplicado"
  | "participante-inexistente"
  | "torneio-ja-comecou"
  | "participantes-insuficientes"
  | "partida-indefinida"
  | "partida-seguinte-jogada"
  | "numero-de-grupos-invalido"
  | "formato-invalido"
  | "modalidade-invalida"
  | "fase-de-grupos-com-pendencias"
  | "fase-de-grupos-encerrada"
  | "torneio-nao-comecou"
  | "partida-inexistente"
  | "placar-invalido"
  | "sem-desempate-pendente"
  | "penaltis-obrigatorios"
  | "penaltis-empatados"
  | "sem-sorteio-pendente"
  | "nao-pode-encerrar"
  | "torneio-encerrado"
  | "torneio-nao-encerrado"
  | "decisao-do-terceiro-indisponivel"
  | "decisao-do-terceiro-travada"
  | "decisao-do-terceiro-pendente";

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

/**
 * Ponto único por onde passa toda operação que altera um torneio: depois do encerramento,
 * qualquer alteração é recusada antes de chegar à regra da operação. Toda operação nova
 * exportada pelo motor deve ser declarada com `alteracao(...)` (um teste confere isso).
 * Depois da alteração, uma escolha de desempate que não corresponde mais ao empate
 * atual é descartada: se o empate reaparecer, o organizador escolhe de novo.
 */
function alteracao<A extends unknown[]>(
  operacao: (estado: EstadoTorneio, ...args: A) => Resultado,
): (estado: EstadoTorneio, ...args: A) => Resultado {
  return (estado, ...args) => {
    if (estado.status === "encerrado") {
      return falha("torneio-encerrado", "O torneio foi encerrado: nada mais pode ser alterado.");
    }
    const resultado = operacao(estado, ...args);
    if (!resultado.ok) return resultado;
    return sucesso(descartarDesempatesDosGruposObsoletos(descartarDesempateObsoleto(resultado.estado)));
  };
}

// ── Torneio ──────────────────────────────────────────────────────────────

const ESCOLHAS_PADRAO: EscolhasDoTorneio = { formato: "pontos-corridos", modalidade: "turno-unico", numeroDeGrupos: 2 };

const NUMERO_DE_GRUPOS_INVALIDO: ErroDeRegra = {
  codigo: "numero-de-grupos-invalido",
  mensagem: "Escolha 2, 4 ou 8 grupos.",
};

const FORMATO_INVALIDO: ErroDeRegra = {
  codigo: "formato-invalido",
  mensagem: "Escolha um formato: pontos corridos, mata-mata ou grupos e mata-mata.",
};

function formatoValido(formato: unknown): formato is Formato {
  return formato === "pontos-corridos" || formato === "mata-mata" || formato === "grupos-e-mata-mata";
}

const MODALIDADE_INVALIDA: ErroDeRegra = {
  codigo: "modalidade-invalida",
  mensagem: "Escolha uma modalidade: turno único ou turno e returno.",
};

function modalidadeValida(modalidade: unknown): modalidade is Modalidade {
  return modalidade === "turno-unico" || modalidade === "turno-e-returno";
}

/**
 * Cria um torneio novo. O nome é obrigatório e espaços nas pontas são removidos.
 * Sem escolhas, é de pontos corridos em turno único.
 */
export function criarTorneio(nome: string, escolhas: Partial<EscolhasDoTorneio> = {}): Resultado {
  const nomeLimpo = nome.trim();
  if (nomeLimpo === "") return falha("nome-obrigatorio", "Dê um nome ao torneio.");
  // Uma escolha ausente (ou undefined) fica com o padrão.
  const formato = escolhas.formato ?? ESCOLHAS_PADRAO.formato;
  const modalidade = escolhas.modalidade ?? ESCOLHAS_PADRAO.modalidade;
  const numeroDeGrupos = escolhas.numeroDeGrupos ?? ESCOLHAS_PADRAO.numeroDeGrupos;
  if (!formatoValido(formato)) return { ok: false, erro: FORMATO_INVALIDO };
  if (!modalidadeValida(modalidade)) return { ok: false, erro: MODALIDADE_INVALIDA };
  if (!numeroDeGruposValido(numeroDeGrupos)) return { ok: false, erro: NUMERO_DE_GRUPOS_INVALIDO };
  return sucesso({
    versao: 2,
    nome: nomeLimpo,
    formato,
    modalidade,
    numeroDeGrupos,
    status: "inscricoes",
    participantes: [],
    proximoIdParticipante: 1,
    rodadas: [],
    grupos: [],
    desempate: null,
    desempatesDosGrupos: [],
    chave: null,
  });
}

/** Um novo torneio só pode ser criado depois do encerramento do atual. */
export function podeCriarNovoTorneio(atual: EstadoTorneio): boolean {
  return atual.status === "encerrado";
}

/**
 * Cria o torneio que substitui o atual no link. O atual não é alterado:
 * continua guardado, apenas deixa de ser o que o link mostra.
 */
export function criarNovoTorneio(
  atual: EstadoTorneio,
  nome: string,
  escolhas: Partial<EscolhasDoTorneio> = {},
): Resultado {
  if (!podeCriarNovoTorneio(atual)) {
    return falha("torneio-nao-encerrado", "Encerre o torneio atual antes de criar um novo.");
  }
  return criarTorneio(nome, escolhas);
}

/** Altera o formato, a modalidade e/ou o número de grupos. Só durante as inscrições: depois de iniciar, ficam fixos. */
export const alterarEscolhas = alteracao(function alterarEscolhas(
  estado: EstadoTorneio,
  escolhas: Partial<EscolhasDoTorneio>,
): Resultado {
  if (estado.status !== "inscricoes") {
    return falha("torneio-ja-comecou", "O torneio já começou: o formato e a modalidade não podem mais mudar.");
  }
  const formato = escolhas.formato ?? estado.formato;
  if (!formatoValido(formato)) return { ok: false, erro: FORMATO_INVALIDO };
  const modalidade = escolhas.modalidade ?? estado.modalidade;
  if (!modalidadeValida(modalidade)) return { ok: false, erro: MODALIDADE_INVALIDA };
  const numeroDeGrupos = escolhas.numeroDeGrupos ?? estado.numeroDeGrupos;
  if (!numeroDeGruposValido(numeroDeGrupos)) return { ok: false, erro: NUMERO_DE_GRUPOS_INVALIDO };
  return sucesso({
    ...estado,
    formato,
    modalidade,
    numeroDeGrupos,
  });
});

/**
 * Lê um estado guardado, completando campos que versões antigas não tinham.
 * Torneios criados antes do cadastro de participantes não têm a lista.
 */
export function lerEstado(guardado: unknown): EstadoTorneio {
  const bruto = (guardado ?? {}) as Partial<EstadoTorneio>;
  const participantes = Array.isArray(bruto.participantes) ? bruto.participantes : [];
  const maiorId = participantes.reduce((maior, p) => Math.max(maior, Number(p.id.replace(/^p/, "")) || 0), 0);
  return {
    versao: 2,
    nome: String(bruto.nome ?? ""),
    // Torneios guardados antes da escolha de formato (versão 1) eram todos de pontos corridos.
    formato: lerFormato(bruto.formato),
    // Torneios criados antes da escolha de modalidade eram todos de turno único.
    modalidade: lerModalidade(bruto.modalidade),
    // Torneios guardados antes dos grupos e mata-mata não têm o número de grupos.
    numeroDeGrupos: lerNumeroDeGrupos(bruto.numeroDeGrupos),
    // Torneios guardados antes da renomeação têm o status no campo "fase".
    status: lerStatus(bruto.status ?? (bruto as { fase?: unknown }).fase),
    participantes,
    proximoIdParticipante: Math.max(bruto.proximoIdParticipante ?? 1, maiorId + 1),
    rodadas: (Array.isArray(bruto.rodadas) ? bruto.rodadas : []).map((rodada) => ({
      ...rodada,
      // Partidas guardadas antes dos placares ou do W.O. não têm esses campos.
      partidas: rodada.partidas.map((partida) => ({ ...partida, placar: partida.placar ?? null, wo: partida.wo ?? null })),
    })),
    // Torneios guardados antes dos grupos e mata-mata não têm grupos.
    grupos: Array.isArray(bruto.grupos) ? bruto.grupos : [],
    // Torneios guardados antes do desempate do 1º lugar não têm o campo.
    // Desempates guardados antes do sorteio de desempate não têm o resultado do sorteio.
    // Desempates guardados antes da generalização não têm a posição: eram todos do 1º lugar.
    desempate: bruto.desempate
      ? { ...bruto.desempate, posicao: bruto.desempate.posicao ?? 1, sorteio: bruto.desempate.sorteio ?? null }
      : null,
    // Torneios guardados antes do desempate nos grupos não têm o campo.
    desempatesDosGrupos: Array.isArray(bruto.desempatesDosGrupos)
      ? bruto.desempatesDosGrupos.map((d) => ({ ...d, sorteio: d.sorteio ?? null }))
      : [],
    // Torneios guardados antes do mata-mata não têm a chave.
    // Chaves guardadas antes do W.O. no mata-mata não têm esse campo.
    // Chaves guardadas antes da disputa de 3º lugar não têm a decisão: fica como não tomada.
    chave: bruto.chave
      ? {
          ...bruto.chave,
          partidas: bruto.chave.partidas.map((p) => ({ ...p, wo: p.wo ?? null })),
          disputaDoTerceiro: bruto.chave.disputaDoTerceiro ?? null,
        }
      : null,
  };
}

/** Interpreta a modalidade escolhida (ou guardada): qualquer coisa que não seja turno e returno é turno único. */
export function lerModalidade(escolhida: unknown): Modalidade {
  return escolhida === "turno-e-returno" ? "turno-e-returno" : "turno-unico";
}

/** Interpreta o formato escolhido (ou guardado): qualquer coisa desconhecida é pontos corridos. */
export function lerFormato(escolhido: unknown): Formato {
  return escolhido === "mata-mata" || escolhido === "grupos-e-mata-mata" ? escolhido : "pontos-corridos";
}

/** Interpreta o número de grupos escolhido (ou guardado): qualquer coisa que não seja 4 ou 8 vira 2. */
export function lerNumeroDeGrupos(escolhido: unknown): NumeroDeGrupos {
  const numero = Number(escolhido);
  return numeroDeGruposValido(numero) ? numero : 2;
}

function numeroDeGruposValido(numero: unknown): numero is NumeroDeGrupos {
  return numero === 2 || numero === 4 || numero === 8;
}

/** Se o formato é disputado em rodadas, isto é, se a modalidade se aplica a ele. */
export function formatoTemRodadas(formato: Formato): boolean {
  return formato === "pontos-corridos" || formato === "grupos-e-mata-mata";
}

function lerStatus(guardado: unknown): StatusDoTorneio {
  return guardado === "em-andamento" || guardado === "encerrado" ? guardado : "inscricoes";
}

export function formatoDoTorneio(estado: EstadoTorneio): Formato {
  return estado.formato;
}

export function numeroDeGruposDoTorneio(estado: EstadoTorneio): NumeroDeGrupos {
  return estado.numeroDeGrupos;
}

export function modalidadeDoTorneio(estado: EstadoTorneio): Modalidade {
  return estado.modalidade;
}

export function statusDoTorneio(estado: EstadoTorneio): StatusDoTorneio {
  return estado.status;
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
      partidas.push({ id: `r${r + 1}-${partidas.length + 1}`, primeiro, segundo, placar: null, wo: null });
    }
    rodadas.push({ numero: r + 1, partidas, folga });
    // Gira todos menos o primeiro.
    vagas.splice(1, 0, vagas.pop()!);
  }
  return rodadas;
}

/**
 * O segundo turno: repete os confrontos do primeiro, na mesma ordem, depois dele.
 * Os lados se invertem, para quem apareceu primeiro aparecer em segundo.
 */
function gerarReturno(turno: readonly Rodada[]): Rodada[] {
  return turno.map((rodada) => {
    const numero = rodada.numero + turno.length;
    return {
      numero,
      folga: rodada.folga,
      partidas: rodada.partidas.map((partida, i) => ({
        id: `r${numero}-${i + 1}`,
        primeiro: partida.segundo,
        segundo: partida.primeiro,
        placar: null,
        wo: null,
      })),
    };
  });
}

/**
 * Quantos participantes o formato exige para iniciar: 4 no mata-mata (para haver semifinal),
 * 3 por grupo nos grupos e mata-mata e 2 nos pontos corridos.
 */
export function minimoDeParticipantes(estado: EstadoTorneio): number {
  if (estado.formato === "grupos-e-mata-mata") return MINIMO_POR_GRUPO * estado.numeroDeGrupos;
  return estado.formato === "mata-mata" ? 4 : 2;
}

function mensagemDoMinimo(estado: EstadoTorneio, minimo: number): string {
  if (estado.formato === "grupos-e-mata-mata") {
    return `Cadastre pelo menos ${minimo} participantes para iniciar com ${estado.numeroDeGrupos} grupos (${MINIMO_POR_GRUPO} por grupo).`;
  }
  const noFormato = estado.formato === "mata-mata" ? " um mata-mata" : "";
  return `Cadastre pelo menos ${minimo} participantes para iniciar${noFormato}.`;
}

/**
 * Inicia o torneio: sorteia a ordem dos confrontos, gera as rodadas e trava a lista
 * de participantes. Precisa de pelo menos 2 participantes.
 */
export const iniciarTorneio = alteracao(function iniciarTorneio(estado: EstadoTorneio, aleatorio: Aleatorio): Resultado {
  if (estado.status !== "inscricoes") return falha("torneio-ja-comecou", "O torneio já começou.");
  const minimo = minimoDeParticipantes(estado);
  if (estado.participantes.length < minimo) {
    return falha("participantes-insuficientes", mensagemDoMinimo(estado, minimo));
  }
  if (estado.formato === "mata-mata") {
    // O sorteio decide a ordem e, com ela, quem fica de folga quando o número não é potência de 2.
    const sorteados = embaralhar(
      estado.participantes.map((p) => p.id),
      aleatorio,
    );
    return sucesso({ ...estado, status: "em-andamento", chave: montarChave(ordemComFolgas(sorteados)) });
  }
  const sorteados = embaralhar(
    estado.participantes.map((p) => p.id),
    aleatorio,
  );
  const gerarRodadas = (ids: readonly string[]) => {
    const turno = gerarTurno(ids);
    return estado.modalidade === "turno-e-returno" ? [...turno, ...gerarReturno(turno)] : turno;
  };
  if (estado.formato === "grupos-e-mata-mata") {
    // Sem potes: a ordem sorteada é distribuída pelos grupos, e cada grupo é um pontos corridos interno.
    const grupos = distribuirEmGrupos(sorteados, estado.numeroDeGrupos);
    return sucesso({ ...estado, status: "em-andamento", grupos, rodadas: gerarRodadasDosGrupos(grupos, gerarRodadas) });
  }
  return sucesso({ ...estado, status: "em-andamento", rodadas: gerarRodadas(sorteados) });
});

/** As fases do mata-mata em ordem (da 1ª à final); vazia fora do mata-mata ou antes de iniciar. */
export function fasesDaChave(estado: EstadoTorneio): FaseDaChave[] {
  return estado.chave ? fasesDe(estado.chave) : [];
}

/**
 * Lança ou corrige o placar de uma partida do mata-mata. Se empatar, os pênaltis são
 * obrigatórios e não podem empatar; se não empatar, são ignorados. O vencedor ocupa seu
 * lugar na partida seguinte; trocar o vencedor só é aceito enquanto ela não tem placar.
 */
export const lancarPlacarDoMataMata = alteracao(function lancarPlacarDoMataMata(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
  penaltis: Placar | null = null,
): Resultado {
  return alterarChave(estado, (chave) => comPlacar(chave, partidaId, { primeiro: golsPrimeiro, segundo: golsSegundo }, penaltis));
});

/** Aplica uma mudança à chave de um mata-mata em andamento; as regras da mudança ficam em mata-mata.ts. */
function alterarChave(estado: EstadoTorneio, mudanca: (chave: ChaveDoMataMata) => ChaveDoMataMata | FalhaNaChave): Resultado {
  if (estado.status !== "em-andamento" || !estado.chave) {
    return falha("torneio-nao-comecou", "Os placares só podem ser lançados depois que o torneio começa.");
  }
  const chave = mudanca(estado.chave);
  if ("codigo" in chave) return { ok: false, erro: chave };
  return sucesso({ ...estado, chave });
}

/**
 * A disputa de 3º lugar: se a decisão está pendente (as duas semifinais têm vencedor e a
 * página deve perguntar), já foi tomada e ainda pode mudar, e a partida, quando haverá.
 * A partida é lançada, corrigida, marcada como W.O. ou apagada pelas mesmas operações das
 * outras partidas do mata-mata, com o id dela.
 */
export function situacaoDoTerceiroLugar(estado: EstadoTorneio): SituacaoDoTerceiro {
  return estado.chave ? situacaoDoTerceiroDe(estado.chave) : { decisao: "indisponivel", podeDecidir: false, partida: null };
}

/**
 * Decide se haverá disputa de 3º lugar entre os perdedores das semifinais. Pedida quando as
 * duas semifinais têm vencedor; pode ser revista enquanto nem a final nem a disputa têm placar.
 */
export const decidirDisputaDoTerceiro = alteracao(function decidirDisputaDoTerceiro(estado: EstadoTorneio, havera: boolean): Resultado {
  return alterarChave(estado, (chave) => comDecisaoDoTerceiro(chave, havera));
});

/**
 * Marca W.O. numa partida do mata-mata: o adversário de quem não jogou vence e avança, sem
 * pênaltis. Sem gols informados, usa o placar padrão (3 x 0 para o adversário). Segue a mesma
 * regra de correção dos placares: trocar o vencedor só vale enquanto a partida seguinte não tem placar.
 */
export const marcarWODoMataMata = alteracao(function marcarWODoMataMata(
  estado: EstadoTorneio,
  partidaId: string,
  ausenteId: string,
  golsPrimeiro?: number,
  golsSegundo?: number,
): Resultado {
  const placar =
    golsPrimeiro === undefined || golsSegundo === undefined ? null : { primeiro: golsPrimeiro, segundo: golsSegundo };
  return alterarChave(estado, (chave) => comWO(chave, partidaId, ausenteId, placar));
});

/**
 * Desmarca o W.O. de uma partida do mata-mata: ela volta a não jogada e o vencedor sai da
 * partida seguinte, o que só é aceito enquanto aquela ainda não tem placar.
 */
export const desmarcarWODoMataMata = alteracao(function desmarcarWODoMataMata(estado: EstadoTorneio, partidaId: string): Resultado {
  return alterarChave(estado, (chave) => semWO(chave, partidaId));
});

/**
 * Apaga o placar (e os pênaltis ou o W.O.) de uma partida do mata-mata: o vencedor sai da
 * partida seguinte, o que só é aceito enquanto aquela ainda não tem placar.
 */
export const apagarPlacarDoMataMata = alteracao(function apagarPlacarDoMataMata(estado: EstadoTorneio, partidaId: string): Resultado {
  return alterarChave(estado, (chave) => semResultado(chave, partidaId));
});

export function rodadas(estado: EstadoTorneio): readonly Rodada[] {
  return estado.rodadas;
}

// ── Grupos ───────────────────────────────────────────────────────────────

/**
 * Os grupos sorteados, na ordem das letras, cada um com a sua classificação (pontos e
 * critérios de desempate, só com as partidas do grupo), já com os desempates resolvidos
 * aplicados, e os desempates que o grupo precisa. Vazio antes de iniciar e fora dos
 * grupos e mata-mata. Enquanto um desempate está pendente, os empatados dividem a posição.
 */
export function gruposDoTorneio(estado: EstadoTorneio): GrupoComClassificacao[] {
  return gruposDesempatados(estado).map(({ grupo, classificacao, desempates }) => ({
    letra: grupo.letra,
    participantes: grupo.participantes,
    classificacao,
    desempates: desempates.map(paraMostrar),
  }));
}

/**
 * As rodadas da fase de grupos, numeradas em conjunto: cada partida identificada pelo
 * grupo e a folga de cada grupo com número ímpar de participantes.
 */
export function rodadasDosGrupos(estado: EstadoTorneio): RodadaDosGrupos[] {
  return rodadasComFolgas(estado.grupos, estado.rodadas);
}

/**
 * A chave provisória: os confrontos da 1ª fase do mata-mata com quem estaria
 * classificado se a fase de grupos acabasse agora (os 2 primeiros de cada grupo na
 * classificação atual), no cruzamento estilo Copa e na ordem da chave. Vazia fora dos
 * grupos e mata-mata, antes de iniciar e depois do encerramento da fase de grupos.
 */
export function chaveProvisoria(estado: EstadoTorneio): ConfrontoDaChave[] {
  if (estado.formato !== "grupos-e-mata-mata" || estado.grupos.length === 0) return [];
  if (faseDeGruposEncerrada(estado)) return [];
  return chaveDosGrupos(gruposDoTorneio(estado));
}

/** Nos grupos e mata-mata, a fase de grupos foi encerrada: o mata-mata já foi montado. */
export function faseDeGruposEncerrada(estado: EstadoTorneio): boolean {
  return estado.formato === "grupos-e-mata-mata" && estado.chave !== null;
}

const FASE_DE_GRUPOS_ENCERRADA: ErroDeRegra = {
  codigo: "fase-de-grupos-encerrada",
  mensagem: "A fase de grupos foi encerrada: os placares e desempates dos grupos não podem mais mudar.",
};

/**
 * A fase de grupos pode ser encerrada: o torneio de grupos e mata-mata está em andamento,
 * todas as partidas dos grupos têm placar e nenhum desempate de grupo está pendente.
 */
export function podeEncerrarFaseDeGrupos(estado: EstadoTorneio): boolean {
  if (estado.formato !== "grupos-e-mata-mata" || estado.status !== "em-andamento") return false;
  if (faseDeGruposEncerrada(estado)) return false;
  return todasComPlacar(estado) && !haDesempatePendenteNosGrupos(estado);
}

/**
 * Encerra a fase de grupos: monta o mata-mata com os 2 primeiros de cada grupo (já com os
 * desempates dos grupos aplicados), no cruzamento estilo Copa. Daí em diante, os placares,
 * W.O. e desempates dos grupos ficam travados.
 */
export const encerrarFaseDeGrupos = alteracao(function encerrarFaseDeGrupos(estado: EstadoTorneio): Resultado {
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  if (!podeEncerrarFaseDeGrupos(estado)) {
    return falha(
      "fase-de-grupos-com-pendencias",
      "A fase de grupos só pode ser encerrada quando todas as partidas dos grupos têm placar e não há desempate pendente.",
    );
  }
  const ordem = chaveDosGrupos(gruposDoTorneio(estado)).flatMap((c) => [c.primeiro.participanteId, c.segundo.participanteId]);
  return sucesso({ ...estado, chave: montarChave(ordem) });
});

/** Todas as partidas do torneio, de todas as rodadas, na ordem das rodadas. */
function todasAsPartidas(estado: EstadoTorneio): Partida[] {
  return estado.rodadas.flatMap((r) => r.partidas);
}

// ── Placares ─────────────────────────────────────────────────────────────

function golsValidos(gols: number): boolean {
  return Number.isInteger(gols) && gols >= 0;
}

/** Aplica uma mudança a uma partida do torneio em andamento, validando que ela existe. */
function alterarPartida(
  estado: EstadoTorneio,
  partidaId: string,
  mudanca: (partida: Partida) => Partida | ErroDeRegra,
): Resultado {
  if (estado.status !== "em-andamento") {
    return falha("torneio-nao-comecou", "Os placares só podem ser lançados depois que o torneio começa.");
  }
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  const atual = todasAsPartidas(estado).find((p) => p.id === partidaId);
  if (!atual) return falha("partida-inexistente", "Essa partida não existe.");
  const nova = mudanca(atual);
  if ("codigo" in nova) return { ok: false, erro: nova };
  return sucesso({
    ...estado,
    rodadas: estado.rodadas.map((rodada) => ({
      ...rodada,
      partidas: rodada.partidas.map((p) => (p.id === partidaId ? nova : p)),
    })),
  });
}

const GOLS_INVALIDOS: ErroDeRegra = {
  codigo: "placar-invalido",
  mensagem: "Os gols precisam ser números inteiros, de 0 para cima.",
};

/** Num W.O., a vitória é do adversário de quem não jogou. */
function validarPlacarDoWO(partida: Partida, ausenteId: string, placar: Placar): ErroDeRegra | null {
  if (!golsValidos(placar.primeiro) || !golsValidos(placar.segundo)) return GOLS_INVALIDOS;
  const [golsAusente, golsAdversario] =
    partida.primeiro === ausenteId ? [placar.primeiro, placar.segundo] : [placar.segundo, placar.primeiro];
  if (golsAdversario <= golsAusente) {
    return { codigo: "placar-invalido", mensagem: "No W.O., o placar precisa dar a vitória ao adversário de quem não jogou." };
  }
  return null;
}

/**
 * Lança ou corrige o placar de uma partida, em qualquer ordem. Empates são aceitos.
 * A partida fica normal: se era W.O., deixa de ser.
 */
export const lancarPlacar = alteracao(function lancarPlacar(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
): Resultado {
  if (!golsValidos(golsPrimeiro) || !golsValidos(golsSegundo)) return { ok: false, erro: GOLS_INVALIDOS };
  return alterarPartida(estado, partidaId, (p) => ({
    ...p,
    placar: { primeiro: golsPrimeiro, segundo: golsSegundo },
    wo: null,
  }));
});

/** O placar sugerido para um W.O.: 3 x 0 para o adversário de quem não jogou. */
export function placarPadraoDoWO(partida: { primeiro: string | null }, ausenteId: string): Placar {
  return partida.primeiro === ausenteId ? { primeiro: 0, segundo: 3 } : { primeiro: 3, segundo: 0 };
}

/**
 * Marca a partida como W.O. de quem não jogou. Sem gols informados, usa o placar padrão
 * (3 x 0 para o adversário). O W.O. conta na classificação como partida normal.
 */
export const marcarWO = alteracao(function marcarWO(
  estado: EstadoTorneio,
  partidaId: string,
  ausenteId: string,
  golsPrimeiro?: number,
  golsSegundo?: number,
): Resultado {
  return alterarPartida(estado, partidaId, (p) => {
    if (ausenteId !== p.primeiro && ausenteId !== p.segundo) {
      return { codigo: "participante-inexistente", mensagem: "Escolha um dos dois participantes da partida." };
    }
    const placar =
      golsPrimeiro === undefined || golsSegundo === undefined
        ? placarPadraoDoWO(p, ausenteId)
        : { primeiro: golsPrimeiro, segundo: golsSegundo };
    return validarPlacarDoWO(p, ausenteId, placar) ?? { ...p, wo: ausenteId, placar };
  });
});

/** Transforma um W.O. em partida normal, mantendo o placar registrado. */
export const desmarcarWO = alteracao(function desmarcarWO(estado: EstadoTorneio, partidaId: string): Resultado {
  return alterarPartida(estado, partidaId, (p) => ({ ...p, wo: null }));
});

/** Apaga o placar (e o W.O., se houver), devolvendo a partida ao estado de não jogada. */
export const apagarPlacar = alteracao(function apagarPlacar(estado: EstadoTorneio, partidaId: string): Resultado {
  return alterarPartida(estado, partidaId, (p) => ({ ...p, placar: null, wo: null }));
});

// ── Classificação ────────────────────────────────────────────────────────

const PONTOS_VITORIA = 3;
const PONTOS_EMPATE = 1;

type Estatisticas = Omit<LinhaClassificacao, "posicao" | "participanteId" | "nome">;

/** Pontos, vitórias, saldo e gols marcados, nessa ordem; negativo se `a` fica na frente. */
function compararPorCriterios(a: Estatisticas, b: Estatisticas): number {
  return b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro;
}

/**
 * A classificação atual, com todos os participantes desde o início.
 * Ordem: pontos, vitórias, saldo de gols, gols marcados e confronto direto (uma
 * mini-classificação, pelos mesmos critérios, só com as partidas entre os empatados;
 * se ela separa só alguns, é refeita só entre os que continuam empatados).
 * Quem continua empatado em tudo fica na mesma posição (posição dividida), na ordem de cadastro.
 */
export function classificacao(estado: EstadoTorneio): LinhaClassificacao[] {
  return aplicarDesempate(classificacaoPorCriterios(estado), POSICAO_DOS_PONTOS_CORRIDOS, situacaoDoDesempate(estado));
}

/** A classificação só pelos critérios, sem considerar o desempate do 1º lugar. */
function classificacaoPorCriterios(estado: EstadoTorneio): LinhaClassificacao[] {
  return classificarPorCriterios(estado.participantes, todasAsPartidas(estado));
}

/** A classificação dos participantes dados, só pelos critérios, contando as partidas dadas. */
function classificarPorCriterios(
  participantes: readonly Participante[],
  partidas: readonly Partida[],
): LinhaClassificacao[] {
  const linhas = estatisticas(participantes, partidas);

  // sort é estável: empatados mantêm a ordem de cadastro.
  const ordenadas = [...linhas.values()].sort(compararPorCriterios);
  const resultado: LinhaClassificacao[] = [];
  let posicao = 1;
  for (const empatados of agruparEmpatados(ordenadas, compararPorCriterios)) {
    resultado.push(...desempatarPorConfronto(empatados, partidas, posicao));
    posicao += empatados.length;
  }
  return resultado;
}

/** Divide uma lista já ordenada em grupos consecutivos que empatam na comparação dada. */
function agruparEmpatados<T>(ordenadas: readonly T[], comparar: (a: T, b: T) => number): T[][] {
  const grupos: T[][] = [];
  for (const item of ordenadas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && comparar(ultimo[0]!, item) === 0) ultimo.push(item);
    else grupos.push([item]);
  }
  return grupos;
}

/**
 * Ordena e posiciona empatados pelo confronto direto, a partir da posição dada: uma
 * mini-classificação só com as partidas entre eles. Se ela separa só alguns, é refeita
 * só entre os que continuam empatados, até separar todos ou não haver mais diferença
 * (posição dividida).
 */
function desempatarPorConfronto(
  empatados: LinhaClassificacao[],
  partidas: readonly Partida[],
  posicao: number,
): LinhaClassificacao[] {
  const ids = new Set(empatados.map((l) => l.participanteId));
  const confronto = estatisticas(
    empatados.map((l) => ({ id: l.participanteId, nome: l.nome })),
    partidas.filter((p) => ids.has(p.primeiro) && ids.has(p.segundo)),
  );
  const doConfronto = (l: LinhaClassificacao) => confronto.get(l.participanteId)!;
  const compararConfronto = (a: LinhaClassificacao, b: LinhaClassificacao) =>
    compararPorCriterios(doConfronto(a), doConfronto(b));
  const grupos = agruparEmpatados([...empatados].sort(compararConfronto), compararConfronto);
  if (grupos.length === 1) {
    for (const linha of empatados) linha.posicao = posicao;
    return empatados;
  }
  const resultado: LinhaClassificacao[] = [];
  for (const grupo of grupos) {
    resultado.push(...desempatarPorConfronto(grupo, partidas, posicao));
    posicao += grupo.length;
  }
  return resultado;
}

// ── Desempate de uma posição ─────────────────────────────────────────────
//
// O mecanismo de desempate recebe uma classificação (só pelos critérios), a posição a
// decidir e o desempate guardado para ela. Quem chama garante que todas as partidas que
// contam para essa classificação já têm placar; antes disso, passa uma classificação vazia.

/** Ids empatados em todos os critérios na posição dada, ou [] se ninguém divide essa posição. */
function empatadosNaPosicao(linhas: readonly LinhaClassificacao[], posicao: number): string[] {
  const naPosicao = linhas.filter((l) => l.posicao === posicao);
  return naPosicao.length >= 2 ? naPosicao.map((l) => l.participanteId) : [];
}

/** O desempate guardado, se ainda corresponde à posição e aos empatados de agora (um placar corrigido pode desfazê-lo). */
function desempateValido(
  guardado: DesempateDePosicao | null,
  posicao: number,
  empatados: readonly string[],
): DesempateDePosicao | null {
  if (!guardado || guardado.posicao !== posicao) return null;
  const mesmos =
    guardado.empatados.length === empatados.length && guardado.empatados.every((id, i) => id === empatados[i]);
  return mesmos ? guardado : null;
}

/** Se o desempate guardado ainda corresponde ao empate na sua posição da classificação dada. */
function desempateAindaVale(linhas: readonly LinhaClassificacao[], guardado: DesempateDePosicao): boolean {
  return desempateValido(guardado, guardado.posicao, empatadosNaPosicao(linhas, guardado.posicao)) !== null;
}

/**
 * A situação de uma posição da classificação dada, com o desempate guardado para ela.
 * Só há desempate quando dois ou mais estão empatados em todos os critérios nessa posição.
 */
function situacaoNaPosicao(
  linhas: readonly LinhaClassificacao[],
  posicao: number,
  guardado: DesempateDePosicao | null,
): SituacaoDoDesempate {
  const empatados = empatadosNaPosicao(linhas, posicao);
  if (empatados.length === 0) return { tipo: "sem-empate" };
  const desempate = desempateValido(guardado, posicao, empatados);
  if (!desempate) return { tipo: "aguardando-escolha", empatados };
  if (desempate.escolha === "posicao-dividida") {
    return { tipo: "resolvido", escolha: "posicao-dividida", empatados, campeoes: empatados, partidas: [] };
  }
  const { partidas } = desempate;
  if (partidas.length === 0) return { tipo: "aguardando-sorteio", empatados };
  const vencedores = partidas.map(vencedorDoDesempate);
  // Cada partida elimina um: com n empatados, o desempate termina depois de n - 1 partidas.
  const completo = partidas.length === empatados.length - 1;
  if (!completo || vencedores.some((v) => v === null)) return { tipo: "em-disputa", empatados, partidas };
  // A última partida é a que decide a posição (a final, num mata-mata).
  const vencedor = vencedores[vencedores.length - 1]!;
  return { tipo: "resolvido", escolha: "partida-de-desempate", empatados, campeoes: [vencedor], partidas };
}

/**
 * Aplica à classificação um desempate resolvido por partida de desempate: ela só define
 * a posição decidida, então o vencedor fica com ela e os demais empatados, com a seguinte.
 */
function aplicarDesempate(
  linhas: LinhaClassificacao[],
  posicao: number,
  situacao: SituacaoDoDesempate,
): LinhaClassificacao[] {
  if (situacao.tipo !== "resolvido" || situacao.escolha !== "partida-de-desempate") return linhas;
  const vencedor = situacao.campeoes[0];
  const empatados = new Set(situacao.empatados);
  for (const linha of linhas) {
    if (empatados.has(linha.participanteId)) linha.posicao = linha.participanteId === vencedor ? posicao : posicao + 1;
  }
  return [...linhas].sort((a, b) => a.posicao - b.posicao);
}

/**
 * Um desempate novo para os empatados numa posição. Com dois empatados e a partida de
 * desempate, a partida é entre eles; com três ou mais, o sorteio de desempate monta o mata-mata.
 */
function novoDesempate(
  posicao: number,
  empatados: readonly string[],
  escolha: EscolhaDeDesempate,
  prefixo = "",
): DesempateDePosicao {
  const partidas: PartidaDeDesempate[] =
    escolha === "partida-de-desempate" && empatados.length === 2
      ? [{ id: `${prefixo}d1`, primeiro: empatados[0]!, segundo: empatados[1]!, placar: null, penaltis: null }]
      : [];
  return { posicao, escolha, empatados: [...empatados], partidas, sorteio: null };
}

/**
 * O sorteio de desempate: sorteia a ordem dos empatados e monta o mata-mata. O resultado fica guardado.
 * prefixo: vai à frente dos ids das partidas, para que sejam únicos quando há vários desempates.
 */
function sortearMataMata<D extends DesempateDePosicao>(desempate: D, aleatorio: Aleatorio, prefixo = ""): D {
  const sorteio = embaralhar(desempate.empatados, aleatorio);
  return { ...desempate, sorteio, partidas: montarMataMata(sorteio, [], prefixo) };
}

/** Se o placar empatar, os pênaltis são obrigatórios e não podem empatar. */
function validarPlacarDoDesempate(golsPrimeiro: number, golsSegundo: number, penaltis: Placar | null): ErroDeRegra | null {
  if (!golsValidos(golsPrimeiro) || !golsValidos(golsSegundo)) return GOLS_INVALIDOS;
  if (golsPrimeiro !== golsSegundo) return null;
  if (!penaltis) {
    return { codigo: "penaltis-obrigatorios", mensagem: "Empate na partida de desempate: lance o placar dos pênaltis." };
  }
  if (!golsValidos(penaltis.primeiro) || !golsValidos(penaltis.segundo)) {
    return { codigo: "placar-invalido", mensagem: "Os pênaltis precisam ser números inteiros, de 0 para cima." };
  }
  if (penaltis.primeiro === penaltis.segundo) {
    return { codigo: "penaltis-empatados", mensagem: "Os pênaltis não podem terminar empatados: alguém precisa vencer." };
  }
  return null;
}

/**
 * Registra um placar já validado numa partida do desempate (que precisa existir nele).
 * Se não empatou, os pênaltis são ignorados. No mata-mata do sorteio, o vencedor avança:
 * monta a fase seguinte ou corrige as já montadas.
 */
function comPlacarNoDesempate<D extends DesempateDePosicao>(
  desempate: D,
  partidaId: string,
  placar: Placar,
  penaltis: Placar | null,
  prefixo = "",
): D {
  const empatou = placar.primeiro === placar.segundo;
  const partidas = desempate.partidas.map((p) =>
    p.id === partidaId ? { ...p, placar: { ...placar }, penaltis: empatou && penaltis ? { ...penaltis } : null } : p,
  );
  return { ...desempate, partidas: desempate.sorteio ? montarMataMata(desempate.sorteio, partidas, prefixo) : partidas };
}

/** O vencedor de uma partida de desempate, no placar ou nos pênaltis; null se ainda não foi jogada. */
function vencedorDoDesempate(partida: PartidaDeDesempate): string | null {
  const decisivo = partida.placar && partida.placar.primeiro === partida.placar.segundo ? partida.penaltis : partida.placar;
  if (!decisivo || decisivo.primeiro === decisivo.segundo) return null;
  return decisivo.primeiro > decisivo.segundo ? partida.primeiro : partida.segundo;
}

/**
 * As partidas do mata-mata, a partir da ordem sorteada e das partidas já guardadas.
 * Em cada fase, os participantes se enfrentam aos pares, na ordem; quem sobra sem par
 * espera e entra primeiro na fase seguinte. Uma fase só é montada quando a anterior
 * terminou. Partidas cujos participantes mudaram (placar corrigido) voltam sem placar.
 */
function montarMataMata(
  sorteio: readonly string[],
  guardadas: readonly PartidaDeDesempate[],
  prefixo = "",
): PartidaDeDesempate[] {
  return fasesDoMataMata(sorteio, guardadas, prefixo).flatMap((f) => f.partidas);
}

function fasesDoMataMata(
  sorteio: readonly string[],
  guardadas: readonly PartidaDeDesempate[],
  prefixo = "",
): FaseDoMataMata[] {
  const fases: FaseDoMataMata[] = [];
  let montadas = 0;
  let vivos = [...sorteio];
  while (vivos.length >= 2) {
    const partidas: PartidaDeDesempate[] = [];
    for (let i = 0; i + 1 < vivos.length; i += 2) {
      const id = `${prefixo}d${montadas + partidas.length + 1}`;
      const [primeiro, segundo] = [vivos[i]!, vivos[i + 1]!];
      const anterior = guardadas.find((p) => p.id === id);
      const mesma = anterior && anterior.primeiro === primeiro && anterior.segundo === segundo;
      partidas.push(mesma ? anterior : { id, primeiro, segundo, placar: null, penaltis: null });
    }
    const espera = vivos.length % 2 === 1 ? vivos[vivos.length - 1]! : null;
    fases.push({ numero: fases.length + 1, partidas, espera });
    montadas += partidas.length;
    const vencedores = partidas.map(vencedorDoDesempate);
    if (vencedores.some((v) => v === null)) break;
    vivos = [...(espera ? [espera] : []), ...(vencedores as string[])];
  }
  return fases;
}

/** Uma fase do mata-mata do sorteio de desempate. */
export interface FaseDoMataMata {
  numero: number;
  partidas: PartidaDeDesempate[];
  /** Quem ficou sem par nesta fase e espera na seguinte; null se ninguém. */
  espera: string | null;
}

/** O desempate já tem partidas montadas: em disputa ou resolvido (com posição dividida, sem partidas). */
export function desempateEmAndamentoOuResolvido(
  situacao: SituacaoDoDesempate,
): situacao is Extract<SituacaoDoDesempate, { tipo: "em-disputa" | "resolvido" }> {
  return situacao.tipo === "em-disputa" || situacao.tipo === "resolvido";
}

// ── Desempate do 1º lugar dos pontos corridos ────────────────────────────

/** Nos pontos corridos, o desempate decide o 1º lugar. */
const POSICAO_DOS_PONTOS_CORRIDOS = 1;

function todasComPlacar(estado: EstadoTorneio): boolean {
  const partidas = todasAsPartidas(estado);
  return partidas.length > 0 && partidas.every((p) => p.placar !== null);
}

/** A classificação por critérios que o desempate considera: vazia enquanto falta placar em alguma partida. */
function classificacaoParaDesempate(estado: EstadoTorneio): LinhaClassificacao[] {
  // O desempate do 1º lugar é só dos pontos corridos (nos grupos, cada grupo tem o seu).
  if (estado.formato !== "pontos-corridos") return [];
  if (estado.status === "inscricoes" || !todasComPlacar(estado)) return [];
  return classificacaoPorCriterios(estado);
}

/**
 * A situação do desempate do 1º lugar. Só há desempate quando todas as partidas do
 * torneio têm placar e dois ou mais continuam empatados em todos os critérios.
 */
export function situacaoDoDesempate(estado: EstadoTorneio): SituacaoDoDesempate {
  return situacaoNaPosicao(classificacaoParaDesempate(estado), POSICAO_DOS_PONTOS_CORRIDOS, estado.desempate);
}

/** Apaga a escolha guardada quando ela deixou de corresponder ao empate atual no 1º lugar. */
function descartarDesempateObsoleto(estado: EstadoTorneio): EstadoTorneio {
  if (!estado.desempate || desempateAindaVale(classificacaoParaDesempate(estado), estado.desempate)) return estado;
  return { ...estado, desempate: null };
}

/**
 * O organizador escolhe como resolver o empate no 1º lugar: partida de desempate ou
 * posição dividida. Só vale enquanto a escolha está pendente.
 */
export const escolherDesempate = alteracao(function escolherDesempate(estado: EstadoTorneio, escolha: EscolhaDeDesempate): Resultado {
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo !== "aguardando-escolha") {
    return falha("sem-desempate-pendente", "Não há empate no 1º lugar esperando uma escolha.");
  }
  return sucesso({ ...estado, desempate: novoDesempate(POSICAO_DOS_PONTOS_CORRIDOS, situacao.empatados, escolha) });
});

/**
 * O sorteio de desempate: com 3 ou mais empatados e a partida de desempate escolhida,
 * sorteia a ordem dos empatados e monta o mata-mata. O resultado fica guardado.
 */
export const sortearDesempate = alteracao(function sortearDesempate(estado: EstadoTorneio, aleatorio: Aleatorio): Resultado {
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo !== "aguardando-sorteio" || !estado.desempate) {
    return falha("sem-sorteio-pendente", "Não há sorteio de desempate a fazer.");
  }
  return sucesso({ ...estado, desempate: sortearMataMata(estado.desempate, aleatorio) });
});

/**
 * O resultado do sorteio de desempate, para mostrar na página: a ordem sorteada e as
 * fases do mata-mata já montadas. null se não houve sorteio (ou ele deixou de valer).
 */
export function sorteioDoDesempate(estado: EstadoTorneio): { ordem: string[]; fases: FaseDoMataMata[] } | null {
  const situacao = situacaoDoDesempate(estado);
  const sorteio = estado.desempate?.sorteio;
  if (!sorteio || !desempateEmAndamentoOuResolvido(situacao)) return null;
  return { ordem: [...sorteio], fases: fasesDoMataMata(sorteio, situacao.partidas) };
}

/**
 * Lança ou corrige o placar de uma partida de desempate. Se o placar empatar, os
 * pênaltis são obrigatórios e não podem empatar; se não empatar, são ignorados.
 */
export const lancarPlacarDoDesempate = alteracao(function lancarPlacarDoDesempate(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
  penaltis: Placar | null = null,
): Resultado {
  const invalido = validarPlacarDoDesempate(golsPrimeiro, golsSegundo, penaltis);
  if (invalido) return { ok: false, erro: invalido };
  const situacao = situacaoDoDesempate(estado);
  const desempate = estado.desempate;
  if (!desempate || !desempateEmAndamentoOuResolvido(situacao) || !desempate.partidas.some((p) => p.id === partidaId)) {
    return falha("partida-inexistente", "Essa partida de desempate não existe.");
  }
  const placar = { primeiro: golsPrimeiro, segundo: golsSegundo };
  return sucesso({ ...estado, desempate: comPlacarNoDesempate(desempate, partidaId, placar, penaltis) });
});

// ── Desempate nos grupos ─────────────────────────────────────────────────
//
// Num grupo, o empate em tudo que decide o cruzamento (1º e 2º) ou quem avança (2º e 3º)
// vai obrigatoriamente para partida de desempate (com sorteio de desempate se forem 3 ou
// mais). Os demais empates ficam como posição dividida. Com 3 ou mais empatados no 1º
// lugar, o desempate do 1º só define o 1º: os que sobram, empatados no 2º, têm o seu.

/** Um desempate de grupo guardado: o desempate de uma posição, com a letra do grupo. */
export interface DesempateDeGrupo extends DesempateDePosicao {
  grupo: string;
}

/** A situação de um desempate de grupo, para mostrar na página e decidir o que falta. */
export interface DesempateDoGrupo {
  grupo: string;
  /** 1: decide o 1º e o 2º (cruzamento). 2: decide o 2º e o 3º (quem avança). */
  posicao: number;
  /** Nunca "sem-empate" nem "aguardando-escolha": nos grupos a partida de desempate é obrigatória. */
  situacao: SituacaoDoDesempate;
  /** O sorteio de desempate (3 ou mais empatados), com as fases já montadas; null sem sorteio. */
  sorteio: { ordem: string[]; fases: FaseDoMataMata[] } | null;
}

/** As posições de um grupo cujo empate precisa ser decidido em campo. */
const POSICOES_DECIDIDAS_NO_GRUPO = [1, 2] as const;

/** Vai à frente dos ids das partidas de desempate de um grupo, para que sejam únicos no torneio. */
function prefixoNoGrupo(grupo: string, posicao: number): string {
  return `${grupo}${posicao}-`;
}

/** Um desempate de grupo valendo agora: o guardado, ou um novo derivado do empate atual. */
interface DesempateVigente {
  vigente: DesempateDeGrupo;
  situacao: SituacaoDoDesempate;
}

/**
 * Aplica os desempates à classificação por critérios de um grupo completo, posição por
 * posição. O desempate do 2º só é considerado depois que o do 1º estiver resolvido.
 */
function desempatarGrupo(
  grupo: GrupoPorCriterios,
  guardados: readonly DesempateDeGrupo[],
): { classificacao: LinhaClassificacao[]; desempates: DesempateVigente[] } {
  let linhas = grupo.classificacao;
  const desempates: DesempateVigente[] = [];
  if (!grupo.completo) return { classificacao: linhas, desempates };
  for (const posicao of POSICOES_DECIDIDAS_NO_GRUPO) {
    const empatados = empatadosNaPosicao(linhas, posicao);
    if (empatados.length === 0) continue;
    const guardado = guardados.find((d) => d.grupo === grupo.letra && d.posicao === posicao) ?? null;
    const vigente: DesempateDeGrupo = (desempateValido(guardado, posicao, empatados) as DesempateDeGrupo | null) ?? {
      ...novoDesempate(posicao, empatados, "partida-de-desempate", prefixoNoGrupo(grupo.letra, posicao)),
      grupo: grupo.letra,
    };
    const situacao = situacaoNaPosicao(linhas, posicao, vigente);
    desempates.push({ vigente, situacao });
    linhas = aplicarDesempate(linhas, posicao, situacao);
    if (situacao.tipo !== "resolvido") break;
  }
  return { classificacao: linhas, desempates };
}

/** Cada grupo, com a classificação por critérios e os desempates que valem agora. */
function gruposDesempatados(estado: EstadoTorneio) {
  const porCriterios = gruposComClassificacao(
    estado.grupos,
    estado.participantes,
    estado.status === "inscricoes" ? [] : todasAsPartidas(estado),
    classificarPorCriterios,
  );
  return porCriterios.map((grupo) => ({ grupo, ...desempatarGrupo(grupo, estado.desempatesDosGrupos) }));
}

function paraMostrar({ vigente, situacao }: DesempateVigente): DesempateDoGrupo {
  const sorteio =
    vigente.sorteio && desempateEmAndamentoOuResolvido(situacao)
      ? {
          ordem: [...vigente.sorteio],
          fases: fasesDoMataMata(vigente.sorteio, situacao.partidas, prefixoNoGrupo(vigente.grupo, vigente.posicao)),
        }
      : null;
  return { grupo: vigente.grupo, posicao: vigente.posicao, situacao, sorteio };
}

/** Os desempates de todos os grupos (pendentes ou resolvidos), na ordem dos grupos e das posições. */
export function desempatesDosGrupos(estado: EstadoTorneio): DesempateDoGrupo[] {
  return gruposDesempatados(estado).flatMap((g) => g.desempates.map(paraMostrar));
}

/** Se algum grupo tem desempate ainda não resolvido (falta sorteio ou placar de partida de desempate). */
export function haDesempatePendenteNosGrupos(estado: EstadoTorneio): boolean {
  return desempatesDosGrupos(estado).some((d) => d.situacao.tipo !== "resolvido");
}

/** Guarda o desempate de grupo no lugar do anterior da mesma posição do mesmo grupo. */
function guardarDesempateDoGrupo(estado: EstadoTorneio, desempate: DesempateDeGrupo): EstadoTorneio {
  const outros = estado.desempatesDosGrupos.filter((d) => d.grupo !== desempate.grupo || d.posicao !== desempate.posicao);
  return { ...estado, desempatesDosGrupos: [...outros, desempate] };
}

/** Apaga os desempates de grupo guardados que não correspondem mais a um empate atual. */
function descartarDesempatesDosGruposObsoletos(estado: EstadoTorneio): EstadoTorneio {
  if (estado.desempatesDosGrupos.length === 0) return estado;
  const vigentes = new Set(gruposDesempatados(estado).flatMap((g) => g.desempates.map((d) => d.vigente)));
  const validos = estado.desempatesDosGrupos.filter((d) => vigentes.has(d));
  return validos.length === estado.desempatesDosGrupos.length ? estado : { ...estado, desempatesDosGrupos: validos };
}

/** O sorteio de desempate de um grupo: com 3 ou mais empatados na posição, monta o mata-mata entre eles. */
export const sortearDesempateDoGrupo = alteracao(function sortearDesempateDoGrupo(
  estado: EstadoTorneio,
  grupo: string,
  posicao: number,
  aleatorio: Aleatorio,
): Resultado {
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  const desempate = gruposDesempatados(estado)
    .flatMap((g) => g.desempates)
    .find((d) => d.vigente.grupo === grupo && d.vigente.posicao === posicao);
  if (!desempate || desempate.situacao.tipo !== "aguardando-sorteio") {
    return falha("sem-sorteio-pendente", "Não há sorteio de desempate a fazer nesse grupo.");
  }
  return sucesso(guardarDesempateDoGrupo(estado, sortearMataMata(desempate.vigente, aleatorio, prefixoNoGrupo(grupo, posicao))));
});

/**
 * Lança ou corrige o placar de uma partida de desempate de um grupo. Se o placar empatar,
 * os pênaltis são obrigatórios e não podem empatar; se não empatar, são ignorados.
 */
export const lancarPlacarDoDesempateDoGrupo = alteracao(function lancarPlacarDoDesempateDoGrupo(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
  penaltis: Placar | null = null,
): Resultado {
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  const invalido = validarPlacarDoDesempate(golsPrimeiro, golsSegundo, penaltis);
  if (invalido) return { ok: false, erro: invalido };
  const desempate = gruposDesempatados(estado)
    .flatMap((g) => g.desempates)
    .find(
      ({ situacao }) => desempateEmAndamentoOuResolvido(situacao) && situacao.partidas.some((p) => p.id === partidaId),
    );
  if (!desempate) return falha("partida-inexistente", "Essa partida de desempate não existe.");
  const { vigente } = desempate;
  const placar = { primeiro: golsPrimeiro, segundo: golsSegundo };
  const prefixo = prefixoNoGrupo(vigente.grupo, vigente.posicao);
  return sucesso(guardarDesempateDoGrupo(estado, comPlacarNoDesempate(vigente, partidaId, placar, penaltis, prefixo)));
});

/** Estatísticas de cada participante, contando só as partidas dadas que já têm placar. */
function estatisticas(
  participantes: readonly Participante[],
  partidas: readonly Partida[],
): Map<string, LinhaClassificacao> {
  const linhas = new Map<string, LinhaClassificacao>(
    participantes.map((p) => [
      p.id,
      {
        posicao: 0,
        participanteId: p.id,
        nome: p.nome,
        pontos: 0,
        jogos: 0,
        vitorias: 0,
        empates: 0,
        derrotas: 0,
        golsPro: 0,
        golsContra: 0,
        saldo: 0,
      },
    ]),
  );

  const registrar = (id: string, marcados: number, sofridos: number) => {
    const linha = linhas.get(id);
    if (!linha) return;
    linha.jogos += 1;
    linha.golsPro += marcados;
    linha.golsContra += sofridos;
    linha.saldo = linha.golsPro - linha.golsContra;
    if (marcados > sofridos) {
      linha.vitorias += 1;
      linha.pontos += PONTOS_VITORIA;
    } else if (marcados === sofridos) {
      linha.empates += 1;
      linha.pontos += PONTOS_EMPATE;
    } else {
      linha.derrotas += 1;
    }
  };

  for (const partida of partidas) {
    if (!partida.placar) continue;
    registrar(partida.primeiro, partida.placar.primeiro, partida.placar.segundo);
    registrar(partida.segundo, partida.placar.segundo, partida.placar.primeiro);
  }
  return linhas;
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

export const adicionarParticipante = alteracao(function adicionarParticipante(estado: EstadoTorneio, nome: string): Resultado {
  if (estado.status !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  const validado = validarNome(estado, nome);
  if (typeof validado !== "string") return { ok: false, erro: validado };
  const novo: Participante = { id: `p${estado.proximoIdParticipante}`, nome: validado };
  return sucesso({
    ...estado,
    participantes: [...estado.participantes, novo],
    proximoIdParticipante: estado.proximoIdParticipante + 1,
  });
});

export const renomearParticipante = alteracao(function renomearParticipante(estado: EstadoTorneio, id: string, novoNome: string): Resultado {
  if (estado.status !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  if (!estado.participantes.some((p) => p.id === id)) {
    return falha("participante-inexistente", "Esse participante não existe mais.");
  }
  const validado = validarNome(estado, novoNome, id);
  if (typeof validado !== "string") return { ok: false, erro: validado };
  return sucesso({
    ...estado,
    participantes: estado.participantes.map((p) => (p.id === id ? { ...p, nome: validado } : p)),
  });
});

export const removerParticipante = alteracao(function removerParticipante(estado: EstadoTorneio, id: string): Resultado {
  if (estado.status !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  if (!estado.participantes.some((p) => p.id === id)) {
    return falha("participante-inexistente", "Esse participante não existe mais.");
  }
  return sucesso({ ...estado, participantes: estado.participantes.filter((p) => p.id !== id) });
});

// ── Encerramento ─────────────────────────────────────────────────────────

/**
 * O torneio pode ser encerrado: nos pontos corridos, quando todas as partidas têm placar e
 * o 1º lugar está decidido; no mata-mata (inclusive o que vem depois da fase de grupos),
 * quando a final e, se houver, a disputa de 3º lugar têm placar.
 */
export function podeEncerrar(estado: EstadoTorneio): boolean {
  if (estado.status !== "em-andamento") return false;
  if (temMataMata(estado)) return estado.chave !== null && podioDe(estado.chave) !== null;
  if (estado.formato !== "pontos-corridos" || !todasComPlacar(estado)) return false;
  const { tipo } = situacaoDoDesempate(estado);
  return tipo === "sem-empate" || tipo === "resolvido";
}

/** Se o torneio termina num mata-mata: o formato mata-mata ou os grupos e mata-mata. */
function temMataMata(estado: EstadoTorneio): boolean {
  return estado.formato === "mata-mata" || estado.formato === "grupos-e-mata-mata";
}

function motivoParaNaoEncerrar(estado: EstadoTorneio): string {
  if (estado.formato === "grupos-e-mata-mata" && !faseDeGruposEncerrada(estado)) {
    return "Encerre a fase de grupos e jogue o mata-mata antes de encerrar o torneio.";
  }
  return temMataMata(estado)
    ? "O mata-mata só pode ser encerrado quando a final e, se houver, a disputa de 3º lugar têm placar."
    : "O torneio só pode ser encerrado quando todas as partidas têm placar e o 1º lugar está decidido.";
}

/** Encerra o torneio. Depois disso, nenhuma alteração é aceita. */
export const encerrarTorneio = alteracao(function encerrarTorneio(estado: EstadoTorneio): Resultado {
  if (!podeEncerrar(estado)) return falha("nao-pode-encerrar", motivoParaNaoEncerrar(estado));
  return sucesso({ ...estado, status: "encerrado" });
});

/**
 * Os campeões anunciados (ids), só depois do encerramento: o 1º colocado, o vencedor
 * da partida de desempate ou, com posição dividida, todos os empatados no 1º lugar.
 * No mata-mata (inclusive o que vem depois da fase de grupos), o vencedor da final.
 */
export function campeoes(estado: EstadoTorneio): string[] {
  if (estado.status !== "encerrado") return [];
  if (temMataMata(estado)) {
    const premiados = podio(estado);
    return premiados ? [premiados.campeao] : [];
  }
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo === "resolvido") return [...situacao.campeoes];
  return classificacao(estado)
    .filter((l) => l.posicao === 1)
    .map((l) => l.participanteId);
}

/**
 * O pódio do mata-mata, só depois do encerramento: campeão, vice e, se houve disputa de
 * 3º lugar, o vencedor dela. Vale para qualquer torneio que termine num mata-mata; null nos demais.
 */
export function podio(estado: EstadoTorneio): Podio | null {
  if (estado.status !== "encerrado" || !estado.chave) return null;
  return podioDe(estado.chave);
}
