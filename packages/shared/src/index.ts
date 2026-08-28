// Shared types and utilities
// Generated from Supabase schema via: supabase gen types typescript > database.types.ts

export * from "./api-error";

export type CommercialProposalStatus =
  | "generating"
  | "draft"
  | "released"
  | "failed";
export type DocumentTemplateStatus = "active" | "retired";

export interface ClienteEndereco {
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          created_at: string;
          papel: "gestor_interno";
        };
        Insert: {
          id: string;
          created_at?: string;
          papel?: "gestor_interno";
        };
        Update: {
          id?: string;
          created_at?: string;
          papel?: "gestor_interno";
        };
      };
      oferta: {
        Row: {
          id: string;
          nome: string;
          tipo:
            | "turma_aberta"
            | "in_company"
            | "mentoria"
            | "consultoria"
            | "material"
            | "assinatura";
          modelo_preco:
            | "por_vaga"
            | "por_grupo"
            | "por_projeto"
            | "por_hora"
            | "recorrente";
          descricao: string | null;
          curso_id: string | null;
          ativo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["oferta"]["Row"],
          "id" | "created_at" | "updated_at"
        >;
        Update: Partial<
          Omit<
            Database["public"]["Tables"]["oferta"]["Row"],
            "id" | "created_at" | "updated_at"
          >
        >;
      };
      entrega: {
        Row: {
          id: string;
          oferta_id: string;
          modalidade: "presencial" | "telepresencial" | "remoto" | "hibrido";
          data_inicio: string | null;
          data_fim: string | null;
          local: string | null;
          sessoes: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["entrega"]["Row"],
          "id" | "created_at" | "updated_at"
        >;
        Update: Partial<
          Omit<
            Database["public"]["Tables"]["entrega"]["Row"],
            "id" | "created_at" | "updated_at"
          >
        >;
      };
      canal: {
        Row: {
          id: string;
          nome: string;
          ativo: boolean;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["canal"]["Row"],
          "id" | "created_at"
        >;
        Update: Partial<
          Omit<
            Database["public"]["Tables"]["canal"]["Row"],
            "id" | "created_at"
          >
        >;
      };
      cliente: {
        Row: {
          id: string;
          tipo_pessoa: "PJ" | "PF";
          documento: string;
          razao_social_ou_nome: string;
          inscricao_estadual: string | null;
          natureza: "publico" | "privado";
          email: string | null;
          telefone: string | null;
          endereco: ClienteEndereco;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          tipo_pessoa: "PJ" | "PF";
          documento: string;
          razao_social_ou_nome: string;
          inscricao_estadual?: string | null;
          natureza: "publico" | "privado";
          email?: string | null;
          telefone?: string | null;
          endereco?: ClienteEndereco;
        };
        Update: {
          tipo_pessoa?: "PJ" | "PF";
          documento?: string;
          razao_social_ou_nome?: string;
          inscricao_estadual?: string | null;
          natureza?: "publico" | "privado";
          email?: string | null;
          telefone?: string | null;
          endereco?: ClienteEndereco;
        };
      };
      venda: {
        Row: {
          id: string;
          cliente_id: string;
          canal_id: string | null;
          responsavel_nome: string | null;
          responsavel_email: string | null;
          responsavel_cargo: string | null;
          status:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago";
          data_proposta: string;
          nota_fiscal: Record<string, unknown> | null;
          observacoes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          cliente_id: string;
          canal_id?: string | null;
          responsavel_nome?: string | null;
          responsavel_email?: string | null;
          responsavel_cargo?: string | null;
          status?:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago";
          data_proposta?: string;
          nota_fiscal?: Record<string, unknown> | null;
          observacoes?: string | null;
        };
        Update: {
          cliente_id?: string;
          canal_id?: string | null;
          responsavel_nome?: string | null;
          responsavel_email?: string | null;
          responsavel_cargo?: string | null;
          status?:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago";
          data_proposta?: string;
          nota_fiscal?: Record<string, unknown> | null;
          observacoes?: string | null;
        };
      };
      item_venda: {
        Row: {
          id: string;
          venda_id: string;
          oferta_id: string;
          entrega_id: string | null;
          valor: number;
          quantidade: number;
          created_at: string;
        };
        Insert: {
          venda_id: string;
          oferta_id: string;
          entrega_id?: string | null;
          valor: number;
          quantidade?: number;
        };
        Update: {
          venda_id?: string;
          oferta_id?: string;
          entrega_id?: string | null;
          valor?: number;
          quantidade?: number;
        };
      };
      participante: {
        Row: {
          id: string;
          venda_id: string;
          nome: string;
          email: string | null;
          cargo_setor: string | null;
          created_at: string;
        };
        Insert: {
          venda_id: string;
          nome: string;
          email?: string | null;
          cargo_setor?: string | null;
        };
        Update: {
          venda_id?: string;
          nome?: string;
          email?: string | null;
          cargo_setor?: string | null;
        };
      };
      pagamento: {
        Row: {
          id: string;
          venda_id: string;
          forma: "deposito" | "boleto" | "empenho" | "cartao";
          valor: number;
          vencimento: string | null;
          status: "pendente" | "liquidado" | "pago";
          parcela_num: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          venda_id: string;
          forma: "deposito" | "boleto" | "empenho" | "cartao";
          valor: number;
          vencimento?: string | null;
          status?: "pendente" | "liquidado" | "pago";
          parcela_num?: number;
        };
        Update: {
          venda_id?: string;
          forma?: "deposito" | "boleto" | "empenho" | "cartao";
          valor?: number;
          vencimento?: string | null;
          status?: "pendente" | "liquidado" | "pago";
          parcela_num?: number;
        };
      };
      custo_direto: {
        Row: {
          id: string;
          entrega_id: string;
          categoria:
            | "instrutor"
            | "transmissao"
            | "transporte"
            | "aluguel_espaco"
            | "coffee"
            | "material"
            | "estadia";
          descricao: string | null;
          valor: number;
          data: string;
          created_at: string;
        };
        Insert: {
          entrega_id: string;
          categoria:
            | "instrutor"
            | "transmissao"
            | "transporte"
            | "aluguel_espaco"
            | "coffee"
            | "material"
            | "estadia";
          descricao?: string | null;
          valor: number;
          data?: string;
        };
        Update: {
          entrega_id?: string;
          categoria?:
            | "instrutor"
            | "transmissao"
            | "transporte"
            | "aluguel_espaco"
            | "coffee"
            | "material"
            | "estadia";
          descricao?: string | null;
          valor?: number;
          data?: string;
        };
      };
      despesa_nao_direta: {
        Row: {
          id: string;
          tipo: "overhead_fixo" | "proporcional";
          categoria:
            | "equipe"
            | "aluguel"
            | "internet"
            | "energia"
            | "marketing"
            | "impostos"
            | "outro";
          descricao: string | null;
          valor: number;
          competencia: string;
          canal_id: string | null;
          created_at: string;
        };
        Insert: {
          tipo: "overhead_fixo" | "proporcional";
          categoria:
            | "equipe"
            | "aluguel"
            | "internet"
            | "energia"
            | "marketing"
            | "impostos"
            | "outro";
          descricao?: string | null;
          valor: number;
          competencia: string;
          canal_id?: string | null;
        };
        Update: {
          tipo?: "overhead_fixo" | "proporcional";
          categoria?:
            | "equipe"
            | "aluguel"
            | "internet"
            | "energia"
            | "marketing"
            | "impostos"
            | "outro";
          descricao?: string | null;
          valor?: number;
          competencia?: string;
          canal_id?: string | null;
        };
      };
      documento: {
        Row: {
          id: string;
          venda_id: string;
          tipo: "empenho" | "contrato" | "nf";
          storage_path: string;
          file_size: number | null;
          file_type: string | null;
          uploaded_at: string;
        };
        Insert: {
          venda_id: string;
          tipo: "empenho" | "contrato" | "nf";
          storage_path: string;
          file_size?: number | null;
          file_type?: string | null;
        };
        Update: {
          venda_id?: string;
          tipo?: "empenho" | "contrato" | "nf";
          storage_path?: string;
          file_size?: number | null;
          file_type?: string | null;
        };
      };
      transicao_status: {
        Row: {
          id: string;
          venda_id: string;
          de_status:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago"
            | null;
          para_status:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago";
          por_usuario: string | null;
          em: string;
        };
        Insert: {
          venda_id: string;
          de_status?:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago"
            | null;
          para_status:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago";
          por_usuario?: string | null;
        };
        Update: {
          venda_id?: string;
          de_status?:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago"
            | null;
          para_status?:
            | "Proposta"
            | "Empenhado"
            | "Realizado"
            | "NFEmitida"
            | "Liquidado"
            | "Pago";
          por_usuario?: string | null;
        };
      };
    };
    Functions: {};
    Enums: {
      tipo_pessoa: "PJ" | "PF";
      natureza_cliente: "publico" | "privado";
      forma_pagamento: "deposito" | "boleto" | "empenho" | "cartao";
      status_pagamento: "pendente" | "liquidado" | "pago";
      tipo_documento: "empenho" | "contrato" | "nf";
      status_venda:
        | "Proposta"
        | "Empenhado"
        | "Realizado"
        | "NFEmitida"
        | "Liquidado"
        | "Pago";
    };
  };
}

export type TipoOferta = Database["public"]["Tables"]["oferta"]["Row"]["tipo"];
export type ModeloPreco =
  Database["public"]["Tables"]["oferta"]["Row"]["modelo_preco"];
export type ModalidadeEntrega =
  Database["public"]["Tables"]["entrega"]["Row"]["modalidade"];
export type Oferta = Database["public"]["Tables"]["oferta"]["Row"];

export type CursoMaterialType =
  | "apostila"
  | "slides"
  | "exercicios"
  | "gabarito"
  | "plano_de_aula"
  | "material_de_apoio"
  | "outro";

export interface Curso {
  id: string;
  codigo: string | null;
  nome: string;
  objetivo: string | null;
  publico_alvo: string | null;
  pre_requisitos: string | null;
  carga_horaria: number | null;
  ementa: string | null;
  resultados_esperados: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CursoModulo {
  id: string;
  curso_id: string;
  ordem: number;
  titulo: string;
  descricao: string | null;
  carga_horaria: number | null;
  created_at: string;
  updated_at: string;
}

export interface CursoMaterial {
  id: string;
  curso_id: string;
  logical_key: string;
  tipo_slug: CursoMaterialType;
  titulo: string;
  nome_original: string;
  storage_path: string;
  mime_type: string;
  tamanho_bytes: number;
  sha256: string;
  origem: "upload" | "gerado";
  versao: number;
  vigente: boolean;
  created_by: string | null;
  created_at: string;
  archived_at: string | null;
}
export type Canal = Database["public"]["Tables"]["canal"]["Row"];
export type Entrega = Database["public"]["Tables"]["entrega"]["Row"];
export type StatusVenda = Database["public"]["Enums"]["status_venda"];
export type TipoPessoa =
  Database["public"]["Tables"]["cliente"]["Row"]["tipo_pessoa"];
export type NaturezaCliente =
  Database["public"]["Tables"]["cliente"]["Row"]["natureza"];
export type Cliente = Database["public"]["Tables"]["cliente"]["Row"];
export type ClienteInsert = Database["public"]["Tables"]["cliente"]["Insert"];
export type ClienteUpdate = Database["public"]["Tables"]["cliente"]["Update"];
export type Venda = Database["public"]["Tables"]["venda"]["Row"];
export type VendaInsert = Database["public"]["Tables"]["venda"]["Insert"];
export type VendaUpdate = Database["public"]["Tables"]["venda"]["Update"];
export type ItemVenda = Database["public"]["Tables"]["item_venda"]["Row"];
export type Participante = Database["public"]["Tables"]["participante"]["Row"];
export type Pagamento = Database["public"]["Tables"]["pagamento"]["Row"];
export type PagamentoInsert =
  Database["public"]["Tables"]["pagamento"]["Insert"];
export type PagamentoUpdate =
  Database["public"]["Tables"]["pagamento"]["Update"];
export type CustoDireto = Database["public"]["Tables"]["custo_direto"]["Row"];
export type CustoDiretoInsert =
  Database["public"]["Tables"]["custo_direto"]["Insert"];
export type CustoDiretoUpdate =
  Database["public"]["Tables"]["custo_direto"]["Update"];
export type DespesaNaoDireta =
  Database["public"]["Tables"]["despesa_nao_direta"]["Row"];
export type DespesaNaoDiretaInsert =
  Database["public"]["Tables"]["despesa_nao_direta"]["Insert"];
export type DespesaNaoDiretaUpdate =
  Database["public"]["Tables"]["despesa_nao_direta"]["Update"];
export type Documento = Database["public"]["Tables"]["documento"]["Row"];
export type DocumentoInsert =
  Database["public"]["Tables"]["documento"]["Insert"];
export type DocumentoUpdate =
  Database["public"]["Tables"]["documento"]["Update"];
export type TransicaoStatus =
  Database["public"]["Tables"]["transicao_status"]["Row"];
