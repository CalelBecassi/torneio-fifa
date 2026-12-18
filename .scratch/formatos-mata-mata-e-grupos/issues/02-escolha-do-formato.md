# 02: Escolha do formato na criação

Status: ready-for-agent
Blocked by: 01

**O que construir:** ao criar um torneio, e ao criar um novo depois do encerramento, o organizador escolhe o **formato**: Pontos corridos (padrão), Mata-mata ou Grupos e mata-mata. A modalidade (turno único ou turno e returno) só aparece nos formatos com rodadas. As escolhas podem ser alteradas durante as inscrições e ficam fixas depois de iniciar. Torneios já guardados abrem como pontos corridos. O formato Mata-mata já pode ser criado e exige pelo menos 4 participantes para iniciar; a disputa em si vem no ticket 03. O formato Grupos e mata-mata aparece só a partir do ticket 08.

- [ ] A tela de criação e a de novo torneio oferecem o formato, com Pontos corridos selecionado por padrão
- [ ] A modalidade só é oferecida quando o formato tem rodadas
- [ ] Formato e modalidade podem ser alterados durante as inscrições e não depois de iniciar
- [ ] Um estado guardado sem formato é lido como pontos corridos
- [ ] Iniciar um mata-mata com menos de 4 participantes é recusado com mensagem clara
- [ ] A página mostra o formato do torneio
- [ ] Testes do motor cobrem a escolha, a alteração nas inscrições, o bloqueio após iniciar, o mínimo do mata-mata e a leitura de estado antigo
