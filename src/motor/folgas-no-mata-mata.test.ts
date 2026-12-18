import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  campeoes,
  criarTorneio,
  decidirDisputaDoTerceiro,
  encerrarTorneio,
  fasesDaChave,
  iniciarTorneio,
  lancarPlacarDoMataMata,
  lerEstado,
  type Aleatorio,
  type EstadoTorneio,
  type FaseDaChave,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

const NOMES = "Ana Bruno Carla Davi Eva Fábio Gabi Hugo Iara João Kátia Leo Mia Nico Olga Paulo".split(" ");

function iniciado(quantos: number, aleatorio: Aleatorio = () => 0): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
  for (const nome of NOMES.slice(0, quantos)) estado = estadoDe(adicionarParticipante(estado, nome));
  return estadoDe(iniciarTorneio(estado, aleatorio));
}

function quemEstaNaPrimeiraFase(fase: FaseDaChave): (string | null)[] {
  return [...fase.partidas.flatMap((p) => [p.primeiro, p.segundo]), ...fase.folgas];
}

/** Uma partida da 2ª fase entre dois participantes de folga (nenhum lado vem de uma partida da 1ª). */
function partidasEntreFolgas(fases: FaseDaChave[]): number {
  return fases[1]!.partidas.filter((p) => p.origemDoPrimeiro === null && p.origemDoSegundo === null).length;
}

describe("folgas no mata-mata", () => {
  it.each([
    [5, 3],
    [6, 2],
    [7, 1],
  ])("com %i participantes, a chave tem 8 vagas e %i folgas na 1ª fase", (quantos, folgas) => {
    const estado = iniciado(quantos);
    const fases = fasesDaChave(estado);

    expect(fases.map((f) => f.nome)).toEqual(["Quartas de final", "Semifinal", "Final"]);
    expect(fases[0]!.folgas).toHaveLength(folgas);
    expect(fases[0]!.partidas).toHaveLength(4 - folgas);
    expect(fases.slice(1).every((f) => f.folgas.length === 0)).toBe(true);
    const numeros = fases.flatMap((f) => f.partidas.map((p) => p.numero));
    expect(numeros).toEqual(Array.from({ length: quantos - 1 }, (_, i) => i + 1));
  });

  it.each([5, 6, 7, 12, 13])("com %i participantes, cada participante aparece uma única vez na 1ª fase", (quantos) => {
    const estado = iniciado(quantos, () => 0.37);
    const primeiraFase = quemEstaNaPrimeiraFase(fasesDaChave(estado)[0]!);

    expect(primeiraFase).toHaveLength(quantos);
    expect([...primeiraFase].sort()).toEqual(estado.participantes.map((p) => p.id).sort());
  });

  it.each([6, 7, 12, 13])("com %i participantes, nenhum participante de folga enfrenta outro na 2ª fase", (quantos) => {
    for (const aleatorio of [() => 0, () => 0.5, () => 0.99]) {
      const fases = fasesDaChave(iniciado(quantos, aleatorio));
      expect(partidasEntreFolgas(fases)).toBe(0);
      const folgas = new Set(fases[0]!.folgas);
      for (const partida of fases[1]!.partidas) {
        const deFolga = [partida.primeiro, partida.segundo].filter((id) => id !== null && folgas.has(id));
        expect(deFolga.length).toBeLessThanOrEqual(1);
      }
    }
  });

  it("com 5 participantes, só uma partida da 2ª fase junta dois de folga; o outro de folga enfrenta o vencedor da única partida", () => {
    const fases = fasesDaChave(iniciado(5));

    expect(partidasEntreFolgas(fases)).toBe(1);
    const comJogo = fases[1]!.partidas.find((p) => p.origemDoPrimeiro !== null || p.origemDoSegundo !== null)!;
    expect([comJogo.origemDoPrimeiro, comJogo.origemDoSegundo]).toContain(1);
  });

  it("quem fica de folga é sorteado, e as folgas ficam guardadas com o resto do sorteio", () => {
    const folgas = (aleatorio: Aleatorio) => fasesDaChave(iniciado(6, aleatorio))[0]!.folgas;
    expect(folgas(() => 0)).not.toEqual(folgas(() => 0.99));

    const estado = iniciado(6, () => 0.5);
    const lido = lerEstado(JSON.parse(JSON.stringify(estado)));
    expect(fasesDaChave(lido)).toEqual(fasesDaChave(estado));
  });

  it("quem folgou já está na 2ª fase, enfrenta o vencedor da 1ª e o torneio vai até o campeão", () => {
    let estado = iniciado(6);
    const [primeira] = fasesDaChave(estado);
    for (const partida of primeira!.partidas) estado = estadoDe(lancarPlacarDoMataMata(estado, partida.id, 2, 0));

    const segunda = fasesDaChave(estado)[1]!;
    for (const folga of primeira!.folgas) {
      expect(segunda.partidas.some((p) => p.primeiro === folga || p.segundo === folga)).toBe(true);
    }
    for (const partida of segunda.partidas) {
      expect(partida.primeiro).not.toBeNull();
      expect(partida.segundo).not.toBeNull();
      estado = estadoDe(lancarPlacarDoMataMata(estado, partida.id, 1, 0));
    }
    estado = estadoDe(decidirDisputaDoTerceiro(estado, false));
    const [final] = fasesDaChave(estado)[2]!.partidas;
    estado = estadoDe(lancarPlacarDoMataMata(estado, final!.id, 3, 1));
    expect(campeoes(estadoDe(encerrarTorneio(estado)))).toEqual([final!.primeiro]);
  });
});
