"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { AppEndpoint, ExportPostmanPayload } from "@/types/postman";

// ==========================================
// TIPOS INTERNOS
// ==========================================

interface RecursoPrisma {
  id: string;
  metodo: string;
  path: string;
  request?: string | null;
  response?: string | null;
  procedure_transacao?: string | null;
  anotacoes?: string | null;
  descricao?: string | null;
  publicado_dev: boolean;
  publicado_hml: boolean;
  publicado_prd: boolean;
  tag?: string | null;
  modelo_json?: unknown;
}

interface ProjetoComRecursos {
  id: string;
  nome_projeto: string;
  url_base?: string | null;
  server?: string | null;
  recursos: RecursoPrisma[];
}

interface PostmanExporterProps {
  projetos: ProjetoComRecursos[];
}

// ==========================================
// HELPER: Mapeia Recurso Prisma → AppEndpoint
// ==========================================
function mapRecursoToEndpoint(
  recurso: RecursoPrisma,
  projetoNome: string
): AppEndpoint {
  let parsedBody: Record<string, unknown> | undefined;
  if (recurso.request && recurso.request.trim() !== "" && recurso.request !== "{}") {
    try {
      parsedBody = JSON.parse(recurso.request);
    } catch {
      parsedBody = undefined;
    }
  }

  return {
    id: recurso.id,
    method: recurso.metodo as AppEndpoint["method"],
    path: recurso.path,
    name: recurso.descricao || `${recurso.metodo} ${recurso.path}`,
    description: recurso.descricao ?? undefined,
    // tag = nome do projeto para agrupar na collection
    tag: recurso.tag?.trim() || projetoNome,
    body: parsedBody ?? (recurso.request || undefined),
    request: recurso.request,
    response: recurso.response,
    procedure_transacao: recurso.procedure_transacao,
    anotacoes: recurso.anotacoes,
    publicado_dev: recurso.publicado_dev,
    publicado_hml: recurso.publicado_hml,
    publicado_prd: recurso.publicado_prd,
  };
}

// ==========================================
// CONSTANTES
// ==========================================
const HTTP_METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH"] as const;
type HttpMethod = (typeof HTTP_METHODS)[number];
type Ambiente = "DEV" | "HML" | "PRD";

const METHOD_STYLES: Record<string, string> = {
  GET: "bg-emerald-50 text-emerald-700 border-emerald-300 ring-emerald-500",
  POST: "bg-blue-50 text-blue-700 border-blue-300 ring-blue-500",
  PUT: "bg-amber-50 text-amber-700 border-amber-300 ring-amber-500",
  DELETE: "bg-rose-50 text-rose-700 border-rose-300 ring-rose-500",
  PATCH: "bg-purple-50 text-purple-700 border-purple-300 ring-purple-500",
};

const AMBIENTE_STYLES: Record<
  Ambiente,
  { active: string; inactive: string; label: string }
> = {
  DEV: {
    active: "bg-[#1a73e8] text-white border-[#1a73e8]",
    inactive: "bg-gray-100 text-gray-400 border-gray-200 hover:bg-blue-50",
    label: "DEV",
  },
  HML: {
    active: "bg-amber-500 text-white border-amber-500",
    inactive: "bg-gray-100 text-gray-400 border-gray-200 hover:bg-amber-50",
    label: "HML",
  },
  PRD: {
    active: "bg-emerald-600 text-white border-emerald-600",
    inactive: "bg-gray-100 text-gray-400 border-gray-200 hover:bg-emerald-50",
    label: "PRD",
  },
};

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================
export default function PostmanExporter({ projetos }: PostmanExporterProps) {
  // Achata todos os recursos em endpoints
  const allEndpoints = useMemo<AppEndpoint[]>(() => {
    return projetos.flatMap((proj) =>
      proj.recursos.map((r) => mapRecursoToEndpoint(r, proj.nome_projeto))
    );
  }, [projetos]);

  // Estado de seleção — começa com todos selecionados
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(allEndpoints.map((ep) => ep.id))
  );

  // ---- Filtros ----
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(
    () => new Set() // vazio = todos
  );
  const [selectedMethods, setSelectedMethods] = useState<Set<HttpMethod>>(
    () => new Set() // vazio = todos
  );
  const [selectedAmbiente, setSelectedAmbiente] = useState<Ambiente | null>(null);

  // ---- Configurações da Collection ----
  const [collectionName, setCollectionName] = useState("API Governance — Postman Collection");
  const [baseUrl, setBaseUrl] = useState("https://api.exemplo.com");

  // ---- Accordion / Detalhes ----
  const [expandedEndpointId, setExpandedEndpointId] = useState<string | null>(null);

  // ---- Feedback ----
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const masterCheckboxRef = useRef<HTMLInputElement>(null);

  // Atualiza URL base automaticamente quando apenas 1 projeto está selecionado
  useEffect(() => {
    if (selectedProjectIds.size === 1) {
      const projetoId = Array.from(selectedProjectIds)[0];
      const projeto = projetos.find((p) => p.id === projetoId);
      if (projeto) {
        setCollectionName(`${projeto.nome_projeto} — Postman Collection`);
        if (projeto.url_base) setBaseUrl(projeto.url_base);
      }
    } else if (selectedProjectIds.size === 0) {
      setCollectionName("API Governance — Postman Collection");
    }
  }, [selectedProjectIds, projetos]);

  // ---- Endpoints filtrados ----
  const filteredEndpoints = useMemo(() => {
    return allEndpoints.filter((ep) => {
      // Filtro por projeto
      if (selectedProjectIds.size > 0) {
        const pertenceAoProjeto = projetos.some(
          (p) =>
            selectedProjectIds.has(p.id) &&
            p.recursos.some((r) => r.id === ep.id)
        );
        if (!pertenceAoProjeto) return false;
      }

      // Filtro por método
      if (selectedMethods.size > 0) {
        if (!selectedMethods.has(ep.method.toUpperCase() as HttpMethod)) return false;
      }

      // Filtro por ambiente
      if (selectedAmbiente) {
        const recurso = projetos
          .flatMap((p) => p.recursos)
          .find((r) => r.id === ep.id);
        if (!recurso) return false;
        if (selectedAmbiente === "DEV" && !recurso.publicado_dev) return false;
        if (selectedAmbiente === "HML" && !recurso.publicado_hml) return false;
        if (selectedAmbiente === "PRD" && !recurso.publicado_prd) return false;
      }

      // Filtro por texto
      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        const matches =
          ep.path.toLowerCase().includes(lower) ||
          (ep.name && ep.name.toLowerCase().includes(lower)) ||
          (ep.description && ep.description.toLowerCase().includes(lower)) ||
          ep.method.toLowerCase().includes(lower) ||
          (ep.tag && ep.tag.toLowerCase().includes(lower));
        if (!matches) return false;
      }

      return true;
    });
  }, [allEndpoints, selectedProjectIds, selectedMethods, selectedAmbiente, searchTerm, projetos]);

  // ---- Estado do checkbox master ----
  const allFilteredSelected =
    filteredEndpoints.length > 0 &&
    filteredEndpoints.every((ep) => selectedIds.has(ep.id));
  const someFilteredSelected =
    filteredEndpoints.some((ep) => selectedIds.has(ep.id)) && !allFilteredSelected;

  useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = someFilteredSelected;
    }
  }, [someFilteredSelected]);

  // ---- Handlers de Seleção ----
  const handleToggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredEndpoints.forEach((ep) => next.delete(ep.id));
      } else {
        filteredEndpoints.forEach((ep) => next.add(ep.id));
      }
      return next;
    });
  };

  const handleToggleSingle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleToggleProject = (projetoId: string) => {
    const projeto = projetos.find((p) => p.id === projetoId);
    if (!projeto) return;
    const ids = projeto.recursos.map((r) => r.id);
    const allSelected = ids.every((id) => selectedIds.has(id));

    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleToggleProjectFilter = (projetoId: string) => {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);
      next.has(projetoId) ? next.delete(projetoId) : next.add(projetoId);
      return next;
    });
  };

  const handleToggleMethod = (method: HttpMethod) => {
    setSelectedMethods((prev) => {
      const next = new Set(prev);
      next.has(method) ? next.delete(method) : next.add(method);
      return next;
    });
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setSelectedProjectIds(new Set());
    setSelectedMethods(new Set());
    setSelectedAmbiente(null);
  };

  const hasActiveFilters =
    searchTerm ||
    selectedProjectIds.size > 0 ||
    selectedMethods.size > 0 ||
    selectedAmbiente !== null;

  // ---- Export ----
  const handleExportPostman = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const endpointsToExport = allEndpoints.filter((ep) => selectedIds.has(ep.id));
    if (endpointsToExport.length === 0) {
      setErrorMessage("Por favor, selecione ao menos um endpoint para exportar.");
      return;
    }

    setIsLoading(true);
    try {
      const payload: ExportPostmanPayload = {
        collectionName: collectionName.trim() || "API Governance Postman Collection",
        collectionDescription: `Coleção gerada automaticamente com ${endpointsToExport.length} endpoint(s).`,
        baseUrl: baseUrl.trim() || "https://api.exemplo.com",
        endpoints: endpointsToExport,
      };

      const response = await fetch("/api/export-postman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let errText = `Falha na requisição: HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as { message?: string; error?: string };
          if (errJson.message) errText = errJson.message;
          else if (errJson.error) errText = errJson.error;
        } catch {}
        throw new Error(errText);
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      let filename = "postman-collection.json";
      const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
      if (match?.[1]) {
        filename = decodeURIComponent(match[1]);
      } else if (collectionName) {
        filename = `${collectionName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.postman_collection.json`;
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.setAttribute("download", filename);
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      setSuccessMessage(
        `✓ "${filename}" exportado com sucesso — ${endpointsToExport.length} endpoint(s).`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Erro ao gerar a Postman Collection.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // ---- Helpers visuais ----
  const getMethodBadgeStyle = (method: string) =>
    METHOD_STYLES[method.toUpperCase()] ?? "bg-gray-50 text-gray-700 border-gray-300";

  const getProjectCheckState = (projetoId: string) => {
    const projeto = projetos.find((p) => p.id === projetoId);
    if (!projeto || projeto.recursos.length === 0) return "none";
    const ids = projeto.recursos.map((r) => r.id);
    const selectedCount = ids.filter((id) => selectedIds.has(id)).length;
    if (selectedCount === 0) return "none";
    if (selectedCount === ids.length) return "all";
    return "some";
  };

  // Contagem de recursos selecionados por projeto (para o resumo)
  const selectedByProject = useMemo(() => {
    return projetos.map((p) => ({
      ...p,
      selectedCount: p.recursos.filter((r) => selectedIds.has(r.id)).length,
    }));
  }, [projetos, selectedIds]);

  const totalSelected = selectedIds.size;

  // ==========================================
  // RENDER
  // ==========================================
  return (
    <div className="w-full max-w-6xl mx-auto space-y-5">

      {/* ── HEADER CARD ────────────────────────────────── */}
      <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          {/* Ícone + Título */}
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FF6C37] to-[#e0531c] flex items-center justify-center text-white shadow-md shadow-orange-500/20 flex-shrink-0">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13.25 2c-.6 0-1.1.4-1.2 1l-1.5 7.5-3.6-3.6c-.4-.4-1.1-.4-1.5 0-.4.4-.4 1.1 0 1.5l4.8 4.8c.4.4 1 .5 1.5.2l7.2-4.3c.6-.4.8-1.1.5-1.7-.3-.6-1-.9-1.6-.6l-4.7 2.8.9-6.3c.1-.6-.3-1.3-.9-1.3zM4 19c0 .6.4 1 1 1h14c.6 0 1-.4 1-1s-.4-1-1-1H5c-.6 0-1 .4-1 1z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl font-bold text-[#1f1f1f] tracking-tight">
                  Exportador Postman Collection
                </h2>
                <span className="bg-orange-100 text-[#d9531e] text-xs font-bold px-2.5 py-0.5 rounded-full border border-orange-200">
                  v2.1.0 Schema
                </span>
              </div>
              <p className="text-[#5f6368] text-sm mt-0.5">
                Selecione os recursos desejados e gere o arquivo JSON oficial pronto para importação no Postman.
              </p>
            </div>
          </div>

          {/* Botão de Exportação */}
          <div className="flex flex-col items-end gap-2">
            <button
              onClick={handleExportPostman}
              disabled={isLoading || totalSelected === 0}
              id="export-postman-btn"
              className={`flex items-center gap-2.5 px-6 py-3.5 rounded-full font-bold text-sm shadow-md transition-all duration-200 whitespace-nowrap ${
                isLoading || totalSelected === 0
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                  : "bg-gradient-to-r from-[#FF6C37] to-[#e0531c] text-white hover:shadow-orange-500/30 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              }`}
            >
              {isLoading ? (
                <>
                  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Gerando...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Exportar ({totalSelected})</span>
                </>
              )}
            </button>
            {totalSelected > 0 && (
              <span className="text-xs text-gray-400">
                {totalSelected} de {allEndpoints.length} recursos selecionados
              </span>
            )}
          </div>
        </div>

        {/* Feedbacks */}
        {errorMessage && (
          <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 flex-shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage(null)} className="text-red-500 hover:text-red-800 text-xs font-bold flex-shrink-0">Fechar</button>
          </div>
        )}
        {successMessage && (
          <div className="mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 flex-shrink-0 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-900 text-xs font-bold flex-shrink-0">Fechar</button>
          </div>
        )}

        {/* Metadados da Collection */}
        <div className="mt-5 pt-5 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1">
              Nome da Coleção
            </label>
            <input
              type="text"
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition"
              placeholder="Ex: PROJETO-API Postman Collection"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1">
              Base URL{" "}
              <code className="text-orange-600 font-mono normal-case">{"{{baseUrl}}"}</code>
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white transition font-mono"
              placeholder="https://api.exemplo.com"
            />
          </div>
        </div>
      </div>

      {/* ── LAYOUT COM SIDEBAR DE FILTROS ──────────────── */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">

        {/* ── SIDEBAR: Filtros por Projeto ─────────────── */}
        <div className="w-full lg:w-72 bg-white border border-[#e0e0e0] rounded-[24px] p-5 shadow-sm flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#1f1f1f]">Filtrar por Projeto</h3>
            {selectedProjectIds.size > 0 && (
              <button
                onClick={() => setSelectedProjectIds(new Set())}
                className="text-xs text-[#1a73e8] hover:underline font-semibold"
              >
                Limpar
              </button>
            )}
          </div>

          {projetos.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">Nenhum projeto cadastrado.</p>
          ) : (
            <div className="space-y-1.5">
              {projetos.map((projeto) => {
                const checkState = getProjectCheckState(projeto.id);
                const isFilterActive = selectedProjectIds.has(projeto.id);
                const totalRecursos = projeto.recursos.length;
                const selectedCount = selectedByProject.find(p => p.id === projeto.id)?.selectedCount ?? 0;

                return (
                  <div
                    key={projeto.id}
                    className={`rounded-xl border transition-all ${
                      isFilterActive
                        ? "border-orange-300 bg-orange-50"
                        : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {/* Linha do Projeto */}
                    <div className="flex items-center gap-2.5 p-2.5">
                      {/* Checkbox de seleção de recursos */}
                      <input
                        type="checkbox"
                        checked={checkState === "all"}
                        ref={(el) => {
                          if (el) el.indeterminate = checkState === "some";
                        }}
                        onChange={() => handleToggleProject(projeto.id)}
                        className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer flex-shrink-0"
                        title="Selecionar/desselecionar todos os recursos deste projeto"
                      />

                      {/* Botão de filtro */}
                      <button
                        onClick={() => handleToggleProjectFilter(projeto.id)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-xs font-semibold text-[#1f1f1f] truncate leading-tight">
                          {projeto.nome_projeto}
                        </div>
                        <div className="text-[10px] text-gray-400 mt-0.5">
                          {selectedCount}/{totalRecursos} selecionados
                        </div>
                      </button>

                      {/* Indicador de filtro ativo */}
                      {isFilterActive && (
                        <div className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Resumo de seleção */}
          {totalSelected > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs font-bold text-gray-600 mb-2">Recursos selecionados:</p>
              <div className="space-y-1">
                {selectedByProject
                  .filter((p) => p.selectedCount > 0)
                  .map((p) => (
                    <div key={p.id} className="flex justify-between items-center text-xs">
                      <span className="text-gray-600 truncate max-w-[140px]">{p.nome_projeto}</span>
                      <span className="font-bold text-orange-600 ml-1 flex-shrink-0">{p.selectedCount}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* ── CONTEÚDO PRINCIPAL ───────────────────────── */}
        <div className="flex-1 min-w-0 space-y-4">

          {/* ── BARRA DE FILTROS ─── */}
          <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-5 shadow-sm space-y-4">

            {/* Busca textual */}
            <div className="relative">
              <svg
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar por path, método, descrição ou tag..."
                className="w-full pl-10 pr-20 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-orange-400 transition"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 font-bold"
                >
                  Limpar
                </button>
              )}
            </div>

            {/* Filtro por Método HTTP */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Método HTTP</p>
              <div className="flex flex-wrap gap-1.5">
                {HTTP_METHODS.map((method) => {
                  const isActive = selectedMethods.has(method);
                  const style = METHOD_STYLES[method] || "";
                  const count = allEndpoints.filter((ep) => ep.method.toUpperCase() === method).length;
                  return (
                    <button
                      key={method}
                      onClick={() => handleToggleMethod(method)}
                      className={`px-3 py-1 text-xs font-mono font-bold rounded-lg border transition-all ${
                        isActive
                          ? `${style} ring-2`
                          : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      {method}
                      <span className={`ml-1.5 text-[10px] ${isActive ? "opacity-80" : "text-gray-400"}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
                {selectedMethods.size > 0 && (
                  <button
                    onClick={() => setSelectedMethods(new Set())}
                    className="px-2 py-1 text-[10px] text-gray-400 hover:text-gray-600 font-semibold"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Filtro por Ambiente */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Ambiente</p>
              <div className="flex gap-2">
                {(["DEV", "HML", "PRD"] as Ambiente[]).map((amb) => {
                  const isActive = selectedAmbiente === amb;
                  const style = AMBIENTE_STYLES[amb];
                  const count = projetos
                    .flatMap((p) => p.recursos)
                    .filter((r) =>
                      amb === "DEV"
                        ? r.publicado_dev
                        : amb === "HML"
                        ? r.publicado_hml
                        : r.publicado_prd
                    ).length;

                  return (
                    <button
                      key={amb}
                      onClick={() => setSelectedAmbiente(isActive ? null : amb)}
                      className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full border text-xs font-bold transition-all ${
                        isActive ? style.active : style.inactive
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isActive ? "bg-white" : "bg-gray-300"
                        }`}
                      />
                      {style.label}
                      <span className={`ml-1 ${isActive ? "opacity-80" : "text-gray-400"}`}>
                        ({count})
                      </span>
                    </button>
                  );
                })}
                {selectedAmbiente && (
                  <button
                    onClick={() => setSelectedAmbiente(null)}
                    className="px-2 py-1 text-[10px] text-gray-400 hover:text-gray-600 font-semibold"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Barra de seleção em massa + status */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <label className="flex items-center gap-2 cursor-pointer select-none font-medium text-gray-700 text-xs">
                <input
                  ref={masterCheckboxRef}
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={handleToggleSelectAll}
                  className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer"
                />
                <span>
                  {allFilteredSelected ? "Desmarcar todos os visíveis" : "Marcar todos os visíveis"}
                </span>
              </label>

              <div className="flex items-center gap-3">
                {hasActiveFilters && (
                  <button
                    onClick={handleClearFilters}
                    className="text-xs text-[#1a73e8] hover:underline font-semibold"
                  >
                    Limpar todos os filtros
                  </button>
                )}
                <span className="text-xs text-gray-500">
                  <span className="font-bold text-gray-800">{filteredEndpoints.length}</span> encontrados
                </span>
              </div>
            </div>
          </div>

          {/* ── LISTA DE ENDPOINTS ─── */}
          <div className="space-y-2.5">
            {allEndpoints.length === 0 ? (
              <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-12 text-center text-gray-400">
                <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-base font-medium">Nenhum recurso cadastrado.</p>
                <p className="text-sm mt-1">Acesse um projeto e cadastre recursos para exportá-los.</p>
              </div>
            ) : filteredEndpoints.length === 0 ? (
              <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-12 text-center text-gray-400">
                <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
                </svg>
                <p className="text-base font-medium">Nenhum endpoint encontrado com os filtros atuais.</p>
                <button
                  onClick={handleClearFilters}
                  className="mt-3 text-sm text-[#1a73e8] hover:underline font-semibold"
                >
                  Limpar todos os filtros
                </button>
              </div>
            ) : (
              filteredEndpoints.map((ep) => {
                const isSelected = selectedIds.has(ep.id);
                const isExpanded = expandedEndpointId === ep.id;

                // Busca dados de ambiente do recurso original
                const recurso = projetos.flatMap((p) => p.recursos).find((r) => r.id === ep.id);

                return (
                  <div
                    key={ep.id}
                    className={`bg-white border rounded-[20px] transition-all duration-200 shadow-sm ${
                      isSelected
                        ? "border-orange-200 ring-1 ring-orange-100"
                        : "border-[#e0e0e0] hover:border-gray-300"
                    }`}
                  >
                    {/* Linha Principal */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 flex-1 min-w-0">
                        {/* Checkbox */}
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSingle(ep.id)}
                          className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer flex-shrink-0"
                        />

                        {/* Badge Método */}
                        <span
                          className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg border flex-shrink-0 ${getMethodBadgeStyle(ep.method)}`}
                        >
                          {ep.method.toUpperCase()}
                        </span>

                        {/* Path + info */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-semibold text-gray-900 truncate">
                              {ep.path}
                            </span>
                            {ep.tag && (
                              <span className="text-[11px] font-medium bg-orange-50 text-orange-700 px-2 py-0.5 rounded-full border border-orange-200 flex-shrink-0">
                                {ep.tag}
                              </span>
                            )}
                          </div>
                          {ep.name && ep.name !== `${ep.method} ${ep.path}` && (
                            <p className="text-xs text-gray-500 truncate mt-0.5">{ep.name}</p>
                          )}
                          {/* Badges de ambiente */}
                          {recurso && (
                            <div className="flex gap-1 mt-1">
                              {recurso.publicado_dev && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 border border-blue-200">DEV</span>
                              )}
                              {recurso.publicado_hml && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-200">HML</span>
                              )}
                              {recurso.publicado_prd && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200">PRD</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Botão Detalhes */}
                      <button
                        onClick={() => setExpandedEndpointId(isExpanded ? null : ep.id)}
                        className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition flex-shrink-0"
                      >
                        <span>{isExpanded ? "Ocultar" : "Detalhes"}</span>
                        <svg
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>

                    {/* Painel Expansível */}
                    {isExpanded && recurso && (
                      <div className="px-5 pb-5 pt-2 border-t border-gray-100 bg-gray-50/50 rounded-b-[20px] space-y-4 text-xs">
                        {ep.description && (
                          <div>
                            <span className="font-bold text-gray-700 block mb-1">Descrição:</span>
                            <p className="text-gray-600">{ep.description}</p>
                          </div>
                        )}

                        {recurso.procedure_transacao && (
                          <div>
                            <span className="font-bold text-gray-700 block mb-1">Procedure / Transação:</span>
                            <code className="text-orange-700 bg-orange-50 px-2 py-1 rounded font-mono">
                              {recurso.procedure_transacao}
                            </code>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {recurso.request && recurso.request !== "{}" && (
                            <div>
                              <span className="font-bold text-gray-700 block mb-1">Request Body:</span>
                              <pre className="bg-gray-900 text-gray-100 p-3 rounded-xl overflow-x-auto font-mono text-[11px] leading-relaxed max-h-40">
                                {(() => {
                                  try {
                                    return JSON.stringify(JSON.parse(recurso.request!), null, 2);
                                  } catch {
                                    return recurso.request;
                                  }
                                })()}
                              </pre>
                            </div>
                          )}
                          {recurso.response && recurso.response !== "{}" && (
                            <div>
                              <span className="font-bold text-gray-700 block mb-1">Response Example:</span>
                              <pre className="bg-gray-900 text-gray-100 p-3 rounded-xl overflow-x-auto font-mono text-[11px] leading-relaxed max-h-40">
                                {(() => {
                                  try {
                                    return JSON.stringify(JSON.parse(recurso.response!), null, 2);
                                  } catch {
                                    return recurso.response;
                                  }
                                })()}
                              </pre>
                            </div>
                          )}
                        </div>

                        {recurso.anotacoes && (
                          <div>
                            <span className="font-bold text-gray-700 block mb-1">Anotações:</span>
                            <p className="text-gray-600 whitespace-pre-wrap">{recurso.anotacoes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
