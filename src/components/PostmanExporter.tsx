"use client";

import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";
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

const METHOD_BADGE: Record<string, string> = {
  GET: "bg-emerald-50 text-emerald-700 border-emerald-300",
  POST: "bg-blue-50 text-blue-700 border-blue-300",
  PUT: "bg-amber-50 text-amber-700 border-amber-300",
  DELETE: "bg-rose-50 text-rose-700 border-rose-300",
  PATCH: "bg-purple-50 text-purple-700 border-purple-300",
};

const METHOD_PILL_ACTIVE: Record<string, string> = {
  GET: "bg-emerald-600 text-white border-emerald-600",
  POST: "bg-blue-600 text-white border-blue-600",
  PUT: "bg-amber-500 text-white border-amber-500",
  DELETE: "bg-rose-600 text-white border-rose-600",
  PATCH: "bg-purple-600 text-white border-purple-600",
};

// ==========================================
// SUB-COMPONENTE: Combobox de Projetos
// ==========================================
interface ProjectComboboxProps {
  projetos: ProjetoComRecursos[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onClearAll: () => void;
}

function ProjectCombobox({
  projetos,
  selectedIds,
  onToggle,
  onClearAll,
}: ProjectComboboxProps) {
  const [inputValue, setInputValue] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    if (!inputValue.trim()) return projetos;
    const lower = inputValue.toLowerCase();
    return projetos.filter((p) =>
      p.nome_projeto.toLowerCase().includes(lower)
    );
  }, [projetos, inputValue]);

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedProjects = projetos.filter((p) => selectedIds.has(p.id));

  return (
    <div ref={containerRef} className="relative">
      {/* Chips dos projetos selecionados */}
      {selectedProjects.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selectedProjects.map((p) => (
            <span
              key={p.id}
              className="flex items-center gap-1.5 bg-orange-100 text-orange-800 text-xs font-semibold px-2.5 py-1 rounded-full border border-orange-300"
            >
              <span className="max-w-[160px] truncate">{p.nome_projeto}</span>
              <button
                onClick={() => onToggle(p.id)}
                className="hover:text-orange-600 ml-0.5 flex-shrink-0"
                title="Remover projeto"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
          <button
            onClick={onClearAll}
            className="text-xs text-gray-400 hover:text-gray-600 font-semibold px-1 py-1"
          >
            Limpar tudo
          </button>
        </div>
      )}

      {/* Input de busca */}
      <div className="relative">
        <svg
          className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={
            selectedIds.size === 0
              ? "Buscar e selecionar projeto..."
              : `${selectedIds.size} projeto(s) selecionado(s) — buscar mais...`
          }
          className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-orange-400 transition cursor-pointer"
        />
        <button
          onClick={() => setIsOpen((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        >
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-full bg-white border border-gray-200 rounded-2xl shadow-xl overflow-hidden">
          {/* Opção "Todos os projetos" */}
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onClearAll();
              setIsOpen(false);
              setInputValue("");
            }}
            className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-gray-50 transition border-b border-gray-100 ${
              selectedIds.size === 0 ? "bg-orange-50 text-orange-700 font-semibold" : "text-gray-700"
            }`}
          >
            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
            Todos os projetos
            {selectedIds.size === 0 && (
              <svg className="w-4 h-4 ml-auto text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>

          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">Nenhum projeto encontrado.</p>
            ) : (
              filtered.map((p) => {
                const isSelected = selectedIds.has(p.id);
                return (
                  <button
                    key={p.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onToggle(p.id);
                      setInputValue("");
                    }}
                    className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-orange-50 transition text-left ${
                      isSelected ? "bg-orange-50" : ""
                    }`}
                  >
                    {/* Checkbox visual */}
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition ${
                        isSelected
                          ? "bg-orange-500 border-orange-500"
                          : "border-gray-300"
                      }`}
                    >
                      {isSelected && (
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>

                    <span className="flex-1 min-w-0">
                      <span className={`font-medium truncate block ${isSelected ? "text-orange-800" : "text-gray-800"}`}>
                        {p.nome_projeto}
                      </span>
                      {p.url_base && (
                        <span className="text-[11px] text-gray-400 font-mono truncate block">
                          {p.url_base}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-gray-400 flex-shrink-0">
                      {p.recursos.length} recurso(s)
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================
export default function PostmanExporter({ projetos }: PostmanExporterProps) {
  // Mapa rápido: recurso.id → projeto
  const recursoToProject = useMemo(() => {
    const map = new Map<string, ProjetoComRecursos>();
    projetos.forEach((p) => p.recursos.forEach((r) => map.set(r.id, p)));
    return map;
  }, [projetos]);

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
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [selectedMethods, setSelectedMethods] = useState<Set<HttpMethod>>(new Set());
  const [selectedAmbiente, setSelectedAmbiente] = useState<Ambiente | null>(null);

  // ---- Configurações da Collection ----
  const [collectionName, setCollectionName] = useState("API Governance — Postman Collection");
  const [baseUrl, setBaseUrl] = useState("https://api.exemplo.com");

  // ---- UI state ----
  const [expandedEndpointId, setExpandedEndpointId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);

  // ---- Feedback ----
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const masterCheckboxRef = useRef<HTMLInputElement>(null);

  // Auto-preenche nome + baseUrl ao selecionar projeto(s)
  useEffect(() => {
    if (selectedProjectIds.size === 1) {
      const pid = Array.from(selectedProjectIds)[0];
      const p = projetos.find((x) => x.id === pid);
      if (p) {
        setCollectionName(`${p.nome_projeto} — Postman Collection`);
        if (p.url_base) setBaseUrl(p.url_base);
      }
    } else if (selectedProjectIds.size === 0 && projetos.length > 0) {
      setCollectionName("API Governance — Postman Collection");
    } else if (selectedProjectIds.size > 1) {
      // Múltiplos projetos — usa url_base do primeiro que tiver
      const pids = Array.from(selectedProjectIds);
      const first = projetos.find((p) => pids.includes(p.id) && !!p.url_base);
      if (first?.url_base) setBaseUrl(first.url_base);
    }
  }, [selectedProjectIds, projetos]);

  // Base URL automática derivada dos recursos selecionados (quando não há filtro de projeto)
  // usa o projeto do primeiro recurso selecionado que tenha url_base
  useEffect(() => {
    if (selectedProjectIds.size > 0) return; // já tratado acima
    const selectedArr = Array.from(selectedIds);
    for (const id of selectedArr) {
      const proj = recursoToProject.get(id);
      if (proj?.url_base) {
        setBaseUrl(proj.url_base);
        break;
      }
    }
  }, [selectedIds, selectedProjectIds, recursoToProject]);

  // ---- Endpoints filtrados ----
  const filteredEndpoints = useMemo(() => {
    return allEndpoints.filter((ep) => {
      // Filtro por projeto
      if (selectedProjectIds.size > 0) {
        const proj = recursoToProject.get(ep.id);
        if (!proj || !selectedProjectIds.has(proj.id)) return false;
      }
      // Filtro por método
      if (selectedMethods.size > 0) {
        if (!selectedMethods.has(ep.method.toUpperCase() as HttpMethod)) return false;
      }
      // Filtro por ambiente
      if (selectedAmbiente) {
        const r = projetos.flatMap((p) => p.recursos).find((x) => x.id === ep.id);
        if (!r) return false;
        if (selectedAmbiente === "DEV" && !r.publicado_dev) return false;
        if (selectedAmbiente === "HML" && !r.publicado_hml) return false;
        if (selectedAmbiente === "PRD" && !r.publicado_prd) return false;
      }
      // Filtro textual
      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        const ok =
          ep.path.toLowerCase().includes(lower) ||
          (ep.name && ep.name.toLowerCase().includes(lower)) ||
          (ep.description && ep.description.toLowerCase().includes(lower)) ||
          ep.method.toLowerCase().includes(lower) ||
          (ep.tag && ep.tag.toLowerCase().includes(lower));
        if (!ok) return false;
      }
      return true;
    });
  }, [allEndpoints, selectedProjectIds, selectedMethods, selectedAmbiente, searchTerm, projetos, recursoToProject]);

  // ---- Master checkbox ----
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

  // ---- Handlers ----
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

  const handleToggleProjectFilter = useCallback((projetoId: string) => {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);
      next.has(projetoId) ? next.delete(projetoId) : next.add(projetoId);
      return next;
    });
  }, []);

  const handleClearProjectFilter = useCallback(() => {
    setSelectedProjectIds(new Set());
  }, []);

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
    !!searchTerm ||
    selectedProjectIds.size > 0 ||
    selectedMethods.size > 0 ||
    selectedAmbiente !== null;

  // ---- Recursos selecionados agrupados por projeto (para o Preview) ----
  const selectedByProject = useMemo(() => {
    const result: Array<{
      projeto: ProjetoComRecursos;
      endpoints: AppEndpoint[];
    }> = [];

    projetos.forEach((proj) => {
      const eps = allEndpoints.filter(
        (ep) =>
          selectedIds.has(ep.id) &&
          recursoToProject.get(ep.id)?.id === proj.id
      );
      if (eps.length > 0) result.push({ projeto: proj, endpoints: eps });
    });

    return result;
  }, [projetos, allEndpoints, selectedIds, recursoToProject]);

  const totalSelected = selectedIds.size;

  // ---- baseUrl efetivo para exportação (derivado dos projetos dos recursos selecionados) ----
  const effectiveBaseUrl = useMemo(() => {
    // Se usuário editou manualmente, usa o valor do state
    return baseUrl;
  }, [baseUrl]);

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
        baseUrl: effectiveBaseUrl.trim() || "https://api.exemplo.com",
        endpoints: endpointsToExport,
      };

      const response = await fetch("/api/export-postman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let errText = `Falha: HTTP ${response.status}`;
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

      setSuccessMessage(`✓ "${filename}" exportado com sucesso — ${endpointsToExport.length} endpoint(s).`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao gerar a Postman Collection.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const getMethodBadge = (method: string) =>
    METHOD_BADGE[method.toUpperCase()] ?? "bg-gray-50 text-gray-700 border-gray-300";

  // ==========================================
  // RENDER
  // ==========================================
  return (
    <div className="w-full max-w-6xl mx-auto space-y-5">

      {/* ── HEADER CARD ─────────────────────────────────────── */}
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
                Selecione os recursos por projeto, método ou ambiente e exporte a Postman Collection.
              </p>
            </div>
          </div>

          {/* Botão Exportar */}
          <div className="flex flex-col items-end gap-1.5">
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
            <span className="text-xs text-gray-400">
              {totalSelected} de {allEndpoints.length} recursos selecionados
            </span>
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
              <code className="text-orange-600 font-mono normal-case font-medium">
                {"{{baseUrl}}"}
              </code>
              {selectedProjectIds.size === 1 && (() => {
                const pid = Array.from(selectedProjectIds)[0];
                const p = projetos.find((x) => x.id === pid);
                return p?.url_base ? (
                  <span className="ml-2 text-emerald-600 normal-case font-normal">
                    ← preenchido automaticamente
                  </span>
                ) : null;
              })()}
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

      {/* ── FILTROS ─────────────────────────────────────────── */}
      <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-5 shadow-sm space-y-5">
        <h3 className="text-sm font-bold text-[#1f1f1f]">Filtros</h3>

        {/* Filtro por Projeto — Combobox */}
        <div>
          <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
            Projeto
          </label>
          <ProjectCombobox
            projetos={projetos}
            selectedIds={selectedProjectIds}
            onToggle={handleToggleProjectFilter}
            onClearAll={handleClearProjectFilter}
          />
        </div>

        {/* Filtro por Método HTTP */}
        <div>
          <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
            Método HTTP
          </label>
          <div className="flex flex-wrap gap-1.5">
            {HTTP_METHODS.map((method) => {
              const isActive = selectedMethods.has(method);
              const count = allEndpoints.filter(
                (ep) => ep.method.toUpperCase() === method
              ).length;
              return (
                <button
                  key={method}
                  onClick={() => handleToggleMethod(method)}
                  className={`px-3 py-1.5 text-xs font-mono font-bold rounded-lg border transition-all ${
                    isActive
                      ? METHOD_PILL_ACTIVE[method]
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
        <div>
          <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
            Ambiente
          </label>
          <div className="flex gap-2 flex-wrap">
            {(["DEV", "HML", "PRD"] as Ambiente[]).map((amb) => {
              const isActive = selectedAmbiente === amb;
              const countMap: Record<Ambiente, keyof RecursoPrisma> = {
                DEV: "publicado_dev",
                HML: "publicado_hml",
                PRD: "publicado_prd",
              };
              const count = projetos
                .flatMap((p) => p.recursos)
                .filter((r) => r[countMap[amb]] === true).length;

              const styles: Record<Ambiente, { active: string; inactive: string }> = {
                DEV: {
                  active: "bg-[#1a73e8] text-white border-[#1a73e8]",
                  inactive: "bg-gray-100 text-gray-500 border-gray-200 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700",
                },
                HML: {
                  active: "bg-amber-500 text-white border-amber-500",
                  inactive: "bg-gray-100 text-gray-500 border-gray-200 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700",
                },
                PRD: {
                  active: "bg-emerald-600 text-white border-emerald-600",
                  inactive: "bg-gray-100 text-gray-500 border-gray-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700",
                },
              };

              return (
                <button
                  key={amb}
                  onClick={() => setSelectedAmbiente(isActive ? null : amb)}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full border text-xs font-bold transition-all ${
                    isActive ? styles[amb].active : styles[amb].inactive
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-white" : "bg-gray-400"}`} />
                  {amb}
                  <span className={`ml-1 font-normal ${isActive ? "opacity-80" : "text-gray-400"}`}>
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

        {/* Busca textual + master checkbox */}
        <div className="pt-4 border-t border-gray-100 space-y-3">
          <div className="relative">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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

          <div className="flex items-center justify-between">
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
      </div>

      {/* ── PREVIEW DOS SELECIONADOS ─────────────────────────── */}
      {totalSelected > 0 && (
        <div className="bg-white border border-orange-200 rounded-[24px] shadow-sm overflow-hidden">
          {/* Header do preview */}
          <button
            onClick={() => setShowPreview((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 hover:bg-orange-50/50 transition"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-orange-100 flex items-center justify-center">
                <svg className="w-4 h-4 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <span className="text-sm font-bold text-[#1f1f1f]">
                Recursos Selecionados para Exportação
              </span>
              <span className="bg-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                {totalSelected}
              </span>
            </div>
            <svg
              className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${showPreview ? "rotate-180" : ""}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {/* Conteúdo do preview */}
          {showPreview && (
            <div className="border-t border-orange-100 px-5 pb-5 pt-3 space-y-4">
              {selectedByProject.map(({ projeto, endpoints }) => (
                <div key={projeto.id}>
                  {/* Cabeçalho do projeto */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-700">{projeto.nome_projeto}</span>
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full font-semibold">
                        {endpoints.length} recurso(s)
                      </span>
                    </div>
                    {projeto.url_base && (
                      <span className="text-[10px] text-gray-400 font-mono truncate max-w-[200px]">
                        {projeto.url_base}
                      </span>
                    )}
                  </div>

                  {/* Lista de endpoints */}
                  <div className="space-y-1">
                    {endpoints.map((ep) => (
                      <div
                        key={ep.id}
                        className="flex items-center gap-2.5 py-1.5 px-3 rounded-xl bg-gray-50 hover:bg-orange-50/50 group transition"
                      >
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border flex-shrink-0 ${getMethodBadge(ep.method)}`}
                        >
                          {ep.method.toUpperCase()}
                        </span>
                        <span className="font-mono text-xs text-gray-800 flex-1 truncate">
                          {ep.path}
                        </span>
                        {ep.name && ep.name !== `${ep.method} ${ep.path}` && (
                          <span className="text-[11px] text-gray-400 truncate max-w-[160px] hidden sm:block">
                            {ep.name}
                          </span>
                        )}
                        {/* Botão remover */}
                        <button
                          onClick={() => handleToggleSingle(ep.id)}
                          className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-rose-500 transition flex-shrink-0"
                          title="Remover da seleção"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-orange-100 flex justify-end">
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="text-xs text-rose-500 hover:text-rose-700 font-semibold hover:underline"
                >
                  Desselecionar todos
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── LISTA DE ENDPOINTS ───────────────────────────────── */}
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
            <button onClick={handleClearFilters} className="mt-3 text-sm text-[#1a73e8] hover:underline font-semibold">
              Limpar todos os filtros
            </button>
          </div>
        ) : (
          filteredEndpoints.map((ep) => {
            const isSelected = selectedIds.has(ep.id);
            const isExpanded = expandedEndpointId === ep.id;
            const recurso = projetos.flatMap((p) => p.recursos).find((r) => r.id === ep.id);
            const projeto = recursoToProject.get(ep.id);

            return (
              <div
                key={ep.id}
                className={`bg-white border rounded-[20px] transition-all duration-200 shadow-sm ${
                  isSelected
                    ? "border-orange-200 ring-1 ring-orange-100"
                    : "border-[#e0e0e0] hover:border-gray-300"
                }`}
              >
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleSingle(ep.id)}
                      className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer flex-shrink-0"
                    />
                    <span className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg border flex-shrink-0 ${getMethodBadge(ep.method)}`}>
                      {ep.method.toUpperCase()}
                    </span>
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
                        {projeto?.url_base && (
                          <span className="text-[10px] text-gray-400 font-mono truncate max-w-[160px] hidden md:block">
                            {projeto.url_base}
                          </span>
                        )}
                      </div>
                      {ep.name && ep.name !== `${ep.method} ${ep.path}` && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{ep.name}</p>
                      )}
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

                {/* Painel expandido */}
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
                              try { return JSON.stringify(JSON.parse(recurso.request!), null, 2); }
                              catch { return recurso.request; }
                            })()}
                          </pre>
                        </div>
                      )}
                      {recurso.response && recurso.response !== "{}" && (
                        <div>
                          <span className="font-bold text-gray-700 block mb-1">Response Example:</span>
                          <pre className="bg-gray-900 text-gray-100 p-3 rounded-xl overflow-x-auto font-mono text-[11px] leading-relaxed max-h-40">
                            {(() => {
                              try { return JSON.stringify(JSON.parse(recurso.response!), null, 2); }
                              catch { return recurso.response; }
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
  );
}
