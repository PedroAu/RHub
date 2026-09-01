"use client";

import { useState } from "react";
import type { Curso, CursoMaterial, CursoModulo, Oferta } from "@rhub/catalogo";
import {
  anexarMaterialCursoAction,
  arquivarMaterialCursoAction,
  criarCursoAction,
  criarModuloCursoAction,
  criarUrlMaterialCursoAction,
  editarCursoAction,
  editarModuloCursoAction,
  removerModuloCursoAction,
  vincularOfertaCursoAction,
} from "@/app/(app)/catalogo/actions";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  SectionHeader,
  StatusBadge,
  Surface,
} from "@/components/ui/layout";

const MATERIAL_TYPES = [
  ["apostila", "Apostila"],
  ["slides", "Slides"],
  ["exercicios", "Exercícios"],
  ["gabarito", "Gabarito"],
  ["plano_de_aula", "Plano de aula"],
  ["material_de_apoio", "Material de apoio"],
  ["outro", "Outro"],
] as const;

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        className="rhub-control mt-1 w-full"
      />
    </label>
  );
}

function TextArea({
  label,
  name,
  defaultValue,
  rows = 3,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  rows?: number;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <textarea
        name={name}
        defaultValue={defaultValue ?? ""}
        rows={rows}
        className="rhub-control mt-1 w-full"
      />
    </label>
  );
}

export function FormularioCurso({
  curso,
  ofertaId,
}: {
  curso?: Curso;
  ofertaId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const data = new FormData(event.currentTarget);
      if (curso) {
        await editarCursoAction(curso.id, ofertaId, data);
      } else {
        data.set("oferta_id", ofertaId);
        await criarCursoAction(data);
        window.location.assign(`/catalogo/ofertas/${ofertaId}`);
        return;
      }
      setNotice(
        curso ? "Curso atualizado." : "Curso criado e vinculado à oferta.",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar o curso.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Nome do curso *"
          name="nome"
          defaultValue={curso?.nome}
          required
        />
        <Field label="Código" name="codigo" defaultValue={curso?.codigo} />
        <Field
          label="Carga horária"
          name="carga_horaria"
          type="number"
          defaultValue={curso?.carga_horaria}
        />
        <TextArea
          label="Público-alvo"
          name="publico_alvo"
          defaultValue={curso?.publico_alvo}
        />
      </div>
      <TextArea
        label="Objetivo"
        name="objetivo"
        defaultValue={curso?.objetivo}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextArea
          label="Pré-requisitos"
          name="pre_requisitos"
          defaultValue={curso?.pre_requisitos}
        />
        <TextArea
          label="Resultados esperados"
          name="resultados_esperados"
          defaultValue={curso?.resultados_esperados}
        />
      </div>
      <TextArea
        label="Ementa"
        name="ementa"
        defaultValue={curso?.ementa}
        rows={5}
      />
      <TextArea
        label="Observações"
        name="observacoes"
        defaultValue={curso?.observacoes}
      />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-success">
          {notice}
        </p>
      ) : null}
      <Button type="submit" disabled={busy}>
        {busy ? "Salvando..." : curso ? "Salvar curso" : "Criar curso"}
      </Button>
    </form>
  );
}

export function CursoWorkspace({
  curso,
  ofertaId,
  modulos,
  materiais,
  ofertas,
}: {
  curso: Curso;
  ofertaId: string;
  modulos: CursoModulo[];
  materiais: CursoMaterial[];
  ofertas: Oferta[];
}) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const linkedOffers = ofertas.filter((oferta) => oferta.curso_id === curso.id);
  const availableOffers = ofertas.filter((oferta) => !oferta.curso_id);

  async function submitModule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await criarModuloCursoAction(
        curso.id,
        ofertaId,
        new FormData(event.currentTarget),
      );
      event.currentTarget.reset();
      setNotice("Módulo adicionado.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar o módulo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await anexarMaterialCursoAction(new FormData(event.currentTarget));
      event.currentTarget.reset();
      setNotice("Material enviado como nova versão.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível enviar o material.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function download(materialId: string) {
    try {
      const url = await criarUrlMaterialCursoAction(materialId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível gerar o download.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <Surface>
        <SectionHeader
          title="Ofertas relacionadas"
          description="O mesmo curso pode atender diferentes formatos comerciais."
        />
        <div className="space-y-3 p-5 sm:p-6">
          {linkedOffers.length ? (
            <ul className="space-y-2">
              {linkedOffers.map((oferta) => (
                <li
                  key={oferta.id}
                  className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-sm"
                >
                  <span>{oferta.nome}</span>
                  <StatusBadge>
                    {oferta.ativo ? "Ativa" : "Inativa"}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nenhuma oferta relacionada" />
          )}
          {availableOffers.length ? (
            <form
              action={async (data) => {
                const selectedOfferId = data.get("oferta_id");
                if (typeof selectedOfferId === "string" && selectedOfferId) {
                  await vincularOfertaCursoAction(
                    curso.id,
                    selectedOfferId,
                    ofertaId,
                  );
                }
              }}
              className="flex flex-wrap gap-2"
            >
              <select name="oferta_id" className="rhub-control" defaultValue="">
                <option value="" disabled>
                  Selecionar oferta para vincular
                </option>
                {availableOffers.map((oferta) => (
                  <option key={oferta.id} value={oferta.id}>
                    {oferta.nome}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="outline">
                Vincular oferta
              </Button>
            </form>
          ) : null}
        </div>
      </Surface>

      <Surface>
        <SectionHeader
          title="Dados do curso"
          description="Informações pedagógicas reutilizadas pelas ofertas relacionadas."
        />
        <div className="p-5 sm:p-6">
          <FormularioCurso curso={curso} ofertaId={ofertaId} />
        </div>
      </Surface>

      <Surface>
        <SectionHeader
          title="Módulos"
          description="Organize a estrutura do curso em ordem determinística."
        />
        <div className="space-y-4 p-5 sm:p-6">
          {modulos.length ? (
            modulos.map((modulo) => (
              <div
                key={modulo.id}
                className="rounded-lg border border-slate-200 p-4"
              >
                <form
                  action={async (data) => {
                    await editarModuloCursoAction(modulo.id, ofertaId, data);
                  }}
                  className="grid gap-3 md:grid-cols-[80px_1fr_120px_auto]"
                >
                  <Field
                    label="Ordem"
                    name="ordem"
                    type="number"
                    defaultValue={modulo.ordem}
                    required
                  />
                  <Field
                    label="Título"
                    name="titulo"
                    defaultValue={modulo.titulo}
                    required
                  />
                  <Field
                    label="Horas"
                    name="carga_horaria"
                    type="number"
                    defaultValue={modulo.carga_horaria}
                  />
                  <Button type="submit" variant="outline" className="self-end">
                    Salvar
                  </Button>
                  <TextArea
                    label="Descrição"
                    name="descricao"
                    defaultValue={modulo.descricao}
                  />
                </form>
                <form
                  action={async () => {
                    await removerModuloCursoAction(modulo.id, ofertaId);
                  }}
                  className="mt-2"
                >
                  <Button type="submit" variant="danger" size="sm">
                    Remover módulo
                  </Button>
                </form>
              </div>
            ))
          ) : (
            <EmptyState
              title="Nenhum módulo cadastrado"
              description="Adicione a estrutura pedagógica abaixo."
            />
          )}
          <form
            onSubmit={submitModule}
            className="grid gap-3 rounded-lg bg-slate-50 p-4 md:grid-cols-[80px_1fr_120px_auto]"
          >
            <input type="hidden" name="curso_id" value={curso.id} />
            <Field
              label="Ordem"
              name="ordem"
              type="number"
              defaultValue={modulos.length + 1}
              required
            />
            <Field label="Novo módulo" name="titulo" required />
            <Field label="Horas" name="carga_horaria" type="number" />
            <Button type="submit" disabled={busy} className="self-end">
              Adicionar
            </Button>
            <TextArea label="Descrição" name="descricao" />
          </form>
        </div>
      </Surface>

      <Surface>
        <SectionHeader
          title="Materiais do curso"
          description="Arquivos privados com histórico de versões."
        />
        <div className="space-y-4 p-5 sm:p-6">
          <form
            onSubmit={submitMaterial}
            className="grid gap-3 rounded-lg bg-slate-50 p-4 md:grid-cols-[1fr_1fr_1fr_auto]"
          >
            <input type="hidden" name="curso_id" value={curso.id} />
            <input type="hidden" name="oferta_id" value={ofertaId} />
            <Field label="Título" name="titulo" required />
            <label className="block text-sm font-medium text-slate-700">
              Tipo
              <select
                name="tipo_slug"
                className="rhub-control mt-1 w-full"
                defaultValue="apostila"
              >
                {MATERIAL_TYPES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Arquivo
              <input
                name="file"
                type="file"
                required
                className="rhub-control mt-1 w-full"
              />
            </label>
            <Button type="submit" disabled={busy} className="self-end">
              Enviar
            </Button>
          </form>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-sm text-success">
              {notice}
            </p>
          ) : null}
          {materiais.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="px-2 py-3">Material</th>
                    <th className="px-2 py-3">Versão</th>
                    <th className="px-2 py-3">Status</th>
                    <th className="px-2 py-3">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {materiais.map((material) => (
                    <tr key={material.id} className="border-b border-slate-100">
                      <td className="px-2 py-3">
                        {material.titulo}
                        <span className="block text-xs text-slate-500">
                          {material.nome_original}
                        </span>
                      </td>
                      <td className="px-2 py-3">v{material.versao}</td>
                      <td className="px-2 py-3">
                        <StatusBadge
                          tone={material.vigente ? "success" : "neutral"}
                        >
                          {material.vigente ? "Vigente" : "Arquivado"}
                        </StatusBadge>
                      </td>
                      <td className="space-x-2 px-2 py-3">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => download(material.id)}
                        >
                          Download
                        </Button>
                        {material.vigente ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              arquivarMaterialCursoAction(material.id, ofertaId)
                            }
                          >
                            Arquivar
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Nenhum material cadastrado"
              description="Envie a primeira apostila, apresentação ou exercício."
            />
          )}
        </div>
      </Surface>
    </div>
  );
}
