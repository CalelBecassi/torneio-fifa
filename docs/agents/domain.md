# Documentação do domínio

Como as skills de engenharia devem usar a documentação de domínio deste repositório ao explorar o código.

## Antes de explorar, leia estes arquivos

- **`GLOSSARY.md`** na raiz do repositório, ou
- **`GLOSSARY-MAP.md`** na raiz, se existir: ele aponta para um `GLOSSARY.md` por contexto. Leia cada um que for relevante para o assunto.
- **`docs/adr/`**: leia os ADRs que tratam da área em que você vai trabalhar. Em repositórios com vários contextos, verifique também `src/<contexto>/docs/adr/` para decisões específicas de cada contexto.

Se algum desses arquivos não existir, **siga em frente sem comentar**. Não aponte a ausência nem sugira criá-los de antemão. A skill `/domain-modeling` (acionada por `/grill-with-docs` e `/improve-codebase-architecture`) cria esses arquivos sob demanda, quando termos ou decisões forem de fato definidos.

## Estrutura de arquivos

Repositório de contexto único (a maioria):

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Repositório com vários contextos (indicado pela presença de `GLOSSARY-MAP.md` na raiz):

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← decisões que valem para todo o sistema
└── src/
    ├── ordering/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← decisões específicas do contexto
    └── billing/
        ├── GLOSSARY.md
        └── docs/adr/
```

## Use o vocabulário do glossário

Quando o que você produzir nomear um conceito do domínio (no título de uma issue, numa proposta de refatoração, numa hipótese, no nome de um teste), use o termo como está definido no `GLOSSARY.md`. Não troque por sinônimos que o glossário evita explicitamente.

Se o conceito de que você precisa ainda não está no glossário, isso é um sinal: ou você está inventando uma linguagem que o projeto não usa (reconsidere), ou existe uma lacuna real (anote para o `/domain-modeling`).

## Aponte conflitos com ADRs

Se o que você produzir contradizer um ADR existente, deixe isso explícito em vez de ignorá-lo em silêncio:

> _Contradiz o ADR-0007 (pedidos com event sourcing), mas vale reabrir porque…_
