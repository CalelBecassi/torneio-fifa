import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  criarNovoTorneio,
  criarTorneio,
  encerrarTorneio,
  formatoDoTorneio,
  statusDoTorneio,
  iniciarTorneio,
  lancarPlacar,
  rodadas,
  type EstadoTorneio,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Ana e Bruno jogam a única partida (2 x 0) e o torneio é encerrado. */
function encerrado(): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio de Novembro"));
  estado = estadoDe(adicionarParticipante(estado, "Ana"));
  estado = estadoDe(adicionarParticipante(estado, "Bruno"));
  estado = estadoDe(iniciarTorneio(estado, () => 0));
  const partida = rodadas(estado)[0]!.partidas[0]!;
  estado = estadoDe(lancarPlacar(estado, partida.id, 2, 0));
  return estadoDe(encerrarTorneio(estado));
}

describe("criar um novo torneio", () => {
  it("depois do encerramento do atual, cria um torneio novo, vazio, nas inscrições", () => {
    const novo = estadoDe(criarNovoTorneio(encerrado(), "Torneio de Dezembro", { modalidade: "turno-e-returno" }));
    expect(novo.nome).toBe("Torneio de Dezembro");
    expect(novo.modalidade).toBe("turno-e-returno");
    expect(statusDoTorneio(novo)).toBe("inscricoes");
    expect(novo.participantes).toEqual([]);
  });

  it("o novo torneio pode ter outro formato", () => {
    const novo = estadoDe(criarNovoTorneio(encerrado(), "Copa de Dezembro", { formato: "mata-mata" }));
    expect(formatoDoTorneio(novo)).toBe("mata-mata");
  });

  it("enquanto o atual não foi encerrado, não cria outro", () => {
    let estado = estadoDe(criarTorneio("Torneio"));
    const recusa = { ok: false, erro: { codigo: "torneio-nao-encerrado" } };
    expect(criarNovoTorneio(estado, "Outro")).toMatchObject(recusa);
    estado = estadoDe(adicionarParticipante(estado, "Ana"));
    estado = estadoDe(adicionarParticipante(estado, "Bruno"));
    estado = estadoDe(iniciarTorneio(estado, () => 0));
    expect(criarNovoTorneio(estado, "Outro")).toMatchObject(recusa);
  });

  it("o novo torneio também precisa de nome", () => {
    expect(criarNovoTorneio(encerrado(), "   ")).toMatchObject({ ok: false, erro: { codigo: "nome-obrigatorio" } });
  });

  it("o torneio anterior continua como estava, encerrado", () => {
    const anterior = encerrado();
    const copia = JSON.parse(JSON.stringify(anterior));
    criarNovoTorneio(anterior, "Torneio de Dezembro");
    expect(anterior).toEqual(copia);
  });
});
