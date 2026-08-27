"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ExplorerProjeto, ExplorerRecurso } from "@/types/api-explorer";
import ApiExplorer from "./ApiExplorer";
import Link from "next/link";

interface ApiExplorerWorkbenchProps {
  projetos: ExplorerProjeto[];
  initialProjetoId?: string;
  initialEndpointId?: string;
}

export default function ApiExplorerWorkbench({
  projetos,
  initialProjetoId,
  initialEndpointId,
}: ApiExplorerWorkbenchProps) {
  // 1. Determina o projeto inicial selecionado
  const defaultProjectId = useMemo(() => {
    if (initialProjetoId && projetos.some((p) => p.id === initialProjetoId)) {
      return initialProjetoId;
    }
    if (initialEndpointId) {
      const projWithEndpoint = projetos.find((p) =>
        p.recursos.some((r) => r.id === initialEndpointId)
      );
      if (projWithEndpoint) return projWithEndpoint.id;
    }
    // Primeiro projeto que possua recursos ou o primeiro da lista
    const firstWithRecs = projetos.find((p) => p.recursos.length > 0);
    return firstWithRecs ? firstWithRecs.id : projetos[0]?.id || "";
  }, [projetos, initialProjetoId, initialEndpointId]);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(defaultProjectId);

  // Projeto atualmente selecionado
  const selectedProjeto = useMemo(() => {
    return projetos.find((p) => p.id === selectedProjectId) || null;
  }, [projetos, selectedProjectId]);

  // 2. Determina o recurso inicial selecionado
  const defaultEndpointId = useMemo(() => {
    if (!selectedProjeto || selectedProjeto.recursos.length === 0) return "";
    if (
      initialEndpointId &&
      selectedProjeto.recursos.some((r) => r.id === initialEndpointId)
    ) {
      return initialEndpointId;
    }
    return selectedProjeto.recursos[0].id;
  }, [selectedProjeto, initialEndpointId]);

  const [selectedEndpointId, setSelectedEndpointId] = useState<string>(defaultEndpointId);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");

  // Quando o projeto selecionado mudar, atualiza o recurso selecionado para o primeiro da nova API
  const handleSelectProject = (newProjectId: string) => {
    setSelectedProjectId(newProjectId);
    setSearchQuery("");
    setMethodFilter("ALL");

    const newProj = projetos.find((p) => p.id === newProjectId);
    if (newProj && newProj.recursos.length > 0) {
      setSelectedEndpointId(newProj.recursos[0].id);
    } else {
      setSelectedEndpointId("");
    }
  };

  // Recurso atualmente ativo
  const selectedRecurso = useMemo(() => {
    if (!selectedProjeto) return null;
    return selectedProjeto.recursos.find((r) => r.id === selectedEndpointId) || null;
  }, [selectedProjeto, selectedEndpointId]);

  // Filtra os recursos da API selecionada
  const filteredRecursos = useMemo(() => {
    if (!selectedProjeto) return [];
    return selectedProjeto.recursos.filter((rec) => {
      const matchesMethod =
        methodFilter === "ALL" || rec.metodo.toUpperCase() === methodFilter;
      const query = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !query ||
        rec.path.toLowerCase().includes(query) ||
        (rec.descricao && rec.descricao.toLowerCase().includes(query)) ||
        (rec.procedure_transacao &&
          rec.procedure_transacao.toLowerCase().includes(query)) ||
        (rec.tag && rec.tag.toLowerCase().includes(query));

      return matchesMethod && matchesQuery;
    });
  }, [selectedProjeto, searchQuery, methodFilter]);

  // Contadores por método para os filtros na API ativa
  const methodCounts = useMemo(() => {
    if (!selectedProjeto) return {};
    const counts: Record<string, number> = { ALL: selectedProjeto.recursos.length };
    selectedProjeto.recursos.forEach((r) => {
      const m = r.metodo.toUpperCase();
      counts[m] = (counts[m] || 0) + 1;
    });
    return counts;
  }, [selectedProjeto]);

  // Cores dos badges de método
  const getMethodBadgeColor = (metodo: string, isSelected: boolean = false) => {
    switch (metodo.toUpperCase()) {
      case "GET":
        return isSelected
          ? "bg-[#1a73e8] text-white border-[#1a73e8]"
          : "bg-[#e8f0fe] text-[#1a73e8] border-[#d2e3fc]";
      case "POST":
        return isSelected
          ? "bg-[#1e8e3e] text-white border-[#1e8e3e]"
          : "bg-[#e6f4ea] text-[#1e8e3e] border-[#ceead6]";
      case "PUT":
        return isSelected
          ? "bg-[#b06000] text-white border-[#b06000]"
          : "bg-[#fef7e0] text-[#b06000] border-[#fce8b2]";
      case "DELETE":
        return isSelected
          ? "bg-[#d93025] text-white border-[#d93025]"
          : "bg-[#fde8e8] text-[#d93025] border-[#fad2cf]";
      case "PATCH":
        return isSelected
          ? "bg-[#9334e6] text-white border-[#9334e6]"
          : "bg-[#f3e8fd] text-[#9334e6] border-[#e9d5ff]";
      default:
        return "bg-[#f1f3f4] text-[#5f6368] border-[#e0e0e0]";
    }
  };

  return (
    <div className="space-y-6">
      {/* ─── PAINEL SUPERIOR: SELETOR DE API & INFORMAÇÕES DO PROJETO ─── */}
      <div className="bg-white border border-[#e0e0e0] p-6 rounded-[28px] shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        {/* Seletor Dropdown da API */}
        <div className="flex-1 w-full max-w-xl space-y-2">
          <label className="text-xs font-bold text-[#5f6368] uppercase tracking-wider flex items-center gap-2">
            <span>Selecione a API cadastrada:</span>
            <span className="text-[10px] bg-[#e8f0fe] text-[#1a73e8] px-2 py-0.5 rounded-full font-bold">
              {projetos.length} APIs no total
            </span>
          </label>

          <div className="relative">
            <select
              value={selectedProjectId}
              onChange={(e) => handleSelectProject(e.target.value)}
              className="w-full bg-[#f8f9fa] border-2 border-[#e0e0e0] hover:border-[#1a73e8] focus:border-[#1a73e8] focus:bg-white rounded-2xl px-4 py-3.5 text-sm font-semibold text-[#1f1f1f] focus:outline-none transition-all cursor-pointer shadow-inner appearance-none pr-10"
            >
              {projetos.map((proj) => (
                <option key={proj.id} value={proj.id}>
                  {proj.nome_projeto} ({proj.recursos.length} recurso
                  {proj.recursos.length === 1 ? "" : "s"})
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[#5f6368]">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* Metadados da API Selecionada */}
        {selectedProjeto && (
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {selectedProjeto.server && (
              <span className="bg-[#e8f0fe] text-[#1a73e8] text-xs font-bold px-3 py-1.5 rounded-full uppercase border border-[#d2e3fc]">
                {selectedProjeto.server}
              </span>
            )}
            <span className="bg-[#f8f9fa] border border-[#e0e0e0] text-[#444746] text-xs font-mono px-3.5 py-1.5 rounded-full flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#34a853]"></span>
              {selectedProjeto.url_base || "URL Base não informada"}
            </span>
            <Link
              href={`/dashboard/projetos/${selectedProjeto.id}`}
              className="text-xs font-bold text-[#1a73e8] hover:underline px-3 py-1.5 rounded-full hover:bg-[#e8f0fe] transition"
            >
              Gerenciar Projeto &rarr;
            </Link>
          </div>
        )}
      </div>

      {/* ─── CORPO PRINCIPAL: LISTA DE RECURSOS DA API + API EXPLORER ─── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* COLUNA LATERAL: RECURSOS DA API SELECIONADA */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white border border-[#e0e0e0] rounded-[28px] p-5 shadow-sm space-y-4">
            {/* Título e Contagem */}
            <div className="flex items-center justify-between border-b border-[#f1f3f4] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center text-xs font-bold">
                  ⚡
                </span>
                <h3 className="text-sm font-bold text-[#1f1f1f]">
                  Recursos ({selectedProjeto?.recursos.length || 0})
                </h3>
              </div>
              <span className="text-[11px] text-[#5f6368] font-medium truncate max-w-[140px]">
                {selectedProjeto?.nome_projeto}
              </span>
            </div>

            {/* Campo de Busca nos Recursos */}
            <div className="relative">
              <svg
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f6368]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Filtrar por path ou tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#f1f3f4] border-none rounded-xl text-xs font-medium text-[#1f1f1f] focus:ring-2 focus:ring-[#1a73e8] focus:bg-white outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#5f6368] hover:text-[#1f1f1f]"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Pílulas de Filtro por Método HTTP */}
            <div className="flex flex-wrap gap-1.5 pb-2">
              {["ALL", "GET", "POST", "PUT", "DELETE", "PATCH"].map((m) => {
                const count = methodCounts[m] || 0;
                if (m !== "ALL" && count === 0) return null;
                const isSelected = methodFilter === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethodFilter(m)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all border ${
                      isSelected
                        ? "bg-[#1a73e8] text-white border-[#1a73e8] shadow-sm"
                        : "bg-[#f8f9fa] text-[#5f6368] border-[#e0e0e0] hover:bg-white"
                    }`}
                  >
                    {m === "ALL" ? "TODOS" : m} ({count})
                  </button>
                );
              })}
            </div>

            {/* Listagem dos Recursos */}
            <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
              {filteredRecursos.length === 0 ? (
                <div className="text-center py-10 px-4 bg-[#f8f9fa] rounded-2xl border border-dashed border-[#e0e0e0]">
                  <p className="text-xs text-[#5f6368] font-medium">
                    {selectedProjeto?.recursos.length === 0
                      ? "Esta API ainda não possui recursos cadastrados."
                      : "Nenhum recurso encontrado com os filtros atuais."}
                  </p>
                  {selectedProjeto?.recursos.length === 0 && (
                    <Link
                      href={`/dashboard/projetos/${selectedProjeto.id}`}
                      className="inline-block mt-3 text-xs font-bold text-[#1a73e8] hover:underline"
                    >
                      + Cadastrar Recurso
                    </Link>
                  )}
                </div>
              ) : (
                filteredRecursos.map((rec) => {
                  const isSelected = selectedEndpointId === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedEndpointId(rec.id)}
                      className={`w-full text-left p-3.5 rounded-2xl transition-all border flex flex-col gap-2 group ${
                        isSelected
                          ? "bg-[#e8f0fe] border-[#1a73e8] shadow-sm ring-1 ring-[#1a73e8]"
                          : "bg-[#f8f9fa] border-transparent hover:border-[#e0e0e0] hover:bg-white"
                      }`}
                    >
                      {/* Método + Path */}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`text-[9px] uppercase font-extrabold px-2 py-0.5 rounded-md border ${getMethodBadgeColor(
                            rec.metodo,
                            isSelected
                          )}`}
                        >
                          {rec.metodo}
                        </span>
                        <span
                          className={`text-xs font-mono font-semibold truncate ${
                            isSelected ? "text-[#1a73e8]" : "text-[#1f1f1f] group-hover:text-[#1a73e8]"
                          }`}
                        >
                          {rec.path}
                        </span>
                      </div>

                      {/* Descrição / Tags / Procedure */}
                      {(rec.descricao || rec.procedure_transacao || rec.tag) && (
                        <div className="text-[10px] text-[#5f6368] truncate pl-1">
                          {rec.descricao || rec.procedure_transacao || rec.tag}
                        </div>
                      )}

                      {/* Badges de Deploy */}
                      <div className="flex items-center gap-1.5 text-[9px] font-bold pl-1">
                        <span
                          className={`px-1.5 py-0.2 rounded ${
                            rec.publicado_dev
                              ? "bg-[#e8f0fe] text-[#1a73e8]"
                              : "text-gray-300"
                          }`}
                        >
                          DEV
                        </span>
                        <span>•</span>
                        <span
                          className={`px-1.5 py-0.2 rounded ${
                            rec.publicado_hml
                              ? "bg-[#fef7e0] text-[#b06000]"
                              : "text-gray-300"
                          }`}
                        >
                          HML
                        </span>
                        <span>•</span>
                        <span
                          className={`px-1.5 py-0.2 rounded ${
                            rec.publicado_prd
                              ? "bg-[#e6f4ea] text-[#1e8e3e]"
                              : "text-gray-300"
                          }`}
                        >
                          PRD
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* COLUNA PRINCIPAL: API EXPLORER DO RECURSO SELECIONADO */}
        <div className="xl:col-span-8">
          {selectedRecurso ? (
            <ApiExplorer
              key={selectedRecurso.id}
              endpoint={{
                id: selectedRecurso.id,
                metodo: selectedRecurso.metodo,
                path: selectedRecurso.path,
                request: selectedRecurso.request,
                response: selectedRecurso.response,
                descricao: selectedRecurso.descricao,
                anotacoes: selectedRecurso.anotacoes,
                procedure_transacao: selectedRecurso.procedure_transacao,
                publicado_dev: selectedRecurso.publicado_dev,
                publicado_hml: selectedRecurso.publicado_hml,
                publicado_prd: selectedRecurso.publicado_prd,
                tag: selectedRecurso.tag,
                projeto: selectedProjeto
                  ? {
                      id: selectedProjeto.id,
                      nome_projeto: selectedProjeto.nome_projeto,
                      url_base: selectedProjeto.url_base,
                      server: selectedProjeto.server,
                    }
                  : null,
              }}
            />
          ) : (
            <div className="bg-white p-12 rounded-[28px] border border-[#e0e0e0] text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-full bg-[#f8f9fa] flex items-center justify-center mx-auto text-2xl">
                ⚡
              </div>
              <h3 className="text-lg font-bold text-[#1f1f1f]">Nenhum recurso selecionado</h3>
              <p className="text-xs text-[#5f6368] max-w-sm mx-auto">
                Selecione uma API e um endpoint na barra lateral para carregar os parâmetros e iniciar os testes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
