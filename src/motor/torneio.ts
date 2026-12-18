// Motor do torneio: todas as regras do domínio, sem banco, rede ou tela.
// O vocabulário segue o GLOSSARY.md.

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

/** inscricoes: a lista de participantes ainda pode mudar. em-andamento: as rodadas foram geradas. */
export type Fase = "inscricoes" | "em-andamento";

/** Estado completo de um torneio, como é guardado e lido. */
export interface EstadoTorneio {
  /** Versão do formato do estado, para migrações futuras. */
  versao: 1;
  nome: string;
  modalidade: Modalidade;
  fase: Fase;
  participantes: Participante[];
  /** Número usado para gerar o id do próximo participante. */
  proximoIdParticipante: number;
  /** Geradas (com o sorteio já aplicado) ao iniciar; nunca recalculadas. */
  rodadas: Rodada[];
}

/** Fonte de aleatoriedade: devolve um número em [0, 1), como Math.random. */
export type Aleatorio = () => number;

export type CodigoDeErro =
  | "nome-obrigatorio"
  | "nome-do-participante-obrigatorio"
  | "nome-duplicado"
  | "participante-inexistente"
  | "torneio-ja-comecou"
  | "participantes-insuficientes"
  | "torneio-nao-comecou"
  | "partida-inexistente"
  | "placar-invalido";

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
export function criarTorneio(nome: string, modalidade: Modalidade = "turno-unico"): Resultado {
  const nomeLimpo = nome.trim();
  if (nomeLimpo === "") return falha("nome-obrigatorio", "Dê um nome ao torneio.");
  return sucesso({
    versao: 1,
    nome: nomeLimpo,
    modalidade,
    fase: "inscricoes",
    participantes: [],
    proximoIdParticipante: 1,
    rodadas: [],
  });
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
    // Torneios criados antes da escolha de modalidade eram todos de turno único.
    modalidade: bruto.modalidade === "turno-e-returno" ? "turno-e-returno" : "turno-unico",
    fase: bruto.fase === "em-andamento" ? "em-andamento" : "inscricoes",
    participantes,
    proximoIdParticipante: Math.max(bruto.proximoIdParticipante ?? 1, maiorId + 1),
    rodadas: (Array.isArray(bruto.rodadas) ? bruto.rodadas : []).map((rodada) => ({
      ...rodada,
      // Partidas guardadas antes dos placares ou do W.O. não têm esses campos.
      partidas: rodada.partidas.map((partida) => ({ ...partida, placar: partida.placar ?? null, wo: partida.wo ?? null })),
    })),
  };
}

export function modalidadeDoTorneio(estado: EstadoTorneio): Modalidade {
  return estado.modalidade;
}

export function faseDoTorneio(estado: EstadoTorneio): Fase {
  return estado.fase;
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
 * Inicia o torneio: sorteia a ordem dos confrontos, gera as rodadas e trava a lista
 * de participantes. Precisa de pelo menos 2 participantes.
 */
export function iniciarTorneio(estado: EstadoTorneio, aleatorio: Aleatorio): Resultado {
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", "O torneio já começou.");
  if (estado.participantes.length < 2) {
    return falha("participantes-insuficientes", "Cadastre pelo menos 2 participantes para iniciar.");
  }
  const sorteados = embaralhar(
    estado.participantes.map((p) => p.id),
    aleatorio,
  );
  const turno = gerarTurno(sorteados);
  const geradas = estado.modalidade === "turno-e-returno" ? [...turno, ...gerarReturno(turno)] : turno;
  return sucesso({ ...estado, fase: "em-andamento", rodadas: geradas });
}

export function rodadas(estado: EstadoTorneio): readonly Rodada[] {
  return estado.rodadas;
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
  if (estado.fase !== "em-andamento") {
    return falha("torneio-nao-comecou", "Os placares só podem ser lançados depois que o torneio começa.");
  }
  const atual = estado.rodadas.flatMap((r) => r.partidas).find((p) => p.id === partidaId);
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
export function lancarPlacar(
  estado: EstadoTorneio,
  partidaId: string,
  golsPrimeiro: number,
  golsSegundo: number,
): Resultado {
  if (!golsValidos(golsPrimeiro) || !golsValidos(golsSegundo)) {
    return falha("placar-invalido", "Os gols precisam ser números inteiros, de 0 para cima.");
  }
  return alterarPartida(estado, partidaId, (p) => ({
    ...p,
    placar: { primeiro: golsPrimeiro, segundo: golsSegundo },
    wo: null,
  }));
}

/** O placar sugerido para um W.O.: 3 x 0 para o adversário de quem não jogou. */
export function placarPadraoDoWO(partida: Partida, ausenteId: string): Placar {
  return partida.primeiro === ausenteId ? { primeiro: 0, segundo: 3 } : { primeiro: 3, segundo: 0 };
}

/**
 * Marca a partida como W.O. de quem não jogou. Sem gols informados, usa o placar padrão
 * (3 x 0 para o adversário). O W.O. conta na classificação como partida normal.
 */
export function marcarWO(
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
}

/** Transforma um W.O. em partida normal, mantendo o placar registrado. */
export function desmarcarWO(estado: EstadoTorneio, partidaId: string): Resultado {
  return alterarPartida(estado, partidaId, (p) => ({ ...p, wo: null }));
}

/** Apaga o placar (e o W.O., se houver), devolvendo a partida ao estado de não jogada. */
export function apagarPlacar(estado: EstadoTorneio, partidaId: string): Resultado {
  return alterarPartida(estado, partidaId, (p) => ({ ...p, placar: null, wo: null }));
}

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
 * mini-classificação, pelos mesmos critérios, só com as partidas entre os empatados).
 * Quem continua empatado em tudo fica na mesma posição (posição dividida), na ordem de cadastro.
 */
export function classificacao(estado: EstadoTorneio): LinhaClassificacao[] {
  const partidas = estado.rodadas.flatMap((r) => r.partidas);
  const linhas = estatisticas(estado.participantes, partidas);

  // sort é estável: empatados mantêm a ordem de cadastro.
  const ordenadas = [...linhas.values()].sort(compararPorCriterios);
  const resultado: LinhaClassificacao[] = [];
  for (let inicio = 0; inicio < ordenadas.length; ) {
    let fim = inicio + 1;
    while (fim < ordenadas.length && compararPorCriterios(ordenadas[inicio]!, ordenadas[fim]!) === 0) fim++;
    const empatados = ordenadas.slice(inicio, fim);
    const ids = new Set(empatados.map((l) => l.participanteId));
    const confronto = estatisticas(
      empatados.map((l) => ({ id: l.participanteId, nome: l.nome })),
      partidas.filter((p) => ids.has(p.primeiro) && ids.has(p.segundo)),
    );
    const doConfronto = (l: LinhaClassificacao) => confronto.get(l.participanteId)!;
    const compararConfronto = (a: LinhaClassificacao, b: LinhaClassificacao) =>
      compararPorCriterios(doConfronto(a), doConfronto(b));
    const grupo = [...empatados].sort(compararConfronto);
    for (const linha of grupo) {
      linha.posicao = 1 + inicio + grupo.filter((outra) => compararConfronto(outra, linha) < 0).length;
    }
    resultado.push(...grupo);
    inicio = fim;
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

export function adicionarParticipante(estado: EstadoTorneio, nome: string): Resultado {
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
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
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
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
  if (estado.fase !== "inscricoes") return falha("torneio-ja-comecou", LISTA_TRAVADA);
  if (!estado.participantes.some((p) => p.id === id)) {
    return falha("participante-inexistente", "Esse participante não existe mais.");
  }
  return sucesso({ ...estado, participantes: estado.participantes.filter((p) => p.id !== id) });
}
