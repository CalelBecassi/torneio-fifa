# 11: Encerrar fase de grupos e jogar o mata-mata

Status: ready-for-agent
Blocked by: 03, 09, 10

**O que construir:** quando todas as partidas dos grupos têm placar e não há desempate pendente, o organizador clica em "Encerrar fase de grupos". O sistema monta o mata-mata com a chave do cruzamento e trava os placares dos grupos. O mata-mata segue as mesmas regras do formato Mata-mata (pênaltis, avanço, e também W.O., correções, disputa de 3º lugar e pódio, na medida em que os tickets 05 e 06 estiverem prontos). Durante o mata-mata, a página continua mostrando as classificações finais dos grupos.

- [ ] O botão só aparece, e a operação só é aceita, sem partidas sem placar e sem desempate pendente nos grupos
- [ ] O mata-mata montado segue o cruzamento do ticket 10, com os desempates dos grupos aplicados
- [ ] Depois do encerramento da fase de grupos, placares, W.O. e desempates dos grupos não podem mais ser alterados
- [ ] As partidas do mata-mata funcionam como no formato Mata-mata
- [ ] O encerramento do torneio e o anúncio seguem as regras do mata-mata
- [ ] As classificações finais dos grupos continuam visíveis
- [ ] Testes do motor cobrem o bloqueio com pendências, a montagem da chave, a trava dos placares dos grupos e um torneio completo até o campeão
