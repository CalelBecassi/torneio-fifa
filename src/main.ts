// Tela: lê as consultas do motor e chama suas operações; o resto fica na camada de dados.

import "./estilo.css";
import type { Session } from "@supabase/supabase-js";
import {
  adicionarParticipante,
  apagarPlacar,
  campeoes,
  chaveProvisoria,
  decidirDisputaDoTerceiro,
  encerrarFaseDeGrupos,
  encerrarTorneio,
  faseDeGruposEncerrada,
  podeEncerrar,
  podio,
  situacaoDoTerceiroLugar,
  podeEncerrarFaseDeGrupos,
  classificacao,
  criarNovoTorneio,
  criarTorneio,
  desempateEmAndamentoOuResolvido,
  alterarEscolhas,
  formatoDoTorneio,
  formatoTemRodadas,
  gruposDoTorneio,
  lerFormato,
  lerModalidade,
  lerNumeroDeGrupos,
  minimoDeParticipantes,
  modalidadeDoTorneio,
  numeroDeGruposDoTorneio,
  podeCriarNovoTorneio,
  escolherDesempate,
  fasesDaChave,
  lancarPlacar,
  lancarPlacarDoMataMata,
  marcarWODoMataMata,
  desmarcarWODoMataMata,
  apagarPlacarDoMataMata,
  lancarPlacarDoDesempate,
  lancarPlacarDoDesempateDoGrupo,
  marcarWO,
  statusDoTorneio,
  iniciarTorneio,
  nomeDoParticipante,
  placarPadraoDoWO,
  participantes,
  rodadas,
  rodadasDosGrupos,
  situacaoDoDesempate,
  sortearDesempate,
  sortearDesempateDoGrupo,
  sorteioDoDesempate,
  removerParticipante,
  renomearParticipante,
  tituloDoTorneio,
  type DesempateDoGrupo,
  type EscolhaDeDesempate,
  type EstadoTorneio,
  type FaseDaChave,
  type FaseDoMataMata,
  type Formato,
  type LinhaClassificacao,
  type Modalidade,
  type NumeroDeGrupos,
  type Participante,
  type Placar,
  type Partida,
  type PartidaDaChave,
  type PartidaDeDesempate,
  type Resultado,
  type VagaDaChave,
} from "./motor/torneio";
import {
  aoMudarSessao,
  assinarMudancas,
  carregarTorneioAtual,
  entrar,
  guardarNovoTorneio,
  sair,
  salvarTorneio,
  substituirTorneioAtual,
  type TorneioGuardado,
} from "./dados/supabase";
import { el } from "./tela/el";

const LIMITE_CARREGAMENTO_MS = 10_000;

interface Tela {
  carregando: boolean;
  falhaAoCarregar: boolean;
  /** A conexão em tempo real caiu: o que aparece pode estar desatualizado. */
  semTempoReal: boolean;
  torneio: TorneioGuardado | null;
  sessao: Session | null;
  mostrandoLogin: boolean;
  enviando: boolean;
  erroLogin: string | null;
  erroCriacao: string | null;
  /** Depois do encerramento: o organizador abriu o formulário do novo torneio. */
  criandoNovo: boolean;
  /** O formato marcado no formulário de criação: decide se a modalidade aparece. */
  formatoNaCriacao: Formato;
  /** Participante cujo nome está sendo editado. */
  editandoId: string | null;
  erroParticipante: string | null;
  /** Partida cujo placar está aberto para lançar ou corrigir. */
  editandoPartidaId: string | null;
  erroPlacar: string | null;
  /** Partida de desempate cujo placar está aberto. */
  editandoDesempateId: string | null;
  erroDesempate: string | null;
  /** Partida do mata-mata cujo placar está aberto. */
  editandoChaveId: string | null;
  erroChave: string | null;
  erroEncerramento: string | null;
  /** No editor da partida: id de quem não jogou (W.O.), ou null para partida normal. */
  woEditando: string | null;
  /** Placar a preencher nos campos de gols no próximo desenho (ex.: 3 x 0 ao marcar W.O.). */
  golsSugeridos: Placar | null;
}

const tela: Tela = {
  carregando: true,
  falhaAoCarregar: false,
  semTempoReal: false,
  torneio: null,
  sessao: null,
  mostrandoLogin: false,
  enviando: false,
  erroLogin: null,
  erroCriacao: null,
  criandoNovo: false,
  formatoNaCriacao: "pontos-corridos",
  editandoId: null,
  erroParticipante: null,
  editandoPartidaId: null,
  erroPlacar: null,
  editandoDesempateId: null,
  erroDesempate: null,
  editandoChaveId: null,
  erroChave: null,
  erroEncerramento: null,
  woEditando: null,
  golsSugeridos: null,
};

/** Campos que devem voltar vazios no próximo desenho (ex.: depois de adicionar). */
const camposParaLimpar = new Set<string>();
/** Foca o campo de nome no desenho seguinte à abertura da edição. */
let focarRenomear = false;
/** Foca o primeiro campo de gols no desenho seguinte à abertura de uma partida. */
let focarGols = false;

function abrirEdicao(id: string): void {
  camposParaLimpar.add("renomear"); // o campo começa com o nome atual, não com o digitado antes
  focarRenomear = true;
  atualizar({ editandoId: id, erroParticipante: null });
}

const raiz = document.querySelector<HTMLDivElement>("#app")!;

function atualizar(mudancas: Partial<Tela>): void {
  Object.assign(tela, mudancas);
  desenhar();
}

async function carregar(): Promise<void> {
  atualizar({ carregando: true, falhaAoCarregar: false });
  let limite: ReturnType<typeof setTimeout> | undefined;
  try {
    const torneio = await Promise.race([
      carregarTorneioAtual(),
      new Promise<never>((_, rejeitar) => {
        limite = setTimeout(() => rejeitar(new Error("tempo esgotado")), LIMITE_CARREGAMENTO_MS);
      }),
    ]);
    atualizar({ carregando: false, torneio });
  } catch {
    atualizar({ carregando: false, falhaAoCarregar: true });
  } finally {
    clearTimeout(limite);
  }
}

/** Busca o torneio atual depois de um aviso em tempo real; só redesenha se algo mudou. */
async function aoMudarNoServidor(): Promise<void> {
  if (tela.carregando) return void carregar();
  try {
    const torneio = await carregarTorneioAtual();
    if (JSON.stringify(torneio) === JSON.stringify(tela.torneio)) return;
    const editandoAindaExiste = torneio?.estado.participantes.some((p) => p.id === tela.editandoId) ?? false;
    // Outro torneio passou a ser o atual (o organizador criou um novo): nada aberto continua valendo.
    const outroTorneio = torneio?.id !== tela.torneio?.id;
    atualizar({
      torneio,
      falhaAoCarregar: false,
      editandoId: editandoAindaExiste && !outroTorneio ? tela.editandoId : null,
      ...(outroTorneio ? { ...EDITORES_FECHADOS, criandoNovo: false } : {}),
    });
  } catch {
    atualizar({ falhaAoCarregar: true });
  }
}

// ── Ações ────────────────────────────────────────────────────────────────

async function aoEntrar(evento: SubmitEvent): Promise<void> {
  evento.preventDefault();
  const dados = new FormData(evento.target as HTMLFormElement);
  atualizar({ enviando: true, erroLogin: null });
  try {
    await entrar(String(dados.get("email")), String(dados.get("senha")));
    atualizar({ enviando: false, mostrandoLogin: false });
  } catch {
    atualizar({ enviando: false, erroLogin: "E-mail ou senha incorretos." });
  }
}

async function aoCriarTorneio(evento: SubmitEvent): Promise<void> {
  evento.preventDefault();
  const dados = new FormData(evento.target as HTMLFormElement);
  const formato = lerFormato(dados.get("formato"));
  // Sem rodadas, o campo da modalidade nem aparece: fica o turno único.
  const modalidade = lerModalidade(dados.get("modalidade"));
  // Fora dos grupos e mata-mata, o campo do número de grupos nem aparece: ficam 2, sem uso.
  const numeroDeGrupos = lerNumeroDeGrupos(dados.get("numero-de-grupos"));
  const escolhas = { formato, modalidade, numeroDeGrupos };
  const nome = String(dados.get("nome") ?? "");
  // Com um torneio no link, o novo o substitui (o motor só deixa depois do encerramento).
  const anterior = tela.torneio;
  const resultado = anterior
    ? criarNovoTorneio(anterior.estado, nome, escolhas)
    : criarTorneio(nome, escolhas);
  if (!resultado.ok) {
    atualizar({ erroCriacao: resultado.erro.mensagem });
    return;
  }
  atualizar({ enviando: true, erroCriacao: null });
  try {
    const torneio = anterior
      ? await substituirTorneioAtual(anterior.id, resultado.estado)
      : await guardarNovoTorneio(resultado.estado);
    atualizar({
      enviando: false,
      torneio,
      criandoNovo: false,
      formatoNaCriacao: "pontos-corridos",
      erroEncerramento: null,
    });
  } catch {
    atualizar({ enviando: false, erroCriacao: "Não foi possível salvar. Tente de novo." });
  }
}

/** Aplica uma operação do motor ao torneio atual e salva; erros de regra aparecem na tela. */
async function alterarTorneio(
  operacao: (estado: EstadoTorneio) => Resultado,
  depois: Partial<Tela> = {},
  campoParaLimpar?: string,
  /** Onde a mensagem de erro aparece: na seção de participantes ou na partida aberta. */
  campoDoErro: "erroParticipante" | "erroPlacar" | "erroDesempate" | "erroChave" | "erroEncerramento" = "erroParticipante",
): Promise<boolean> {
  if (!tela.torneio || tela.enviando) return false;
  const resultado = operacao(tela.torneio.estado);
  if (!resultado.ok) {
    atualizar({ [campoDoErro]: resultado.erro.mensagem });
    return false;
  }
  atualizar({ enviando: true, [campoDoErro]: null });
  try {
    await salvarTorneio(tela.torneio.id, resultado.estado);
    if (campoParaLimpar) camposParaLimpar.add(campoParaLimpar);
    atualizar({ enviando: false, torneio: { ...tela.torneio, estado: resultado.estado }, ...depois });
    return true;
  } catch {
    atualizar({ enviando: false, [campoDoErro]: "Não foi possível salvar. Tente de novo." });
    return false;
  }
}

/** Converte o que foi digitado em gols; vazio vira NaN, que o motor recusa. */
function lerGols(valor: FormDataEntryValue | null): number {
  const texto = String(valor ?? "").trim();
  return texto === "" ? Number.NaN : Number(texto);
}

const PLACAR_FECHADO: Partial<Tela> = { editandoPartidaId: null, woEditando: null, golsSugeridos: null };
/** Fecha todos os editores abertos: o do placar de uma partida, o da partida de desempate e o do mata-mata. */
const EDITORES_FECHADOS: Partial<Tela> = { ...PLACAR_FECHADO, editandoDesempateId: null, editandoChaveId: null };

function abrirPlacar(partida: Partida): void {
  camposParaLimpar.add("gols-primeiro").add("gols-segundo"); // começa com o placar atual
  focarGols = true;
  atualizar({ ...EDITORES_FECHADOS, editandoPartidaId: partida.id, erroPlacar: null, woEditando: partida.wo });
}

/** Escolhe no editor se a partida foi normal ou W.O. de um dos lados; o W.O. já preenche 3 x 0. */
function escolherWO(partida: Partida, ausenteId: string | null): void {
  if (ausenteId === tela.woEditando) return;
  if (ausenteId !== null) camposParaLimpar.add("gols-primeiro").add("gols-segundo");
  atualizar({
    woEditando: ausenteId,
    golsSugeridos: ausenteId === null ? null : placarPadraoDoWO(partida, ausenteId),
    erroPlacar: null,
  });
}

async function aoSalvarPlacar(evento: SubmitEvent, partidaId: string): Promise<void> {
  evento.preventDefault();
  const dados = new FormData(evento.target as HTMLFormElement);
  const [primeiro, segundo] = [lerGols(dados.get("gols-primeiro")), lerGols(dados.get("gols-segundo"))];
  const ausente = tela.woEditando;
  await alterarTorneio(
    (estado) =>
      ausente === null
        ? lancarPlacar(estado, partidaId, primeiro, segundo)
        : marcarWO(estado, partidaId, ausente, primeiro, segundo),
    PLACAR_FECHADO,
    undefined,
    "erroPlacar",
  );
}

async function aoApagarPlacar(partidaId: string): Promise<void> {
  await alterarTorneio((estado) => apagarPlacar(estado, partidaId), PLACAR_FECHADO, undefined, "erroPlacar");
}

async function aoEscolherDesempate(escolha: EscolhaDeDesempate): Promise<void> {
  const pergunta =
    escolha === "partida-de-desempate"
      ? "Resolver o 1º lugar com partida de desempate?\n\nA escolha não poderá ser trocada depois."
      : "Dividir o 1º lugar entre os empatados?\n\nA escolha não poderá ser trocada depois.";
  if (!window.confirm(pergunta)) return;
  await alterarTorneio((estado) => escolherDesempate(estado, escolha), {}, undefined, "erroDesempate");
}

async function aoSortearDesempate(): Promise<void> {
  const confirmou = window.confirm(
    "Fazer o sorteio de desempate?\n\nO sorteio monta o mata-mata entre os empatados e não poderá ser refeito.",
  );
  if (!confirmou) return;
  await alterarTorneio((estado) => sortearDesempate(estado, Math.random), {}, undefined, "erroDesempate");
}

/** O desempate de grupo (letra e posição) cujo sorteio foi pedido por último: é nele que um erro aparece. */
let desempateDoGrupoAcionado = "";

async function aoSortearDesempateDoGrupo(grupo: string, posicao: number): Promise<void> {
  const confirmou = window.confirm(
    `Fazer o sorteio de desempate do grupo ${grupo}?\n\nO sorteio monta o mata-mata entre os empatados e não poderá ser refeito.`,
  );
  if (!confirmou) return;
  desempateDoGrupoAcionado = `${grupo}${posicao}`;
  await alterarTorneio((estado) => sortearDesempateDoGrupo(estado, grupo, posicao, Math.random), {}, undefined, "erroDesempate");
}

function abrirPlacarDoDesempate(partidaId: string): void {
  desempateDoGrupoAcionado = "";
  camposParaLimpar.add("desempate-primeiro").add("desempate-segundo").add("penaltis-primeiro").add("penaltis-segundo");
  focarGols = true;
  atualizar({ ...EDITORES_FECHADOS, editandoDesempateId: partidaId, erroDesempate: null });
}

async function aoSalvarPlacarDoDesempate(evento: SubmitEvent, partidaId: string): Promise<void> {
  const { gols, penaltis } = lerPlacarComPenaltis(evento);
  await alterarTorneio(
    (estado) =>
      formatoDoTorneio(estado) === "grupos-e-mata-mata"
        ? lancarPlacarDoDesempateDoGrupo(estado, partidaId, gols.primeiro, gols.segundo, penaltis)
        : lancarPlacarDoDesempate(estado, partidaId, gols.primeiro, gols.segundo, penaltis),
    { editandoDesempateId: null },
    undefined,
    "erroDesempate",
  );
}

const CHAVE_FECHADA: Partial<Tela> = { editandoChaveId: null, woEditando: null, golsSugeridos: null };

function abrirPlacarDaChave(partida: PartidaDaChave): void {
  camposParaLimpar.add("desempate-primeiro").add("desempate-segundo").add("penaltis-primeiro").add("penaltis-segundo");
  focarGols = true;
  atualizar({ ...EDITORES_FECHADOS, editandoChaveId: partida.id, erroChave: null, woEditando: partida.wo });
}

/** No editor do mata-mata: partida jogada ou W.O. de um dos lados; o W.O. já preenche 3 x 0. */
function escolherWODaChave(partida: PartidaDaChave, ausenteId: string | null): void {
  if (ausenteId === tela.woEditando) return;
  if (ausenteId !== null) camposParaLimpar.add("desempate-primeiro").add("desempate-segundo");
  atualizar({
    woEditando: ausenteId,
    golsSugeridos: ausenteId === null ? null : placarPadraoDoWO(partida, ausenteId),
    erroChave: null,
  });
}

async function aoSalvarPlacarDaChave(evento: SubmitEvent, partidaId: string): Promise<void> {
  const { gols, penaltis } = lerPlacarComPenaltis(evento);
  const ausente = tela.woEditando;
  await alterarTorneio(
    (estado) =>
      ausente === null
        ? lancarPlacarDoMataMata(estado, partidaId, gols.primeiro, gols.segundo, penaltis)
        : marcarWODoMataMata(estado, partidaId, ausente, gols.primeiro, gols.segundo),
    CHAVE_FECHADA,
    undefined,
    "erroChave",
  );
}

async function aoApagarPlacarDaChave(partidaId: string): Promise<void> {
  await alterarTorneio((estado) => apagarPlacarDoMataMata(estado, partidaId), CHAVE_FECHADA, undefined, "erroChave");
}

async function aoDesmarcarWODaChave(partidaId: string): Promise<void> {
  await alterarTorneio((estado) => desmarcarWODoMataMata(estado, partidaId), CHAVE_FECHADA, undefined, "erroChave");
}

async function aoDecidirDisputaDoTerceiro(havera: boolean): Promise<void> {
  await alterarTorneio((estado) => decidirDisputaDoTerceiro(estado, havera), CHAVE_FECHADA, undefined, "erroChave");
}

async function aoAdicionarParticipante(evento: SubmitEvent): Promise<void> {
  evento.preventDefault();
  const nome = String(new FormData(evento.target as HTMLFormElement).get("novo-participante") ?? "");
  await alterarTorneio((estado) => adicionarParticipante(estado, nome), {}, "novo-participante");
}

async function aoRenomearParticipante(evento: SubmitEvent, id: string): Promise<void> {
  evento.preventDefault();
  const nome = String(new FormData(evento.target as HTMLFormElement).get("renomear") ?? "");
  await alterarTorneio((estado) => renomearParticipante(estado, id, nome), { editandoId: null });
}

async function aoIniciarTorneio(): Promise<void> {
  const quantos = tela.torneio ? participantes(tela.torneio.estado).length : 0;
  const sorteio =
    tela.torneio && formatoDoTorneio(tela.torneio.estado) === "mata-mata"
      ? "A chave inteira será sorteada, sem poder ser refeita,"
      : tela.torneio && formatoDoTorneio(tela.torneio.estado) === "grupos-e-mata-mata"
        ? "Os grupos e os confrontos serão sorteados, sem volta,"
        : "Os confrontos serão sorteados";
  const confirmou = window.confirm(
    `Iniciar o torneio com ${quantos} participantes?\n\n${sorteio} e a lista de participantes não poderá mais mudar.`,
  );
  if (!confirmou) return;
  await alterarTorneio((estado) => iniciarTorneio(estado, Math.random), { editandoId: null });
}

async function aoEncerrarFaseDeGrupos(): Promise<void> {
  const confirmou = window.confirm(
    "Encerrar a fase de grupos?\n\nO mata-mata será montado com os 2 primeiros de cada grupo e os placares e desempates dos grupos não poderão mais ser alterados.",
  );
  if (!confirmou) return;
  await alterarTorneio(encerrarFaseDeGrupos, EDITORES_FECHADOS, undefined, "erroEncerramento");
}

async function aoEncerrarTorneio(): Promise<void> {
  const mataMata = tela.torneio !== null && formatoDoTorneio(tela.torneio.estado) !== "pontos-corridos";
  const confirmou = window.confirm(
    mataMata
      ? "Encerrar o torneio?\n\nO campeão será anunciado e nenhum placar poderá mais ser alterado."
      : "Encerrar o torneio?\n\nO campeão será anunciado e nada mais poderá ser alterado: nem placares, nem o desempate.",
  );
  if (!confirmou) return;
  await alterarTorneio(encerrarTorneio, EDITORES_FECHADOS, undefined, "erroEncerramento");
}

async function aoSair(): Promise<void> {
  try {
    await sair();
  } catch {
    // A sessão local é apagada mesmo se o servidor não responder.
  }
}

// ── Desenho ──────────────────────────────────────────────────────────────

function desenhar(): void {
  // Redesenhar não pode apagar o que foi digitado nem tirar o foco do campo.
  const foco = document.activeElement instanceof HTMLInputElement ? document.activeElement.name : null;
  const digitado = new Map<string, string>();
  const marcados = new Map<string, string>();
  for (const campo of raiz.querySelectorAll<HTMLInputElement>("input[name]")) {
    // Opções que espelham o estado guardado são redesenhadas a partir dele, não do que estava marcado.
    if (campo.type === "radio" && campo.dataset.doEstado === undefined) {
      if (campo.checked) marcados.set(campo.name, campo.value);
    } else digitado.set(campo.name, campo.value);
  }

  raiz.replaceChildren(cabecalho(), conteudo(), rodape());

  for (const campo of raiz.querySelectorAll<HTMLInputElement>("input[name]")) {
    if (campo.type === "radio") {
      const escolhido = marcados.get(campo.name);
      if (escolhido !== undefined) campo.checked = campo.value === escolhido;
      continue;
    }
    const valor = digitado.get(campo.name);
    if (valor !== undefined && !camposParaLimpar.has(campo.name)) campo.value = valor;
    if (campo.name === foco) campo.focus();
  }
  camposParaLimpar.clear();
  if (focarRenomear) {
    focarRenomear = false;
    raiz.querySelector<HTMLInputElement>('input[name="renomear"]')?.select();
  }
  if (focarGols) {
    focarGols = false;
    raiz.querySelector<HTMLInputElement>('input[name="gols-primeiro"], input[name="desempate-primeiro"]')?.select();
  }
}

function cabecalho(): HTMLElement {
  const titulo = tela.torneio
    ? tituloDoTorneio(tela.torneio.estado)
    : tela.carregando
      ? "Carregando…"
      : "Torneio FIFA";
  return el(
    "header",
    { class: "cabecalho" },
    el("p", { class: "sobretitulo" }, `⚽ ${tela.torneio ? descricaoDoFormato(tela.torneio.estado) : "Torneio FIFA"}`),
    el("h1", { class: "titulo" }, titulo),
  );
}

function conteudo(): HTMLElement {
  const main = el("main", { class: "conteudo" });

  if (tela.falhaAoCarregar) {
    const tentar = el("button", { class: "botao botao-secundario", type: "button" }, "Tentar de novo");
    tentar.addEventListener("click", () => void carregar());
    main.append(
      el(
        "div",
        { class: "aviso", role: "alert" },
        el("p", {}, "Não foi possível carregar os dados. O que aparece aqui pode estar desatualizado."),
        tentar,
      ),
    );
  }

  if (tela.semTempoReal && !tela.falhaAoCarregar) {
    main.append(
      el(
        "div",
        { class: "aviso", role: "status" },
        el("p", {}, "Sem conexão em tempo real. O que aparece aqui pode estar desatualizado; tentando reconectar…"),
      ),
    );
  }

  if (tela.mostrandoLogin && !tela.sessao) {
    main.append(formularioDeLogin());
    return main;
  }

  if (tela.carregando || tela.falhaAoCarregar) return main;

  if (!tela.torneio) {
    main.append(tela.sessao ? formularioDeCriacao() : vazio("O organizador ainda não criou o torneio."));
  } else {
    const estado = tela.torneio.estado;
    const noMataMata = formatoDoTorneio(estado) === "mata-mata" || faseDeGruposEncerrada(estado);
    if (statusDoTorneio(estado) !== "inscricoes" && noMataMata) {
      if (statusDoTorneio(estado) === "encerrado") main.append(secaoCampeao(estado));
      const novoTorneio = secaoNovoTorneio(estado);
      if (novoTorneio) main.append(novoTorneio);
      const encerramento = secaoEncerramento(estado);
      if (encerramento) main.append(encerramento);
      main.append(secaoMataMata(estado));
      // Depois do mata-mata, as classificações finais dos grupos e as rodadas, só para consulta.
      if (formatoDoTorneio(estado) === "grupos-e-mata-mata") main.append(...secaoGrupos(estado), secaoRodadas(estado));
    } else if (statusDoTorneio(estado) !== "inscricoes") {
      if (statusDoTorneio(estado) === "encerrado") main.append(secaoCampeao(estado));
      const novoTorneio = secaoNovoTorneio(estado);
      if (novoTorneio) main.append(novoTorneio);
      // A classificação já lista todos os participantes; a lista separada só serve nas inscrições.
      if (formatoDoTorneio(estado) === "grupos-e-mata-mata") main.append(...secaoGrupos(estado));
      else main.append(secaoClassificacao(classificacao(estado), "Classificação"));
      const desempate = secaoDesempate(estado);
      if (desempate) main.append(desempate);
      const encerramento = secaoEncerramento(estado) ?? secaoEncerramentoDaFaseDeGrupos(estado);
      if (encerramento) main.append(encerramento);
      main.append(secaoRodadas(estado));
    } else {
      if (tela.sessao) main.append(secaoEscolhas(estado));
      main.append(secaoParticipantes(estado));
    }
  }
  return main;
}

/**
 * A classificação de cada grupo, um cartão por grupo, na ordem das letras, já com os
 * desempates resolvidos aplicados e, abaixo da tabela, os desempates do grupo; e a chave provisória.
 */
function secaoGrupos(estado: EstadoTorneio): HTMLElement[] {
  const cartoes = gruposDoTorneio(estado).map((grupo) => {
    const cartao = secaoClassificacao(grupo.classificacao, `Grupo ${grupo.letra}`);
    cartao.append(...grupo.desempates.map((d) => blocoDesempateDoGrupo(estado, d)));
    return cartao;
  });
  const chave = secaoChaveProvisoria(estado);
  return chave ? [...cartoes, chave] : cartoes;
}

/** Um desempate de grupo: quem empatou, o sorteio (se 3 ou mais), as partidas e o resultado. */
function blocoDesempateDoGrupo(estado: EstadoTorneio, desempate: DesempateDoGrupo): HTMLElement {
  const { grupo, posicao, situacao, sorteio } = desempate;
  const organizador = podeEditarGrupos(estado);
  const decide = posicao === 1 ? "o 1º lugar do grupo (cruzamento)" : "o 2º lugar do grupo (vaga no mata-mata)";
  const bloco = el(
    "div",
    { class: "desempate desempate-grupo" },
    el("h3", {}, `Desempate do ${posicao}º lugar`),
    situacao.tipo !== "sem-empate" &&
      el(
        "p",
        { class: "suave" },
        `${listaDeNomes(estado, situacao.empatados)} terminaram empatados em todos os critérios. A partida de desempate decide ${decide}.`,
      ),
  );

  if (situacao.tipo === "aguardando-sorteio") {
    bloco.append(
      el("p", {}, "Um sorteio de desempate monta o mata-mata entre os empatados: quem ficar sem par espera na fase seguinte."),
    );
    if (organizador) {
      const sortear = el("button", { class: "botao", type: "button", disabled: tela.enviando }, "Sortear");
      sortear.addEventListener("click", () => void aoSortearDesempateDoGrupo(grupo, posicao));
      bloco.append(el("div", { class: "acoes" }, sortear));
    } else {
      bloco.append(el("p", {}, "O organizador vai fazer o sorteio."));
    }
  }

  if (sorteio) {
    bloco.append(
      el(
        "p",
        { class: "resultado-sorteio" },
        "Sorteio de desempate: ",
        el("strong", {}, sorteio.ordem.map((id) => nomeDoParticipante(estado, id)).join(", ")),
      ),
      ...sorteio.fases.map((fase) => faseDoMataMata(estado, fase, organizador)),
    );
  } else if (desempateEmAndamentoOuResolvido(situacao)) {
    bloco.append(
      el("ul", { class: "partidas" }, ...situacao.partidas.map((p) => linhaPartidaDeDesempate(estado, p, organizador))),
    );
  }

  if (situacao.tipo === "resolvido") {
    bloco.append(
      el(
        "p",
        { class: "resultado-desempate" },
        `${listaDeNomes(estado, situacao.campeoes)} venceu o desempate e fica com o ${posicao}º lugar do grupo ${grupo}.`,
      ),
    );
  }

  if (tela.erroDesempate && tela.editandoDesempateId === null && desempateDoGrupoAcionado === `${grupo}${posicao}`) {
    bloco.append(el("p", { class: "erro", role: "alert" }, tela.erroDesempate));
  }
  return bloco;
}

/** O nome de uma fase da chave provisória pelo número de partidas (mesmos nomes do mata-mata). */
function nomeDaFase(partidas: number): string {
  if (partidas === 1) return "Final";
  if (partidas === 2) return "Semifinal";
  if (partidas === 4) return "Quartas de final";
  if (partidas === 8) return "Oitavas de final";
  return `Fase de ${partidas * 2}`;
}

/**
 * A chave do mata-mata com quem estaria classificado se a fase de grupos acabasse agora:
 * os confrontos da 1ª fase, com a posição no grupo, e o caminho até a final.
 */
function secaoChaveProvisoria(estado: EstadoTorneio): HTMLElement | null {
  const confrontos = chaveProvisoria(estado);
  if (confrontos.length === 0) return null;
  const vaga = (v: VagaDaChave) => `${nomeDoParticipante(estado, v.participanteId)} (${v.posicao}º ${v.grupo})`;
  const linha = (primeiro: string, segundo: string) =>
    el(
      "li",
      { class: "partida" },
      el("span", { class: "lado lado-primeiro" }, primeiro),
      el("span", { class: "versus" }, "×"),
      el("span", { class: "lado lado-segundo" }, segundo),
    );
  const fase = (partidas: number, linhas: HTMLElement[]) =>
    el("div", { class: "fase-mata-mata" }, el("h3", {}, nomeDaFase(partidas)), el("ul", { class: "partidas" }, ...linhas));

  const fases = [fase(confrontos.length, confrontos.map((c) => linha(vaga(c.primeiro), vaga(c.segundo))))];
  // Nas fases seguintes, os vencedores de cada par de jogos da fase anterior se enfrentam.
  let jogosAntes = 0;
  for (let anteriores = confrontos.length; anteriores > 1; anteriores /= 2) {
    const linhas = Array.from({ length: anteriores / 2 }, (_, i) =>
      linha(`Vencedor do jogo ${jogosAntes + 2 * i + 1}`, `Vencedor do jogo ${jogosAntes + 2 * i + 2}`),
    );
    fases.push(fase(anteriores / 2, linhas));
    jogosAntes += anteriores;
  }

  return el(
    "section",
    { class: "cartao chave-provisoria" },
    el("h2", { class: "titulo-secao" }, "Chave provisória do mata-mata"),
    el(
      "p",
      { class: "suave" },
      "Provisória: mostra quem avançaria se a fase de grupos acabasse agora (os 2 primeiros de cada grupo). Muda a cada placar lançado.",
    ),
    el("div", { class: "rodadas" }, ...fases),
  );
}

function secaoClassificacao(linhas: readonly LinhaClassificacao[], titulo: string): HTMLElement {
  // [cabeçalho, título por extenso, coluna oculta no celular?]
  const colunas: [string, string, boolean][] = [
    ["Pos", "Posição", false],
    ["Participante", "Participante", false],
    ["P", "Pontos", false],
    ["J", "Jogos", false],
    ["V", "Vitórias", false],
    ["E", "Empates", false],
    ["D", "Derrotas", false],
    ["GP", "Gols pró", true],
    ["GC", "Gols contra", true],
    ["SG", "Saldo de gols", false],
  ];
  const celula = (valor: string | number, opcional = false, extra = "") =>
    el("td", { class: [opcional ? "col-opcional" : "", extra].join(" ").trim() || false }, String(valor));

  return el(
    "section",
    { class: "cartao classificacao" },
    el("h2", { class: "titulo-secao" }, titulo),
    el(
      "div",
      { class: "tabela-rolagem" },
      el(
        "table",
        { class: "tabela" },
        el(
          "thead",
          {},
          el(
            "tr",
            {},
            ...colunas.map(([curto, longo, opcional]) =>
              el("th", { scope: "col", title: longo, class: opcional ? "col-opcional" : false }, curto),
            ),
          ),
        ),
        el(
          "tbody",
          {},
          ...linhas.map((linha) =>
            el(
              "tr",
              {},
              celula(`${linha.posicao}º`, false, "pos"),
              el("th", { scope: "row", class: "nome-classificacao" }, linha.nome),
              celula(linha.pontos, false, "pontos"),
              celula(linha.jogos),
              celula(linha.vitorias),
              celula(linha.empates),
              celula(linha.derrotas),
              celula(linha.golsPro, true),
              celula(linha.golsContra, true),
              celula(linha.saldo > 0 ? `+${linha.saldo}` : linha.saldo),
            ),
          ),
        ),
      ),
    ),
  );
}

/** O organizador logado só vê controles de edição enquanto o torneio não foi encerrado. */
function podeEditar(estado: EstadoTorneio): boolean {
  return tela.sessao !== null && statusDoTorneio(estado) !== "encerrado";
}

/** As partidas e os desempates dos grupos (ou das rodadas) só são editáveis até o encerramento da fase de grupos. */
function podeEditarGrupos(estado: EstadoTorneio): boolean {
  return podeEditar(estado) && !faseDeGruposEncerrada(estado);
}

/** O anúncio do campeão (ou dos campeões, com posição dividida), em destaque no topo; no mata-mata, o pódio. */
function secaoCampeao(estado: EstadoTorneio): HTMLElement {
  const premiados = podio(estado);
  if (premiados) {
    const degrau = (titulo: string, id: string) =>
      el("li", {}, el("span", { class: "podio-titulo" }, titulo), el("span", { class: "podio-nome" }, nomeDoParticipante(estado, id)));
    return el(
      "section",
      { class: "cartao campeao", role: "status" },
      el("p", { class: "campeao-rotulo" }, "Torneio encerrado"),
      el("p", { class: "campeao-titulo" }, "Campeão"),
      el("p", { class: "campeao-nome" }, nomeDoParticipante(estado, premiados.campeao)),
      el(
        "ol",
        { class: "podio", "aria-label": "Pódio" },
        degrau("Vice", premiados.vice),
        premiados.terceiro !== null && degrau("3º lugar", premiados.terceiro),
      ),
    );
  }
  const ids = campeoes(estado);
  return el(
    "section",
    { class: "cartao campeao", role: "status" },
    el("p", { class: "campeao-rotulo" }, "Torneio encerrado"),
    el("p", { class: "campeao-titulo" }, ids.length > 1 ? "Campeões" : "Campeão"),
    el("p", { class: "campeao-nome" }, listaDeNomes(estado, ids)),
    ids.length > 1 && el("p", { class: "suave" }, "Posição dividida no 1º lugar."),
  );
}

/** Depois do encerramento, o organizador pode criar outro torneio, que passa a ser o do link. */
function secaoNovoTorneio(estado: EstadoTorneio): HTMLElement | null {
  if (!tela.sessao || !podeCriarNovoTorneio(estado)) return null;
  if (tela.criandoNovo) return formularioDeCriacao(true);
  const botao = el("button", { class: "botao", type: "button" }, "Criar novo torneio");
  botao.addEventListener("click", () =>
    atualizar({ criandoNovo: true, formatoNaCriacao: "pontos-corridos", erroCriacao: null }),
  );
  return el(
    "section",
    { class: "cartao" },
    el("h2", { class: "titulo-secao" }, "Próximo torneio"),
    el("p", { class: "suave" }, "Este torneio fica guardado e o link passa a mostrar o novo."),
    el("div", { class: "acoes" }, botao),
  );
}

/** O botão "Encerrar torneio", só para o organizador e só quando o motor permite. */
function secaoEncerramento(estado: EstadoTorneio): HTMLElement | null {
  if (!podeEditar(estado) || !podeEncerrar(estado)) return null;
  const botao = el("button", { class: "botao", type: "button", disabled: tela.enviando }, "Encerrar torneio");
  botao.addEventListener("click", () => void aoEncerrarTorneio());
  return el(
    "section",
    { class: "cartao encerramento" },
    el("h2", { class: "titulo-secao" }, "Encerramento"),
    el(
      "p",
      { class: "suave" },
      formatoDoTorneio(estado) !== "pontos-corridos"
        ? situacaoDoTerceiroLugar(estado).partida
          ? "A final e a disputa de 3º lugar têm placar. Revise os placares e encerre para anunciar o pódio."
          : "A final tem placar. Revise os placares e encerre para anunciar o campeão."
        : "Todas as partidas têm placar. Revise os placares e encerre para anunciar o campeão.",
    ),
    el("div", { class: "acoes" }, botao),
    tela.erroEncerramento && el("p", { class: "erro", role: "alert" }, tela.erroEncerramento),
  );
}

/** O botão "Encerrar fase de grupos", só para o organizador e só quando o motor permite. */
function secaoEncerramentoDaFaseDeGrupos(estado: EstadoTorneio): HTMLElement | null {
  if (!podeEditar(estado) || !podeEncerrarFaseDeGrupos(estado)) return null;
  const botao = el("button", { class: "botao", type: "button", disabled: tela.enviando }, "Encerrar fase de grupos");
  botao.addEventListener("click", () => void aoEncerrarFaseDeGrupos());
  return el(
    "section",
    { class: "cartao encerramento" },
    el("h2", { class: "titulo-secao" }, "Fim da fase de grupos"),
    el(
      "p",
      { class: "suave" },
      "Todas as partidas dos grupos têm placar e não há desempate pendente. Encerre a fase de grupos para montar o mata-mata com os 2 primeiros de cada grupo.",
    ),
    el("div", { class: "acoes" }, botao),
    tela.erroEncerramento && el("p", { class: "erro", role: "alert" }, tela.erroEncerramento),
  );
}

/** Nomes numa frase: "Ana", "Ana e Bruno", "Ana, Bruno e Carla". */
function listaDeNomes(estado: EstadoTorneio, ids: readonly string[]): string {
  const nomes = ids.map((id) => nomeDoParticipante(estado, id));
  return nomes.length <= 1 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** O desempate do 1º lugar: aviso, escolha do organizador, partidas de desempate e o resultado. */
function secaoDesempate(estado: EstadoTorneio): HTMLElement | null {
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo === "sem-empate") return null;
  const organizador = podeEditar(estado);
  const secao = el(
    "section",
    { class: "cartao desempate" },
    el("h2", { class: "titulo-secao" }, "Desempate do 1º lugar"),
    el(
      "p",
      { class: "suave" },
      `${listaDeNomes(estado, situacao.empatados)} terminaram empatados no 1º lugar em todos os critérios.`,
    ),
  );

  if (situacao.tipo === "aguardando-escolha") {
    if (organizador) {
      const partida = el("button", { class: "botao", type: "button", disabled: tela.enviando }, "Partida de desempate");
      partida.addEventListener("click", () => void aoEscolherDesempate("partida-de-desempate"));
      const dividida = el(
        "button",
        { class: "botao botao-secundario", type: "button", disabled: tela.enviando },
        "Posição dividida",
      );
      dividida.addEventListener("click", () => void aoEscolherDesempate("posicao-dividida"));
      secao.append(el("p", {}, "Como resolver?"), el("div", { class: "acoes" }, partida, dividida));
    } else {
      secao.append(el("p", {}, "O organizador vai decidir como resolver."));
    }
  }

  if (situacao.tipo === "aguardando-sorteio") {
    secao.append(
      el(
        "p",
        {},
        "Partida de desempate escolhida. Um sorteio de desempate monta o mata-mata entre os empatados: quem ficar sem par espera na fase seguinte.",
      ),
    );
    if (organizador) {
      const sortear = el("button", { class: "botao", type: "button", disabled: tela.enviando }, "Sortear");
      sortear.addEventListener("click", () => void aoSortearDesempate());
      secao.append(el("div", { class: "acoes" }, sortear));
    } else {
      secao.append(el("p", {}, "O organizador vai fazer o sorteio."));
    }
  }

  const sorteio = sorteioDoDesempate(estado);
  if (sorteio) {
    secao.append(
      el(
        "p",
        { class: "resultado-sorteio" },
        "Sorteio de desempate: ",
        el("strong", {}, sorteio.ordem.map((id) => nomeDoParticipante(estado, id)).join(", ")),
      ),
      ...sorteio.fases.map((fase) => faseDoMataMata(estado, fase, organizador)),
    );
  } else if (desempateEmAndamentoOuResolvido(situacao) && situacao.partidas.length > 0) {
    secao.append(
      el("ul", { class: "partidas" }, ...situacao.partidas.map((p) => linhaPartidaDeDesempate(estado, p, organizador))),
    );
  }

  if (situacao.tipo === "resolvido") {
    secao.append(
      el(
        "p",
        { class: "resultado-desempate" },
        situacao.escolha === "posicao-dividida"
          ? `Posição dividida: ${listaDeNomes(estado, situacao.campeoes)} dividem o 1º lugar.`
          : `${listaDeNomes(estado, situacao.campeoes)} venceu o desempate e fica com o 1º lugar.`,
      ),
    );
  }

  if (tela.erroDesempate && tela.editandoDesempateId === null) {
    secao.append(el("p", { class: "erro", role: "alert" }, tela.erroDesempate));
  }
  return secao;
}

/** Uma fase do mata-mata do sorteio: título, partidas e quem espera na seguinte. */
function faseDoMataMata(estado: EstadoTorneio, fase: FaseDoMataMata, organizador: boolean): HTMLElement {
  const final = fase.partidas.length === 1 && fase.espera === null;
  const titulo = final ? "Final" : fase.partidas.length === 2 && fase.espera === null ? "Semifinais" : `Fase ${fase.numero}`;
  return el(
    "div",
    { class: "fase-mata-mata" },
    el("h3", {}, titulo),
    el("ul", { class: "partidas" }, ...fase.partidas.map((p) => linhaPartidaDeDesempate(estado, p, organizador))),
    fase.espera &&
      el(
        "p",
        { class: "folga" },
        "Sem par, espera na fase seguinte: ",
        el("strong", {}, nomeDoParticipante(estado, fase.espera)),
      ),
  );
}

/**
 * O editor de uma partida decidida nos pênaltis se empatar (desempate e mata-mata): gols
 * e, abaixo, os pênaltis. Só um editor fica aberto por vez, então os nomes dos campos são fixos.
 */
function editorComPenaltis(opcoes: {
  nomePrimeiro: string;
  nomeSegundo: string;
  placar: Placar | null;
  penaltis: Placar | null;
  erro: string | null;
  aoSalvar: (evento: SubmitEvent) => void;
  aoCancelar: () => void;
  /** No mata-mata: a escolha entre partida jogada e W.O., acima dos gols. */
  acima?: HTMLElement[];
  /** Num W.O. não há pênaltis: a linha deles some. */
  semPenaltis?: boolean;
  /** Botões a mais, entre Salvar e Cancelar (apagar placar, desmarcar W.O.). */
  acoesExtras?: (HTMLElement | false)[];
}): HTMLElement {
  const { nomePrimeiro, nomeSegundo, placar, penaltis } = opcoes;
  const campo = (nome: string, rotulo: string, valor: number | undefined) =>
    el("input", {
      name: nome,
      type: "number",
      inputmode: "numeric",
      min: "0",
      step: "1",
      value: valor === undefined ? "" : String(valor),
      "aria-label": rotulo,
      class: "campo-gols",
    });
  const form = el(
    "form",
    { class: "editor-placar", novalidate: true },
    ...(opcoes.acima ?? []),
    el(
      "div",
      { class: "partida" },
      el("span", { class: "lado lado-primeiro" }, nomePrimeiro),
      el(
        "span",
        { class: "placar-campos" },
        campo("desempate-primeiro", `Gols de ${nomePrimeiro}`, placar?.primeiro),
        el("span", { class: "versus" }, "×"),
        campo("desempate-segundo", `Gols de ${nomeSegundo}`, placar?.segundo),
      ),
      el("span", { class: "lado lado-segundo" }, nomeSegundo),
    ),
    !opcoes.semPenaltis &&
    el(
      "div",
      { class: "partida penaltis" },
      el("span", { class: "lado lado-primeiro suave" }, "Pênaltis"),
      el(
        "span",
        { class: "placar-campos" },
        campo("penaltis-primeiro", `Pênaltis de ${nomePrimeiro}`, penaltis?.primeiro),
        el("span", { class: "versus" }, "×"),
        campo("penaltis-segundo", `Pênaltis de ${nomeSegundo}`, penaltis?.segundo),
      ),
      el("span", { class: "lado lado-segundo suave" }, "só se empatar"),
    ),
    opcoes.erro && el("p", { class: "erro", role: "alert" }, opcoes.erro),
    el(
      "div",
      { class: "acoes" },
      el("button", { class: "botao", type: "submit", disabled: tela.enviando }, "Salvar placar"),
      ...(opcoes.acoesExtras ?? []),
      botaoTexto("Cancelar", opcoes.aoCancelar),
    ),
  );
  form.addEventListener("submit", opcoes.aoSalvar);
  return el("li", { class: "partida-editando" }, form);
}

/** Lê o editor com pênaltis: os gols e, se algum campo de pênaltis foi preenchido, os pênaltis. */
function lerPlacarComPenaltis(evento: SubmitEvent): { gols: Placar; penaltis: Placar | null } {
  evento.preventDefault();
  const dados = new FormData(evento.target as HTMLFormElement);
  const gols = { primeiro: lerGols(dados.get("desempate-primeiro")), segundo: lerGols(dados.get("desempate-segundo")) };
  const penaltisDigitados = [dados.get("penaltis-primeiro"), dados.get("penaltis-segundo")].some(
    (v) => String(v ?? "").trim() !== "",
  );
  const penaltis = penaltisDigitados
    ? { primeiro: lerGols(dados.get("penaltis-primeiro")), segundo: lerGols(dados.get("penaltis-segundo")) }
    : null;
  return { gols, penaltis };
}

/** "2 (4) × (3) 2" com pênaltis, "2 × 1" sem. */
function textoDoPlacar(partida: { placar: Placar | null; penaltis: Placar | null }): string {
  if (!partida.placar) return "a jogar";
  const { placar, penaltis } = partida;
  return penaltis
    ? `${placar.primeiro} (${penaltis.primeiro}) × (${penaltis.segundo}) ${placar.segundo}`
    : `${placar.primeiro} × ${placar.segundo}`;
}

function linhaPartidaDeDesempate(estado: EstadoTorneio, partida: PartidaDeDesempate, organizador: boolean): HTMLElement {
  const nomePrimeiro = nomeDoParticipante(estado, partida.primeiro);
  const nomeSegundo = nomeDoParticipante(estado, partida.segundo);

  if (organizador && tela.editandoDesempateId === partida.id) {
    return editorComPenaltis({
      nomePrimeiro,
      nomeSegundo,
      placar: partida.placar,
      penaltis: partida.penaltis,
      erro: tela.erroDesempate,
      aoSalvar: (e) => void aoSalvarPlacarDoDesempate(e, partida.id),
      aoCancelar: () => atualizar({ editandoDesempateId: null, erroDesempate: null }),
    });
  }

  const conteudo = [
    el("span", { class: "lado lado-primeiro" }, `Desempate: ${nomePrimeiro}`),
    el("span", { class: partida.placar ? "placar" : "placar placar-pendente" }, textoDoPlacar(partida)),
    el("span", { class: "lado lado-segundo" }, nomeSegundo),
  ];
  const classe = `partida${partida.placar ? "" : " pendente"}`;
  if (!organizador) return el("li", { class: classe }, ...conteudo);
  const botao = el(
    "button",
    {
      class: `${classe} partida-botao`,
      type: "button",
      "aria-label": `${partida.placar ? "Corrigir" : "Lançar"} placar do desempate entre ${nomePrimeiro} e ${nomeSegundo}`,
    },
    ...conteudo,
  );
  botao.addEventListener("click", () => abrirPlacarDoDesempate(partida.id));
  return el("li", {}, botao);
}

/** O mata-mata em lista por fase, da 1ª à final. */
function secaoMataMata(estado: EstadoTorneio): HTMLElement {
  const fases = fasesDaChave(estado);
  const terceiro = situacaoDoTerceiroLugar(estado);
  const todas = [...fases.flatMap((f) => f.partidas), ...(terceiro.partida ? [terceiro.partida] : [])];
  const blocoDoTerceiro = blocoDisputaDoTerceiro(estado);
  const ultima = fases.length - 1;
  const jogadas = todas.filter((p) => p.placar).length;
  return el(
    "section",
    { class: "rodadas" },
    el(
      "h2",
      { class: "titulo-secao" },
      "Mata-mata",
      el("span", { class: "contagem", title: "Partidas com placar" }, `${jogadas}/${todas.length}`),
    ),
    el(
      "p",
      { class: "suave" },
      podeEditar(estado)
        ? "Toque numa partida para lançar ou corrigir o placar, ou marcar W.O. Se empatar, lance também os pênaltis."
        : "Cada partida elimina o perdedor; o vencedor avança para a fase seguinte.",
    ),
    // A disputa de 3º lugar aparece entre as semifinais e a final.
    ...fases.flatMap((fase, i) => (i === ultima && blocoDoTerceiro ? [blocoDoTerceiro, faseDaChave(estado, fase)] : [faseDaChave(estado, fase)])),
  );
}

/**
 * A disputa de 3º lugar: a pergunta ao organizador quando as duas semifinais têm vencedor,
 * a partida (entre os perdedores das semifinais) quando haverá, e a opção de mudar de ideia
 * enquanto nem a final nem a disputa têm placar.
 */
function blocoDisputaDoTerceiro(estado: EstadoTorneio): HTMLElement | null {
  const situacao = situacaoDoTerceiroLugar(estado);
  const organizador = podeEditar(estado);
  if (situacao.decisao === "indisponivel") return null;
  if (situacao.decisao === "sem-disputa" && !(organizador && situacao.podeDecidir)) return null;
  const botao = (texto: string, havera: boolean, secundario = false) => {
    const b = el("button", { class: secundario ? "botao botao-secundario" : "botao", type: "button", disabled: tela.enviando }, texto);
    b.addEventListener("click", () => void aoDecidirDisputaDoTerceiro(havera));
    return b;
  };
  const erro = tela.erroChave && tela.editandoChaveId === null && el("p", { class: "erro", role: "alert" }, tela.erroChave);
  const cartao = (...filhos: (HTMLElement | false | null)[]) =>
    el("article", { class: "cartao rodada disputa-terceiro" }, el("h3", {}, "Disputa de 3º lugar"), ...filhos, erro);

  if (situacao.decisao === "pendente") {
    if (!organizador) return cartao(el("p", { class: "suave" }, "O organizador vai decidir se haverá disputa de 3º lugar."));
    return cartao(
      el("p", {}, "As semifinais terminaram. Haverá disputa de 3º lugar entre os perdedores? A final só pode ser lançada depois dessa decisão."),
      el("div", { class: "acoes" }, botao("Haverá disputa", true), botao("Sem disputa", false, true)),
    );
  }
  if (situacao.decisao === "sem-disputa") {
    return cartao(
      el("p", { class: "suave" }, "Sem disputa de 3º lugar."),
      botaoTexto("Mudar: haverá disputa", () => void aoDecidirDisputaDoTerceiro(true)),
    );
  }
  return cartao(
    el("ul", { class: "partidas" }, linhaPartidaDaChave(estado, situacao.partida!, "Perdedor")),
    organizador && situacao.podeDecidir && botaoTexto("Mudar: sem disputa", () => void aoDecidirDisputaDoTerceiro(false)),
  );
}

function faseDaChave(estado: EstadoTorneio, fase: FaseDaChave): HTMLElement {
  return el(
    "article",
    { class: "cartao rodada" },
    el("h3", {}, fase.nome),
    el("ul", { class: "partidas" }, ...fase.partidas.map((partida) => linhaPartidaDaChave(estado, partida))),
    fase.folgas.length > 0
      ? el(
          "p",
          { class: "folga" },
          fase.folgas.length === 1 ? "De folga, avança direto: " : "De folga, avançam direto: ",
          ...fase.folgas.flatMap((id, i) => [
            ...(i > 0 ? [i === fase.folgas.length - 1 ? " e " : ", "] : []),
            el("strong", {}, nomeDoParticipante(estado, id)),
          ]),
        )
      : null,
  );
}

/** Uma partida da chave; na disputa de 3º lugar, os lados vêm dos perdedores das semifinais. */
function linhaPartidaDaChave(estado: EstadoTorneio, partida: PartidaDaChave, origem: "Vencedor" | "Perdedor" = "Vencedor"): HTMLElement {
  const organizador = podeEditar(estado);
  const nome = (id: string | null, jogo: number | null) =>
    id !== null ? nomeDoParticipante(estado, id) : `${origem} do jogo ${jogo ?? "?"}`;
  const nomePrimeiro = nome(partida.primeiro, partida.origemDoPrimeiro);
  const nomeSegundo = nome(partida.segundo, partida.origemDoSegundo);
  const definida = partida.primeiro !== null && partida.segundo !== null;

  if (organizador && definida && tela.editandoChaveId === partida.id) {
    const opcao = (texto: string, ausenteId: string | null) => {
      const botao = el(
        "button",
        { type: "button", class: "opcao-wo", "aria-pressed": tela.woEditando === ausenteId ? "true" : "false" },
        texto,
      );
      botao.addEventListener("click", () => escolherWODaChave(partida, ausenteId));
      return botao;
    };
    const escolha = el(
      "div",
      { class: "escolha-wo", role: "group", "aria-label": "Como foi a partida" },
      opcao("Jogada", null),
      opcao(`W.O. de ${nomePrimeiro}`, partida.primeiro),
      opcao(`W.O. de ${nomeSegundo}`, partida.segundo),
    );
    const dica =
      tela.woEditando !== null &&
      el(
        "p",
        { class: "suave dica-wo" },
        `${nomeDoParticipante(estado, tela.woEditando)} não jogou. O placar pode ser alterado, mas o adversário avança, sem pênaltis.`,
      );
    return editorComPenaltis({
      nomePrimeiro,
      nomeSegundo,
      placar: tela.golsSugeridos ?? partida.placar,
      penaltis: partida.penaltis,
      erro: tela.erroChave,
      aoSalvar: (e) => void aoSalvarPlacarDaChave(e, partida.id),
      aoCancelar: () => atualizar({ ...CHAVE_FECHADA, erroChave: null }),
      acima: dica ? [escolha, dica] : [escolha],
      semPenaltis: tela.woEditando !== null,
      acoesExtras: [
        partida.wo !== null && botaoTexto("Desmarcar W.O.", () => void aoDesmarcarWODaChave(partida.id)),
        partida.placar !== null && botaoTexto("Apagar placar", () => void aoApagarPlacarDaChave(partida.id)),
      ],
    });
  }

  const lado = (id: string | null, texto: string, classe: string) =>
    el(
      "span",
      { class: `lado ${classe}${id === null ? " lado-indefinido" : ""}${id !== null && id === partida.vencedor ? " vencedor" : ""}` },
      texto,
      id !== null &&
        partida.wo === id &&
        el("span", { class: "marca-wo", title: `${texto} não jogou`, "aria-hidden": "true" }, "W.O."),
    );
  const ausente = partida.wo === null ? null : nomeDoParticipante(estado, partida.wo);
  const conteudo = [
    lado(partida.primeiro, nomePrimeiro, "lado-primeiro"),
    el(
      "span",
      {
        class: partida.placar ? "placar" : "placar placar-pendente",
        ...(ausente && { "aria-label": `${textoDoPlacar(partida)}, W.O.: ${ausente} não jogou` }),
      },
      textoDoPlacar(partida),
    ),
    lado(partida.segundo, nomeSegundo, "lado-segundo"),
  ];
  const classe = `partida${partida.placar ? "" : " pendente"}`;
  const rotulo = el("span", { class: "numero-jogo" }, `Jogo ${partida.numero}`);
  if (!organizador || !definida) return el("li", {}, rotulo, el("div", { class: classe }, ...conteudo));
  const botao = el(
    "button",
    {
      class: `${classe} partida-botao`,
      type: "button",
      "aria-label": `${partida.placar ? "Corrigir" : "Lançar"} placar do jogo ${partida.numero}: ${nomePrimeiro} contra ${nomeSegundo}`,
    },
    ...conteudo,
  );
  botao.addEventListener("click", () => abrirPlacarDaChave(partida));
  return el("li", {}, rotulo, botao);
}

/** As rodadas para mostrar: nos grupos, cada partida com a letra do grupo e uma folga por grupo ímpar. */
function rodadasParaMostrar(
  estado: EstadoTorneio,
): { numero: number; partidas: (Partida & { grupo?: string })[]; folgas: { grupo?: string; participanteId: string }[] }[] {
  if (formatoDoTorneio(estado) === "grupos-e-mata-mata") return rodadasDosGrupos(estado);
  return rodadas(estado).map((r) => ({
    numero: r.numero,
    partidas: r.partidas,
    folgas: r.folga ? [{ participanteId: r.folga }] : [],
  }));
}

function secaoRodadas(estado: EstadoTorneio): HTMLElement {
  const lista = rodadasParaMostrar(estado);
  const todas = lista.flatMap((r) => r.partidas);
  const jogadas = todas.filter((p) => p.placar).length;
  return el(
    "section",
    { class: "rodadas" },
    el(
      "h2",
      { class: "titulo-secao" },
      "Rodadas",
      el("span", { class: "contagem", title: "Partidas com placar" }, `${jogadas}/${todas.length}`),
    ),
    el(
      "p",
      { class: "suave" },
      podeEditarGrupos(estado)
        ? "Toque numa partida para lançar ou corrigir o placar. Elas podem ser jogadas em qualquer ordem."
        : "As partidas podem ser jogadas em qualquer ordem; as rodadas são só uma sugestão.",
    ),
    ...lista.map((rodada) =>
      el(
        "article",
        { class: "cartao rodada" },
        el("h3", {}, `Rodada ${rodada.numero}`),
        el("ul", { class: "partidas" }, ...rodada.partidas.map((partida) => linhaPartida(estado, partida))),
        ...rodada.folgas.map((folga) =>
          el(
            "p",
            { class: "folga" },
            folga.grupo ? `Folga no grupo ${folga.grupo}: ` : "Folga: ",
            el("strong", {}, nomeDoParticipante(estado, folga.participanteId)),
          ),
        ),
      ),
    ),
  );
}

function linhaPartida(estado: EstadoTorneio, partida: Partida & { grupo?: string }): HTMLElement {
  const nomePrimeiro = nomeDoParticipante(estado, partida.primeiro);
  const nomeSegundo = nomeDoParticipante(estado, partida.segundo);
  const organizador = podeEditarGrupos(estado);

  if (organizador && tela.editandoPartidaId === partida.id) {
    const gols = (nome: string, rotulo: string, valor: number | undefined) =>
      el("input", {
        name: nome,
        type: "number",
        inputmode: "numeric",
        min: "0",
        step: "1",
        value: valor === undefined ? "" : String(valor),
        "aria-label": rotulo,
        class: "campo-gols",
      });
    const sugerido = tela.golsSugeridos ?? partida.placar ?? undefined;
    const opcao = (texto: string, ausenteId: string | null) => {
      const botao = el(
        "button",
        {
          type: "button",
          class: "opcao-wo",
          "aria-pressed": tela.woEditando === ausenteId ? "true" : "false",
        },
        texto,
      );
      botao.addEventListener("click", () => escolherWO(partida, ausenteId));
      return botao;
    };
    const form = el(
      "form",
      { class: "editor-placar", novalidate: true },
      el(
        "div",
        { class: "escolha-wo", role: "group", "aria-label": "Como foi a partida" },
        opcao("Jogada", null),
        opcao(`W.O. de ${nomePrimeiro}`, partida.primeiro),
        opcao(`W.O. de ${nomeSegundo}`, partida.segundo),
      ),
      tela.woEditando !== null &&
        el(
          "p",
          { class: "suave dica-wo" },
          `${nomeDoParticipante(estado, tela.woEditando)} não jogou. O placar pode ser alterado, mas a vitória é do adversário.`,
        ),
      el(
        "div",
        { class: "partida" },
        el("span", { class: "lado lado-primeiro" }, nomePrimeiro),
        el(
          "span",
          { class: "placar-campos" },
          gols("gols-primeiro", `Gols de ${nomePrimeiro}`, sugerido?.primeiro),
          el("span", { class: "versus" }, "×"),
          gols("gols-segundo", `Gols de ${nomeSegundo}`, sugerido?.segundo),
        ),
        el("span", { class: "lado lado-segundo" }, nomeSegundo),
      ),
      tela.erroPlacar && el("p", { class: "erro", role: "alert" }, tela.erroPlacar),
      el(
        "div",
        { class: "acoes" },
        el("button", { class: "botao", type: "submit", disabled: tela.enviando }, "Salvar placar"),
        partida.placar && botaoTexto("Apagar placar", () => void aoApagarPlacar(partida.id)),
        botaoTexto("Cancelar", () => atualizar({ ...PLACAR_FECHADO, erroPlacar: null })),
      ),
    );
    form.addEventListener("submit", (e) => void aoSalvarPlacar(e, partida.id));
    return el("li", { class: "partida-editando" }, grupoDaPartida(partida), form);
  }

  const ausente = partida.wo ? nomeDoParticipante(estado, partida.wo) : null;
  const placar = partida.placar
    ? el(
        "span",
        {
          class: "placar",
          "aria-label": `${partida.placar.primeiro} a ${partida.placar.segundo}${ausente ? `, W.O.: ${ausente} não jogou` : ""}`,
        },
        `${partida.placar.primeiro} × ${partida.placar.segundo}`,
      )
    : el("span", { class: "placar placar-pendente" }, "a jogar");

  const lado = (id: string, nome: string, classe: string) =>
    el(
      "span",
      { class: `lado ${classe}` },
      nome,
      partida.wo === id && el("span", { class: "marca-wo", title: `${nome} não jogou`, "aria-hidden": "true" }, "W.O."),
    );
  const conteudo = [
    lado(partida.primeiro, nomePrimeiro, "lado-primeiro"),
    placar,
    lado(partida.segundo, nomeSegundo, "lado-segundo"),
  ];
  const classe = `partida${partida.placar ? "" : " pendente"}`;

  if (!organizador) {
    return partida.grupo === undefined
      ? el("li", { class: classe }, ...conteudo)
      : el("li", {}, grupoDaPartida(partida), el("div", { class: classe }, ...conteudo));
  }

  const botao = el(
    "button",
    {
      class: `${classe} partida-botao`,
      type: "button",
      "aria-label": `${partida.placar ? "Corrigir" : "Lançar"} placar de ${nomePrimeiro} contra ${nomeSegundo}${partida.grupo ? `, grupo ${partida.grupo}` : ""}`,
    },
    ...conteudo,
  );
  botao.addEventListener("click", () => abrirPlacar(partida));
  return el("li", {}, grupoDaPartida(partida), botao);
}

/** A etiqueta "Grupo A" acima de uma partida de grupo; nada nas demais. */
function grupoDaPartida(partida: { grupo?: string }): HTMLElement | false {
  return partida.grupo !== undefined && el("span", { class: "etiqueta-grupo" }, `Grupo ${partida.grupo}`);
}

function secaoParticipantes(estado: EstadoTorneio): HTMLElement {
  const lista = participantes(estado);
  const inscricoes = statusDoTorneio(estado) === "inscricoes";
  // Depois do início a lista trava: nem o organizador vê os controles de edição.
  const organizador = tela.sessao !== null && inscricoes;
  const minimo = minimoDeParticipantes(estado);

  const secao = el(
    "section",
    { class: "cartao participantes" },
    el(
      "h2",
      { class: "titulo-secao" },
      "Participantes",
      el("span", { class: "contagem" }, String(lista.length)),
    ),
  );

  if (lista.length === 0) {
    secao.append(
      el(
        "p",
        { class: "suave" },
        organizador ? "Adicione quem vai jogar o torneio." : "O organizador ainda não cadastrou os participantes.",
      ),
    );
  } else {
    secao.append(el("ol", { class: "lista-participantes" }, ...lista.map((p) => linhaParticipante(p, organizador))));
  }

  if (organizador) {
    const form = el(
      "form",
      { class: "linha-adicionar", novalidate: true },
      el("input", {
        name: "novo-participante",
        type: "text",
        placeholder: "Nome do participante",
        "aria-label": "Nome do participante",
        maxlength: "40",
        autocomplete: "off",
      }),
      el("button", { class: "botao", type: "submit", disabled: tela.enviando }, "Adicionar"),
    );
    form.addEventListener("submit", (e) => void aoAdicionarParticipante(e));
    secao.append(form);

    const iniciar = el(
      "button",
      { class: "botao botao-iniciar", type: "button", disabled: tela.enviando || lista.length < minimo },
      "Iniciar torneio",
    );
    iniciar.addEventListener("click", () => void aoIniciarTorneio());
    secao.append(
      el(
        "div",
        { class: "iniciar" },
        iniciar,
        el(
          "p",
          { class: "suave" },
          lista.length < minimo
            ? `Cadastre pelo menos ${minimo} participantes para iniciar${
                formatoDoTorneio(estado) === "grupos-e-mata-mata" ? " (3 por grupo)" : ""
              }.`
            : formatoDoTorneio(estado) === "grupos-e-mata-mata"
              ? "Ao iniciar, os grupos e os confrontos são sorteados e a lista de participantes não muda mais."
              : "Ao iniciar, os confrontos são sorteados e a lista de participantes não muda mais.",
        ),
      ),
    );
  }

  if (tela.erroParticipante) secao.append(el("p", { class: "erro", role: "alert" }, tela.erroParticipante));
  return secao;
}

function linhaParticipante(participante: Participante, organizador: boolean): HTMLElement {
  if (organizador && tela.editandoId === participante.id) {
    const form = el(
      "form",
      { class: "linha-adicionar", novalidate: true },
      el("input", {
        name: "renomear",
        type: "text",
        value: participante.nome,
        "aria-label": `Novo nome para ${participante.nome}`,
        maxlength: "40",
        autocomplete: "off",
      }),
      el("button", { class: "botao", type: "submit", disabled: tela.enviando }, "Salvar"),
      botaoTexto("Cancelar", () => atualizar({ editandoId: null, erroParticipante: null })),
    );
    form.addEventListener("submit", (e) => void aoRenomearParticipante(e, participante.id));
    return el("li", { class: "participante editando" }, form);
  }

  const linha = el("li", { class: "participante" }, el("span", { class: "nome" }, participante.nome));
  if (organizador) {
    const remover = botaoTexto("Remover", () =>
      void alterarTorneio((estado) => removerParticipante(estado, participante.id), { editandoId: null }),
    );
    remover.setAttribute("aria-label", `Remover ${participante.nome}`);
    const renomear = botaoTexto("Renomear", () => abrirEdicao(participante.id));
    renomear.setAttribute("aria-label", `Renomear ${participante.nome}`);
    linha.append(el("span", { class: "acoes-linha" }, renomear, remover));
  }
  return linha;
}

function vazio(texto: string): HTMLElement {
  return el("section", { class: "cartao vazio" }, el("p", {}, texto));
}

function formularioDeLogin(): HTMLElement {
  const form = el(
    "form",
    { class: "cartao formulario", novalidate: true },
    el("h2", {}, "Entrar como organizador"),
    el(
      "label",
      {},
      "E-mail",
      el("input", { name: "email", type: "email", autocomplete: "username", required: true }),
    ),
    el(
      "label",
      {},
      "Senha",
      el("input", { name: "senha", type: "password", autocomplete: "current-password", required: true }),
    ),
    tela.erroLogin && el("p", { class: "erro", role: "alert" }, tela.erroLogin),
    el(
      "div",
      { class: "acoes" },
      el("button", { class: "botao", type: "submit", disabled: tela.enviando }, tela.enviando ? "Entrando…" : "Entrar"),
      botaoTexto("Cancelar", () => atualizar({ mostrandoLogin: false, erroLogin: null })),
    ),
  );
  form.addEventListener("submit", (e) => void aoEntrar(e));
  return form;
}

/** Formulário do torneio: o primeiro, ou (novo = true) o que substitui o encerrado no link. */
function formularioDeCriacao(novo = false): HTMLElement {
  const cancelar = novo && el("button", { class: "botao botao-secundario", type: "button", disabled: tela.enviando }, "Cancelar");
  if (cancelar) cancelar.addEventListener("click", () => atualizar({ criandoNovo: false, erroCriacao: null }));
  const form = el(
    "form",
    { class: "cartao formulario", novalidate: true },
    el("h2", {}, novo ? "Criar novo torneio" : "Criar o torneio"),
    novo && el("p", { class: "suave" }, "O torneio encerrado fica guardado e o link passa a mostrar o novo."),
    el(
      "label",
      {},
      "Nome do torneio",
      el("input", { name: "nome", type: "text", placeholder: "Ex.: Torneio de Dezembro 2026", maxlength: "80" }),
    ),
    ...camposDeEscolha(
      { formato: tela.formatoNaCriacao, modalidade: "turno-unico", numeroDeGrupos: 2 },
      { formato: "formato", modalidade: "modalidade", numeroDeGrupos: "numero-de-grupos" },
      { aoMudarFormato: (formato) => atualizar({ formatoNaCriacao: formato }) },
    ),
    tela.erroCriacao && el("p", { class: "erro", role: "alert" }, tela.erroCriacao),
    el(
      "div",
      { class: "acoes" },
      el("button", { class: "botao", type: "submit", disabled: tela.enviando }, tela.enviando ? "Criando…" : "Criar torneio"),
      cancelar,
    ),
  );
  form.addEventListener("submit", (e) => void aoCriarTorneio(e));
  return form;
}

const NOMES_DOS_FORMATOS: Record<Formato, string> = {
  "pontos-corridos": "Pontos corridos",
  "mata-mata": "Mata-mata",
  "grupos-e-mata-mata": "Grupos e mata-mata",
};
const NOMES_DOS_NUMEROS_DE_GRUPOS: Record<`${NumeroDeGrupos}`, string> = { "2": "2 grupos", "4": "4 grupos", "8": "8 grupos" };
const NOMES_DAS_MODALIDADES: Record<Modalidade, string> = { "turno-unico": "Turno único", "turno-e-returno": "Turno e returno" };

/**
 * O formato do torneio, com o número de grupos e a modalidade quando se aplicam:
 * "Pontos corridos · Turno único", "Grupos e mata-mata · 4 grupos · Turno único".
 */
function descricaoDoFormato(estado: EstadoTorneio): string {
  const formato = formatoDoTorneio(estado);
  const partes = [NOMES_DOS_FORMATOS[formato]];
  if (formato === "grupos-e-mata-mata") partes.push(NOMES_DOS_NUMEROS_DE_GRUPOS[`${numeroDeGruposDoTorneio(estado)}`]);
  if (formatoTemRodadas(formato)) partes.push(NOMES_DAS_MODALIDADES[modalidadeDoTorneio(estado)]);
  return partes.join(" · ");
}

/**
 * Os campos de formato, número de grupos e modalidade, usados na criação e nas inscrições.
 * O número de grupos só aparece nos grupos e mata-mata; a modalidade, quando o formato tem
 * rodadas. doEstado: as opções espelham o torneio guardado.
 */
function camposDeEscolha(
  escolhidas: { formato: Formato; modalidade: Modalidade; numeroDeGrupos: NumeroDeGrupos },
  nomes: { formato: string; modalidade: string; numeroDeGrupos: string },
  acoes: {
    aoMudarFormato: (formato: Formato) => void;
    aoMudarModalidade?: (modalidade: Modalidade) => void;
    aoMudarNumeroDeGrupos?: (numero: NumeroDeGrupos) => void;
    doEstado?: boolean;
  },
): HTMLElement[] {
  const grupo = <T extends string>(
    legenda: string,
    nome: string,
    marcada: T,
    opcoes: [T, string][],
    aoMudar?: (valor: T) => void,
  ) =>
    el(
      "fieldset",
      { class: "modalidades" },
      el("legend", {}, legenda),
      ...opcoes.map(([valor, descricao]) => {
        const input = el("input", {
          type: "radio",
          name: nome,
          value: valor,
          checked: valor === marcada,
          disabled: acoes.doEstado === true && tela.enviando,
          "data-do-estado": acoes.doEstado === true && "",
        });
        if (aoMudar) input.addEventListener("change", () => aoMudar(valor));
        const titulos: Record<string, string> = {
          ...NOMES_DOS_FORMATOS,
          ...NOMES_DAS_MODALIDADES,
          ...NOMES_DOS_NUMEROS_DE_GRUPOS,
        };
        const titulo = titulos[valor];
        return el("label", { class: "opcao-modalidade" }, input, el("span", {}, el("strong", {}, titulo), " ", descricao));
      }),
    );
  const formato = grupo<Formato>(
    "Formato",
    nomes.formato,
    escolhidas.formato,
    [
      ["pontos-corridos", "Todos se enfrentam; campeão é quem fizer mais pontos."],
      ["mata-mata", "Chave sorteada; quem perde sai, até a final."],
      ["grupos-e-mata-mata", "Grupos sorteados em pontos corridos; os 2 primeiros de cada grupo avançam para o mata-mata."],
    ],
    acoes.aoMudarFormato,
  );
  if (!formatoTemRodadas(escolhidas.formato)) return [formato];
  const campos = [formato];
  if (escolhidas.formato === "grupos-e-mata-mata") {
    const aoMudarNumero = acoes.aoMudarNumeroDeGrupos;
    campos.push(
      grupo<`${NumeroDeGrupos}`>(
        "Número de grupos",
        nomes.numeroDeGrupos,
        `${escolhidas.numeroDeGrupos}`,
        [
          ["2", "Pelo menos 6 participantes."],
          ["4", "Pelo menos 12 participantes."],
          ["8", "Pelo menos 24 participantes."],
        ],
        aoMudarNumero && ((valor) => aoMudarNumero(lerNumeroDeGrupos(valor))),
      ),
    );
  }
  const modalidade = grupo<Modalidade>(
    "Modalidade",
    nomes.modalidade,
    escolhidas.modalidade,
    [
      ["turno-unico", "Cada par se enfrenta uma vez."],
      ["turno-e-returno", "Cada par se enfrenta duas vezes."],
    ],
    acoes.aoMudarModalidade,
  );
  return [...campos, modalidade];
}

/** Nas inscrições, o organizador ainda pode trocar o formato e a modalidade; cada troca é salva na hora. */
function secaoEscolhas(estado: EstadoTorneio): HTMLElement {
  const alterar = (escolhas: { formato?: Formato; modalidade?: Modalidade; numeroDeGrupos?: NumeroDeGrupos }) =>
    void alterarTorneio((atual) => alterarEscolhas(atual, escolhas));
  return el(
    "section",
    { class: "cartao formulario" },
    el("h2", { class: "titulo-secao" }, "Formato"),
    ...camposDeEscolha(
      {
        formato: formatoDoTorneio(estado),
        modalidade: modalidadeDoTorneio(estado),
        numeroDeGrupos: numeroDeGruposDoTorneio(estado),
      },
      { formato: "formato-do-torneio", modalidade: "modalidade-do-torneio", numeroDeGrupos: "numero-de-grupos-do-torneio" },
      {
        aoMudarFormato: (formato) => alterar({ formato }),
        aoMudarModalidade: (modalidade) => alterar({ modalidade }),
        aoMudarNumeroDeGrupos: (numeroDeGrupos) => alterar({ numeroDeGrupos }),
        doEstado: true,
      },
    ),
    el("p", { class: "suave" }, "Pode ser alterado até o torneio ser iniciado."),
  );
}

function rodape(): HTMLElement {
  if (tela.sessao) {
    return el(
      "footer",
      { class: "rodape" },
      el("span", {}, "Você é o organizador"),
      botaoTexto("Sair", () => void aoSair()),
    );
  }
  return el(
    "footer",
    { class: "rodape" },
    !tela.mostrandoLogin && botaoTexto("Sou o organizador", () => atualizar({ mostrandoLogin: true })),
  );
}

function botaoTexto(texto: string, aoClicar: () => void): HTMLButtonElement {
  const botao = el("button", { class: "botao-texto", type: "button" }, texto);
  botao.addEventListener("click", aoClicar);
  return botao;
}

// ── Início ───────────────────────────────────────────────────────────────

aoMudarSessao((sessao) => atualizar({ sessao }));
desenhar();
void carregar();
assinarMudancas({
  aoMudar: () => void aoMudarNoServidor(),
  aoMudarConexao: (conectado) => {
    if (tela.semTempoReal === !conectado) return;
    atualizar({ semTempoReal: !conectado });
  },
});
