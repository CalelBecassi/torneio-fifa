// Tela: lê as consultas do motor e chama suas operações; o resto fica na camada de dados.

import "./estilo.css";
import type { Session } from "@supabase/supabase-js";
import {
  adicionarParticipante,
  apagarPlacar,
  classificacao,
  criarTorneio,
  lancarPlacar,
  marcarWO,
  faseDoTorneio,
  iniciarTorneio,
  nomeDoParticipante,
  placarPadraoDoWO,
  participantes,
  rodadas,
  removerParticipante,
  renomearParticipante,
  tituloDoTorneio,
  type EstadoTorneio,
  type Modalidade,
  type Participante,
  type Placar,
  type Partida,
  type Resultado,
} from "./motor/torneio";
import {
  aoMudarSessao,
  assinarMudancas,
  carregarTorneioAtual,
  entrar,
  guardarNovoTorneio,
  sair,
  salvarTorneio,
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
  /** Participante cujo nome está sendo editado. */
  editandoId: string | null;
  erroParticipante: string | null;
  /** Partida cujo placar está aberto para lançar ou corrigir. */
  editandoPartidaId: string | null;
  erroPlacar: string | null;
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
  editandoId: null,
  erroParticipante: null,
  editandoPartidaId: null,
  erroPlacar: null,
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
    atualizar({
      torneio,
      falhaAoCarregar: false,
      editandoId: editandoAindaExiste ? tela.editandoId : null,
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
  const modalidade: Modalidade = dados.get("modalidade") === "turno-e-returno" ? "turno-e-returno" : "turno-unico";
  const resultado = criarTorneio(String(dados.get("nome") ?? ""), modalidade);
  if (!resultado.ok) {
    atualizar({ erroCriacao: resultado.erro.mensagem });
    return;
  }
  atualizar({ enviando: true, erroCriacao: null });
  try {
    const torneio = await guardarNovoTorneio(resultado.estado);
    atualizar({ enviando: false, torneio });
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
  campoDoErro: "erroParticipante" | "erroPlacar" = "erroParticipante",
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

function abrirPlacar(partida: Partida): void {
  camposParaLimpar.add("gols-primeiro").add("gols-segundo"); // começa com o placar atual
  focarGols = true;
  atualizar({ editandoPartidaId: partida.id, erroPlacar: null, woEditando: partida.wo, golsSugeridos: null });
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
  const confirmou = window.confirm(
    `Iniciar o torneio com ${quantos} participantes?\n\nOs confrontos serão sorteados e a lista de participantes não poderá mais mudar.`,
  );
  if (!confirmou) return;
  await alterarTorneio((estado) => iniciarTorneio(estado, Math.random), { editandoId: null });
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
    if (campo.type === "radio") {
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
    raiz.querySelector<HTMLInputElement>('input[name="gols-primeiro"]')?.select();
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
    el("p", { class: "sobretitulo" }, "⚽ Torneio de pontos corridos"),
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
    if (faseDoTorneio(estado) === "em-andamento") {
      // A classificação já lista todos os participantes; a lista separada só serve nas inscrições.
      main.append(secaoClassificacao(estado), secaoRodadas(estado));
    } else {
      main.append(secaoParticipantes(estado));
    }
  }
  return main;
}

function secaoClassificacao(estado: EstadoTorneio): HTMLElement {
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
    el("h2", { class: "titulo-secao" }, "Classificação"),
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
          ...classificacao(estado).map((linha) =>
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

function secaoRodadas(estado: EstadoTorneio): HTMLElement {
  const todas = rodadas(estado).flatMap((r) => r.partidas);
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
      tela.sessao
        ? "Toque numa partida para lançar ou corrigir o placar. Elas podem ser jogadas em qualquer ordem."
        : "As partidas podem ser jogadas em qualquer ordem; as rodadas são só uma sugestão.",
    ),
    ...rodadas(estado).map((rodada) =>
      el(
        "article",
        { class: "cartao rodada" },
        el("h3", {}, `Rodada ${rodada.numero}`),
        el("ul", { class: "partidas" }, ...rodada.partidas.map((partida) => linhaPartida(estado, partida))),
        rodada.folga &&
          el("p", { class: "folga" }, "Folga: ", el("strong", {}, nomeDoParticipante(estado, rodada.folga))),
      ),
    ),
  );
}

function linhaPartida(estado: EstadoTorneio, partida: Partida): HTMLElement {
  const nomePrimeiro = nomeDoParticipante(estado, partida.primeiro);
  const nomeSegundo = nomeDoParticipante(estado, partida.segundo);
  const organizador = tela.sessao !== null;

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
    return el("li", { class: "partida-editando" }, form);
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

  if (!organizador) return el("li", { class: classe }, ...conteudo);

  const botao = el(
    "button",
    {
      class: `${classe} partida-botao`,
      type: "button",
      "aria-label": `${partida.placar ? "Corrigir" : "Lançar"} placar de ${nomePrimeiro} contra ${nomeSegundo}`,
    },
    ...conteudo,
  );
  botao.addEventListener("click", () => abrirPlacar(partida));
  return el("li", {}, botao);
}

function secaoParticipantes(estado: EstadoTorneio): HTMLElement {
  const lista = participantes(estado);
  const inscricoes = faseDoTorneio(estado) === "inscricoes";
  // Depois do início a lista trava: nem o organizador vê os controles de edição.
  const organizador = tela.sessao !== null && inscricoes;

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
      { class: "botao botao-iniciar", type: "button", disabled: tela.enviando || lista.length < 2 },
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
          lista.length < 2
            ? "Cadastre pelo menos 2 participantes para iniciar."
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

function formularioDeCriacao(): HTMLElement {
  const form = el(
    "form",
    { class: "cartao formulario", novalidate: true },
    el("h2", {}, "Criar o torneio"),
    el(
      "label",
      {},
      "Nome do torneio",
      el("input", { name: "nome", type: "text", placeholder: "Ex.: Torneio de Dezembro 2026", maxlength: "80" }),
    ),
    el(
      "fieldset",
      { class: "modalidades" },
      el("legend", {}, "Modalidade"),
      opcaoDeModalidade("turno-unico", "Turno único", "Cada par se enfrenta uma vez.", true),
      opcaoDeModalidade("turno-e-returno", "Turno e returno", "Cada par se enfrenta duas vezes.", false),
    ),
    tela.erroCriacao && el("p", { class: "erro", role: "alert" }, tela.erroCriacao),
    el(
      "div",
      { class: "acoes" },
      el("button", { class: "botao", type: "submit", disabled: tela.enviando }, tela.enviando ? "Criando…" : "Criar torneio"),
    ),
  );
  form.addEventListener("submit", (e) => void aoCriarTorneio(e));
  return form;
}

function opcaoDeModalidade(valor: Modalidade, titulo: string, descricao: string, padrao: boolean): HTMLElement {
  return el(
    "label",
    { class: "opcao-modalidade" },
    el("input", { type: "radio", name: "modalidade", value: valor, checked: padrao }),
    el("span", {}, el("strong", {}, titulo), " ", descricao),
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
