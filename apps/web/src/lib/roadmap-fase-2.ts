export type RoadmapStatus = "concluido" | "fase_2" | "moonshot" | "backlog";

export type RoadmapItem = {
  id: string;
  title: string;
  status: RoadmapStatus;
  objetivo: string;
  descricao: string;
  desbloqueio: string;
  dependencias: string[];
  riscos: string[];
  referencia: string;
};

export const ROADMAP_FASE_2: RoadmapItem[] = [
  {
    id: "5.1",
    title: "ROI por canal",
    status: "fase_2",
    objetivo:
      "Otimizar investimento de marketing com base em retorno acumulado.",
    descricao:
      "Formula de ROI/ROAS e coorte mensal aprovadas; a feature aguarda historico consistente de atribuicao de canal e amostra real do MVP.",
    desbloqueio:
      "Priorizar somente depois que o MVP gerar historico confiavel de vendas por canal.",
    dependencias: [
      "2.2 Registro de venda com canal consistente",
      "4.3 Lucro por canal operacional",
    ],
    riscos: [
      "Amostra real ainda nao foi aprovada para liberar a implementacao",
      "Baixo volume inicial pode distorcer a leitura",
    ],
    referencia: "Story 5.1; FR4, FR19",
  },
  {
    id: "5.2",
    title: "Capacidade e contratacao",
    status: "concluido",
    objetivo:
      "Decidir onde contratar a partir de carga por area versus capacidade.",
    descricao:
      "Implementacao concluida com horas equivalentes para Comercial, Marketing, Operacional e Financeira, incluindo dominio, CLI, banco, UI observacional e testes.",
    desbloqueio:
      "Concluida e validada na Story 5.2; calibrar esforcos-padrao conforme surgirem horas reais.",
    dependencias: [
      "1.4 Cadastro de turmas",
      "2.2 Registro de venda com participantes",
    ],
    riscos: [
      "Esforcos-padrao precisam ser calibrados com horas reais",
      "Sinal de contratacao nao substitui decisao gerencial",
    ],
    referencia: "Story 5.2; BS:M6",
  },
  {
    id: "5.3",
    title: "Geracao automatica de documentos",
    status: "fase_2",
    objetivo: "Eliminar retrabalho gerando documentos a partir da venda.",
    descricao:
      "Proposta comercial automatica concluida na Story 5.3.1; recibo, contrato, certificado e atestado tecnico permanecem como incrementos independentes.",
    desbloqueio:
      "Escolher e aprovar explicitamente o proximo tipo de documento e seus campos, sem substituir o fluxo atual de anexos.",
    dependencias: [
      "2.2 Registro de venda completo",
      "2.6 Anexos privados de documentos",
    ],
    riscos: [
      "Templates restantes ainda nao possuem decisao nem story propria",
      "Precisa preservar auditabilidade dos anexos manuais",
    ],
    referencia: "Story 5.3; FR9, NFR6",
  },
  {
    id: "5.4",
    title: "Logistica e entrega",
    status: "fase_2",
    objetivo:
      "Gerir a operacao por turma com sala, transmissao, material e presenca.",
    descricao:
      "Visao operacional futura vinculada a turma e participantes, separada do painel estrategico.",
    desbloqueio:
      "Definir claramente quais tarefas operacionais entram neste modulo e quais ficam fora.",
    dependencias: [
      "1.4 Cadastro de turmas",
      "2.2 Participantes vinculados a venda",
    ],
    riscos: [
      "Escopo pode crescer para um modulo generico de eventos",
      "Risco de misturar com documentos e certificados",
    ],
    referencia: "Story 5.4; BS:Future-Innovations-5",
  },
  {
    id: "5.5",
    title: "Emissao de NFS-e",
    status: "moonshot",
    objetivo: "Eliminar a emissao manual no portal ISS Fazenda DF.",
    descricao:
      "Spike tecnico concluido com NO-GO para implementacao imediata e GO condicionado a homologacao, certificado e validacao fiscal.",
    desbloqueio:
      "Obter homologacao, certificado e aprovacao fiscal antes de redigir a story de emissao.",
    dependencias: [
      "2.5 Registro de nota fiscal na venda",
      "Definicao tecnica de integracao ou automacao viavel",
    ],
    riscos: [
      "Portal pode nao oferecer API utilizavel",
      "Automacao de interface pode ser fragil e cara de manter",
    ],
    referencia: "Story 5.5; FR8, BS:Moonshot-2",
  },
  {
    id: "5.6",
    title: "Produtos novos: materiais e assinaturas",
    status: "backlog",
    objetivo: "Expandir o negocio alem de turmas e mentorias.",
    descricao:
      "Backlog indefinido enquanto recorrencia, entrega de material e modelo comercial permanecerem abertos.",
    desbloqueio:
      "Somente avancar apos definicao explicita de recorrencia e regras de entrega.",
    dependencias: ["1.3 Cadastro de cursos e tipos de oferta"],
    riscos: [
      "Nao ha regra de recorrencia aprovada",
      "Pode virar gaveta de requisitos genericos fora do PRD",
    ],
    referencia: "Story 5.6; BS:Future-Innovations-3",
  },
];

export const ROADMAP_STATUS_LABELS: Record<
  RoadmapStatus,
  { label: string; className: string }
> = {
  concluido: {
    label: "Concluido",
    className: "bg-emerald-100 text-emerald-800",
  },
  fase_2: {
    label: "Fase 2",
    className: "bg-amber-100 text-amber-800",
  },
  moonshot: {
    label: "Moonshot",
    className: "bg-cyan-100 text-cyan-800",
  },
  backlog: {
    label: "Backlog indefinido",
    className: "bg-slate-200 text-slate-800",
  },
};
