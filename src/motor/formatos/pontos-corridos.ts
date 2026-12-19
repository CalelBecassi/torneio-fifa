// Parte interna do motor: o formato pontos corridos (todos contra todos, em rodadas) e o
// desempate do 1º lugar, que é só dele.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts, que envolve
// as operações daqui com as regras comuns a toda alteração.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import { classificarPorCriterios, type LinhaClassificacao } from "../classificacao";
import {
  aplicarDesempate,
  comPlacarNoDesempate,
  comSorteio,
  desempateAindaVale,
  desempateEmAndamentoOuResolvido,
  fasesDoMataMata,
  novoDesempate,
  situacaoNaPosicao,
  validarPlacarDoDesempate,
  type FaseDoSorteioDeDesempate,
} from "../desempate";
import { falha, sucesso, todasAsPartidas, todasComPlacar } from "../estado";
import { gerarRodadas } from "../rodadas";
import { embaralhar, type Aleatorio } from "../sorteio";
import type { EscolhaDeDesempate, EstadoTorneio, Placar, Resultado, SituacaoDoDesempate } from "../torneio";
import type { RegrasDoFormato } from "./regras";

/** Nos pontos corridos, o desempate decide o 1º lugar. */
const POSICAO_DOS_PONTOS_CORRIDOS = 1;

/** Se o estado é de um torneio de pontos corridos: as operações daqui não valem nos outros formatos. */
function ehPontosCorridos(estado: EstadoTorneio): boolean {
  return estado.formato === "pontos-corridos";
}

// ── Classificação ────────────────────────────────────────────────────────

/**
 * A classificação atual, com todos os participantes desde o início, já com o desempate
 * do 1º lugar resolvido aplicado.
 */
export function classificacao(estado: EstadoTorneio): LinhaClassificacao[] {
  return aplicarDesempate(classificacaoPorCriterios(estado), POSICAO_DOS_PONTOS_CORRIDOS, situacaoDoDesempate(estado));
}

/** A classificação só pelos critérios, sem considerar o desempate do 1º lugar. */
function classificacaoPorCriterios(estado: EstadoTorneio): LinhaClassificacao[] {
  return classificarPorCriterios(estado.participantes, todasAsPartidas(estado));
}

// ── Desempate do 1º lugar ────────────────────────────────────────────────

/** A classificação por critérios que o desempate considera: vazia enquanto falta placar em alguma partida. */
function classificacaoParaDesempate(estado: EstadoTorneio): LinhaClassificacao[] {
  // O desempate do 1º lugar é só dos pontos corridos (nos grupos, cada grupo tem o seu).
  if (!ehPontosCorridos(estado)) return [];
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
export function descartarDesempateObsoleto(estado: EstadoTorneio): EstadoTorneio {
  if (!estado.desempate || desempateAindaVale(classificacaoParaDesempate(estado), estado.desempate)) return estado;
  return { ...estado, desempate: null };
}

/** O organizador escolhe como resolver o empate no 1º lugar. Só vale enquanto a escolha está pendente. */
export function escolherDesempate(estado: EstadoTorneio, escolha: EscolhaDeDesempate): Resultado {
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo !== "aguardando-escolha") {
    return falha("sem-desempate-pendente", "Não há empate no 1º lugar esperando uma escolha.");
  }
  return sucesso({ ...estado, desempate: novoDesempate(POSICAO_DOS_PONTOS_CORRIDOS, situacao.empatados, escolha) });
}

/** O sorteio de desempate: com 3 ou mais empatados e a partida de desempate escolhida, sorteia a ordem. */
export function sortearDesempate(estado: EstadoTorneio, aleatorio: Aleatorio): Resultado {
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo !== "aguardando-sorteio" || !estado.desempate) {
    return falha("sem-sorteio-pendente", "Não há sorteio de desempate a fazer.");
  }
  return sucesso({ ...estado, desempate: comSorteio(estado.desempate, embaralhar(estado.desempate.empatados, aleatorio)) });
}

/** O resultado do sorteio de desempate: a ordem sorteada e as fases já montadas; null sem sorteio. */
export function sorteioDoDesempate(estado: EstadoTorneio): { ordem: string[]; fases: FaseDoSorteioDeDesempate[] } | null {
  const situacao = situacaoDoDesempate(estado);
  const sorteio = estado.desempate?.sorteio;
  if (!sorteio || !desempateEmAndamentoOuResolvido(situacao)) return null;
  return { ordem: [...sorteio], fases: fasesDoMataMata(sorteio, situacao.partidas) };
}

/** Lança ou corrige o placar de uma partida de desempate do 1º lugar. */
export function lancarPlacarDoDesempate(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
  penaltis: Placar | null,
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
}

// ── Regras do formato ────────────────────────────────────────────────────

export const regras: RegrasDoFormato = {
  temRodadas: true,

  minimoDeParticipantes: () => ({
    quantidade: 2,
    mensagem: "Cadastre pelo menos 2 participantes para iniciar.",
  }),

  iniciar(estado, aleatorio) {
    const sorteados = embaralhar(
      estado.participantes.map((p) => p.id),
      aleatorio,
    );
    return sucesso({ ...estado, status: "em-andamento", rodadas: gerarRodadas(sorteados, estado.modalidade) });
  },

  motivoParaNaoEncerrar(estado) {
    const { tipo } = situacaoDoDesempate(estado);
    if (todasComPlacar(estado) && (tipo === "sem-empate" || tipo === "resolvido")) return null;
    return "O torneio só pode ser encerrado quando todas as partidas têm placar e o 1º lugar está decidido.";
  },

  /** O 1º colocado, o vencedor da partida de desempate ou, com posição dividida, todos os empatados no 1º lugar. */
  campeoes(estado) {
    const situacao = situacaoDoDesempate(estado);
    if (situacao.tipo === "resolvido") return [...situacao.campeoes];
    return classificacao(estado)
      .filter((l) => l.posicao === 1)
      .map((l) => l.participanteId);
  },
};
