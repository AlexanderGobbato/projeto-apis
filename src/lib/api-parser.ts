import { FormParamField } from "@/types/api-explorer";

/**
 * Extrai parâmetros de query a partir de strings como:
 * - "placa, historico (query)"
 * - "placa, historico (query), data_inicio, data_fim"
 * - "placa (string), status (query), limite (number)"
 * - "?param1=val1&param2=val2"
 */
export function parseQueryParams(requestStr: string | null | undefined): string[] {
  if (!requestStr || typeof requestStr !== "string") return [];

  const trimmed = requestStr.trim();
  if (!trimmed) return [];

  // Se for uma query string tradicional no formato "?a=1&b=2"
  if (trimmed.startsWith("?")) {
    const params = new URLSearchParams(trimmed.slice(1));
    return Array.from(params.keys());
  }

  // Se for um JSON stringificado em vez de texto simples
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "object" && parsed !== null) {
        return Object.keys(parsed);
      }
    } catch {
      // continua para o parser de texto
    }
  }

  // Remove parênteses e conteúdos que indiquem tags como (query), (path), (header), (string), etc.
  // Ex: "placa, historico (query)" -> "placa, historico"
  const sanitized = trimmed
    .replace(/\(\s*query\s*\)/gi, "")
    .replace(/\(\s*path\s*\)/gi, "")
    .replace(/\(\s*header\s*\)/gi, "")
    .replace(/\([^)]*\)/g, "") // remove quaisquer outros parênteses residuais
    .replace(/[{}\[\]]/g, "");

  // Divide por vírgula, quebra de linha ou ponto-e-vírgula
  const parts = sanitized
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter((p) => {
      if (!p) return false;
      const lower = p.toLowerCase();
      return lower !== "query" && lower !== "path" && lower !== "header" && lower !== "body";
    });

  // Remove duplicados e caracteres especiais indesejados
  const uniqueParams = Array.from(
    new Set(
      parts
        .map((p) => p.replace(/^[:?&]+/, "").trim())
        .filter((p) => p.length > 0 && /^[a-zA-Z0-9_\-\.]+$/.test(p))
    )
  );

  return uniqueParams;
}

/**
 * Extrai path parameters no formato ":param" ou "{param}" do path
 * Ex: "/api/v1/veiculos/:placa/multas/{id}" -> ["placa", "id"]
 */
export function extractPathParams(path: string | null | undefined): string[] {
  if (!path) return [];
  const params: string[] = [];

  // Regex para :param
  const colonMatches = path.match(/:([a-zA-Z0-9_]+)/g);
  if (colonMatches) {
    colonMatches.forEach((m) => params.push(m.slice(1)));
  }

  // Regex para {param}
  const braceMatches = path.match(/{([a-zA-Z0-9_]+)}/g);
  if (braceMatches) {
    braceMatches.forEach((m) => params.push(m.slice(1, -1)));
  }

  return Array.from(new Set(params));
}

/**
 * Realiza o parse seguro do body estruturado (JSON)
 */
export function parseRequestBody(requestStr: string | Record<string, any> | null | undefined): Record<string, any> {
  if (!requestStr) return {};

  if (typeof requestStr === "object" && requestStr !== null) {
    return requestStr;
  }

  if (typeof requestStr === "string") {
    const trimmed = requestStr.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed;
      }
      return { body: parsed };
    } catch {
      // Se não for um JSON válido, retorna como texto bruto em chave 'data' ou vazio
      return {};
    }
  }

  return {};
}

/**
 * Infere o tipo de input no HTML com base no valor fornecido no JSON
 */
export function inferInputType(value: any): "number" | "text" | "checkbox" | "textarea" {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "checkbox";
  if (typeof value === "object" && value !== null) return "textarea";
  
  if (typeof value === "string") {
    // Se a string for um número puro (ex: "123")
    if (/^-?\d+(\.\d+)?$/.test(value.trim()) && value.trim().length < 16) {
      return "number";
    }
    // Se for string longa com quebras de linha
    if (value.length > 80 || value.includes("\n")) {
      return "textarea";
    }
  }

  return "text";
}

/**
 * Gera campos dinâmicos a partir de um objeto JSON de request
 */
export function extractBodyFields(jsonObject: Record<string, any>): FormParamField[] {
  if (!jsonObject || typeof jsonObject !== "object") return [];

  return Object.keys(jsonObject).map((key) => {
    const val = jsonObject[key];
    const type = inferInputType(val);
    let defaultValue = val;

    if (type === "textarea" && typeof val === "object" && val !== null) {
      defaultValue = JSON.stringify(val, null, 2);
    } else if (val === null || val === undefined) {
      defaultValue = "";
    }

    return {
      key,
      label: key,
      type,
      defaultValue,
    };
  });
}

/**
 * Constrói a URL final de execução combinando baseUrl, path com substituição de path params e query params
 */
export function buildExecutionUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, any> = {},
  queryParams: Record<string, any> = {}
): string {
  // Limpa trailing/leading slashes
  let cleanBase = (baseUrl || "").trim().replace(/\/+$/, "");
  let cleanPath = (path || "").trim();

  if (!cleanPath.startsWith("/")) {
    cleanPath = `/${cleanPath}`;
  }

  // Substitui path params (:param ou {param})
  Object.keys(pathParams).forEach((paramKey) => {
    const value = encodeURIComponent(String(pathParams[paramKey] ?? ""));
    cleanPath = cleanPath
      .replace(new RegExp(`:${paramKey}\\b`, "g"), value)
      .replace(new RegExp(`{${paramKey}}`, "g"), value);
  });

  // Monta a base + path
  let fullUrl = `${cleanBase}${cleanPath}`;

  // Se não houver protocolo na URL, assegura formato válido
  if (fullUrl && !fullUrl.startsWith("http://") && !fullUrl.startsWith("https://")) {
    fullUrl = `https://${fullUrl.replace(/^\/+/, "")}`;
  }

  // Adiciona query params preenchidos
  const searchParams = new URLSearchParams();
  Object.keys(queryParams).forEach((paramKey) => {
    const value = queryParams[paramKey];
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(paramKey, String(value));
    }
  });

  const queryString = searchParams.toString();
  if (queryString) {
    fullUrl += (fullUrl.includes("?") ? "&" : "?") + queryString;
  }

  return fullUrl;
}

/**
 * Converte os dados do formulário de volta para o formato de body tipado (convertendo números e booleans)
 */
export function buildExecutionBody(
  formData: Record<string, any>,
  originalSchema: Record<string, any> = {}
): any {
  if (!formData || typeof formData !== "object") return formData;

  const result: Record<string, any> = {};

  Object.keys(formData).forEach((key) => {
    const rawVal = formData[key];
    const originalVal = originalSchema[key];

    if (rawVal === undefined || rawVal === null || rawVal === "") {
      return;
    }

    const type = inferInputType(originalVal !== undefined ? originalVal : rawVal);

    if (type === "number") {
      const num = Number(rawVal);
      result[key] = isNaN(num) ? rawVal : num;
    } else if (type === "checkbox") {
      result[key] = Boolean(rawVal);
    } else if (type === "textarea") {
      if (typeof rawVal === "string") {
        try {
          result[key] = JSON.parse(rawVal);
        } catch {
          result[key] = rawVal;
        }
      } else {
        result[key] = rawVal;
      }
    } else {
      result[key] = rawVal;
    }
  });

  return result;
}

/**
 * Formata um objeto/string de forma segura com identação para exibição no console
 */
export function formatJsonDisplay(data: any): string {
  if (data === undefined || data === null) return "";
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return data;
    }
  }
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
}
