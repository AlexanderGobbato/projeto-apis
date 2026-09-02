"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { AppEndpoint, ExportPostmanPayload } from "@/types/postman";

// ==========================================
// MOCK DATA: Endpoints representativos da API
// ==========================================
export const MOCK_ENDPOINTS: AppEndpoint[] = [
  {
    id: "ep-1",
    method: "GET",
    path: "/api/v1/usuarios",
    name: "Listar Usuários",
    description: "Retorna uma lista paginada de usuários cadastrados com suporte a filtros.",
    tag: "Usuários",
    headers: [
      { key: "Accept", value: "application/json", description: "Formato esperado da resposta" },
      { key: "Authorization", value: "Bearer {{token}}", description: "Token JWT de autenticação" },
    ],
    queryParams: [
      { key: "pagina", value: "1", description: "Número da página atual" },
      { key: "limite", value: "20", description: "Quantidade de registros por página" },
      { key: "status", value: "ATIVO", description: "Filtro de status do usuário (ATIVO, INATIVO)" },
    ],
    responses: [
      {
        id: "res-1-200",
        name: "200 OK - Lista de Usuários",
        code: 200,
        statusText: "OK",
        headers: [{ key: "Content-Type", value: "application/json" }],
        body: {
          total: 42,
          pagina: 1,
          limite: 20,
          itens: [
            { id: "usr_101", nome: "Alexander Gobbato", email: "alexander@empresa.com", perfil: "ADMIN", ativo: true },
            { id: "usr_102", nome: "Mariana Silva", email: "mariana.silva@empresa.com", perfil: "USER", ativo: true },
          ],
        },
      },
      {
        id: "res-1-401",
        name: "401 Unauthorized - Token Ausente ou Inválido",
        code: 401,
        statusText: "Unauthorized",
        body: { error: "Unauthorized", message: "Token de acesso inválido ou expirado." },
      },
    ],
  },
  {
    id: "ep-2",
    method: "POST",
    path: "/api/v1/usuarios",
    name: "Criar Novo Usuário",
    description: "Cadastra um novo usuário no sistema e dispara email de ativação.",
    tag: "Usuários",
    headers: [
      { key: "Content-Type", value: "application/json" },
      { key: "Authorization", value: "Bearer {{token}}" },
    ],
    body: {
      nome: "Carlos Eduardo Souza",
      email: "carlos.souza@empresa.com",
      cpf: "123.456.789-00",
      perfil: "USER",
    },
    responses: [
      {
        id: "res-2-201",
        name: "201 Created - Usuário Criado",
        code: 201,
        statusText: "Created",
        headers: [{ key: "Content-Type", value: "application/json" }],
        body: {
          id: "usr_103",
          nome: "Carlos Eduardo Souza",
          email: "carlos.souza@empresa.com",
          cpf: "123.456.789-00",
          perfil: "USER",
          criadoEm: "2026-09-02T11:45:00.000Z",
        },
      },
      {
        id: "res-2-400",
        name: "400 Bad Request - Validação Inválida",
        code: 400,
        statusText: "Bad Request",
        body: {
          error: "ValidationError",
          message: "O CPF informado já está cadastrado na base de dados.",
        },
      },
    ],
  },
  {
    id: "ep-3",
    method: "GET",
    path: "/api/v1/usuarios/:id",
    name: "Obter Detalhes do Usuário",
    description: "Busca os dados completos de um usuário específico pelo ID.",
    tag: "Usuários",
    headers: [
      { key: "Authorization", value: "Bearer {{token}}" },
    ],
    pathVariables: [
      { key: "id", value: "usr_101", description: "ID único do usuário" },
    ],
    responses: [
      {
        id: "res-3-200",
        name: "200 OK - Dados do Usuário",
        code: 200,
        statusText: "OK",
        body: {
          id: "usr_101",
          nome: "Alexander Gobbato",
          email: "alexander@empresa.com",
          cpf: "987.654.321-99",
          perfil: "ADMIN",
          criadoEm: "2025-01-10T10:00:00.000Z",
        },
      },
      {
        id: "res-3-404",
        name: "404 Not Found - Usuário Não Encontrado",
        code: 404,
        statusText: "Not Found",
        body: { error: "NotFound", message: "Nenhum usuário encontrado com o ID fornecido." },
      },
    ],
  },
  {
    id: "ep-4",
    method: "PUT",
    path: "/api/v1/usuarios/:id",
    name: "Atualizar Dados do Usuário",
    description: "Atualiza os campos informados do usuário especificado.",
    tag: "Usuários",
    headers: [
      { key: "Content-Type", value: "application/json" },
      { key: "Authorization", value: "Bearer {{token}}" },
    ],
    pathVariables: [
      { key: "id", value: "usr_101", description: "ID único do usuário a ser atualizado" },
    ],
    body: {
      nome: "Alexander Gobbato Atualizado",
      perfil: "ADMIN",
    },
    responses: [
      {
        id: "res-4-200",
        name: "200 OK - Usuário Atualizado",
        code: 200,
        statusText: "OK",
        body: {
          id: "usr_101",
          nome: "Alexander Gobbato Atualizado",
          email: "alexander@empresa.com",
          perfil: "ADMIN",
          atualizadoEm: "2026-09-02T11:50:00.000Z",
        },
      },
    ],
  },
  {
    id: "ep-5",
    method: "DELETE",
    path: "/api/v1/usuarios/:id",
    name: "Remover Usuário",
    description: "Exclui permanentemente ou desativa o usuário no sistema.",
    tag: "Usuários",
    headers: [
      { key: "Authorization", value: "Bearer {{token}}" },
    ],
    pathVariables: [
      { key: "id", value: "usr_103", description: "ID do usuário a remover" },
    ],
    responses: [
      {
        id: "res-5-204",
        name: "204 No Content - Sucesso na Remoção",
        code: 204,
        statusText: "No Content",
        body: "",
      },
    ],
  },
  {
    id: "ep-6",
    method: "POST",
    path: "/api/v1/auth/login",
    name: "Autenticação / Login",
    description: "Gera token de autenticação JWT a partir das credenciais de acesso.",
    tag: "Autenticação",
    headers: [
      { key: "Content-Type", value: "application/json" },
    ],
    body: {
      email: "alexander@empresa.com",
      senha: "SenhaSuperSegura123!",
    },
    responses: [
      {
        id: "res-6-200",
        name: "200 OK - Login Efetuado",
        code: 200,
        statusText: "OK",
        body: {
          token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
          tipo: "Bearer",
          expiraEm: 86400,
          usuario: {
            id: "usr_101",
            nome: "Alexander Gobbato",
            email: "alexander@empresa.com",
            perfil: "ADMIN",
          },
        },
      },
      {
        id: "res-6-401",
        name: "401 Unauthorized - Credenciais Inválidas",
        code: 401,
        statusText: "Unauthorized",
        body: { error: "AuthError", message: "Email ou senha incorretos." },
      },
    ],
  },
  {
    id: "ep-7",
    method: "GET",
    path: "/api/v1/relatorios/auditoria",
    name: "Exportar Logs de Auditoria",
    description: "Gera relatório analítico de ações dos usuários em formato JSON ou CSV.",
    tag: "Relatórios",
    headers: [
      { key: "Authorization", value: "Bearer {{token}}" },
    ],
    queryParams: [
      { key: "de", value: "2026-01-01", description: "Data de início (YYYY-MM-DD)" },
      { key: "ate", value: "2026-09-01", description: "Data de fim (YYYY-MM-DD)" },
      { key: "formato", value: "json", description: "Formato do resultado (json | csv)" },
    ],
    responses: [
      {
        id: "res-7-200",
        name: "200 OK - Relatório Gerado",
        code: 200,
        statusText: "OK",
        body: {
          periodo: { de: "2026-01-01", ate: "2026-09-01" },
          totalRegistros: 154,
          registros: [
            { timestamp: "2026-09-01T18:22:10Z", usuarioId: "usr_101", acao: "EXPORT_POSTMAN", ip: "192.168.1.10" },
          ],
        },
      },
    ],
  },
];

interface PostmanExporterProps {
  initialEndpoints?: AppEndpoint[];
  projectName?: string;
  baseUrlDefault?: string;
}

export default function PostmanExporter({
  initialEndpoints = MOCK_ENDPOINTS,
  projectName = "projeto-api",
  baseUrlDefault = "https://api.exemplo.com",
}: PostmanExporterProps) {
  // Estado dos endpoints e seleções
  const [endpoints] = useState<AppEndpoint[]>(initialEndpoints);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(initialEndpoints.map((ep) => ep.id))
  );

  // Filtros e Configurações
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedTag, setSelectedTag] = useState<string>("ALL");
  const [collectionName, setCollectionName] = useState<string>(
    `${projectName.toUpperCase()} - Postman Collection`
  );
  const [baseUrl, setBaseUrl] = useState<string>(baseUrlDefault);
  const [expandedEndpointId, setExpandedEndpointId] = useState<string | null>(null);

  // Estados de feedback e loading
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Referência para o checkbox mestre (indeterminate state)
  const masterCheckboxRef = useRef<HTMLInputElement>(null);

  // Lista única de tags para filtros
  const tags = useMemo(() => {
    const set = new Set<string>();
    endpoints.forEach((ep) => {
      if (ep.tag) set.add(ep.tag);
    });
    return Array.from(set);
  }, [endpoints]);

  // Endpoints filtrados por busca e tag
  const filteredEndpoints = useMemo(() => {
    return endpoints.filter((ep) => {
      const matchesTag = selectedTag === "ALL" || ep.tag === selectedTag;
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        ep.path.toLowerCase().includes(searchLower) ||
        (ep.name && ep.name.toLowerCase().includes(searchLower)) ||
        (ep.description && ep.description.toLowerCase().includes(searchLower)) ||
        ep.method.toLowerCase().includes(searchLower);
      return matchesTag && matchesSearch;
    });
  }, [endpoints, selectedTag, searchTerm]);

  // Controle do estado do checkbox Master (Marcar/Desmarcar todos)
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

  // Handlers de Seleção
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
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  /**
   * Função que executa o POST para a rota /api/export-postman,
   * recebe o Blob e cria um link temporário na DOM para disparar o download.
   */
  const handleExportPostman = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const endpointsToExport = endpoints.filter((ep) => selectedIds.has(ep.id));

    if (endpointsToExport.length === 0) {
      setErrorMessage("Por favor, selecione ao menos um endpoint para exportar.");
      return;
    }

    setIsLoading(true);

    try {
      const payload: ExportPostmanPayload = {
        collectionName: collectionName.trim() || `${projectName} Postman Collection`,
        collectionDescription: `Coleção oficial gerada a partir do projeto ${projectName}. Contém ${endpointsToExport.length} endpoint(s) selecionados.`,
        baseUrl: baseUrl.trim() || baseUrlDefault,
        endpoints: endpointsToExport,
      };

      const response = await fetch("/api/export-postman", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let errText = `Falha na requisição: HTTP ${response.status} ${response.statusText}`;
        try {
          const errorJson = (await response.json()) as { message?: string; error?: string };
          if (errorJson.message) errText = errorJson.message;
          else if (errorJson.error) errText = errorJson.error;
        } catch {}
        throw new Error(errText);
      }

      // 1. Recebe o Blob da resposta
      const blob = await response.blob();

      // 2. Extrai o nome do arquivo a partir do header Content-Disposition ou usa fallback
      const disposition = response.headers.get("Content-Disposition") || "";
      let filename = "projeto-api-postman.json";
      const filenameMatch = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
      if (filenameMatch && filenameMatch[1]) {
        filename = decodeURIComponent(filenameMatch[1]);
      } else if (collectionName) {
        const safeName = collectionName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        filename = `${safeName}.postman_collection.json`;
      }

      // 3. Cria a URL do objeto temporário
      const downloadUrl = window.URL.createObjectURL(blob);

      // 4. Cria o elemento <a> temporário na DOM
      const tempLink = document.createElement("a");
      tempLink.href = downloadUrl;
      tempLink.setAttribute("download", filename);
      tempLink.style.display = "none";
      document.body.appendChild(tempLink);

      // 5. Dispara o clique programático para download
      tempLink.click();

      // 6. Limpeza da DOM e liberação da memória
      document.body.removeChild(tempLink);
      window.URL.revokeObjectURL(downloadUrl);

      setSuccessMessage(
        `Coleção "${filename}" exportada e baixada com sucesso (${endpointsToExport.length} endpoints)!`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Ocorreu um erro ao gerar e baixar a Postman Collection.";
      console.error("[Postman Download Error]:", message);
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper para cor de badges de método HTTP
  const getMethodBadgeStyle = (method: string) => {
    switch (method.toUpperCase()) {
      case "GET":
        return "bg-emerald-50 text-emerald-700 border-emerald-300";
      case "POST":
        return "bg-blue-50 text-blue-700 border-blue-300";
      case "PUT":
        return "bg-amber-50 text-amber-700 border-amber-300";
      case "DELETE":
        return "bg-rose-50 text-rose-700 border-rose-300";
      case "PATCH":
        return "bg-purple-50 text-purple-700 border-purple-300";
      default:
        return "bg-gray-50 text-gray-700 border-gray-300";
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header com Branding e Ação Principal */}
      <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FF6C37] to-[#e0531c] flex items-center justify-center text-white shadow-md shadow-orange-500/20">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13.25 2c-.6 0-1.1.4-1.2 1l-1.5 7.5-3.6-3.6c-.4-.4-1.1-.4-1.5 0-.4.4-.4 1.1 0 1.5l4.8 4.8c.4.4 1 .5 1.5.2l7.2-4.3c.6-.4.8-1.1.5-1.7-.3-.6-1-.9-1.6-.6l-4.7 2.8.9-6.3c.1-.6-.3-1.3-.9-1.3zM4 19c0 .6.4 1 1 1h14c.6 0 1-.4 1-1s-.4-1-1-1H5c-.6 0-1 .4-1 1z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-[#1f1f1f] tracking-tight">
                  Exportador Postman Collection
                </h2>
                <span className="bg-orange-100 text-[#d9531e] text-xs font-bold px-2.5 py-0.5 rounded-full border border-orange-200">
                  v2.1.0 Schema
                </span>
              </div>
              <p className="text-[#5f6368] text-sm mt-0.5">
                Selecione os endpoints desejados e gere o arquivo JSON oficial pronto para importação no Postman.
              </p>
            </div>
          </div>

          {/* Botão de Exportação */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleExportPostman}
              disabled={isLoading || selectedIds.size === 0}
              id="export-postman-btn"
              className={`flex items-center gap-2.5 px-6 py-3.5 rounded-full font-bold text-sm shadow-md transition-all duration-200 cursor-pointer ${
                isLoading || selectedIds.size === 0
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                  : "bg-gradient-to-r from-[#FF6C37] to-[#e0531c] text-white hover:shadow-orange-500/30 hover:scale-[1.02] active:scale-[0.98]"
              }`}
            >
              {isLoading ? (
                <>
                  <svg
                    className="w-5 h-5 animate-spin text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Gerando Postman JSON...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                    />
                  </svg>
                  <span>Exportar Postman ({selectedIds.size})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mensagens de Feedback */}
        {errorMessage && (
          <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 flex-shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-500 hover:text-red-800 text-xs font-bold"
            >
              Fechar
            </button>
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
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-600 hover:text-emerald-900 text-xs font-bold"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Painel de Metadados da Coleção */}
        <div className="mt-6 pt-5 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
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
              Base URL (Variável Postman: <code className="text-orange-600 font-mono">{"{{baseUrl}}"}</code>)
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

      {/* Barra de Filtros e Busca */}
      <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          {/* Busca */}
          <div className="relative flex-1 w-full">
            <svg
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por path, nome ou descrição..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 transition"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Filtro por Tags */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            <button
              onClick={() => setSelectedTag("ALL")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition whitespace-nowrap ${
                selectedTag === "ALL"
                  ? "bg-[#1f1f1f] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Todas ({endpoints.length})
            </button>
            {tags.map((tag) => {
              const count = endpoints.filter((e) => e.tag === tag).length;
              return (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(tag)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-full transition whitespace-nowrap ${
                    selectedTag === tag
                      ? "bg-orange-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {tag} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Barra de Seleção em Massa */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs text-gray-500">
          <label className="flex items-center gap-2 cursor-pointer select-none font-medium text-gray-700">
            <input
              ref={masterCheckboxRef}
              type="checkbox"
              checked={allFilteredSelected}
              onChange={handleToggleSelectAll}
              className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer"
            />
            <span>
              {allFilteredSelected
                ? "Desmarcar todos os visíveis"
                : "Marcar todos os visíveis"}
            </span>
          </label>

          <div>
            <span className="font-bold text-gray-800">{selectedIds.size}</span> de{" "}
            <span className="font-bold text-gray-800">{endpoints.length}</span> endpoints selecionados
          </div>
        </div>
      </div>

      {/* Lista de Endpoints */}
      <div className="space-y-3">
        {filteredEndpoints.length === 0 ? (
          <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-12 text-center text-gray-400">
            <svg
              className="w-12 h-12 mx-auto mb-3 text-gray-300"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-base font-medium">Nenhum endpoint encontrado com os filtros atuais.</p>
            <button
              onClick={() => {
                setSearchTerm("");
                setSelectedTag("ALL");
              }}
              className="mt-3 text-sm text-blue-600 hover:underline font-semibold"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          filteredEndpoints.map((ep) => {
            const isSelected = selectedIds.has(ep.id);
            const isExpanded = expandedEndpointId === ep.id;

            return (
              <div
                key={ep.id}
                className={`bg-white border rounded-[20px] transition-all duration-200 shadow-sm ${
                  isSelected
                    ? "border-orange-200 ring-1 ring-orange-100"
                    : "border-[#e0e0e0] hover:border-gray-300"
                }`}
              >
                {/* Linha Principal do Endpoint */}
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    {/* Checkbox individual */}
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleSingle(ep.id)}
                      className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500 cursor-pointer flex-shrink-0"
                    />

                    {/* Badge do Método */}
                    <span
                      className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg border flex-shrink-0 ${getMethodBadgeStyle(
                        ep.method
                      )}`}
                    >
                      {ep.method.toUpperCase()}
                    </span>

                    {/* Path e Nome */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-semibold text-gray-900 truncate">
                          {ep.path}
                        </span>
                        {ep.tag && (
                          <span className="text-[11px] font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                            {ep.tag}
                          </span>
                        )}
                      </div>
                      {ep.name && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{ep.name}</p>
                      )}
                    </div>
                  </div>

                  {/* Ações / Detalhes */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => setExpandedEndpointId(isExpanded ? null : ep.id)}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition"
                      title="Ver detalhes da requisição e respostas"
                    >
                      <span>{isExpanded ? "Ocultar" : "Detalhes"}</span>
                      <svg
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Painel Expansível de Detalhes */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-gray-100 bg-gray-50/50 rounded-b-[20px] space-y-4 text-xs">
                    {ep.description && (
                      <div>
                        <span className="font-bold text-gray-700 block mb-1">Descrição:</span>
                        <p className="text-gray-600">{ep.description}</p>
                      </div>
                    )}

                    {/* Query Params & Path Variables */}
                    {((ep.queryParams && Object.keys(ep.queryParams).length > 0) ||
                      (ep.pathVariables && ep.pathVariables.length > 0)) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {ep.pathVariables && ep.pathVariables.length > 0 && (
                          <div>
                            <span className="font-bold text-gray-700 block mb-1">
                              Parâmetros de Path:
                            </span>
                            <div className="bg-white border rounded-lg p-2 space-y-1">
                              {ep.pathVariables.map((pv) => (
                                <div key={pv.key} className="flex items-center justify-between font-mono">
                                  <span className="text-orange-600 font-semibold">:{pv.key}</span>
                                  <span className="text-gray-500">{pv.value || "(variável)"}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {ep.queryParams && (
                          <div>
                            <span className="font-bold text-gray-700 block mb-1">
                              Query Parameters:
                            </span>
                            <div className="bg-white border rounded-lg p-2 space-y-1 font-mono">
                              {Array.isArray(ep.queryParams)
                                ? ep.queryParams.map((q) => (
                                    <div key={q.key} className="flex items-center justify-between">
                                      <span className="text-blue-600 font-semibold">{q.key}</span>
                                      <span className="text-gray-500">{q.value}</span>
                                    </div>
                                  ))
                                : Object.entries(ep.queryParams).map(([k, v]) => (
                                    <div key={k} className="flex items-center justify-between">
                                      <span className="text-blue-600 font-semibold">{k}</span>
                                      <span className="text-gray-500">{String(v)}</span>
                                    </div>
                                  ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Request Body */}
                    {ep.body && (
                      <div>
                        <span className="font-bold text-gray-700 block mb-1">Corpo da Requisição (JSON Body):</span>
                        <pre className="bg-gray-900 text-gray-100 p-3 rounded-xl overflow-x-auto font-mono text-[11px] leading-relaxed">
                          {typeof ep.body === "object"
                            ? JSON.stringify(ep.body, null, 2)
                            : ep.body}
                        </pre>
                      </div>
                    )}

                    {/* Response Examples */}
                    {ep.responses && ep.responses.length > 0 && (
                      <div>
                        <span className="font-bold text-gray-700 block mb-1">
                          Exemplos de Resposta ({ep.responses.length}):
                        </span>
                        <div className="space-y-2">
                          {ep.responses.map((res, idx) => (
                            <div key={res.id || idx} className="bg-white border rounded-xl p-3">
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="font-bold text-gray-800">{res.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    res.code >= 200 && res.code < 300
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-red-100 text-red-800"
                                  }`}
                                >
                                  {res.code} {res.statusText}
                                </span>
                              </div>
                              {res.body && (
                                <pre className="bg-gray-900 text-gray-100 p-2.5 rounded-lg overflow-x-auto font-mono text-[11px] max-h-40">
                                  {typeof res.body === "object"
                                    ? JSON.stringify(res.body, null, 2)
                                    : res.body}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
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
