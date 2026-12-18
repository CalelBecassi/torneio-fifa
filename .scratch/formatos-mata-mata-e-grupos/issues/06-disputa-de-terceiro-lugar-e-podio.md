# 06: Disputa de 3º lugar e pódio

Status: ready-for-agent
Blocked by: 03, 05

**O que construir:** assim que as duas semifinais têm vencedor, a página pergunta ao organizador se haverá **disputa de 3º lugar**. Enquanto ele não decide, o placar da final não pode ser lançado. Ele pode mudar de ideia enquanto nem a final nem a disputa tiverem placar. A disputa, quando houver, é jogada entre os perdedores das semifinais com as mesmas regras das outras partidas (pênaltis, W.O., correções). O encerramento exige a final e, se houver, a disputa com placar, e o anúncio mostra o **pódio**: campeão, vice e, se houve disputa, 3º lugar.

- [ ] A decisão só é pedida quando as duas semifinais têm vencedor
- [ ] Lançar a final antes da decisão é recusado com mensagem clara
- [ ] A decisão pode ser revista enquanto a final e a disputa estiverem sem placar
- [ ] Corrigir uma semifinal atualiza quem joga a final e a disputa, segundo a regra de correção do ticket 05
- [ ] Encerrar exige a disputa com placar quando ela foi decidida
- [ ] O anúncio mostra campeão, vice e 3º lugar (só quando houve disputa)
- [ ] Testes do motor cobrem a decisão, a mudança de ideia, o bloqueio da final, a correção de semifinal e o encerramento com e sem disputa
