# RHub Frontend Design Guide

> **Status:** Working reference for frontend implementation — as-built baseline reviewed 2026-08-21
> **Purpose:** Give the frontend a single design direction to follow without inventing product scope
> **Canonical sources:** `docs/prd.md`, `docs/architecture/architecture.md`, `docs/stories/1.1` to `1.5`, and the current app shell in `apps/web/src/app/`

> **Implementation update (2026-08-25):** The shared shell, semantic layout primitives, compact density tokens, responsive form controls, feedback states and Dashboard pilot are implemented in `apps/web`. The canonical `/painel` now follows `outputs/wireframes/rhub/wireframes/dashboard-mid-fi.md`; remaining screens consume the same `PageHeader`, `Surface`, `SectionHeader` and global control language without changing domain calculations.

## 1. Scope and guardrails

This document is a practical guide for the frontend of **RHub**, the internal strategic management platform of RH Cursos.

It exists to keep current and upcoming screens visually and behaviorally coherent with:

- the product goal in `docs/prd.md`
- the fullstack architecture in `docs/architecture/architecture.md`
- the current implementation already present in `apps/web/src/app/`

This is **not** a branding document, a marketing site spec, or a license to add new modules. The frontend must follow the product scope already approved:

- `catalogo`
- `turmas`
- `cronograma`
- `vendas`
- `despesas`
- `painel`
- `email` (editor visual e observabilidade)

Do not introduce extra areas, dashboards, shortcuts, or “smart” features that do not trace back to the PRD/stories.

## 2. Product intent the UI must protect

The UI is for **internal decision-making**, not public acquisition and not visual polish for its own sake.

Two product behaviors are central:

- **Fast operational input:** the system must make it easy to register real business data with low friction.
- **Clear strategic reading:** the system must make it easy to understand revenue, margin, profit by course, profit by channel, and forecast.

Design implication:

- data entry screens should feel efficient and structured
- analysis screens should feel calm, legible, and hierarchy-driven
- “what generates profit” must always be clearer than “what looks fancy”

## 3. UX principles

The frontend should follow these principles in order:

1. **Decision first.** Every screen should help the user either register reliable data or make a business decision.
2. **Low cognitive load.** Prefer obvious labels, grouped sections, and direct actions over dense layouts.
3. **Mirror the real workflow.** Especially in sales-related screens, the UI should reflect the RH Cursos operational reality, not generic CRM patterns.
4. **Show context, not noise.** Use summaries, badges, dates, and statuses to orient the user quickly.
5. **Be desktop-first, responsive-second.** This is an internal tool likely used mostly on desktop, but mobile must not break core tasks.
6. **Accessibility is mandatory.** Follow WCAG AA as defined in the PRD.

## 4. Visual direction

The current implementation already establishes the correct baseline:

- neutral background
- white cards/surfaces
- dark text
- blue as primary action
- semantic accent colors for statuses and types

The frontend should preserve and refine that direction instead of replacing it with a heavier or more decorative visual language.

### 4.1 Tone

- sober
- operational
- trustworthy
- clean
- internal-tool, not consumer app

### 4.2 Base styling conventions

Use the current visual primitives as the default baseline:

- page background: soft neutral gray
- cards: white surface with subtle shadow
- border radius: medium (`rounded-md` to `rounded-lg`)
- spacing: generous section spacing (`p-6`, `space-y-8`)
- headings: large, clear, left-aligned
- helper text: muted gray, always short and useful

### 4.3 Color usage

- **Blue**: primary action, focused input, informational emphasis
- **Green**: success states
- **Red**: destructive/error states
- **Amber/Orange**: warnings or intermediate operational states
- **Gray**: neutral metadata and inactive states

Use color to support meaning, never as the only indicator of meaning.

## 5. Layout rules

### 5.1 App shell

Preserve the current shell direction from `apps/web/src/app/(app)/layout.tsx`:

- top navigation/header
- clear product title
- authenticated utility action on the right
- centered content container
- generous page padding

Do not overcomplicate the shell in the MVP. Navigation should become richer only when more modules are actually delivered.

### 5.2 Page structure

Each authenticated page should follow this order:

1. page title
2. one-line explanatory subtitle
3. primary action or form block
4. data list, board, or calendar block

This structure is already present in `catalogo`, `turmas`, `cronograma`, `vendas`, `despesas` and `painel`; it should remain the default page pattern.

### 5.3 Responsive behavior

- On desktop, forms and lists can sit inside wide cards with comfortable spacing.
- On tablet/mobile, keep one-column stacking before trying multi-column density.
- Tables that overflow should degrade safely with horizontal scroll or an alternate stacked representation.
- Primary actions must remain reachable without relying on hover.

## 6. Component rules

The frontend should evolve toward **atomic reuse**, even before a formal design system is extracted.

### 6.1 Atoms

Standardize these first:

- buttons
- text inputs
- select inputs
- textareas
- labels
- badges
- inline feedback blocks
- page headings

### 6.2 Molecules

Reuse these patterns consistently:

- form field: label + control + hint/error
- feedback alert: icon/marker + concise message
- filter row: label + select/input
- data badge: semantic label + background color

### 6.3 Organisms

The MVP already points to a few stable organisms:

- page header
- create/edit card
- list table
- grouped cronograma block
- login card

Do not build each screen from scratch with one-off styling.

## 7. Interaction patterns

### 7.1 Forms

Forms should feel direct and operational:

- labels always visible
- required fields clearly marked
- validation near the field and repeated in submit feedback when needed
- success feedback immediate and concise
- avoid hidden logic when a short helper text is enough

For complex forms, including `vendas`, group the UI into explicit sections:

- Cliente
- Responsável
- Participantes
- Oferta/Turma
- Canal
- Pagamento
- Documentos
- Status da venda

This follows the PRD and should mirror the real ficha de inscrição.

### 7.2 Lists and tables

Lists should always support quick scanning:

- most important column first
- semantic badge for type or status
- dates in pt-BR format
- empty state with short explanation
- row actions aligned consistently on the right when present

### 7.3 Status communication

The status model must use the product language exactly as defined, especially for public sales:

- Proposta
- Empenhado
- Curso Realizado
- NF Emitida
- Liquidado
- Pago

Do not rename statuses in the UI to “friendlier” synonyms.

### 7.4 Feedback and state

Every page should intentionally handle:

- empty state
- loading state
- success state
- validation error
- system error

These states must be explicit, not incidental.

## 8. Screen guidance by module

### 8.1 Login

Goal: focused authentication only.

- centered card
- minimal distractions
- clear restricted-access message
- strong form clarity over decoration

### 8.2 Catalogo

Goal: maintain a clean and searchable source of offers.

- creation form first
- list second
- filters visible above the list
- type and active/inactive states represented by badges or labels

### 8.3 Turmas

Goal: register concrete deliveries tied to offers.

- preserve the same page rhythm as `catalogo`
- dates must be easy to read and validate
- modality should always be visible as a quick scan cue
- local is supporting metadata, not the primary field

### 8.4 Cronograma

Goal: show the annual execution plan derived from data, not a separate module.

- filters first
- results grouped by month
- simple list/calendar hybrid is preferred over a heavy calendar library
- each item should prioritize offer name, dates, modality, and local

### 8.5 Vendas

Goal: guided data entry that mirrors the business process.

When Epic 2 starts, the sales UI should be treated as the most important operational flow in the product.

Design direction:

- one guided flow with strong sectioning
- visible status progression
- participant management without visual clutter
- document attachments in the context of the sale, not in a detached document center

### 8.6 Despesas

Goal: preserve the distinction between direct costs, overhead, and proportional costs.

Design direction:

- category is always explicit
- direct cost linked to turma should be easy to identify
- overhead should not visually look “attached” to a turma when it is not

### 8.7 Painel

Goal: support strategic reading, not just show raw numbers.

When Epic 4 starts, the dashboard should emphasize:

- receita consolidada
- lucro por curso
- lucro por canal
- previsão de faturamento

Visual priority should favor:

- summary KPIs first
- filters second
- comparisons and rankings next
- supporting detail tables after that

“Profitability” must visually outrank vanity metrics.

## 9. Accessibility and content rules

The frontend must meet the PRD accessibility baseline:

- visible focus states
- adequate contrast
- labels bound to controls
- keyboard-operable forms and filters
- errors described in text, not color only
- badges/statuses with text meaning, not color only

Content should stay plain, direct, and in pt-BR. Prefer operational terms the RH Cursos team already uses.

## 10. Implementation guidance for frontend

To keep design and code aligned:

- keep using Tailwind utility composition consistent with the current app
- favor reusable UI primitives over page-local ad hoc classes
- keep page spacing and heading rhythm consistent across modules
- avoid introducing heavy UI libraries unless the story explicitly justifies them
- when a new pattern appears twice, promote it to a reusable component

The next good step after Epic 1 is to extract shared frontend primitives for:

- page header
- form field wrapper
- status/type badge
- feedback alert
- section card

## 11. Definition of done for frontend design decisions

Before shipping a new screen, verify:

- the screen traces back to an approved PRD/story requirement
- the page follows the existing shell and section rhythm
- the main action is obvious in under 5 seconds
- empty/loading/error/success states are intentional
- labels and statuses match domain language exactly
- the UI works on desktop and does not break on mobile
- no visual solution was added that creates scope not present in the product artifacts

## 12. Current reference files

Use these files as the current frontend baseline:

- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/globals.css`
- `apps/web/src/app/(app)/layout.tsx`
- `apps/web/src/app/(auth)/login/page.tsx`
- `apps/web/src/app/(app)/catalogo/page.tsx`
- `apps/web/src/app/(app)/catalogo/turmas/page.tsx`
- `apps/web/src/app/(app)/cronograma/page.tsx`
- `apps/web/src/app/(app)/vendas/page.tsx`
- `apps/web/src/app/(app)/despesas/page.tsx`
- `apps/web/src/app/(app)/painel/page.tsx`
- `apps/web/src/app/email/page.tsx`
- `apps/web/src/components/oferta/*`
- `apps/web/src/components/entrega/*`
- `apps/web/src/components/cronograma/*`

If a future frontend change conflicts with this guide, the PRD/stories win first, this guide is updated second, and implementation follows third.
