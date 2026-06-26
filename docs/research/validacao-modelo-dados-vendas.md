# Validação do Modelo de Dados de Vendas — RHub

> **Autor:** @analyst (Atlas) · **Data:** 2026-06-24
> **Objetivo:** Estressar o modelo de dados de vendas (esboçado no brainstorming a partir de UMA ficha real)
> contra os 3 tipos de venda da RH Cursos, antes de o @architect/@data-engineer congelar o schema (gate NFR4).
> **Fontes:** ficha real (turma aberta — Auditoria da Folha de Pagamento) + 2 fichas-exemplo sintéticas
> (`docs/research/fichas-exemplo/`).

## Os 3 tipos de venda lado a lado

| Dimensão | Turma Aberta (real) | In Company (exemplo) | Mentoria/Consultoria (exemplo) |
|----------|---------------------|----------------------|-------------------------------|
| **Quem compra** | Empresa/órgão (PJ) | Empresa/órgão (PJ) | **PJ ou Pessoa Física (PF)** |
| **Unidade de entrega** | Turma (edição c/ data pública) | Turma fechada (data negociada) | **Projeto/sessões (sem turma)** |
| **Modelo de preço** | Por vaga/participante | Por grupo fechado | Por projeto/pacote ou por hora |
| **Local** | Telepresencial / sala própria | Sede do contratante | Remoto |
| **Datas** | Calendário público anual | Negociadas | Recorrentes (semanal) |
| **Participantes** | N (de várias empresas) | N (de 1 contratante) | 1-3 (mentorados) |
| **Pagamento** | Empenho/Boleto/Cartão/Depósito | Empenho (geralmente) | Cartão parcelado/Boleto/Empenho |

## Ajustes que o modelo do brainstorming PRECISA absorver

O modelo esboçado (`CLIENTE → INSCRIÇÃO/VENDA → TURMA + CANAL + PAGAMENTO + Participantes`) está **certo no espírito**, mas precisa generalizar 3 pontos:

### 1. CLIENTE deve ser polimórfico: PJ **ou** PF
A ficha real só tinha PJ (CNPJ + IE). Mentoria pode ser PF (CPF). 
→ `Cliente` com `tipo_pessoa` (PJ/PF), `documento` (CNPJ ou CPF), campos fiscais (IE) opcionais quando PF.

### 2. "TURMA" é específica demais — generalizar para OFERTA + ENTREGA
"Turma" não modela mentoria (que não tem turma). Sugestão de generalização:
- **Produto/Oferta** (`tipo`: turma_aberta | in_company | mentoria | consultoria | material | assinatura)
- **Entrega/Execução** (a instância vendida): para curso = turma com datas; para mentoria = projeto com sessões. Campo `modelo_preco` (por_vaga | por_grupo | por_projeto | por_hora | recorrente).
→ Isto preserva o "Cronograma anual" (M2): basta filtrar entregas que são turmas com data.

### 3. PAGAMENTO precisa suportar parcelas/recorrência desde o schema
Mesmo que a feature de recorrência seja Fase 2, o schema não deve impedir N parcelas por venda.
→ `Pagamento` 1:N com a venda (parcelas), cada uma com vencimento/status próprios — em vez de um único campo de pagamento.

### 4. O ciclo do empenho é status da VENDA, transversal aos 3 tipos
Proposta → Empenhado → Realizado → NF Emitida → Liquidado → Pago aplica-se a qualquer tipo de venda pública. Venda privada usa um subconjunto (Proposta → Pago).
→ `status` na venda + tabela de transições; não acoplar ao tipo de oferta.

## Modelo de dados revisado (proposto para o @architect avaliar)

```
CLIENTE (tipo_pessoa PJ|PF, documento, dados fiscais opcionais, público|privado)
  └── VENDA / CONTRATO  ← registro central; tem status (ciclo empenho), canal, responsável
        ├── ITEM(NS) DE VENDA → OFERTA (tipo) + modelo_preco + valor
        │       └── ENTREGA (turma c/ datas  |  projeto c/ sessões)
        ├── PARTICIPANTE(S) (N; podem diferir do responsável/cliente)
        ├── PAGAMENTO(S) (1:N parcelas; forma, vencimento, status)
        ├── DOCUMENTOS ANEXOS (empenho, contrato, NF — M1-leve do MVP)
        └── CUSTOS DIRETOS (vínculo à entrega → alimenta margem de contribuição M3)
```

## Recomendações ao @architect / @data-engineer

1. **Adotar Cliente polimórfico (PJ/PF)** e Oferta com `tipo` + `modelo_preco` desde o início — barato agora, caro depois.
2. **Pagamento 1:N (parcelas)** mesmo que a UI de recorrência só venha na Fase 2.
3. **Status da venda desacoplado do tipo** — máquina de estados do empenho como tabela/enum.
4. **Validar contra fichas reais adicionais quando o fundador as tiver** — estes exemplos são sintéticos; confirmam a forma, não os valores/campos exatos de in company e mentoria.
5. **Manter "Cronograma" (M2) como consulta derivada** de entregas-do-tipo-turma, não como entidade nova.

## Limite desta validação

As fichas de in company e mentoria são **sintéticas** (o fundador não possui exemplos reais hoje). Elas validam a **estrutura/variabilidade** do modelo, não os campos exatos. Quando fichas reais existirem, revalidar antes de migrations de produção.
