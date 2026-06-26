// Shared types and utilities
// Generated from Supabase schema via: supabase gen types typescript > database.types.ts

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
          tipo: "turma_aberta" | "in_company" | "mentoria" | "consultoria" | "material" | "assinatura";
          modelo_preco: "por_vaga" | "por_grupo" | "por_projeto" | "por_hora" | "recorrente";
          descricao: string | null;
          ativo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["oferta"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Database["public"]["Tables"]["oferta"]["Row"], "id" | "created_at" | "updated_at">>;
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
        Insert: Omit<Database["public"]["Tables"]["entrega"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Database["public"]["Tables"]["entrega"]["Row"], "id" | "created_at" | "updated_at">>;
      };
      canal: {
        Row: {
          id: string;
          nome: string;
          ativo: boolean;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["canal"]["Row"], "id" | "created_at">;
        Update: Partial<Omit<Database["public"]["Tables"]["canal"]["Row"], "id" | "created_at">>;
      };
    };
    Functions: {};
    Enums: {};
  };
}

export type TipoOferta = Database["public"]["Tables"]["oferta"]["Row"]["tipo"];
export type ModeloPreco = Database["public"]["Tables"]["oferta"]["Row"]["modelo_preco"];
export type ModalidadeEntrega = Database["public"]["Tables"]["entrega"]["Row"]["modalidade"];
