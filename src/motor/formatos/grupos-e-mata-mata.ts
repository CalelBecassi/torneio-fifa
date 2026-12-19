// Parte interna do motor: o formato grupos e mata-mata, no nível do estado do torneio
// (grupos sorteados, fase de grupos, desempates dos grupos e encerramento da fase).
// Os blocos da fase de grupos ficam em grupos.ts; a chave montada ao encerrar a fase, em chave.ts.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts, que envolve
// as operações daqui com as regras comuns a toda alteração.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import { montarChave, podioDe } from "../chave";
import { comPlacarNoDesempate, comSorteio, desempateEmAndamentoOuResolvido, validarPlacarDoDesempate } from "../desempate";
import { falha, sucesso, todasAsPartidas, todasComPlacar } from "../estado";
import {
  MINIMO_POR_GRUPO,
  distribuirEmGrupos,
  fasesDaChaveProvisoria,
  gerarRodadasDosGrupos,
  gruposComClassificacao,
  gruposDesempatados,
  paraMostrar,
  prefixoNoGrupo,
  rodadasComFolgas,
  vagasDaChaveDosGrupos,
  type DesempateDeGrupo,
  type DesempateDoGrupo,
  type FaseDaChaveProvisoria,
  type GrupoComClassificacao,
  type GrupoDesempatado,
  type RodadaDosGrupos,
} from "../grupos";
import { embaralhar, type Aleatorio } from "../sorteio";
import type { ErroDeRegra, EstadoTorneio, Placar, Resultado } from "../torneio";
import type { RegrasDoFormato } from "./regras";

/** Se o estado é de um torneio de grupos e mata-mata: as operações daqui não valem nos outros formatos. */
function ehGruposEMataMata(estado: EstadoTorneio): boolean {
  return estado.formato === "grupos-e-mata-mata";
}

// ── Grupos e fase de grupos ──────────────────────────────────────────────

/** Os grupos, cada um com a classificação já desempatada e os desempates que precisa. */
export function gruposDoTorneio(estado: EstadoTorneio): GrupoComClassificacao[] {
  return gruposComDesempates(estado).map(({ grupo, classificacao, desempates }) => ({
    letra: grupo.letra,
    participantes: grupo.participantes,
    classificacao,
    desempates: desempates.map(paraMostrar),
  }));
}

/** As rodadas da fase de grupos, numeradas em conjunto, com a folga de cada grupo ímpar. */
export function rodadasDosGrupos(estado: EstadoTorneio): RodadaDosGrupos[] {
  return rodadasComFolgas(estado.grupos, estado.rodadas);
}

/** A chave provisória com os classificados de agora; vazia fora do formato, antes de iniciar e depois da fase de grupos. */
export function chaveProvisoria(estado: EstadoTorneio): FaseDaChaveProvisoria[] {
  if (!ehGruposEMataMata(estado) || estado.grupos.length === 0) return [];
  if (faseDeGruposEncerrada(estado)) return [];
  return fasesDaChaveProvisoria(vagasDaChaveDosGrupos(gruposDoTorneio(estado)));
}

/** A fase de grupos foi encerrada: o mata-mata já foi montado. */
export function faseDeGruposEncerrada(estado: EstadoTorneio): boolean {
  return ehGruposEMataMata(estado) && estado.chave !== null;
}

export const FASE_DE_GRUPOS_ENCERRADA: ErroDeRegra = {
  codigo: "fase-de-grupos-encerrada",
  mensagem: "A fase de grupos foi encerrada: os placares e desempates dos grupos não podem mais mudar.",
};

/** A fase de grupos pode ser encerrada: em andamento, todas as partidas com placar e nenhum desempate pendente. */
export function podeEncerrarFaseDeGrupos(estado: EstadoTorneio): boolean {
  if (!ehGruposEMataMata(estado) || estado.status !== "em-andamento") return false;
  if (faseDeGruposEncerrada(estado)) return false;
  return todasComPlacar(estado) && !haDesempatePendenteNosGrupos(estado);
}

/** Encerra a fase de grupos: monta a chave com os 2 primeiros de cada grupo, no cruzamento estilo Copa. */
export function encerrarFaseDeGrupos(estado: EstadoTorneio): Resultado {
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  if (!podeEncerrarFaseDeGrupos(estado)) {
    return falha(
      "fase-de-grupos-com-pendencias",
      "A fase de grupos só pode ser encerrada quando todas as partidas dos grupos têm placar e não há desempate pendente.",
    );
  }
  const ordem = vagasDaChaveDosGrupos(gruposDoTorneio(estado)).map((v) => v.participanteId);
  return sucesso({ ...estado, chave: montarChave(ordem) });
}

// ── Desempate nos grupos ─────────────────────────────────────────────────
//
// As regras dos desempates dos grupos ficam em grupos.ts; aqui, as consultas e as
// operações sobre o estado do torneio.

/** Cada grupo, com a classificação por critérios e os desempates que valem agora. */
function gruposComDesempates(estado: EstadoTorneio): GrupoDesempatado[] {
  const porCriterios = gruposComClassificacao(
    estado.grupos,
    estado.participantes,
    estado.status === "inscricoes" ? [] : todasAsPartidas(estado),
  );
  return gruposDesempatados(porCriterios, estado.desempatesDosGrupos);
}

/** Os desempates de todos os grupos (pendentes ou resolvidos), na ordem dos grupos e das posições. */
export function desempatesDosGrupos(estado: EstadoTorneio): DesempateDoGrupo[] {
  return gruposComDesempates(estado).flatMap((g) => g.desempates.map(paraMostrar));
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
export function descartarDesempatesDosGruposObsoletos(estado: EstadoTorneio): EstadoTorneio {
  if (estado.desempatesDosGrupos.length === 0) return estado;
  const vigentes = new Set(gruposComDesempates(estado).flatMap((g) => g.desempates.map((d) => d.vigente)));
  const validos = estado.desempatesDosGrupos.filter((d) => vigentes.has(d));
  return validos.length === estado.desempatesDosGrupos.length ? estado : { ...estado, desempatesDosGrupos: validos };
}

/** O sorteio de desempate de um grupo: com 3 ou mais empatados na posição, monta o mata-mata entre eles. */
export function sortearDesempateDoGrupo(estado: EstadoTorneio, grupo: string, posicao: number, aleatorio: Aleatorio): Resultado {
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  const desempate = gruposComDesempates(estado)
    .flatMap((g) => g.desempates)
    .find((d) => d.vigente.grupo === grupo && d.vigente.posicao === posicao);
  if (!desempate || desempate.situacao.tipo !== "aguardando-sorteio") {
    return falha("sem-sorteio-pendente", "Não há sorteio de desempate a fazer nesse grupo.");
  }
  return sucesso(guardarDesempateDoGrupo(estado, comSorteio(desempate.vigente, embaralhar(desempate.vigente.empatados, aleatorio), prefixoNoGrupo(grupo, posicao))));
}

/** Lança ou corrige o placar de uma partida de desempate de um grupo. */
export function lancarPlacarDoDesempateDoGrupo(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
  penaltis: Placar | null,
): Resultado {
  if (faseDeGruposEncerrada(estado)) return { ok: false, erro: FASE_DE_GRUPOS_ENCERRADA };
  const invalido = validarPlacarDoDesempate(golsPrimeiro, golsSegundo, penaltis);
  if (invalido) return { ok: false, erro: invalido };
  const desempate = gruposComDesempates(estado)
    .flatMap((g) => g.desempates)
    .find(
      ({ situacao }) => desempateEmAndamentoOuResolvido(situacao) && situacao.partidas.some((p) => p.id === partidaId),
    );
  if (!desempate) return falha("partida-inexistente", "Essa partida de desempate não existe.");
  const { vigente } = desempate;
  const placar = { primeiro: golsPrimeiro, segundo: golsSegundo };
  const prefixo = prefixoNoGrupo(vigente.grupo, vigente.posicao);
  return sucesso(guardarDesempateDoGrupo(estado, comPlacarNoDesempate(vigente, partidaId, placar, penaltis, prefixo)));
}

// ── Regras do formato ────────────────────────────────────────────────────

export const regras: RegrasDoFormato = {
  temRodadas: true,

  /** 3 por grupo (MINIMO_POR_GRUPO), para haver disputa de verdade em cada grupo. */
  minimoDeParticipantes(estado) {
    const quantidade = MINIMO_POR_GRUPO * estado.numeroDeGrupos;
    return {
      quantidade,
      mensagem: `Cadastre pelo menos ${quantidade} participantes para iniciar com ${estado.numeroDeGrupos} grupos (${MINIMO_POR_GRUPO} por grupo).`,
    };
  },

  iniciar(estado, aleatorio) {
    const sorteados = embaralhar(
      estado.participantes.map((p) => p.id),
      aleatorio,
    );
    // Sem potes: a ordem sorteada é distribuída pelos grupos, e cada grupo é um pontos corridos interno.
    const grupos = distribuirEmGrupos(sorteados, estado.numeroDeGrupos);
    return sucesso({ ...estado, status: "em-andamento", grupos, rodadas: gerarRodadasDosGrupos(grupos, estado.modalidade) });
  },

  motivoParaNaoEncerrar(estado) {
    if (!faseDeGruposEncerrada(estado)) return "Encerre a fase de grupos e jogue o mata-mata antes de encerrar o torneio.";
    if (estado.chave && podioDe(estado.chave)) return null;
    return "O mata-mata só pode ser encerrado quando a final e, se houver, a disputa de 3º lugar têm placar.";
  },

  /** O vencedor da final do mata-mata que vem depois da fase de grupos. */
  campeoes(estado) {
    const podio = estado.chave ? podioDe(estado.chave) : null;
    return podio ? [podio.campeao] : [];
  },
};
