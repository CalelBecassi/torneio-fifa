# Rastreador de issues: Markdown local

As issues e especificações deste repositório ficam como arquivos Markdown em `.scratch/`.

## Convenções

- Uma funcionalidade por pasta: `.scratch/<slug-da-funcionalidade>/`
- A especificação fica em `.scratch/<slug-da-funcionalidade>/spec.md`
- As issues de implementação são um arquivo por ticket em `.scratch/<slug-da-funcionalidade>/issues/<NN>-<slug>.md`, numeradas a partir de `01`; nunca um único arquivo com todos os tickets
- O estado da triagem fica numa linha `Status:` perto do topo de cada arquivo de issue (veja `triage-labels.md` para os valores possíveis)
- Comentários e histórico da conversa são adicionados ao final do arquivo, sob o título `## Comments`

## Quando uma skill disser "publish to the issue tracker" (publicar no rastreador de issues)

Crie um novo arquivo em `.scratch/<slug-da-funcionalidade>/` (criando a pasta se necessário).

## Quando uma skill disser "fetch the relevant ticket" (buscar o ticket relevante)

Leia o arquivo no caminho indicado. Normalmente o usuário informa o caminho ou o número da issue diretamente.

## Operações de wayfinding

Usadas pelo `/wayfinder`. O **mapa** é um arquivo com um arquivo **filho** por ticket.

- **Mapa**: `.scratch/<esforço>/map.md` (o corpo com Notes / Decisions-so-far / Fog).
- **Ticket filho**: `.scratch/<esforço>/issues/NN-<slug>.md`, numerado a partir de `01`, com a pergunta no corpo. Uma linha `Type:` registra o tipo do ticket (`research`/`prototype`/`grilling`/`task`); uma linha `Status:` registra `claimed`/`resolved`.
- **Bloqueio**: uma linha `Blocked by: NN, NN` perto do topo. Um ticket fica desbloqueado quando todos os arquivos listados estão `resolved`.
- **Fronteira**: procure em `.scratch/<esforço>/issues/` os arquivos abertos, desbloqueados e não reivindicados; o de menor número vence.
- **Reivindicar**: defina `Status: claimed` e salve antes de qualquer trabalho.
- **Resolver**: adicione a resposta sob o título `## Answer`, defina `Status: resolved` e depois acrescente uma referência de contexto (resumo + link) em Decisions-so-far no `map.md`.
