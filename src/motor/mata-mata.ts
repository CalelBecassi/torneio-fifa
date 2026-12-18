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
  /** Id de quem não jogou, quando a partida foi W.O.; null numa partida normal. */
  wo: string | null;
}

/**
 * A chave do mata-mata, guardada ao iniciar e nunca refeita. A ordem já vem pronta (do
 * sorteio, ou do cruzamento dos grupos): na 1ª fase, o 1º enfrenta o 2º, o 3º o 4º e assim
 * por diante; na fase seguinte, o vencedor do jogo 1 enfrenta o do jogo 2 e assim por diante.
 */
export interface ChaveDoMataMata {
  /**
   * Ids dos participantes, na ordem em que ocupam a chave. O tamanho é uma potência de 2;
   * null é uma vaga vazia: quem está ao lado dela fica de folga na 1ª fase e avança direto.
   */
  ordem: (string | null)[];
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
  /** Id de quem não jogou, quando a partida foi W.O.; null numa partida normal. */
  wo: string | null;
  /** O vencedor, no placar ou nos pênaltis; null se ainda não foi jogada. */
  vencedor: string | null;
}

/** Uma fase do mata-mata, nomeada pelo número de vagas dela. */
export interface FaseDaChave {
  nome: string;
  partidas: PartidaDaChave[];
  /** Quem está de folga nesta fase e avança direto para a seguinte; só a 1ª fase tem folgas. */
  folgas: string[];
}

/** O número de vagas da chave: a menor potência de 2 maior ou igual ao número de participantes. */
function vagasDaChave(participantes: number): number {
  let vagas = 2;
  while (vagas < participantes) vagas *= 2;
  return vagas;
}

/**
 * Os jogos da 1ª fase (contados de 0) que viram folga, espalhados pela chave: primeiro um
 * em cada confronto da 2ª fase, alternando as metades da chave (ordem de bits invertidos),
 * para que quem folgou enfrente o vencedor de um jogo; só se as folgas sobrarem, o outro
 * jogo de cada confronto.
 */
function jogosDeFolga(vagas: number, folgas: number): number[] {
  const confrontos = Math.max(1, vagas / 4);
  const bits = Math.log2(confrontos);
  const inverter = (n: number) => {
    let r = 0;
    for (let b = 0; b < bits; b++) if (n & (1 << b)) r |= 1 << (bits - 1 - b);
    return r;
  };
  const espalhados = Array.from({ length: confrontos }, (_, i) => inverter(i));
  return [...espalhados.map((c) => 2 * c), ...espalhados.map((c) => 2 * c + 1)].slice(0, folgas);
}

/**
 * Distribui os participantes, já na ordem sorteada, pelas vagas da chave. Quando o número não
 * é potência de 2, os primeiros da ordem sorteada ficam de folga, nos jogos espalhados pela chave.
 */
export function ordemComFolgas(sorteados: readonly string[]): (string | null)[] {
  const vagas = vagasDaChave(sorteados.length);
  const deFolga = new Set(jogosDeFolga(vagas, vagas - sorteados.length));
  const folgas = sorteados.slice(0, deFolga.size);
  const jogam = sorteados.slice(deFolga.size);
  const ordem: (string | null)[] = [];
  for (let jogo = 0; jogo < vagas / 2; jogo++) {
    if (deFolga.has(jogo)) ordem.push(folgas.shift()!, null);
    else ordem.push(jogam.shift()!, jogam.shift()!);
  }
  return ordem;
}

/** Monta a chave a partir da ordem pronta (vagas vazias como null), com todas as partidas sem placar. */
export function montarChave(ordem: readonly (string | null)[]): ChaveDoMataMata {
  const participantes = ordem.filter((id) => id !== null).length;
  const partidas: ResultadoNaChave[] = [];
  for (let i = 1; i < participantes; i++) partidas.push({ id: `m${i}`, placar: null, penaltis: null, wo: null });
  return { ordem: [...ordem], partidas };
}

/** O nome da fase pelo número de confrontos (jogos e folgas): 1 é a final, 2 a semifinal, e assim por diante. */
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
  // Cada lado da fase atual: o participante (se já definido), o jogo de onde vem e se é uma vaga vazia (só na 1ª fase).
  type Lado = { participante: string | null; origem: number | null; vazio: boolean };
  let lados: Lado[] = chave.ordem.map((id) => ({ participante: id, origem: null, vazio: id === null }));
  let numero = 0;
  while (lados.length >= 2) {
    const partidas: PartidaDaChave[] = [];
    const folgas: string[] = [];
    const proximos: Lado[] = [];
    for (let i = 0; i + 1 < lados.length; i += 2) {
      const [a, b] = [lados[i]!, lados[i + 1]!];
      if (a.vazio || b.vazio) {
        // Folga: quem está ao lado da vaga vazia avança direto, sem jogo.
        const quem = a.vazio ? b : a;
        if (quem.participante !== null) folgas.push(quem.participante);
        proximos.push({ participante: quem.participante, origem: null, vazio: false });
        continue;
      }
      numero += 1;
      const { id, placar, penaltis, wo } = resultado(numero);
      partidas.push({
        id,
        numero,
        primeiro: a.participante,
        segundo: b.participante,
        origemDoPrimeiro: a.origem,
        origemDoSegundo: b.origem,
        placar,
        penaltis,
        wo,
        vencedor: vencedorDe(a.participante, b.participante, placar, penaltis),
      });
      proximos.push({ participante: partidas[partidas.length - 1]!.vencedor, origem: numero, vazio: false });
    }
    fases.push({ nome: nomeDaFase(lados.length / 2), partidas, folgas });
    lados = proximos;
  }
  return fases;
}

/** Uma regra violada ao alterar a chave; o motor a devolve como erro de regra. */
export interface FalhaNaChave {
  codigo: Extract<
    CodigoDeErro,
    | "placar-invalido"
    | "penaltis-obrigatorios"
    | "penaltis-empatados"
    | "partida-inexistente"
    | "partida-indefinida"
    | "partida-seguinte-jogada"
    | "participante-inexistente"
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
 * não empatar, são ignorados. A partida fica normal: se era W.O., deixa de ser.
 */
export function comPlacar(
  chave: ChaveDoMataMata,
  partidaId: string,
  placar: Gols,
  penaltis: Gols | null,
): ChaveDoMataMata | FalhaNaChave {
  const invalido = validarPlacar(placar, penaltis);
  if (invalido) return invalido;
  const empatou = placar.primeiro === placar.segundo;
  return comResultado(chave, partidaId, () => ({
    id: partidaId,
    placar: { ...placar },
    penaltis: empatou && penaltis ? { ...penaltis } : null,
    wo: null,
  }));
}

/** O placar sugerido para um W.O.: 3 x 0 para o adversário de quem não jogou. */
function placarPadraoDoWO(partida: PartidaDaChave, ausenteId: string): Gols {
  return partida.primeiro === ausenteId ? { primeiro: 0, segundo: 3 } : { primeiro: 3, segundo: 0 };
}

/**
 * Marca a partida como W.O. de quem não jogou: o adversário vence, sem pênaltis. Sem gols
 * informados, usa o placar padrão (3 x 0 para o adversário); informados, precisam dar a
 * vitória ao adversário.
 */
export function comWO(
  chave: ChaveDoMataMata,
  partidaId: string,
  ausenteId: string,
  placar: Gols | null,
): ChaveDoMataMata | FalhaNaChave {
  return comResultado(chave, partidaId, (atual) => {
    if (ausenteId !== atual.primeiro && ausenteId !== atual.segundo) {
      return { codigo: "participante-inexistente", mensagem: "Escolha um dos dois participantes da partida." };
    }
    const gols = placar ?? placarPadraoDoWO(atual, ausenteId);
    if (!golsValidos(gols.primeiro) || !golsValidos(gols.segundo)) {
      return { codigo: "placar-invalido", mensagem: "Os gols precisam ser números inteiros, de 0 para cima." };
    }
    const [golsAusente, golsAdversario] =
      atual.primeiro === ausenteId ? [gols.primeiro, gols.segundo] : [gols.segundo, gols.primeiro];
    if (golsAdversario <= golsAusente) {
      return { codigo: "placar-invalido", mensagem: "No W.O., o placar precisa dar a vitória ao adversário de quem não jogou." };
    }
    return { id: partidaId, placar: { ...gols }, penaltis: null, wo: ausenteId };
  });
}

const NAO_JOGADA = { placar: null, penaltis: null, wo: null };

/** Apaga o placar (e o W.O., se houver), devolvendo a partida ao estado de não jogada. */
export function semResultado(chave: ChaveDoMataMata, partidaId: string): ChaveDoMataMata | FalhaNaChave {
  return comResultado(chave, partidaId, () => ({ id: partidaId, ...NAO_JOGADA }));
}

/**
 * Desmarca o W.O.: no mata-mata, sem o W.O. a partida volta a não jogada (não há vencedor
 * até um novo placar). Numa partida que não é W.O., nada muda.
 */
export function semWO(chave: ChaveDoMataMata, partidaId: string): ChaveDoMataMata | FalhaNaChave {
  return comResultado(chave, partidaId, (atual) =>
    atual.wo === null
      ? { id: partidaId, placar: atual.placar, penaltis: atual.penaltis, wo: null }
      : { id: partidaId, ...NAO_JOGADA },
  );
}

/**
 * A regra de correção do mata-mata, comum a placar, W.O. e apagar: o vencedor ocupa seu
 * lugar na partida seguinte. Uma mudança que mantém o vencedor é sempre aceita; uma que
 * troca ou tira o vencedor só é aceita enquanto a partida seguinte ainda não tem placar.
 */
function comResultado(
  chave: ChaveDoMataMata,
  partidaId: string,
  novoResultado: (atual: PartidaDaChave) => ResultadoNaChave | FalhaNaChave,
): ChaveDoMataMata | FalhaNaChave {
  const partidas = fasesDe(chave).flatMap((f) => f.partidas);
  const atual = partidas.find((p) => p.id === partidaId);
  if (!atual) return { codigo: "partida-inexistente", mensagem: "Essa partida não existe." };
  if (atual.primeiro === null || atual.segundo === null) {
    return { codigo: "partida-indefinida", mensagem: "Essa partida ainda espera os vencedores dos jogos anteriores." };
  }
  const novo = novoResultado(atual);
  if ("codigo" in novo) return novo;
  const seguinte = partidas.find((p) => p.origemDoPrimeiro === atual.numero || p.origemDoSegundo === atual.numero);
  const novoVencedor = vencedorDe(atual.primeiro, atual.segundo, novo.placar, novo.penaltis);
  if (seguinte?.placar && atual.vencedor !== novoVencedor) {
    const mudanca = novoVencedor === null ? "Essa partida ficaria sem vencedor" : "Essa correção muda o vencedor";
    return {
      codigo: "partida-seguinte-jogada",
      mensagem: `${mudanca}, mas o jogo ${seguinte.numero} já tem placar. Apague aquele placar antes.`,
    };
  }
  return { ...chave, partidas: chave.partidas.map((p) => (p.id === partidaId ? novo : p)) };
}

/** O campeão: o vencedor da final; null enquanto ela não foi jogada. */
export function campeaoDe(chave: ChaveDoMataMata): string | null {
  const fases = fasesDe(chave);
  return fases[fases.length - 1]?.partidas[0]?.vencedor ?? null;
}
