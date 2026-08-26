# Project Brief: RH Cursos Hub

> **ARQUIVADO/OBSOLETO — NÃO USAR COMO ESCOPO ATUAL.** Este brief de 2026-06-23
> pertence à visão B2C/EdTech anterior. Foi preservado como contexto histórico;
> o escopo vigente está em `docs/prd.md` e `docs/architecture/architecture.md`.

> **Status:** Draft v1.0
> **Autor:** @analyst (Atlas)
> **Data:** 2026-06-23
> **Próximo passo:** Handoff para @pm → PRD Generation

---

## Executive Summary

O **RH Cursos Hub** é uma plataforma multifuncional de duas pontas que unifica, num único ambiente, a operação interna da empresa RH Cursos e a experiência de seus alunos/clientes externos. O Hub integra seis funções centrais — educação (cursos), carreiras, analytics, gestão de projetos, comunidade e onboarding — eliminando a fragmentação atual de ferramentas.

- **Conceito:** Um hub central que serve tanto a equipe interna quanto os alunos externos da RH Cursos, com aprendizado, oportunidades de carreira e dados consolidados.
- **Problema primário:** Processos e ferramentas hoje estão dispersos; não há um ambiente único que conecte aprendizado, carreira e operação.
- **Mercado-alvo:** Interno (colaboradores da RH Cursos) + Externo (profissionais e estudantes de RH no Brasil).
- **Proposta de valor:** Centralizar 100% dos processos da empresa e tornar-se uma ferramenta de referência nacional para a área de RH.

---

## Problem Statement

**Estado atual e dores:**
A RH Cursos opera hoje com apenas um **site institucional** como ativo digital. Não existe uma plataforma que conecte o aprendizado dos alunos, as oportunidades de carreira, a operação interna da equipe e a inteligência de dados do negócio. Como consequência:

- Os **alunos** consomem conteúdo (quando existe) de forma desconectada de oportunidades de emprego ou de uma comunidade.
- A **equipe interna** depende de ferramentas avulsas e processos manuais, sem visão consolidada.
- A **liderança** não tem dashboards em tempo real para decisões estratégicas.

**Impacto do problema:**
A fragmentação limita o crescimento, dilui a marca e impede a RH Cursos de capturar a oportunidade de se posicionar como autoridade no mercado de RH brasileiro.

**Por que soluções existentes não bastam:**
Soluções de prateleira (LMS, ATS, ferramentas de PM) resolvem funções isoladas, mas não integram aprendizado + carreira + operação + dados sob uma única marca e experiência. A RH Cursos precisa de um ambiente proprietário que vire ativo estratégico.

**Urgência:**
Há uma janela para consolidar posição de referência nacional antes que concorrentes ocupem o espaço. A meta de 12 meses depende de começar agora.

---

## Proposed Solution

**Conceito central:**
Construir um **Hub web de duas pontas** que combina, de forma modular e integrada:

1. **Plataforma de Cursos / Learning (LMS)** — núcleo do produto
2. **Portal de Jobs / Carreiras** — conecta alunos a oportunidades
3. **Analytics / Dashboards** — inteligência para gestores
4. **Gestão de Projetos** — operação interna
5. **Comunidade / Networking** — engajamento entre colaboradores e alunos
6. **Onboarding de Colaboradores** — integração de novos membros da equipe

**Diferenciais:**

- Integração nativa entre **aprendizado → carreira → comunidade** (uma jornada, não silos).
- Marca proprietária RH Cursos como ativo estratégico.
- Construído com tecnologias **gratuitas / open-source**, mantendo custo de operação baixo.

**Por que vai dar certo:**
A RH Cursos já tem autoridade no nicho de RH e uma base potencial de alunos. Trazer todos os processos para dentro do Hub cria efeito de rede e lock-in saudável, sustentando a ambição de referência nacional.

**Visão de alto nível:**
Em 12 meses, o Hub centraliza 100% dos processos da empresa e se torna ferramenta de referência para profissionais de RH no Brasil.

---

## Target Users

### Primary User Segment: Alunos / Clientes (Externo)

- **Perfil:** Profissionais e estudantes da área de RH no Brasil buscando qualificação e oportunidades.
- **Comportamento atual:** Consomem conteúdo de RH em fontes dispersas; buscam vagas em plataformas genéricas; sem comunidade de nicho.
- **Necessidades:** Cursos de qualidade, conexão entre aprendizado e emprego, networking com pares.
- **Objetivos:** Crescer na carreira de RH, conseguir melhores oportunidades, pertencer a uma comunidade de referência.

### Secondary User Segment: Equipe Interna RH Cursos (Colaboradores)

- **Perfil:** Instrutores, equipe de conteúdo, gestores de projeto, marketing e operações.
- **Comportamento atual:** Usam ferramentas fragmentadas; processos manuais; sem visão única.
- **Necessidades:** Criar/gerenciar cursos, gerir projetos internos, integrar novos colaboradores, acessar dados.
- **Objetivos:** Operar com eficiência e escalar a operação dentro de um ambiente único.

### Tertiary User Segment: Gestores / Liderança

- **Perfil:** Donos, diretores e líderes da RH Cursos.
- **Comportamento atual:** Decisões com dados dispersos, sem visibilidade em tempo real.
- **Necessidades:** Dashboards consolidados de cursos, vendas, engajamento e operação.
- **Objetivos:** Tomar decisões estratégicas baseadas em dados e acompanhar o caminho até a referência nacional.

---

## Goals & Success Metrics

### Business Objectives

- Centralizar **100% dos processos internos** da RH Cursos dentro do Hub em até 12 meses.
- Posicionar o Hub como **ferramenta de referência para RH no Brasil** dentro de 12 meses.
- Lançar um **MVP funcional em 3 meses** (escopo a ser priorizado — ver MVP Scope).
- Manter **custo de infraestrutura baixo** usando ferramentas gratuitas/open-source.

### User Success Metrics

- Alunos completam cursos e encontram oportunidades de carreira na mesma plataforma.
- Equipe interna executa operação (projetos, onboarding) sem ferramentas externas.
- Gestores acessam dados de decisão em tempo real.

### Key Performance Indicators (KPIs)

- **Adoção interna:** % de processos da empresa migrados para o Hub (meta 12m: 100%).
- **Engajamento de alunos:** usuários ativos mensais, taxa de conclusão de cursos.
- **Conexão carreira:** nº de candidaturas/matches via Portal de Jobs.
- **Comunidade:** membros ativos e interações mensais.
- **Reconhecimento de mercado:** menções/posicionamento como referência em RH.

---

## MVP Scope

> ⚠️ **Nota do Analista (challenge de escopo):** Seis funções, plataforma de duas pontas, 3 meses e ferramentas gratuitas (provável time enxuto) é um escopo agressivo. Recomendo um MVP focado na **função de maior prioridade** com versões mínimas das demais, evoluindo por fases. Detalhe a ser validado com @pm.

### Core Features (Must Have) — MVP em 3 meses

- **Plataforma de Cursos / Learning (LMS):** Cadastro de cursos, consumo de aulas, acompanhamento de progresso. _(prioridade #1 — núcleo do produto)_
- **Autenticação & Perfis:** Login para alunos e equipe interna, com papéis distintos (aluno, colaborador, gestor).
- **Analytics básico:** Dashboard inicial para gestores (alunos ativos, conclusões, vendas). _(versão mínima da prioridade #3)_
- **Onboarding mínimo:** Fluxo de cadastro/integração para novos colaboradores e alunos.

### Out of Scope for MVP

- Portal de Jobs/Carreiras completo (entra na Fase 2).
- Gestão de Projetos avançada.
- Comunidade/Networking completa.
- Integrações externas complexas (gateways avançados, automações).

### MVP Success Criteria

O MVP é bem-sucedido se, em 3 meses, a RH Cursos puder **publicar cursos, ter alunos consumindo conteúdo, e gestores vendo dados básicos** — tudo dentro do Hub, substituindo a dependência exclusiva do site atual.

---

## Post-MVP Vision

### Phase 2 Features

- **Portal de Jobs / Carreiras** completo (prioridade #2): conexão aluno ↔ vaga.
- **Gestão de Projetos** (prioridade #4): operação interna no Hub.
- **Comunidade / Networking** (prioridade #5): fóruns, grupos, interação.

### Long-term Vision (1-2 anos)

- 100% dos processos da RH Cursos operando dentro do Hub.
- Hub reconhecido como **ferramenta de referência para RH no Brasil**.
- Onboarding de colaboradores totalmente automatizado (prioridade #6).

### Expansion Opportunities

- Abertura da plataforma para outras empresas de RH (modelo SaaS).
- Marketplace de cursos de terceiros.
- Certificações reconhecidas pelo mercado.

---

## Technical Considerations

> Notas iniciais (não decisões finais). Decisão técnica final é responsabilidade de @architect.

### Platform Requirements

- **Target Platforms:** Web (responsivo, mobile-first desejável).
- **Browser/OS Support:** Navegadores modernos.
- **Performance Requirements:** A definir; carregamento rápido para consumo de cursos.

### Technology Preferences

> Preferência declarada: **ferramentas gratuitas / open-source**.

- **Frontend:** Sugestão — Next.js / React (gratuito, ecossistema robusto).
- **Backend:** Sugestão — Next.js API routes ou Node.js.
- **Database:** Sugestão — Supabase (free tier; CLI já instalado no ambiente) ou PostgreSQL.
- **Hosting/Infraestrutura:** Sugestão — Vercel (free tier) e/ou Railway (já instalado).

### Architecture Considerations

- **Repository Structure:** Monorepo possível (já há estrutura `packages/` prevista no AIOX).
- **Service Architecture:** Modular por função (LMS, jobs, analytics, etc.) para evolução por fases.
- **Integration Requirements:** A mapear (pagamentos, e-mail, etc.) — fora do MVP.
- **Security/Compliance:** LGPD (dados de alunos e colaboradores brasileiros) — atenção desde o início.

---

## Constraints & Assumptions

### Constraints

- **Budget:** Preferência por ferramentas gratuitas/open-source; orçamento de desenvolvimento a confirmar.
- **Timeline:** MVP em **3 meses**.
- **Resources:** A confirmar (provável time enxuto / solo). Impacta diretamente o escopo do MVP.
- **Technical:** Sem restrições técnicas declaradas; priorizar custo zero/baixo.

### Key Assumptions

- A RH Cursos tem (ou terá) conteúdo de cursos pronto para publicar no MVP.
- Existe base/audiência potencial de alunos para o lançamento.
- O time consegue manter ferramentas open-source/free tier dentro dos limites gratuitos.
- A ambição "referência nacional" é meta de 12 meses, não do MVP.

---

## Risks & Open Questions

### Key Risks

- **Escopo vs. prazo:** 6 funções híbridas em 3 meses é inviável sem priorização rígida — risco de não entregar nada completo.
- **Recursos:** Time enxuto + ambição alta pode gerar burnout e atraso.
- **Free tier limits:** Ferramentas gratuitas têm limites de uso que podem ser atingidos com crescimento.
- **Conteúdo:** Sem cursos prontos, o núcleo (LMS) não tem valor no lançamento.

### Open Questions

- Qual o tamanho do time de desenvolvimento disponível?
- Já existe conteúdo de cursos pronto para o MVP?
- Há orçamento para algo além de ferramentas gratuitas, se necessário?
- O modelo de monetização (cursos pagos? assinatura? gratuito?) está definido?
- Há necessidade de integração de pagamento no MVP?

### Areas Needing Further Research

- Análise competitiva: plataformas de RH/LMS no Brasil (referências de mercado).
- Pesquisa de usuários: validar dores reais dos alunos e da equipe interna.
- Viabilidade técnica: limites dos free tiers para o volume esperado.
- Modelo de monetização e estratégia de go-to-market.

---

## Appendices

### A. Research Summary

Pesquisa formal ainda não realizada. Recomenda-se, antes do PRD:

- `*create-competitor-analysis` — mapear concorrentes de RH/LMS no Brasil.
- `*perform-market-research` — dimensionar o mercado de RH/educação.

### B. Stakeholder Input

Brief construído via sessão de Deep Discovery com o fundador/idealizador (admin@rhcursos.com.br) em 2026-06-23.

### C. References

- Repositório: https://github.com/PedroAu/RHub
- Framework: Synkra AIOX v5.2.9

---

## Next Steps

### Immediate Actions

1. Validar o **escopo do MVP** proposto (challenge de 6 funções → foco em LMS).
2. Responder as **Open Questions** (time, conteúdo, monetização).
3. (Opcional) Rodar análise competitiva e pesquisa de mercado.
4. Handoff para **@pm** iniciar o PRD.

### PM Handoff

Este Project Brief fornece o contexto completo para o **RH Cursos Hub**. @pm (Morgan), por favor inicie em **'PRD Generation Mode'**, revise o brief minuciosamente e trabalhe com o usuário para criar o PRD seção por seção, com atenção especial à priorização do MVP (o escopo de 6 funções precisa ser fatiado por fases para caber em 3 meses).

---

_Gerado por @analyst (Atlas) via AIOX Deep Discovery — 2026-06-23_
