# Endurance Project

[English](README.md) | **Português (Brasil)**

O Endurance Project é uma aplicação web full-stack que conecta treinadores e atletas de endurance: o treinador planeja treinos estruturados no calendário de cada atleta, o atleta executa e dá retorno, e os dois acompanham a evolução semana a semana. Projetei e construí o sistema de ponta a ponta em TypeScript, com front end em React, API REST em Node.js (Express) e PostgreSQL. Os destaques são a autenticação segura (tokens de acesso JWT e refresh tokens rotativos com detecção de reuso), a autorização por papéis aplicada no servidor e uma funcionalidade de IA que gera planos de treino para provas com o Google Gemini, em que toda resposta da IA é validada antes de qualquer dado ser salvo. O código é coberto por mais de 100 testes de integração automatizados, executados a cada push pelo GitHub Actions, e a API é entregue como imagem Docker.

![Calendário de treinos: a semana, o treino do dia com suas etapas e a mensagem do treinador](docs/screenshots/calendar.jpg)

## Documentação

| Documento                                                    | O que cobre                                                                                   |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [Documentação técnica](docs/technical.pt-BR.md)              | Estado da implementação, stack, arquitetura, estrutura, instalação, API, segurança            |
| [Planos de treino com IA](docs/ai-training-plans.pt-BR.md)   | O gerador de planos: regras, fluxo da requisição, validação da resposta, limites, privacidade |
| [Decisões de arquitetura](docs/architecture/overview.md)     | Modelo de dados e o raciocínio das principais decisões (em inglês)                            |
| [Segurança da autenticação](docs/security/authentication.md) | Modelo de ameaças e limitações conhecidas (em inglês)                                         |

## Objetivos

- **Conectar treinadores e atletas.** A relação é muitos-para-muitos: um treinador gerencia
  vários atletas, um atleta pode trabalhar com vários treinadores, e uma mesma conta pode ser
  as duas coisas.
- **Centralizar a gestão de treinos.** Planos, treinos atribuídos, status de execução e
  feedback em um único sistema, em vez de ferramentas espalhadas.
- **Um backend, vários clientes.** Uma aplicação web e uma aplicação mobile (Android e iOS)
  consomem a mesma API.
- **Qualidade de engenharia.** O projeto também é uma demonstração de prática profissional:
  arquitetura limpa, segurança por padrão, testes automatizados e documentação honesta.

## O que já faz

- **Contas de atleta e de treinador.** Uma mesma conta pode ser as duas coisas. O onboarding
  coleta o perfil de cada papel.
- **Vínculo treinador-atleta por código.** O treinador compartilha um código e o atleta o
  digita; a relação é muitos-para-muitos e qualquer lado pode encerrá-la.
- **Calendário de treinos.** Visão semanal com um painel do dia. Os treinos são montados com
  etapas e loops aninhados, cada etapa com intensidade e duração ou distância.
- **Conclusão e feedback.** O atleta conclui o treino com data, PSE de 0 a 10 e uma mensagem;
  o treinador deixa uma mensagem em cada treino.
- **Ferramentas do treinador.** O treinador vê e edita o calendário dos próprios atletas e
  mantém modelos de treino reutilizáveis.
- **Métricas.** Tempo semanal por zona de intensidade, proposto versus feito.
- **Planos de treino com IA.** O atleta responde um formulário fechado e o Google Gemini
  escreve um plano até o dia da prova, em blocos de até 12 semanas. Toda resposta da IA é
  validada antes de qualquer dado ser salvo. Veja
  [Planos de treino com IA](docs/ai-training-plans.pt-BR.md).

### Telas

O formulário do plano com IA (perguntas fechadas, sem texto livre) e o resumo que o atleta
revisa antes de qualquer coisa entrar no calendário:

![Formulário do plano de treino com IA](docs/screenshots/ai-plan-form.jpg)

![Resumo de um plano gerado: 11 semanas, 54 treinos, 6,2 horas por semana](docs/screenshots/ai-plan-review.jpg)

Tempo semanal por zona de intensidade, proposto versus feito:

![Métricas: tempo por zona, proposto versus feito](docs/screenshots/metrics.jpg)

O aplicativo mobile (React Native), capturado na prévia do navegador em tamanho de celular: o
calendário, um treino, a revisão do plano com IA e as métricas.

<p>
  <img src="docs/screenshots/mobile-calendar.jpg" width="200" alt="Calendário no celular: a faixa da semana e os treinos do dia escolhido" />
  <img src="docs/screenshots/mobile-workout.jpg" width="200" alt="Detalhe do treino no celular: etapas, um loop e a mensagem do treinador" />
  <img src="docs/screenshots/mobile-ai-plan.jpg" width="200" alt="Revisão do plano com IA no celular, com o calendário mensal" />
  <img src="docs/screenshots/mobile-metrics.jpg" width="200" alt="Métricas no celular: tempo por zona, proposto versus feito" />
</p>

O aplicativo mobile tem todas as telas do site, mas só foi executado na prévia do navegador,
não em um aparelho (veja [apps/mobile](apps/mobile/README.md)). Ainda não construído: verificação de e-mail e
redefinição de senha, e o deploy em nuvem. A lista completa está no
[estado da implementação](docs/technical.pt-BR.md#estado-atual-da-implementação).

## Destaques de engenharia

- **Segurança por padrão.** Senhas com Argon2id, tokens de acesso JWT de 15 minutos, refresh
  tokens rotativos com detecção de reuso, proteção contra CSRF, rate limiting guardado no
  PostgreSQL.
- **Autorização no servidor.** Os papéis são lidos do banco a cada requisição; um treinador
  alcança apenas os próprios atletas.
- **Uma única fonte de validação.** Os mesmos schemas Zod validam os formulários no navegador,
  as requisições na API e os treinos devolvidos pela IA.
- **Monólito modular.** Toda funcionalidade tem as mesmas camadas: rotas, controller, service,
  repository.
- **Testado contra um banco real.** Mais de 100 testes de integração rodam a cada push pelo
  GitHub Actions; o provedor de IA é simulado, então os testes nunca chamam a API real.

## Stack de tecnologia

- **Backend:** Node.js, TypeScript, Express 5, PostgreSQL 17, Prisma 7, Zod.
- **Web:** React 19, Vite, React Router, TanStack Query, Tailwind CSS 4.
- **IA:** Google Gemini pelo SDK `@google/genai`, atrás de uma interface de provedor trocável.
- **Ferramentas:** pnpm workspaces, Vitest e Supertest, ESLint, Prettier, Docker, GitHub
  Actions.

## Como executar

Precisa de Node.js 22.12 ou mais novo, pnpm e Docker (para o PostgreSQL). O passo a passo, com
as variáveis de ambiente, está em [Como começar](docs/technical.pt-BR.md#como-começar).

## Roadmap

1. **Fundação e autenticação** — **concluído**.
2. **Onboarding e vínculo treinador-atleta** — **concluído**.
3. **Gestão de treinos** (calendário, treinos estruturados, treinos criados pelo treinador) —
   **concluído**.
4. **Execução e feedback** (conclusão com PSE e mensagem, mensagem do treinador) —
   **concluído**.
5. **Ferramentas do treinador e IA** (modelos de treino, métricas semanais por zona, planos de
   treino com IA) — **concluído**.
6. **Reforço das contas:** verificação de e-mail, redefinição de senha por e-mail, limitação
   por conta, gestão de sessões.
7. **Mais treino:** status de conclusão mais ricos, vínculo por convite.
8. **Aplicativo mobile:** autenticação com armazenamento seguro, agenda e feedback do atleta.
9. **Infraestrutura:** Terraform, AWS, pipeline de deploy.
10. **Depois:** notificações push, mais métricas de desempenho, integrações como Garmin e
    Strava.

## Como contribuir

Veja [Como contribuir](docs/technical.pt-BR.md#como-contribuir).
