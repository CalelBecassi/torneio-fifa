// Parte interna do motor: o mecanismo de desempate de uma posição de uma classificação,
// comum ao 1º lugar dos pontos corridos e às posições decididas nos grupos.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import { validarPlacarComPenaltis, vencedorDe } from "./placar";
import type {
  DesempateDePosicao,
  ErroDeRegra,
  EscolhaDeDesempate,
  LinhaClassificacao,
  PartidaDeDesempate,
  Placar,
  SituacaoDoDesempate,
} from "./torneio";

// O mecanismo de desempate recebe uma classificação (só pelos critérios), a posição a
// decidir e o desempate guardado para ela. Quem chama garante que todas as partidas que
// contam para essa classificação já têm placar; antes disso, passa uma classificação vazia.

/** Ids empatados em todos os critérios na posição dada, ou [] se ninguém divide essa posição. */
export function empatadosNaPosicao(linhas: readonly LinhaClassificacao[], posicao: number): string[] {
  const naPosicao = linhas.filter((l) => l.posicao === posicao);
  return naPosicao.length >= 2 ? naPosicao.map((l) => l.participanteId) : [];
}

/** O desempate guardado, se ainda corresponde à posição e aos empatados de agora (um placar corrigido pode desfazê-lo). */
export function desempateValido(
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
export function desempateAindaVale(linhas: readonly LinhaClassificacao[], guardado: DesempateDePosicao): boolean {
  return desempateValido(guardado, guardado.posicao, empatadosNaPosicao(linhas, guardado.posicao)) !== null;
}

/**
 * A situação de uma posição da classificação dada, com o desempate guardado para ela.
 * Só há desempate quando dois ou mais estão empatados em todos os critérios nessa posição.
 */
export function situacaoNaPosicao(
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
  const vencedores = partidas.map(vencedorDe);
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
export function aplicarDesempate(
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
export function novoDesempate(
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
 * O sorteio de desempate: guarda a ordem sorteada dos empatados e monta o mata-mata.
 * prefixo: vai à frente dos ids das partidas, para que sejam únicos quando há vários desempates.
 */
export function comSorteio<D extends DesempateDePosicao>(desempate: D, sorteio: readonly string[], prefixo = ""): D {
  return { ...desempate, sorteio: [...sorteio], partidas: montarMataMata(sorteio, [], prefixo) };
}

/** Se o placar empatar, os pênaltis são obrigatórios e não podem empatar. */
export function validarPlacarDoDesempate(golsPrimeiro: number, golsSegundo: number, penaltis: Placar | null): ErroDeRegra | null {
  return validarPlacarComPenaltis(
    { primeiro: golsPrimeiro, segundo: golsSegundo },
    penaltis,
    "Empate na partida de desempate: lance o placar dos pênaltis.",
  );
}

/**
 * Registra um placar já validado numa partida do desempate (que precisa existir nele).
 * Se não empatou, os pênaltis são ignorados. No mata-mata do sorteio, o vencedor avança:
 * monta a fase seguinte ou corrige as já montadas.
 */
export function comPlacarNoDesempate<D extends DesempateDePosicao>(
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

export function fasesDoMataMata(
  sorteio: readonly string[],
  guardadas: readonly PartidaDeDesempate[],
  prefixo = "",
): FaseDoSorteioDeDesempate[] {
  const fases: FaseDoSorteioDeDesempate[] = [];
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
    const vencedores = partidas.map(vencedorDe);
    if (vencedores.some((v) => v === null)) break;
    vivos = [...(espera ? [espera] : []), ...(vencedores as string[])];
  }
  return fases;
}

/** Uma fase do mata-mata do sorteio de desempate. */
export interface FaseDoSorteioDeDesempate {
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
