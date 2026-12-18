// Parte interna do motor: a fase de grupos do formato grupos e mata-mata.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts; o que precisa do resto do motor (geração de
// rodadas, classificação) recebe como parâmetro, para não criar dependência circular.

import type { DesempateDoGrupo, LinhaClassificacao, Participante, Partida, Rodada } from "./torneio";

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
 * gerarRodadas: a geração de rodadas dos pontos corridos (com a modalidade já aplicada).
 */
export function gerarRodadasDosGrupos(
  grupos: readonly Grupo[],
  gerarRodadas: (ids: readonly string[]) => Rodada[],
): Rodada[] {
  const porGrupo = grupos.map((g) => ({ letra: g.letra, rodadas: gerarRodadas(g.participantes) }));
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
