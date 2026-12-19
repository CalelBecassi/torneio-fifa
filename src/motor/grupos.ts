// Parte interna do motor: a fase de grupos do formato grupos e mata-mata.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts; o que precisa do resto do motor (geração de
// rodadas, classificação) recebe como parâmetro, para não criar dependência circular.
// Reaproveita a montagem do mata-mata (mata-mata.ts), para a chave provisória, e o
// mecanismo de desempate de uma posição (desempate.ts), para os desempates dos grupos.

import {
  aplicarDesempate,
  desempateEmAndamentoOuResolvido,
  desempateValido,
  empatadosNaPosicao,
  fasesDoMataMata,
  novoDesempate,
  situacaoNaPosicao,
  type FaseDoSorteioDeDesempate,
} from "./desempate";
import { fasesDe, montarChave } from "./mata-mata";
import { gerarRodadas } from "./rodadas";
import type {
  DesempateDePosicao,
  LinhaClassificacao,
  Modalidade,
  Participante,
  Partida,
  Rodada,
  SituacaoDoDesempate,
} from "./torneio";

/** Um grupo sorteado ao iniciar: a letra que o identifica e seus participantes (ids). */
export interface Grupo {
  letra: string;
  participantes: string[];
}

/** Um grupo com a sua classificação só pelos critérios de desempate, sem as partidas de desempate. */
export interface GrupoPorCriterios extends Grupo {
  classificacao: LinhaClassificacao[];
  /** Se todas as partidas do grupo já têm placar. */
  completo: boolean;
}

/**
 * Um grupo com a sua classificação atual, já com os desempates resolvidos aplicados,
 * e os desempates que o grupo precisa (pendentes ou resolvidos).
 */
export interface GrupoComClassificacao extends Grupo {
  classificacao: LinhaClassificacao[];
  /** Os desempates do grupo, na ordem das posições; vazio enquanto falta placar ou sem empate que decida algo. */
  desempates: DesempateDoGrupo[];
}

/** Uma partida de grupo, identificada pela letra do grupo. */
export interface PartidaDeGrupo extends Partida {
  grupo: string;
}

/** A folga de um grupo com número ímpar de participantes numa rodada. */
export interface FolgaDeGrupo {
  grupo: string;
  participanteId: string;
}

/** Uma rodada da fase de grupos: as partidas de todos os grupos, numeradas em conjunto. */
export interface RodadaDosGrupos {
  numero: number;
  partidas: PartidaDeGrupo[];
  /** Uma por grupo com número ímpar de participantes que joga nesta rodada. */
  folgas: FolgaDeGrupo[];
}

/** Cada grupo precisa de pelo menos 3 participantes, para haver disputa de verdade. */
export const MINIMO_POR_GRUPO = 3;

const LETRAS = "ABCDEFGH";

/**
 * Distribui os participantes, já na ordem sorteada, pelos grupos: um para cada grupo,
 * em sequência, de modo que os tamanhos diferem em no máximo 1.
 */
export function distribuirEmGrupos(sorteados: readonly string[], numeroDeGrupos: number): Grupo[] {
  const grupos: Grupo[] = Array.from({ length: numeroDeGrupos }, (_, i) => ({ letra: LETRAS[i]!, participantes: [] }));
  sorteados.forEach((id, i) => grupos[i % numeroDeGrupos]!.participantes.push(id));
  return grupos;
}

/**
 * As rodadas da fase de grupos, numeradas em conjunto: a rodada n reúne a rodada n de
 * cada grupo. As partidas ganham a letra do grupo e um id único no torneio.
 * Cada grupo é um pontos corridos interno, na modalidade dada.
 */
export function gerarRodadasDosGrupos(grupos: readonly Grupo[], modalidade: Modalidade): Rodada[] {
  const porGrupo = grupos.map((g) => ({ letra: g.letra, rodadas: gerarRodadas(g.participantes, modalidade) }));
  const total = Math.max(0, ...porGrupo.map((g) => g.rodadas.length));
  return Array.from({ length: total }, (_, r) => ({
    numero: r + 1,
    folga: null,
    partidas: porGrupo.flatMap(({ letra, rodadas }) =>
      (rodadas[r]?.partidas ?? []).map(
        (p, i): PartidaDeGrupo => ({ ...p, id: `r${r + 1}-${letra}${i + 1}`, grupo: letra }),
      ),
    ),
  }));
}

/** O grupo de uma partida guardada nas rodadas dos grupos. */
function grupoDaPartida(partida: Partida): string {
  return (partida as Partial<PartidaDeGrupo>).grupo ?? "";
}

/**
 * As rodadas guardadas, vistas como rodadas dos grupos: cada partida com seu grupo e a
 * folga de cada grupo ímpar que joga na rodada (quem do grupo não está em nenhuma partida).
 */
export function rodadasComFolgas(grupos: readonly Grupo[], rodadas: readonly Rodada[]): RodadaDosGrupos[] {
  return rodadas.map((rodada) => {
    const partidas = rodada.partidas.map((p) => ({ ...p, grupo: grupoDaPartida(p) }));
    const folgas: FolgaDeGrupo[] = [];
    for (const grupo of grupos) {
      const doGrupo = partidas.filter((p) => p.grupo === grupo.letra);
      if (grupo.participantes.length % 2 === 0 || doGrupo.length === 0) continue;
      const jogam = new Set(doGrupo.flatMap((p) => [p.primeiro, p.segundo]));
      const folga = grupo.participantes.find((id) => !jogam.has(id));
      if (folga) folgas.push({ grupo: grupo.letra, participanteId: folga });
    }
    return { numero: rodada.numero, partidas, folgas };
  });
}

/**
 * Cada grupo com a sua classificação, só com os seus participantes e as suas partidas.
 * classificar: a classificação dos pontos corridos (pontos e critérios de desempate).
 */
export function gruposComClassificacao(
  grupos: readonly Grupo[],
  participantes: readonly Participante[],
  partidas: readonly Partida[],
  classificar: (participantes: readonly Participante[], partidas: readonly Partida[]) => LinhaClassificacao[],
): GrupoPorCriterios[] {
  return grupos.map((grupo) => {
    const membros = new Set(grupo.participantes);
    const doGrupo = partidas.filter((p) => grupoDaPartida(p) === grupo.letra);
    return {
      letra: grupo.letra,
      participantes: [...grupo.participantes],
      classificacao: classificar(
        participantes.filter((p) => membros.has(p.id)),
        doGrupo,
      ),
      completo: doGrupo.length > 0 && doGrupo.every((p) => p.placar !== null),
    };
  });
}

/**
 * O cruzamento fixo estilo Copa: recebe, por grupo (na ordem das letras), a lista
 * ordenada de classificados e devolve a ordem da chave do mata-mata. Cada par de itens
 * consecutivos é uma partida da 1ª fase, e cada metade da lista é uma metade da chave.
 * Os grupos se cruzam em pares (A com B, C com D…): a metade de cima recebe 1X×2Y e a
 * de baixo 1Y×2X, de modo que os dois classificados de um grupo ficam em metades opostas
 * e só podem se reencontrar na final. Usa os 2 primeiros de cada grupo.
 */
export function cruzamentoDosGrupos<T>(classificadosPorGrupo: readonly (readonly T[])[]): T[] {
  const cima: T[] = [];
  const baixo: T[] = [];
  for (let i = 0; i + 1 < classificadosPorGrupo.length; i += 2) {
    const [x, y] = [classificadosPorGrupo[i]!, classificadosPorGrupo[i + 1]!];
    cima.push(x[0]!, y[1]!);
    baixo.push(y[0]!, x[1]!);
  }
  return [...cima, ...baixo];
}

/** Uma vaga da chave vinda dos grupos: o grupo, a posição nele (1º ou 2º) e quem a ocupa. */
export interface VagaDaChave {
  grupo: string;
  posicao: 1 | 2;
  participanteId: string;
}

/**
 * As vagas do mata-mata com os 2 primeiros de cada grupo, na ordem da chave (cruzamento
 * estilo Copa): cada par de vagas consecutivas é uma partida da 1ª fase, e a 1ª metade
 * da lista é uma metade da chave.
 */
export function vagasDaChaveDosGrupos(grupos: readonly GrupoComClassificacao[]): VagaDaChave[] {
  return cruzamentoDosGrupos(
    grupos.map((g) =>
      g.classificacao.slice(0, 2).map((l, i): VagaDaChave => ({ grupo: g.letra, posicao: i === 0 ? 1 : 2, participanteId: l.participanteId })),
    ),
  );
}

/**
 * Uma partida da chave provisória: na 1ª fase, as vagas vindas dos grupos; nas seguintes,
 * vagas null e o número da partida cujo vencedor ocupa cada lado.
 */
export interface PartidaDaChaveProvisoria {
  /** O número da partida, contado fase a fase, como na chave do mata-mata. */
  numero: number;
  primeiro: VagaDaChave | null;
  segundo: VagaDaChave | null;
  /** O número da partida cujo vencedor ocupa este lado; null na 1ª fase. */
  origemDoPrimeiro: number | null;
  origemDoSegundo: number | null;
}

/** Uma fase da chave provisória, com o mesmo nome que terá no mata-mata. */
export interface FaseDaChaveProvisoria {
  nome: string;
  partidas: PartidaDaChaveProvisoria[];
}

/**
 * A chave provisória: o mata-mata que seria montado com as vagas dadas (já na ordem da
 * chave), com as fases nomeadas e as partidas numeradas como na chave de verdade.
 */
export function fasesDaChaveProvisoria(vagas: readonly VagaDaChave[]): FaseDaChaveProvisoria[] {
  if (vagas.length === 0) return [];
  const porId = new Map(vagas.map((v) => [v.participanteId, v]));
  const vagaDe = (id: string | null) => (id === null ? null : porId.get(id) ?? null);
  // A montagem do mata-mata, sem placares: só a 1ª fase tem participantes definidos.
  return fasesDe(montarChave(vagas.map((v) => v.participanteId))).map((fase) => ({
    nome: fase.nome,
    partidas: fase.partidas.map((p) => ({
      numero: p.numero,
      primeiro: vagaDe(p.primeiro),
      segundo: vagaDe(p.segundo),
      origemDoPrimeiro: p.origemDoPrimeiro,
      origemDoSegundo: p.origemDoSegundo,
    })),
  }));
}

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
  sorteio: { ordem: string[]; fases: FaseDoSorteioDeDesempate[] } | null;
}

/** As posições de um grupo cujo empate precisa ser decidido em campo. */
const POSICOES_DECIDIDAS_NO_GRUPO = [1, 2] as const;

/** Vai à frente dos ids das partidas de desempate de um grupo, para que sejam únicos no torneio. */
export function prefixoNoGrupo(grupo: string, posicao: number): string {
  return `${grupo}${posicao}-`;
}

/** Um desempate de grupo valendo agora: o guardado, ou um novo derivado do empate atual. */
export interface DesempateVigente {
  vigente: DesempateDeGrupo;
  situacao: SituacaoDoDesempate;
}

/** Um grupo com a classificação por critérios, a classificação já desempatada e os desempates que valem agora. */
export interface GrupoDesempatado {
  grupo: GrupoPorCriterios;
  classificacao: LinhaClassificacao[];
  desempates: DesempateVigente[];
}

/**
 * Aplica os desempates à classificação por critérios de um grupo completo, posição por
 * posição. O desempate do 2º só é considerado depois que o do 1º estiver resolvido.
 */
function desempatarGrupo(grupo: GrupoPorCriterios, guardados: readonly DesempateDeGrupo[]): GrupoDesempatado {
  let linhas = grupo.classificacao;
  const desempates: DesempateVigente[] = [];
  if (!grupo.completo) return { grupo, classificacao: linhas, desempates };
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
  return { grupo, classificacao: linhas, desempates };
}

/** Cada grupo, com a classificação por critérios e os desempates guardados aplicados (ou derivados do empate atual). */
export function gruposDesempatados(
  porCriterios: readonly GrupoPorCriterios[],
  guardados: readonly DesempateDeGrupo[],
): GrupoDesempatado[] {
  return porCriterios.map((grupo) => desempatarGrupo(grupo, guardados));
}

/** Um desempate de grupo valendo agora, como a página o mostra. */
export function paraMostrar({ vigente, situacao }: DesempateVigente): DesempateDoGrupo {
  const sorteio =
    vigente.sorteio && desempateEmAndamentoOuResolvido(situacao)
      ? {
          ordem: [...vigente.sorteio],
          fases: fasesDoMataMata(vigente.sorteio, situacao.partidas, prefixoNoGrupo(vigente.grupo, vigente.posicao)),
        }
      : null;
  return { grupo: vigente.grupo, posicao: vigente.posicao, situacao, sorteio };
}
