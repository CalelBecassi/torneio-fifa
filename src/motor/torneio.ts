// Motor do torneio: todas as regras do domínio, sem banco, rede ou tela.
// O vocabulário segue o GLOSSARY.md.

/** Estado completo de um torneio, como é guardado e lido. */
export interface EstadoTorneio {
  /** Versão do formato do estado, para migrações futuras. */
  versao: 1;
  nome: string;
}

export type ErroDeRegra = { codigo: "nome-obrigatorio"; mensagem: string };

export type Resultado =
  | { ok: true; estado: EstadoTorneio }
  | { ok: false; erro: ErroDeRegra };

/** Cria um torneio novo. O nome é obrigatório e espaços nas pontas são removidos. */
export function criarTorneio(nome: string): Resultado {
  const nomeLimpo = nome.trim();
  if (nomeLimpo === "") {
    return {
      ok: false,
      erro: { codigo: "nome-obrigatorio", mensagem: "Dê um nome ao torneio." },
    };
  }
  return { ok: true, estado: { versao: 1, nome: nomeLimpo } };
}

/** O título mostrado no topo da página. */
export function tituloDoTorneio(estado: EstadoTorneio): string {
  return estado.nome;
}
