// Tela: lê as consultas do motor e chama suas operações; o resto fica na camada de dados.

import "./estilo.css";
import type { Session } from "@supabase/supabase-js";
import { criarTorneio, tituloDoTorneio } from "./motor/torneio";
import {
  aoMudarSessao,
  carregarTorneioAtual,
  entrar,
  guardarNovoTorneio,
  sair,
  type TorneioGuardado,
} from "./dados/supabase";
import { el } from "./tela/el";

const LIMITE_CARREGAMENTO_MS = 10_000;

interface Tela {
  carregando: boolean;
  falhaAoCarregar: boolean;
  torneio: TorneioGuardado | null;
  sessao: Session | null;
  mostrandoLogin: boolean;
  enviando: boolean;
  erroLogin: string | null;
  erroCriacao: string | null;
}

const tela: Tela = {
  carregando: true,
  falhaAoCarregar: false,
  torneio: null,
  sessao: null,
  mostrandoLogin: false,
  enviando: false,
  erroLogin: null,
  erroCriacao: null,
};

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
  const resultado = criarTorneio(String(dados.get("nome") ?? ""));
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
  for (const campo of raiz.querySelectorAll<HTMLInputElement>("input[name]")) digitado.set(campo.name, campo.value);

  raiz.replaceChildren(cabecalho(), conteudo(), rodape());

  for (const campo of raiz.querySelectorAll<HTMLInputElement>("input[name]")) {
    const valor = digitado.get(campo.name);
    if (valor !== undefined) campo.value = valor;
    if (campo.name === foco) campo.focus();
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

  if (tela.mostrandoLogin && !tela.sessao) {
    main.append(formularioDeLogin());
    return main;
  }

  if (tela.carregando || tela.falhaAoCarregar) return main;

  if (!tela.torneio) {
    main.append(tela.sessao ? formularioDeCriacao() : vazio("O organizador ainda não criou o torneio."));
  } else {
    main.append(vazio("Os participantes, as rodadas e a classificação vão aparecer aqui."));
  }
  return main;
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
