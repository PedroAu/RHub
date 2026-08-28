"use server";

import { revalidatePath } from "next/cache";
import { criarOferta, editarOferta, inativarOferta } from "@rhub/catalogo";
import type { CriarOfertaInput, EditarOfertaInput } from "@rhub/catalogo";
import {
  anexarMaterialCurso,
  arquivarMaterialCurso,
  criarCurso,
  criarModuloCurso,
  criarUrlDownloadMaterialCurso,
  editarCurso,
  editarModuloCurso,
  removerCurso,
  removerModuloCurso,
  vincularOfertaCurso,
} from "@rhub/catalogo";

export async function criarOfertaAction(
  input: Omit<CriarOfertaInput, "ativo">,
) {
  await criarOferta({ ...input, ativo: true });
  revalidatePath("/catalogo");
}

export async function editarOfertaAction(
  ofertaId: string,
  input: EditarOfertaInput,
) {
  await editarOferta(ofertaId, input);
  revalidatePath("/catalogo");
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function inativarOfertaAction(ofertaId: string) {
  await inativarOferta(ofertaId);
  revalidatePath("/catalogo");
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function nullable(formData: FormData, key: string) {
  return text(formData, key) || null;
}

function numberOrNull(formData: FormData, key: string) {
  const value = text(formData, key);
  return value ? Number(value) : null;
}

export async function criarCursoAction(formData: FormData) {
  const ofertaId = text(formData, "oferta_id");
  const curso = await criarCurso({
    nome: text(formData, "nome"),
    codigo: nullable(formData, "codigo"),
    objetivo: nullable(formData, "objetivo"),
    publico_alvo: nullable(formData, "publico_alvo"),
    pre_requisitos: nullable(formData, "pre_requisitos"),
    carga_horaria: numberOrNull(formData, "carga_horaria"),
    ementa: nullable(formData, "ementa"),
    resultados_esperados: nullable(formData, "resultados_esperados"),
    observacoes: nullable(formData, "observacoes"),
  });
  try {
    await vincularOfertaCurso(ofertaId, curso.id);
  } catch (error) {
    try {
      await removerCurso(curso.id);
    } catch {
      throw new Error("curso_criado_sem_vinculo_e_limpeza_falhou");
    }
    throw error;
  }
  revalidatePath("/catalogo");
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
  return curso;
}

export async function editarCursoAction(
  cursoId: string,
  ofertaId: string,
  formData: FormData,
) {
  await editarCurso(cursoId, {
    nome: text(formData, "nome"),
    codigo: nullable(formData, "codigo"),
    objetivo: nullable(formData, "objetivo"),
    publico_alvo: nullable(formData, "publico_alvo"),
    pre_requisitos: nullable(formData, "pre_requisitos"),
    carga_horaria: numberOrNull(formData, "carga_horaria"),
    ementa: nullable(formData, "ementa"),
    resultados_esperados: nullable(formData, "resultados_esperados"),
    observacoes: nullable(formData, "observacoes"),
  });
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function criarModuloCursoAction(
  cursoId: string,
  ofertaId: string,
  formData: FormData,
) {
  await criarModuloCurso({
    curso_id: cursoId,
    ordem: Number(text(formData, "ordem")),
    titulo: text(formData, "titulo"),
    descricao: nullable(formData, "descricao"),
    carga_horaria: numberOrNull(formData, "carga_horaria"),
  });
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function editarModuloCursoAction(
  moduloId: string,
  ofertaId: string,
  formData: FormData,
) {
  await editarModuloCurso(moduloId, {
    ordem: Number(text(formData, "ordem")),
    titulo: text(formData, "titulo"),
    descricao: nullable(formData, "descricao"),
    carga_horaria: numberOrNull(formData, "carga_horaria"),
  });
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function removerModuloCursoAction(
  moduloId: string,
  ofertaId: string,
) {
  await removerModuloCurso(moduloId);
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function anexarMaterialCursoAction(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("Selecione um arquivo.");
  const cursoId = text(formData, "curso_id");
  const ofertaId = text(formData, "oferta_id");
  await anexarMaterialCurso(
    {
      curso_id: cursoId,
      tipo_slug: text(formData, "tipo_slug") as never,
      titulo: text(formData, "titulo"),
      origem: (text(formData, "origem") || "upload") as never,
    },
    file,
  );
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function criarUrlMaterialCursoAction(materialId: string) {
  return criarUrlDownloadMaterialCurso(materialId);
}

export async function arquivarMaterialCursoAction(
  materialId: string,
  ofertaId: string,
) {
  await arquivarMaterialCurso(materialId);
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function vincularOfertaCursoAction(
  cursoId: string,
  ofertaId: string,
  currentOfertaId: string,
) {
  await vincularOfertaCurso(ofertaId, cursoId);
  revalidatePath(`/catalogo/ofertas/${currentOfertaId}`);
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}
