// Mata-mata: a chave, suas fases e o avanço dos vencedores.
// Parte interna do motor: a tela e os testes usam só a entrada pública (torneio.ts).
// Trabalha sobre a chave guardada, sem conhecer o resto do estado do torneio.

import type { CodigoDeErro } from "./torneio";

/** Gols de cada lado (o mesmo formato do Placar do motor). */
interface Gols {
  primeiro: number;
  segundo: number;
}

/** O que é guardado de cada partida da chave. Os participantes não são guardados: saem da ordem e dos vencedores. */
export interface ResultadoNaChave {
  /** "m1", "m2"…: o número do jogo, contado fase a fase. */
  id: string;
  placar: Gols | null;
  /** Só existe quando o placar empatou; nunca empatado. */
  penaltis: Gols | null;
}

/**
 * A chave do mata-mata, guardada ao iniciar e nunca refeita. A ordem já vem pronta (do
 * sorteio, ou do cruzamento dos grupos): na 1ª fase, o 1º enfrenta o 2º, o 3º o 4º e assim
 * por diante; na fase seguinte, o vencedor do jogo 1 enfrenta o do jogo 2 e assim por diante.
 */
export interface ChaveDoMataMata {
  /** Ids dos participantes, na ordem em que ocupam a chave. O tamanho é uma potência de 2. */
  ordem: string[];
  /** Um resultado por partida da chave, na ordem dos jogos. */
  partidas: ResultadoNaChave[];
}

/** Uma partida da chave como a página mostra: participantes definidos ou de onde virão. */
export interface PartidaDaChave {
  id: string;
  /** O número do jogo, para indicar a origem dos confrontos seguintes ("Vencedor do jogo 3"). */
  numero: number;
  /** null enquanto o participante ainda não está definido. */
  primeiro: string | null;
  segundo: string | null;
  /** O número do jogo cujo vencedor ocupa este lado; null na 1ª fase. */
  origemDoPrimeiro: number | null;
  origemDoSegundo: number | null;
  placar: Gols | null;
  penaltis: Gols | null;
  /** O vencedor, no placar ou nos pênaltis; null se ainda não foi jogada. */
  vencedor: string | null;
}

/** Uma fase do mata-mata, nomeada pelo número de participantes vivos nela. */
export interface FaseDaChave {
  nome: string;
  partidas: PartidaDaChave[];
}

/** Se o número é uma potência de 2 (2, 4, 8, 16…): só assim a chave fecha sem folgas. */
export function ehPotenciaDeDois(n: number): boolean {
  return n >= 2 && (n & (n - 1)) === 0;
}

/** Monta a chave a partir da ordem pronta dos participantes, com todas as partidas sem placar. */
export function montarChave(ordem: readonly string[]): ChaveDoMataMata {
  const partidas: ResultadoNaChave[] = [];
  for (let i = 1; i < ordem.length; i++) partidas.push({ id: `m${i}`, placar: null, penaltis: null });
  return { ordem: [...ordem], partidas };
}

/** O nome da fase pelo número de partidas: 1 é a final, 2 a semifinal, e assim por diante. */
function nomeDaFase(partidas: number): string {
  if (partidas === 1) return "Final";
  if (partidas === 2) return "Semifinal";
  if (partidas === 4) return "Quartas de final";
  if (partidas === 8) return "Oitavas de final";
  return `Fase de ${partidas * 2}`;
}

function vencedorDe(primeiro: string | null, segundo: string | null, placar: Gols | null, penaltis: Gols | null): string | null {
  if (primeiro === null || segundo === null) return null;
  const decisivo = placar && placar.primeiro === placar.segundo ? penaltis : placar;
  if (!decisivo || decisivo.primeiro === decisivo.segundo) return null;
  return decisivo.primeiro > decisivo.segundo ? primeiro : segundo;
}

/** As fases da chave em ordem, com os participantes já definidos pelos vencedores das anteriores. */
export function fasesDe(chave: ChaveDoMataMata): FaseDaChave[] {
  const fases: FaseDaChave[] = [];
  const resultado = (numero: number) => chave.partidas[numero - 1]!;
  // Cada lado da fase atual: o participante (se já definido) e o jogo de onde vem.
  let lados: { participante: string | null; origem: number | null }[] = chave.ordem.map((id) => ({
    participante: id,
    origem: null,
  }));
  let numero = 0;
  while (lados.length >= 2) {
    const partidas: PartidaDaChave[] = [];
    for (let i = 0; i + 1 < lados.length; i += 2) {
      numero += 1;
      const [a, b] = [lados[i]!, lados[i + 1]!];
      const { id, placar, penaltis } = resultado(numero);
      partidas.push({
        id,
        numero,
        primeiro: a.participante,
        segundo: b.participante,
        origemDoPrimeiro: a.origem,
        origemDoSegundo: b.origem,
        placar,
        penaltis,
        vencedor: vencedorDe(a.participante, b.participante, placar, penaltis),
      });
    }
    fases.push({ nome: nomeDaFase(partidas.length), partidas });
    lados = partidas.map((p) => ({ participante: p.vencedor, origem: p.numero }));
  }
  return fases;
}

/** Uma regra violada ao alterar a chave; o motor a devolve como erro de regra. */
export interface FalhaNaChave {
  codigo: Extract<
    CodigoDeErro,
    "placar-invalido" | "penaltis-obrigatorios" | "penaltis-empatados" | "partida-inexistente" | "partida-indefinida" | "partida-seguinte-jogada"
  >;
  mensagem: string;
}

function golsValidos(gols: number): boolean {
  return Number.isInteger(gols) && gols >= 0;
}

/** Se o placar empatar, os pênaltis são obrigatórios e não podem empatar. */
function validarPlacar(placar: Gols, penaltis: Gols | null): FalhaNaChave | null {
  if (!golsValidos(placar.primeiro) || !golsValidos(placar.segundo)) {
    return { codigo: "placar-invalido", mensagem: "Os gols precisam ser números inteiros, de 0 para cima." };
  }
  if (placar.primeiro !== placar.segundo) return null;
  if (!penaltis) {
    return { codigo: "penaltis-obrigatorios", mensagem: "Empate no mata-mata: lance o placar dos pênaltis." };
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
 * Lança ou corrige o placar de uma partida da chave. Se empatar, os pênaltis decidem; se
 * não empatar, são ignorados. O vencedor ocupa seu lugar na partida seguinte. Uma correção
 * que troca o vencedor só é aceita enquanto a partida seguinte ainda não tem placar.
 */
export function comPlacar(
  chave: ChaveDoMataMata,
  partidaId: string,
  placar: Gols,
  penaltis: Gols | null,
): ChaveDoMataMata | FalhaNaChave {
  const invalido = validarPlacar(placar, penaltis);
  if (invalido) return invalido;
  const partidas = fasesDe(chave).flatMap((f) => f.partidas);
  const atual = partidas.find((p) => p.id === partidaId);
  if (!atual) return { codigo: "partida-inexistente", mensagem: "Essa partida não existe." };
  if (atual.primeiro === null || atual.segundo === null) {
    return { codigo: "partida-indefinida", mensagem: "Essa partida ainda espera os vencedores dos jogos anteriores." };
  }
  const empatou = placar.primeiro === placar.segundo;
  const novo: ResultadoNaChave = { id: partidaId, placar: { ...placar }, penaltis: empatou && penaltis ? { ...penaltis } : null };
  const seguinte = partidas.find((p) => p.origemDoPrimeiro === atual.numero || p.origemDoSegundo === atual.numero);
  const novoVencedor = vencedorDe(atual.primeiro, atual.segundo, novo.placar, novo.penaltis);
  if (seguinte?.placar && atual.vencedor !== novoVencedor) {
    return {
      codigo: "partida-seguinte-jogada",
      mensagem: `Essa correção muda o vencedor, mas o jogo ${seguinte.numero} já tem placar. Apague aquele placar antes.`,
    };
  }
  return { ...chave, partidas: chave.partidas.map((p) => (p.id === partidaId ? novo : p)) };
}

/** O campeão: o vencedor da final; null enquanto ela não foi jogada. */
export function campeaoDe(chave: ChaveDoMataMata): string | null {
  const fases = fasesDe(chave);
  return fases[fases.length - 1]?.partidas[0]?.vencedor ?? null;
}
