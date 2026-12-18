# 04: Folgas no mata-mata

Status: ready-for-agent
Blocked by: 03

**O que construir:** num torneio Mata-mata cujo número de participantes não é potência de 2, alguns ficam de **folga** na 1ª fase e avançam direto para a 2ª, que fecha numa potência de 2. Quem fica de folga é decidido pelo sorteio, e as folgas são espalhadas pela chave de modo que, sempre que possível, quem folgou enfrente na 2ª fase o vencedor de uma partida da 1ª. A página mostra quem está de folga.

- [ ] O número de vagas da chave é a menor potência de 2 maior ou igual ao número de participantes; a diferença vira folgas
- [ ] As folgas são sorteadas e ficam guardadas com o resto do sorteio
- [ ] Com folgas em número menor ou igual ao de partidas da 1ª fase, nenhum participante de folga enfrenta outro na 2ª fase
- [ ] Cada participante aparece uma única vez na chave
- [ ] A página mostra os participantes de folga na 1ª fase
- [ ] Testes do motor cobrem 5, 6 e 7 participantes
