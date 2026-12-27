# Planos de treino com IA

[English](ai-training-plans.md) | **Português (Brasil)**

O atleta responde um formulário fechado, o servidor escreve o prompt, o Google Gemini devolve
os treinos em JSON, o atleta revisa um resumo e confirma, e só então os treinos entram no
calendário. Este documento explica as regras e o caminho de uma requisição. Para o restante do
sistema veja o [README](../README.pt-BR.md) e a [documentação técnica](technical.pt-BR.md).

## Conteúdo

- [O que o atleta faz](#o-que-o-atleta-faz)
- [Ciclos e blocos](#ciclos-e-blocos)
- [Fluxo da requisição](#fluxo-da-requisição)
- [Validação da resposta da IA](#validação-da-resposta-da-ia)
- [Limites](#limites)
- [Privacidade](#privacidade)
- [API](#api)
- [Configuração e troca de provedor](#configuração-e-troca-de-provedor)
- [Testes](#testes)
- [Limitações conhecidas](#limitações-conhecidas)

## O que o atleta faz

A página "AI Plan" existe só para atletas; um treinador não pode gerar um plano para um
atleta. O formulário não tem campo de texto livre:

| Campo                  | Opções                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Prova                  | Corrida (5 km, 10 km, meia maratona, maratona), ciclismo de estrada ou MTB (distância em km), triatlo (Sprint, Olímpico, Half 70.3, Full) |
| Objetivo               | Apenas terminar, ou terminar em um tempo-alvo (`H:MM`)                                                                                    |
| Data da prova          | Entre 1 e 104 semanas à frente                                                                                                            |
| Horas de treino/semana | 1 a 40, incluindo as sessões de academia                                                                                                  |
| Dias de treino         | Opcional; vazio deixa a IA escolher                                                                                                       |
| Dia do treino longo    | Precisa ser um dos dias de treino quando há dias escolhidos                                                                               |
| Academia por semana    | 0 a 3; cada sessão é um treino genérico "Gym" de 1 hora, sem estrutura                                                                    |

O nível do atleta não é perguntado: vem do perfil preenchido no onboarding.

![Formulário do plano de treino com IA](screenshots/ai-plan-form.jpg)

Depois de gerar, a página mostra um resumo (semanas, treinos, média de horas por semana), um
calendário mensal dos treinos gerados (abre no mês atual; clicar em um treino mostra as
etapas) e os botões **Add to calendar** e **Discard**.

![Resumo de um plano gerado](screenshots/ai-plan-review.jpg)

## Ciclos e blocos

- Gerar um plano cria um **ciclo de treino**, que guarda as respostas do formulário e termina
  na data da prova. Os ciclos de um atleta nunca se sobrepõem: um novo só pode começar depois
  que o atual termina.
- Cada geração escreve um **bloco** de no máximo 12 semanas. Quando a prova está mais longe,
  as primeiras 12 semanas são geradas e a página avisa "block 1 of N".
- O atleta com um ciclo ativo vê **Generate next block** no lugar do formulário. Ele é liberado
  na última semana do bloco atual, e o novo bloco começa no dia seguinte ao fim do anterior.
- Na continuação só mudam as horas por semana e os dias de treino. O prompt diz quais semanas
  do plano inteiro estão sendo escritas e inclui a aderência do bloco anterior: treinos
  concluídos sobre planejados e PSE médio.
- Todo treino gerado registra o seu ciclo e o seu bloco.
- O atleta pode excluir um bloco ou o ciclo inteiro, cada um atrás de uma confirmação. A
  exclusão remove só os treinos não concluídos; os concluídos permanecem no calendário.

## Fluxo da requisição

São duas etapas separadas. Nada entra no calendário antes da segunda.

### Etapa 1: gerar

```mermaid
flowchart TD
    form[Formulário no navegador<br/>fechado, sem texto livre] --> route{Rota da API<br/>login, rate limit, CSRF, validação}
    route -->|Rejeitada| e1[401 ou 400]
    route --> checks{Checagens do serviço<br/>atleta, chave da IA, datas, sobreposição}
    checks -->|Rejeitada| e2[403, 503, 400 ou 409<br/>a IA não foi chamada]
    checks --> reserve{Reserva um rascunho<br/>status GENERATING}
    reserve -->|Outra geração nas últimas 24 h| e3[429 PLAN_LIMIT_REACHED]
    reserve --> prompt[Servidor monta o prompt<br/>respostas, nível, datas]
    prompt --> ai{Gemini<br/>um pedido por bloco}
    ai -->|Erro do provedor| fail[Reserva apagada<br/>a tentativa não conta]
    ai --> validate{Valida cada treino<br/>schemas compartilhados}
    validate -->|Algum treino inválido| fail
    validate --> ready[Rascunho READY, guardado no servidor<br/>só o resumo vai para o navegador]
```

### Etapa 2: confirmar

```mermaid
flowchart TD
    click[Add to calendar<br/>o navegador envia só o id do rascunho] --> find{Busca o rascunho por id e dono<br/>READY, com menos de 24 h}
    find -->|Não é dele ou expirou| e404[404 DRAFT_NOT_FOUND]
    find --> tx

    subgraph tx["Uma transação no banco"]
        claim[Marca o rascunho como SAVED] --> recheck[Confere de novo sobreposição e ordem dos blocos]
        recheck --> create[Cria o ciclo, o bloco e todos os treinos]
    end

    tx -->|Qualquer falha| rollback[Rollback: nada é salvo]
    tx --> done[Treinos no calendário]
```

As camadas seguem o resto da API: `plans.routes.ts`, `plans.controller.ts`,
`plans.service.ts` e `plans.repository.ts` em `apps/api/src/modules/plans`, com o prompt e o
leitor da resposta em `plan-prompt.ts`.

Pontos importantes:

- **O plano nunca volta do navegador.** Os treinos gerados ficam na linha do rascunho no
  servidor; salvar recebe só o id do rascunho, então o cliente não consegue injetar treinos.
- **O id do usuário vem do token de acesso**, nunca do corpo da requisição. Não existe entrada
  "gerar para outro usuário".
- **Salvar só adiciona treinos.** Treinos existentes nunca são alterados nem removidos.
- **Tudo ou nada.** O ciclo, o bloco e todos os treinos são gravados em uma transação. Marcar
  o rascunho como salvo primeiro faz de um clique duplo ou de uma requisição repetida um no-op.

## Validação da resposta da IA

- A requisição pede JSON estruturado, com um schema restrito àquele atleta: só os dias de
  treino escolhidos e os esportes que a prova permite.
- Cada treino devolvido é convertido para a estrutura normal de etapas e loops aninhados e
  validado com o mesmo schema compartilhado de um treino criado à mão (intensidades `EASY`,
  `MODERATE`, `HARD`).
- **Um treino inválido rejeita a resposta inteira** e nada é salvo. O modelo não é consultado
  de novo.
- A única coisa descartada em vez de rejeitada é um treino válido colocado em um dia que o
  bloco não tem (depois do último dia, ou no dia da prova).
- As entradas de academia são normalizadas para o título "Gym", 60 minutos e sem estrutura.

## Limites

- **Por usuário:** uma geração a cada 24 horas corridas, contando planos novos e blocos de
  continuação. Uma geração que falha não consome o limite. Um plano descartado consome (o
  botão Discard avisa), e excluir um plano não devolve a geração. Um rascunho que não foi
  salvo nem descartado expira em 24 horas.
- **Cota do provedor:** O plano gratuito do Gemini tem poucos pedidos por dia e por minuto,
  compartilhados pela aplicação inteira. Por isso um bloco custa um único pedido (ele só é
  dividido, em no máximo três, se a resposta for cortada pelo limite de saída), nada é repetido
  automaticamente e uma saída inválida não é pedida de novo. Quando a cota diária acaba, a API
  responde `AI_QUOTA_EXHAUSTED`, diferente do limite por usuário (`PLAN_LIMIT_REACHED`).

## Privacidade

O prompt é montado no servidor com as respostas do formulário, o nível do
atleta, datas e, num bloco de continuação, a aderência do bloco anterior (treinos concluídos
sobre planejados, PSE médio). Nenhum nome, e-mail ou outro dado pessoal é enviado. No **plano
gratuito do Gemini, o Google pode usar o conteúdo enviado para melhorar seus produtos**; use
uma chave paga se isso não for aceitável. O provedor fica atrás de uma interface pequena
(`apps/api/src/modules/plans/ai`) e pode ser trocado por configuração.

## API

Somente atletas (`403 ATHLETES_ONLY` caso contrário), sempre para a própria conta.

| Endpoint                            | Finalidade                                                         | Sucesso           |
| ----------------------------------- | ------------------------------------------------------------------ | ----------------- |
| `GET /plans`                        | Ciclo ativo e blocos, rascunho pendente, próxima geração permitida | `200` `{ plan }`  |
| `POST /plans/generate`              | Gera o primeiro bloco de um novo ciclo a partir do formulário      | `201` `{ draft }` |
| `POST /plans/cycles/:id/next-block` | Gera o próximo bloco: `{ hoursPerWeek, trainingDays? }`            | `201` `{ draft }` |
| `POST /plans/drafts/:id/save`       | Adiciona os treinos do rascunho ao calendário (uma transação)      | `200` `{ plan }`  |
| `POST /plans/drafts/:id/discard`    | Descarta o rascunho (continua contando no limite de 24 horas)      | `204`             |
| `DELETE /plans/cycles/:id`          | Exclui o ciclo e seus treinos não concluídos                       | `204`             |
| `DELETE /plans/blocks/:id`          | Exclui um bloco e seus treinos não concluídos                      | `204`             |

Erros: `409 CYCLE_OVERLAP`, `409 NEXT_BLOCK_LOCKED`, `429 PLAN_LIMIT_REACHED`,
`502 AI_INVALID_PLAN`, `502 AI_UNAVAILABLE`, `503 AI_RATE_LIMITED`, `503 AI_QUOTA_EXHAUSTED`, `503 AI_OVERLOADED`,
`503 AI_NOT_CONFIGURED`. Uma geração que falha não consome o limite diário.

## Configuração e troca de provedor

| Variável         | Finalidade                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY` | Opcional. Uma chave do [Google AI Studio](https://aistudio.google.com/apikey). Sem ela a aplicação inicia normalmente e os endpoints de plano respondem `503 AI_NOT_CONFIGURED` |
| `GEMINI_MODEL`   | Nome do modelo; o padrão é `gemini-3.5-flash-lite`                                                                                                                              |
| `AI_PROVIDER`    | Qual provedor usar; hoje só existe `gemini`                                                                                                                                     |

O gerador de planos precisa de uma única coisa do fornecedor: texto entra, JSON já lido sai.
Essa é a interface `PlanAiProvider` em `apps/api/src/modules/plans/ai/provider.ts`. Para
adicionar um fornecedor, implemente-a ao lado de `gemini.provider.ts` e registre em
`createPlanAiProvider`. Uma chamada precisa custar um pedido ao provedor: as implementações
não fazem retentativas.

## Testes

Os testes de integração rodam com um provedor falso e nunca chamam a API real (o ambiente de
teste zera a `GEMINI_API_KEY`). Eles cobrem o caminho feliz, saída inválida do modelo sem
salvar nada, o limite de 24 horas, gerações com falha que não consomem o limite, cota do
provedor esgotada, treinador recusado, ciclos sobrepostos, bloco de continuação começando no
dia seguinte ao anterior, divisão de uma resposta cortada, e exclusão de bloco ou ciclo
mantendo os treinos concluídos.

## Limitações conhecidas

- "Amanhã" (o primeiro dia de um plano novo) é calculado em UTC no servidor, então tarde da
  noite no Brasil o plano começa um dia depois do esperado.
- O volume semanal devolvido pelo modelo não é validado; um plano pode vir com menos horas do
  que o pedido.
- Um `429` do provedor é tratado como cota diária, a não ser que o texto mencione limite por
  minuto. Isso não foi observado contra um erro de cota real.
