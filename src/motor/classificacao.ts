// Parte interna do motor: a classificação de pontos corridos (estatísticas, critérios,
// confronto direto e posições), usada pelos pontos corridos, por cada grupo dos grupos e
// mata-mata e pelo mecanismo de desempate de uma posição.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import type { Participante, Partida } from "./torneio";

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

const PONTOS_VITORIA = 3;
const PONTOS_EMPATE = 1;

type Estatisticas = Omit<LinhaClassificacao, "posicao" | "participanteId" | "nome">;

/** Pontos, vitórias, saldo e gols marcados, nessa ordem; negativo se `a` fica na frente. */
function compararPorCriterios(a: Estatisticas, b: Estatisticas): number {
  return b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro;
}

/**
 * A classificação dos participantes dados, só pelos critérios, contando as partidas dadas.
 * Ordem: pontos, vitórias, saldo de gols, gols marcados e confronto direto (uma
 * mini-classificação, pelos mesmos critérios, só com as partidas entre os empatados;
 * se ela separa só alguns, é refeita só entre os que continuam empatados).
 * Quem continua empatado em tudo fica na mesma posição (posição dividida), na ordem de cadastro.
 */
export function classificarPorCriterios(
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

/** Ids empatados em todos os critérios na posição dada, ou [] se ninguém divide essa posição. */
export function empatadosNaPosicao(linhas: readonly LinhaClassificacao[], posicao: number): string[] {
  const naPosicao = linhas.filter((l) => l.posicao === posicao);
  return naPosicao.length >= 2 ? naPosicao.map((l) => l.participanteId) : [];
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
