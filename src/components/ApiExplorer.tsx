"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import {
  ApiExplorerEndpoint,
  RunnerRequestPayload,
  RunnerResponsePayload,
} from "@/types/api-explorer";
import {
  parseQueryParams,
  extractPathParams,
  parseRequestBody,
  extractBodyFields,
  buildExecutionUrl,
  buildExecutionBody,
  formatJsonDisplay,
} from "@/lib/api-parser";

interface ApiExplorerProps {
  endpoint: ApiExplorerEndpoint;
  onClose?: () => void;
}

export default function ApiExplorer({ endpoint, onClose }: ApiExplorerProps) {
  // 1. Estados de Configuração da Requisição
  const defaultBaseUrl = endpoint.projeto?.url_base || "https://api.exemplo.com";
  const [baseUrl, setBaseUrl] = useState<string>(defaultBaseUrl);
  const [customPath, setCustomPath] = useState<string>(endpoint.path || "/");
  const [selectedEnv, setSelectedEnv] = useState<"DEV" | "HML" | "PRD" | "CUSTOM">("DEV");
  const [authType, setAuthType] = useState<"none" | "bearer" | "basic" | "apikey">("none");
  const [authToken, setAuthToken] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"params" | "headers" | "auth" | "raw">("params");
  const [responseTab, setResponseTab] = useState<"body" | "headers" | "sent">("body");
  const [rawBodyMode, setRawBodyMode] = useState<boolean>(false);
  const [rawBodyContent, setRawBodyContent] = useState<string>(() => {
    if (endpoint.request) {
      return formatJsonDisplay(endpoint.request);
    }
    return "{}";
  });

  // Custom Headers
  const [customHeaders, setCustomHeaders] = useState<Array<{ key: string; value: string; enabled: boolean }>>([
    { key: "Accept", value: "application/json", enabled: true },
    { key: "Content-Type", value: "application/json", enabled: true },
  ]);

  // 2. Extração dinâmica de parâmetros
  const isGet = endpoint.metodo.toUpperCase() === "GET";
  const isDelete = endpoint.metodo.toUpperCase() === "DELETE";
  const isBodyMethod = ["POST", "PUT", "PATCH"].includes(endpoint.metodo.toUpperCase());

  // Path params extraídos de customPath (ex: :id ou {id})
  const pathParamKeys = useMemo(() => extractPathParams(customPath), [customPath]);

  // Query params extraídos do campo request (caso GET/DELETE)
  const queryParamKeys = useMemo(() => {
    if (isGet || isDelete) {
      return parseQueryParams(endpoint.request);
    }
    return [];
  }, [endpoint.request, isGet, isDelete]);

  // Objeto JSON extraído do campo request (caso POST/PUT/PATCH)
  const parsedJsonBody = useMemo(() => {
    if (isBodyMethod) {
      return parseRequestBody(endpoint.request);
    }
    return {};
  }, [endpoint.request, isBodyMethod]);

  // Campos de formulário gerados dinamicamente com inferência de tipos
  const bodyFields = useMemo(() => {
    return extractBodyFields(parsedJsonBody);
  }, [parsedJsonBody]);

  // 3. React Hook Form
  const { register, handleSubmit, reset, watch, setValue } = useForm<Record<string, any>>({
    defaultValues: useMemo(() => {
      const defaults: Record<string, any> = {};
      
      // Valores padrão para path params
      pathParamKeys.forEach((p) => {
        defaults[`_path_${p}`] = "";
      });

      // Valores padrão para query params
      queryParamKeys.forEach((q) => {
        defaults[`_query_${q}`] = "";
      });

      // Valores padrão para body params
      bodyFields.forEach((field) => {
        defaults[`_body_${field.key}`] = field.defaultValue;
      });

      return defaults;
    }, [pathParamKeys, queryParamKeys, bodyFields]),
  });

  // 4. Estados de Execução e Console
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [responseResult, setResponseResult] = useState<RunnerResponsePayload | null>(null);
  const [lastSentPayload, setLastSentPayload] = useState<RunnerRequestPayload | null>(null);
  const [copiedResponse, setCopiedResponse] = useState<boolean>(false);

  // Sincroniza formulário se endpoint mudar
  useEffect(() => {
    const defaults: Record<string, any> = {};
    pathParamKeys.forEach((p) => (defaults[`_path_${p}`] = ""));
    queryParamKeys.forEach((q) => (defaults[`_query_${q}`] = ""));
    bodyFields.forEach((field) => (defaults[`_body_${field.key}`] = field.defaultValue));
    reset(defaults);
  }, [endpoint, pathParamKeys, queryParamKeys, bodyFields, reset]);

  // 5. Montagem dos Headers Consolidados
  const buildConsolidatedHeaders = (): Record<string, string> => {
    const headersMap: Record<string, string> = {};

    customHeaders.forEach((h) => {
      if (h.enabled && h.key.trim()) {
        headersMap[h.key.trim()] = h.value;
      }
    });

    if (authType === "bearer" && authToken.trim()) {
      headersMap["Authorization"] = `Bearer ${authToken.trim()}`;
    } else if (authType === "apikey" && authToken.trim()) {
      headersMap["x-api-key"] = authToken.trim();
    }

    return headersMap;
  };

  // 6. Submissão do Formulário
  const onSubmit = async (formData: Record<string, any>) => {
    setIsLoading(true);
    setResponseResult(null);

    try {
      // Separa path params, query params e body
      const pathParams: Record<string, any> = {};
      const queryParams: Record<string, any> = {};
      const bodyParams: Record<string, any> = {};

      Object.keys(formData).forEach((key) => {
        if (key.startsWith("_path_")) {
          const actualKey = key.replace("_path_", "");
          pathParams[actualKey] = formData[key];
        } else if (key.startsWith("_query_")) {
          const actualKey = key.replace("_query_", "");
          queryParams[actualKey] = formData[key];
        } else if (key.startsWith("_body_")) {
          const actualKey = key.replace("_body_", "");
          bodyParams[actualKey] = formData[key];
        }
      });

      // Monta URL
      const finalUrl = buildExecutionUrl(baseUrl, customPath, pathParams, queryParams);

      // Monta Body
      let finalBody: any = undefined;
      if (isBodyMethod) {
        if (rawBodyMode) {
          try {
            finalBody = JSON.parse(rawBodyContent);
          } catch {
            finalBody = rawBodyContent;
          }
        } else {
          finalBody = buildExecutionBody(bodyParams, parsedJsonBody);
        }
      }

      // Monta Payload para o Route Handler Proxy (/api/runner)
      const requestPayload: RunnerRequestPayload = {
        url: finalUrl,
        method: endpoint.metodo.toUpperCase(),
        headers: buildConsolidatedHeaders(),
        body: finalBody,
      };

      setLastSentPayload(requestPayload);

      // Dispara requisição ao Route Handler do Next.js
      const res = await fetch("/api/runner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });

      const data: RunnerResponsePayload = await res.json();
      setResponseResult(data);
    } catch (err: any) {
      setResponseResult({
        status: 500,
        statusText: "Client Error",
        timeMs: 0,
        headers: {},
        data: { error: err.message || "Falha ao processar requisição no cliente." },
        isError: true,
        error: err.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Copiar resposta para Clipboard
  const handleCopyResponse = () => {
    if (!responseResult) return;
    const text = typeof responseResult.data === "object"
      ? JSON.stringify(responseResult.data, null, 2)
      : String(responseResult.data ?? "");
    navigator.clipboard.writeText(text);
    setCopiedResponse(true);
    setTimeout(() => setCopiedResponse(false), 2000);
  };

  // Helper para cor do status HTTP
  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return "bg-[#e6f4ea] text-[#1e8e3e] border-[#ceead6]";
    if (status >= 300 && status < 400) return "bg-[#e8f0fe] text-[#1a73e8] border-[#d2e3fc]";
    if (status >= 400 && status < 500) return "bg-[#fef7e0] text-[#b06000] border-[#fce8b2]";
    return "bg-[#fde8e8] text-[#d93025] border-[#fad2cf]";
  };

  // Helper para cor do Método HTTP
  const getMethodBadgeColor = (method: string) => {
    switch (method.toUpperCase()) {
      case "GET": return "bg-[#e8f0fe] text-[#1a73e8] border-[#d2e3fc]";
      case "POST": return "bg-[#e6f4ea] text-[#1e8e3e] border-[#ceead6]";
      case "PUT": return "bg-[#fef7e0] text-[#b06000] border-[#fce8b2]";
      case "DELETE": return "bg-[#fde8e8] text-[#d93025] border-[#fad2cf]";
      case "PATCH": return "bg-[#f3e8fd] text-[#9334e6] border-[#e9d5ff]";
      default: return "bg-[#f1f3f4] text-[#5f6368] border-[#e0e0e0]";
    }
  };

  return (
    <div className="bg-white rounded-[28px] border border-[#e0e0e0] shadow-xl overflow-hidden flex flex-col max-w-5xl mx-auto w-full transition-all">
      {/* ─── CABEÇALHO DO EXPLORER ─── */}
      <div className="p-6 border-b border-[#e0e0e0] bg-[#fafbfc] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#1a73e8] text-white flex items-center justify-center font-bold text-sm shadow-sm">
            ⚡
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#1f1f1f]">API Explorer</h2>
              {endpoint.projeto?.nome_projeto && (
                <span className="text-xs bg-[#e8f0fe] text-[#1a73e8] px-2.5 py-0.5 rounded-full font-semibold">
                  {endpoint.projeto.nome_projeto}
                </span>
              )}
            </div>
            <p className="text-xs text-[#5f6368] mt-0.5">
              Execute requisições diretas e teste os contratos e payloads com segurança (Sem CORS).
            </p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-2 text-[#5f6368] hover:text-[#1f1f1f] hover:bg-[#f1f3f4] rounded-full transition-colors"
            title="Fechar Explorer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* ─── BARRA DE ENDPOINT E DISPARO ─── */}
      <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch gap-2 bg-[#f1f3f4] p-2 rounded-2xl border border-[#e0e0e0] focus-within:ring-2 focus-within:ring-[#1a73e8] transition-all">
            {/* Método HTTP */}
            <span
              className={`flex items-center justify-center font-bold text-xs uppercase px-4 py-2.5 rounded-xl border ${getMethodBadgeColor(
                endpoint.metodo
              )}`}
            >
              {endpoint.metodo}
            </span>

            {/* URL Base + Path */}
            <div className="flex-1 flex items-center gap-1 bg-white px-3 py-1.5 rounded-xl border border-[#e0e0e0]">
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.dominio.com"
                className="w-48 sm:w-60 text-xs font-mono text-[#5f6368] border-r border-[#e0e0e0] pr-2 focus:outline-none"
                title="URL Base da API"
              />
              <input
                type="text"
                value={customPath}
                onChange={(e) => setCustomPath(e.target.value)}
                placeholder="/api/v1/recurso"
                className="flex-1 text-xs font-mono font-medium text-[#1f1f1f] pl-2 focus:outline-none"
                title="Path do endpoint"
              />
            </div>

            {/* Botão de Envio */}
            <button
              type="submit"
              disabled={isLoading}
              className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs text-white transition-all shadow-md ${
                isLoading
                  ? "bg-[#8ab4f8] cursor-not-allowed"
                  : "bg-[#1a73e8] hover:bg-[#1b66c9] active:scale-95"
              }`}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Executando...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                  <span>Enviar</span>
                </>
              )}
            </button>
          </div>

          {/* Seletor de Ambiente Rápido */}
          <div className="flex items-center gap-2 text-xs text-[#5f6368]">
            <span className="font-semibold">Ambientes:</span>
            <button
              type="button"
              onClick={() => {
                setSelectedEnv("DEV");
                if (endpoint.projeto?.url_base) setBaseUrl(endpoint.projeto.url_base);
              }}
              className={`px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${
                selectedEnv === "DEV"
                  ? "bg-[#e8f0fe] text-[#1a73e8] border-[#1a73e8]"
                  : "bg-white text-[#70757a] border-[#e0e0e0] hover:bg-[#f8f9fa]"
              }`}
            >
              DEV {endpoint.publicado_dev ? "✓" : ""}
            </button>
            <button
              type="button"
              onClick={() => setSelectedEnv("HML")}
              className={`px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${
                selectedEnv === "HML"
                  ? "bg-[#fef7e0] text-[#b06000] border-[#b06000]"
                  : "bg-white text-[#70757a] border-[#e0e0e0] hover:bg-[#f8f9fa]"
              }`}
            >
              HML {endpoint.publicado_hml ? "✓" : ""}
            </button>
            <button
              type="button"
              onClick={() => setSelectedEnv("PRD")}
              className={`px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${
                selectedEnv === "PRD"
                  ? "bg-[#e6f4ea] text-[#1e8e3e] border-[#1e8e3e]"
                  : "bg-white text-[#70757a] border-[#e0e0e0] hover:bg-[#f8f9fa]"
              }`}
            >
              PRD {endpoint.publicado_prd ? "✓" : ""}
            </button>
          </div>
        </div>

        {/* ─── NAVEGAÇÃO DE ABAS DE CONFIGURAÇÃO ─── */}
        <div className="border-b border-[#e0e0e0] flex items-center justify-between">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("params")}
              className={`pb-3 text-xs font-bold transition-all relative ${
                activeTab === "params"
                  ? "text-[#1a73e8] border-b-2 border-[#1a73e8]"
                  : "text-[#5f6368] hover:text-[#1f1f1f]"
              }`}
            >
              {isGet || isDelete ? "Parâmetros (Query & Path)" : "Body (Parâmetros)"}
              {(queryParamKeys.length > 0 || pathParamKeys.length > 0 || bodyFields.length > 0) && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#f1f3f4] text-[#444746] text-[10px]">
                  {isGet || isDelete
                    ? queryParamKeys.length + pathParamKeys.length
                    : bodyFields.length + pathParamKeys.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("headers")}
              className={`pb-3 text-xs font-bold transition-all ${
                activeTab === "headers"
                  ? "text-[#1a73e8] border-b-2 border-[#1a73e8]"
                  : "text-[#5f6368] hover:text-[#1f1f1f]"
              }`}
            >
              Headers ({customHeaders.filter((h) => h.enabled).length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("auth")}
              className={`pb-3 text-xs font-bold transition-all ${
                activeTab === "auth"
                  ? "text-[#1a73e8] border-b-2 border-[#1a73e8]"
                  : "text-[#5f6368] hover:text-[#1f1f1f]"
              }`}
            >
              Autenticação {authType !== "none" ? `(${authType})` : ""}
            </button>
          </div>

          {isBodyMethod && activeTab === "params" && (
            <button
              type="button"
              onClick={() => setRawBodyMode(!rawBodyMode)}
              className="text-[11px] text-[#1a73e8] font-semibold hover:underline flex items-center gap-1"
            >
              {rawBodyMode ? "Mudar para Modo Formulário" : "Mudar para JSON Raw"}
            </button>
          )}
        </div>

        {/* ─── CONTEÚDO DAS ABAS ─── */}
        <div className="min-h-[160px]">
          {/* ABA 1: PARÂMETROS / BODY */}
          {activeTab === "params" && (
            <div className="space-y-6">
              {/* Path Parameters (Se houver :id ou {id}) */}
              {pathParamKeys.length > 0 && (
                <div className="space-y-2 bg-[#f8f9fa] p-4 rounded-2xl border border-[#e0e0e0]">
                  <h4 className="text-xs font-bold text-[#5f6368] uppercase tracking-wider">
                    Path Parameters
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {pathParamKeys.map((param) => (
                      <div key={param} className="space-y-1">
                        <label className="text-xs font-mono font-semibold text-[#1f1f1f] flex items-center gap-1">
                          <span className="text-[#1a73e8]">:{param}</span>
                        </label>
                        <input
                          type="text"
                          {...register(`_path_${param}`)}
                          placeholder={`Valor para ${param}...`}
                          className="w-full px-3 py-2 bg-white border border-[#e0e0e0] rounded-xl text-xs font-mono text-[#1f1f1f] focus:ring-1 focus:ring-[#1a73e8] outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Modo GET / DELETE: Renderiza Query Params */}
              {(isGet || isDelete) && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#5f6368] uppercase tracking-wider">
                      Query Parameters (Extraídos do Request)
                    </h4>
                    <span className="text-[11px] text-[#70757a]">
                      {queryParamKeys.length} parâmetro(s) detectado(s)
                    </span>
                  </div>

                  {queryParamKeys.length === 0 ? (
                    <div className="p-6 bg-[#f8f9fa] border border-dashed border-[#e0e0e0] rounded-2xl text-center text-xs text-[#70757a]">
                      Nenhum parâmetro de query extraído do cadastro deste endpoint. Você pode editar o Path acima livremente.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {queryParamKeys.map((paramName) => (
                        <div
                          key={paramName}
                          className="bg-[#f8f9fa] p-3.5 rounded-2xl border border-[#e0e0e0] hover:border-[#1a73e8] transition-colors"
                        >
                          <label className="block text-xs font-mono font-bold text-[#1f1f1f] mb-1.5">
                            {paramName}
                          </label>
                          <input
                            type="text"
                            {...register(`_query_${paramName}`)}
                            placeholder={`Valor de ${paramName}...`}
                            className="w-full px-3 py-2 bg-white border border-[#e0e0e0] rounded-xl text-xs font-mono text-[#1f1f1f] focus:ring-2 focus:ring-[#1a73e8] outline-none transition-all"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Modo POST / PUT / PATCH: Modo Formulário vs Modo Raw JSON */}
              {isBodyMethod && (
                <div>
                  {rawBodyMode ? (
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <label className="font-bold text-[#5f6368]">JSON Payload (Raw):</label>
                        <button
                          type="button"
                          onClick={() => setRawBodyContent(formatJsonDisplay(rawBodyContent))}
                          className="text-[#1a73e8] hover:underline"
                        >
                          Formatar JSON
                        </button>
                      </div>
                      <textarea
                        rows={8}
                        value={rawBodyContent}
                        onChange={(e) => setRawBodyContent(e.target.value)}
                        className="w-full p-4 bg-[#f8f9fa] border border-[#e0e0e0] rounded-2xl font-mono text-xs text-[#1f1f1f] focus:bg-white focus:ring-2 focus:ring-[#1a73e8] outline-none"
                        placeholder='{ "chave": "valor" }'
                      />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-[#5f6368] uppercase tracking-wider">
                          Campos do Payload JSON (Modo Formulário Avançado)
                        </h4>
                        <span className="text-[11px] text-[#70757a]">
                          Tipos inferidos automaticamente do schema
                        </span>
                      </div>

                      {bodyFields.length === 0 ? (
                        <div className="p-6 bg-[#f8f9fa] border border-dashed border-[#e0e0e0] rounded-2xl text-center text-xs text-[#70757a]">
                          Nenhum schema JSON estruturado encontrado no cadastro deste recurso. Use o "Modo JSON Raw" para informar o payload manualmente.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {bodyFields.map((field) => (
                            <div
                              key={field.key}
                              className="bg-[#f8f9fa] p-3.5 rounded-2xl border border-[#e0e0e0] hover:border-[#1a73e8] transition-colors"
                            >
                              <div className="flex justify-between items-center mb-1.5">
                                <label className="text-xs font-mono font-bold text-[#1f1f1f]">
                                  {field.label}
                                </label>
                                <span className="text-[10px] font-semibold uppercase bg-white border border-[#e0e0e0] text-[#5f6368] px-2 py-0.5 rounded-full">
                                  {field.type}
                                </span>
                              </div>

                              {field.type === "checkbox" ? (
                                <label className="flex items-center gap-2 cursor-pointer mt-2 text-xs font-medium text-[#444746]">
                                  <input
                                    type="checkbox"
                                    {...register(`_body_${field.key}`)}
                                    className="w-4 h-4 rounded text-[#1a73e8] focus:ring-[#1a73e8]"
                                  />
                                  <span>Habilitado (true / false)</span>
                                </label>
                              ) : field.type === "textarea" ? (
                                <textarea
                                  rows={3}
                                  {...register(`_body_${field.key}`)}
                                  className="w-full px-3 py-2 bg-white border border-[#e0e0e0] rounded-xl text-xs font-mono text-[#1f1f1f] focus:ring-2 focus:ring-[#1a73e8] outline-none"
                                />
                              ) : (
                                <input
                                  type={field.type === "number" ? "number" : "text"}
                                  step="any"
                                  {...register(`_body_${field.key}`)}
                                  placeholder={`Valor para ${field.key}...`}
                                  className="w-full px-3 py-2 bg-white border border-[#e0e0e0] rounded-xl text-xs font-mono text-[#1f1f1f] focus:ring-2 focus:ring-[#1a73e8] outline-none transition-all"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ABA 2: HEADERS */}
          {activeTab === "headers" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-[#5f6368] uppercase tracking-wider">
                  Cabeçalhos HTTP (Headers)
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setCustomHeaders([...customHeaders, { key: "", value: "", enabled: true }])
                  }
                  className="text-xs text-[#1a73e8] font-bold hover:underline"
                >
                  + Adicionar Header
                </button>
              </div>

              <div className="space-y-2">
                {customHeaders.map((header, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={header.enabled}
                      onChange={(e) => {
                        const updated = [...customHeaders];
                        updated[index].enabled = e.target.checked;
                        setCustomHeaders(updated);
                      }}
                      className="w-4 h-4 text-[#1a73e8] rounded"
                    />
                    <input
                      type="text"
                      value={header.key}
                      onChange={(e) => {
                        const updated = [...customHeaders];
                        updated[index].key = e.target.value;
                        setCustomHeaders(updated);
                      }}
                      placeholder="Header Name (ex: X-Custom-Key)"
                      className="w-1/3 px-3 py-2 bg-[#f8f9fa] border border-[#e0e0e0] rounded-xl text-xs font-mono text-[#1f1f1f] focus:bg-white focus:ring-1 focus:ring-[#1a73e8] outline-none"
                    />
                    <input
                      type="text"
                      value={header.value}
                      onChange={(e) => {
                        const updated = [...customHeaders];
                        updated[index].value = e.target.value;
                        setCustomHeaders(updated);
                      }}
                      placeholder="Value"
                      className="flex-1 px-3 py-2 bg-[#f8f9fa] border border-[#e0e0e0] rounded-xl text-xs font-mono text-[#1f1f1f] focus:bg-white focus:ring-1 focus:ring-[#1a73e8] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomHeaders(customHeaders.filter((_, i) => i !== index))}
                      className="text-[#d93025] hover:bg-[#fde8e8] p-2 rounded-lg text-xs"
                      title="Remover Header"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA 3: AUTENTICAÇÃO */}
          {activeTab === "auth" && (
            <div className="space-y-4 max-w-lg">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#5f6368] uppercase tracking-wider block">
                  Tipo de Autenticação
                </label>
                <select
                  value={authType}
                  onChange={(e: any) => setAuthType(e.target.value)}
                  className="w-full bg-[#f8f9fa] border border-[#e0e0e0] rounded-xl px-4 py-2.5 text-xs text-[#1f1f1f] focus:bg-white focus:ring-2 focus:ring-[#1a73e8] outline-none"
                >
                  <option value="none">Nenhuma Autenticação</option>
                  <option value="bearer">Bearer Token (JWT / OAuth2)</option>
                  <option value="apikey">API Key (x-api-key)</option>
                </select>
              </div>

              {authType !== "none" && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#5f6368] uppercase tracking-wider block">
                    {authType === "bearer" ? "Token Bearer" : "Chave da API"}
                  </label>
                  <input
                    type="password"
                    value={authToken}
                    onChange={(e) => setAuthToken(e.target.value)}
                    placeholder={
                      authType === "bearer" ? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." : "sk_test_..."
                    }
                    className="w-full bg-[#f8f9fa] border border-[#e0e0e0] rounded-xl px-4 py-2.5 text-xs font-mono text-[#1f1f1f] focus:bg-white focus:ring-2 focus:ring-[#1a73e8] outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </form>

      {/* ─── SEÇÃO DE CONSOLE / RESPOSTA ─── */}
      <div className="border-t border-[#e0e0e0] bg-[#1a1c1e] text-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9aa0a6] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34a853] animate-pulse"></span>
              Console de Resposta
            </span>

            {/* Badges de Status e Latência */}
            {responseResult && (
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full border ${getStatusColor(
                    responseResult.status
                  )}`}
                >
                  {responseResult.status} {responseResult.statusText}
                </span>
                <span className="text-xs font-mono text-[#9aa0a6] bg-[#2d3135] px-2.5 py-1 rounded-full border border-[#3c4043]">
                  ⏱ {responseResult.timeMs} ms
                </span>
              </div>
            )}
          </div>

          {/* Ações do Console */}
          {responseResult && (
            <div className="flex items-center gap-2">
              <div className="flex bg-[#2d3135] p-0.5 rounded-lg border border-[#3c4043]">
                <button
                  type="button"
                  onClick={() => setResponseTab("body")}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    responseTab === "body" ? "bg-[#1a73e8] text-white" : "text-[#9aa0a6] hover:text-white"
                  }`}
                >
                  Body
                </button>
                <button
                  type="button"
                  onClick={() => setResponseTab("headers")}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    responseTab === "headers" ? "bg-[#1a73e8] text-white" : "text-[#9aa0a6] hover:text-white"
                  }`}
                >
                  Headers
                </button>
                <button
                  type="button"
                  onClick={() => setResponseTab("sent")}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    responseTab === "sent" ? "bg-[#1a73e8] text-white" : "text-[#9aa0a6] hover:text-white"
                  }`}
                >
                  Requisição Enviada
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyResponse}
                className="px-3 py-1 text-xs bg-[#2d3135] hover:bg-[#3c4043] border border-[#3c4043] rounded-lg text-[#e8eaed] font-medium transition flex items-center gap-1.5"
              >
                {copiedResponse ? "✓ Copiado!" : "Copiar"}
              </button>
            </div>
          )}
        </div>

        {/* Visualização de Resposta */}
        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#9aa0a6]">
            <svg className="animate-spin h-8 w-8 text-[#8ab4f8]" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span className="text-xs font-mono">Aguardando resposta do servidor remoto...</span>
          </div>
        ) : !responseResult ? (
          <div className="py-10 text-center text-xs text-[#5f6368] font-mono bg-[#111214] rounded-2xl border border-[#2d3135]">
            Nenhuma requisição enviada ainda. Preencha os parâmetros e clique em "Enviar".
          </div>
        ) : (
          <div className="bg-[#111214] border border-[#2d3135] rounded-2xl overflow-hidden">
            {/* Tab: Response Body */}
            {responseTab === "body" && (
              <pre className="p-4 text-xs font-mono text-[#8ab4f8] overflow-x-auto max-h-[350px] leading-relaxed select-text">
                <code>{formatJsonDisplay(responseResult.data)}</code>
              </pre>
            )}

            {/* Tab: Response Headers */}
            {responseTab === "headers" && (
              <div className="p-4 max-h-[350px] overflow-y-auto">
                <table className="w-full text-xs font-mono text-left">
                  <thead>
                    <tr className="text-[#9aa0a6] border-b border-[#2d3135]">
                      <th className="pb-2 font-semibold">Header</th>
                      <th className="pb-2 font-semibold">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2d3135] text-[#e8eaed]">
                    {Object.entries(responseResult.headers).map(([key, val]) => (
                      <tr key={key}>
                        <td className="py-1.5 text-[#8ab4f8] pr-4 font-bold">{key}</td>
                        <td className="py-1.5 break-all">{val}</td>
                      </tr>
                    ))}
                    {Object.keys(responseResult.headers).length === 0 && (
                      <tr>
                        <td colSpan={2} className="py-4 text-center text-[#5f6368]">
                          Nenhum header retornado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab: Request Sent */}
            {responseTab === "sent" && lastSentPayload && (
              <div className="p-4 text-xs font-mono space-y-3">
                <div>
                  <span className="text-[#9aa0a6]">URL Final:</span>
                  <div className="text-[#34a853] font-bold break-all mt-1">{lastSentPayload.url}</div>
                </div>
                <div>
                  <span className="text-[#9aa0a6]">Método:</span>
                  <div className="text-white font-bold mt-0.5">{lastSentPayload.method}</div>
                </div>
                <div>
                  <span className="text-[#9aa0a6]">Headers Enviados:</span>
                  <pre className="text-[#e8eaed] bg-[#1a1c1e] p-2 rounded-lg mt-1 overflow-x-auto">
                    <code>{JSON.stringify(lastSentPayload.headers, null, 2)}</code>
                  </pre>
                </div>
                {lastSentPayload.body && (
                  <div>
                    <span className="text-[#9aa0a6]">Body Enviado:</span>
                    <pre className="text-[#e8eaed] bg-[#1a1c1e] p-2 rounded-lg mt-1 overflow-x-auto">
                      <code>{formatJsonDisplay(lastSentPayload.body)}</code>
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
