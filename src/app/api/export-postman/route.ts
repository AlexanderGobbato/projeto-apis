import { NextRequest, NextResponse } from "next/server";
import {
  AppEndpoint,
  ExportPostmanPayload,
  PostmanCollection,
  PostmanItem,
  PostmanItemGroup,
  PostmanRequest,
  PostmanResponseExample,
  PostmanHeaderItem,
  PostmanUrlQuery,
  PostmanUrlVariable,
} from "@/types/postman";

export const dynamic = "force-dynamic";

/**
 * Mapeia códigos de status HTTP comuns para seus respectivos textos padrões
 */
const HTTP_STATUS_NAMES: Record<number, string> = {
  200: "OK",
  201: "Created",
  202: "Accepted",
  204: "No Content",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  422: "Unprocessable Entity",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
};

/**
 * Normaliza os headers do endpoint para o formato esperado pelo Postman v2.1.0
 */
function normalizeHeaders(
  headers?: AppEndpoint["headers"],
  hasBody?: boolean
): PostmanHeaderItem[] {
  const result: PostmanHeaderItem[] = [];
  let hasContentType = false;

  if (Array.isArray(headers)) {
    for (const h of headers) {
      if (h && typeof h.key === "string" && h.key.trim()) {
        const isContentType = h.key.toLowerCase() === "content-type";
        if (isContentType) hasContentType = true;
        result.push({
          key: h.key,
          value: String(h.value ?? ""),
          type: "text",
          description: h.description,
          disabled: h.disabled,
        });
      }
    }
  } else if (headers && typeof headers === "object") {
    for (const [key, value] of Object.entries(headers)) {
      if (key && key.trim()) {
        const isContentType = key.toLowerCase() === "content-type";
        if (isContentType) hasContentType = true;
        result.push({
          key,
          value: String(value ?? ""),
          type: "text",
        });
      }
    }
  }

  // Se tiver payload no body e o Content-Type não tiver sido especificado explicitamente, adiciona application/json
  if (hasBody && !hasContentType) {
    result.unshift({
      key: "Content-Type",
      value: "application/json",
      type: "text",
    });
  }

  return result;
}

/**
 * Normaliza os query params para o formato Postman URL Query
 */
function normalizeQueryParams(queryParams?: AppEndpoint["queryParams"]): PostmanUrlQuery[] {
  const result: PostmanUrlQuery[] = [];

  if (Array.isArray(queryParams)) {
    for (const q of queryParams) {
      if (q && typeof q.key === "string" && q.key.trim()) {
        result.push({
          key: q.key,
          value: String(q.value ?? ""),
          description: q.description,
          disabled: q.disabled,
        });
      }
    }
  } else if (queryParams && typeof queryParams === "object") {
    for (const [key, value] of Object.entries(queryParams)) {
      if (key && key.trim()) {
        result.push({
          key,
          value: String(value ?? ""),
        });
      }
    }
  }

  return result;
}

/**
 * Extrai e normaliza a URL, variáveis de path e query params para Postman Schema v2.1.0
 */
function buildPostmanUrl(
  path: string,
  queryParams: PostmanUrlQuery[],
  pathVariables?: AppEndpoint["pathVariables"]
): {
  raw: string;
  host: string[];
  path: string[];
  query: PostmanUrlQuery[];
  variable: PostmanUrlVariable[];
} {
  // Converte formatação OpenAPI {param} para Postman :param
  let cleanPath = (path || "/").trim();
  cleanPath = cleanPath.replace(/\{([a-zA-Z0-9_-]+)\}/g, ":$1");

  // Divide o caminho em segmentos
  const pathSegments = cleanPath
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter((segment) => segment.length > 0);

  // Extrai variáveis de caminho (:param)
  const detectedVariables: PostmanUrlVariable[] = [];
  const registeredVarKeys = new Set<string>();

  for (const segment of pathSegments) {
    if (segment.startsWith(":")) {
      const varKey = segment.slice(1);
      if (varKey && !registeredVarKeys.has(varKey)) {
        registeredVarKeys.add(varKey);
        
        // Verifica se veio alguma definição específica nas pathVariables do endpoint
        const customVar = pathVariables?.find((v) => v.key === varKey);
        detectedVariables.push({
          key: varKey,
          value: customVar?.value || "",
          description: customVar?.description || `Parâmetro de caminho ${varKey}`,
        });
      }
    }
  }

  // Monta a URL raw com {{baseUrl}}
  let rawUrl = `{{baseUrl}}/${pathSegments.join("/")}`;

  // Adiciona query params na URL raw caso existam
  if (queryParams.length > 0) {
    const activeParams = queryParams.filter((q) => !q.disabled);
    if (activeParams.length > 0) {
      const queryString = activeParams
        .map((q) => `${encodeURIComponent(q.key)}=${encodeURIComponent(q.value)}`)
        .join("&");
      rawUrl += `?${queryString}`;
    }
  }

  return {
    raw: rawUrl,
    host: ["{{baseUrl}}"],
    path: pathSegments,
    query: queryParams.length > 0 ? queryParams : undefined as any,
    variable: detectedVariables.length > 0 ? detectedVariables : undefined as any,
  };
}

/**
 * Formata o body do request para Postman v2.1.0 (modo raw JSON)
 */
function buildRequestBody(
  method: string,
  body?: AppEndpoint["body"],
  requestFallback?: string | null
): {
  bodyObject?: {
    mode: "raw";
    raw: string;
    options: { raw: { language: "json" } };
  };
  hasBody: boolean;
} {
  const upperMethod = method.toUpperCase();
  if (upperMethod === "GET" || upperMethod === "HEAD") {
    return { hasBody: false };
  }

  let rawContent: string | null = null;

  if (body !== undefined && body !== null) {
    if (typeof body === "object") {
      try {
        rawContent = JSON.stringify(body, null, 2);
      } catch {
        rawContent = String(body);
      }
    } else if (typeof body === "string" && body.trim() !== "") {
      try {
        // Formata com identação se for JSON válido
        const parsed = JSON.parse(body);
        rawContent = JSON.stringify(parsed, null, 2);
      } catch {
        rawContent = body;
      }
    }
  } else if (requestFallback && typeof requestFallback === "string" && requestFallback.trim() !== "") {
    try {
      const parsed = JSON.parse(requestFallback);
      rawContent = JSON.stringify(parsed, null, 2);
    } catch {
      rawContent = requestFallback;
    }
  }

  if (rawContent && rawContent.trim() !== "") {
    return {
      hasBody: true,
      bodyObject: {
        mode: "raw",
        raw: rawContent,
        options: {
          raw: {
            language: "json",
          },
        },
      },
    };
  }

  return { hasBody: false };
}

/**
 * Converte exemplos de respostas do endpoint para o schema Postman
 */
function buildResponseExamples(
  endpoint: AppEndpoint,
  postmanRequest: PostmanRequest
): PostmanResponseExample[] {
  const responses: PostmanResponseExample[] = [];

  if (Array.isArray(endpoint.responses) && endpoint.responses.length > 0) {
    for (const res of endpoint.responses) {
      const statusCode = res.code || 200;
      const statusText = res.statusText || HTTP_STATUS_NAMES[statusCode] || "OK";

      let responseBodyStr = "";
      if (typeof res.body === "object" && res.body !== null) {
        responseBodyStr = JSON.stringify(res.body, null, 2);
      } else if (typeof res.body === "string") {
        try {
          const parsed = JSON.parse(res.body);
          responseBodyStr = JSON.stringify(parsed, null, 2);
        } catch {
          responseBodyStr = res.body;
        }
      }

      // Headers da resposta
      const responseHeaders: PostmanHeaderItem[] = [
        {
          key: "Content-Type",
          value: "application/json",
        },
      ];

      if (res.headers) {
        if (Array.isArray(res.headers)) {
          for (const h of res.headers) {
            if (h && h.key) {
              responseHeaders.push({
                key: h.key,
                value: String(h.value ?? ""),
              });
            }
          }
        } else if (typeof res.headers === "object") {
          for (const [k, v] of Object.entries(res.headers)) {
            responseHeaders.push({
              key: k,
              value: String(v ?? ""),
            });
          }
        }
      }

      responses.push({
        name: res.name || `${statusCode} ${statusText}`,
        originalRequest: postmanRequest,
        status: statusText,
        code: statusCode,
        _postman_previewlanguage: "json",
        header: responseHeaders,
        cookie: [],
        body: responseBodyStr,
      });
    }
  } else if (endpoint.response && typeof endpoint.response === "string" && endpoint.response.trim() !== "") {
    // Compatibilidade com coluna 'response' do modelo Recurso
    let formattedBody = endpoint.response;
    try {
      const parsed = JSON.parse(endpoint.response);
      formattedBody = JSON.stringify(parsed, null, 2);
    } catch {
      formattedBody = endpoint.response;
    }

    responses.push({
      name: "200 OK - Resposta de Exemplo",
      originalRequest: postmanRequest,
      status: "OK",
      code: 200,
      _postman_previewlanguage: "json",
      header: [
        {
          key: "Content-Type",
          value: "application/json",
        },
      ],
      cookie: [],
      body: formattedBody,
    });
  }

  return responses;
}

/**
 * Converte um único AppEndpoint para um PostmanItem
 */
function convertEndpointToPostmanItem(endpoint: AppEndpoint): PostmanItem {
  const method = (endpoint.method || endpoint.metodo || "GET").toUpperCase();
  const path = endpoint.path || "/";
  const name =
    endpoint.name ||
    endpoint.description ||
    endpoint.descricao ||
    `${method} ${path}`;

  const queryParams = normalizeQueryParams(endpoint.queryParams);
  const { bodyObject, hasBody } = buildRequestBody(method, endpoint.body, endpoint.request);
  const headers = normalizeHeaders(endpoint.headers, hasBody);
  const url = buildPostmanUrl(path, queryParams, endpoint.pathVariables);

  // Descrição rica com anotações e procedures se disponíveis
  const descriptionParts: string[] = [];
  if (endpoint.description) descriptionParts.push(endpoint.description);
  if (endpoint.descricao && endpoint.descricao !== endpoint.description) descriptionParts.push(endpoint.descricao);
  if (endpoint.procedure_transacao) descriptionParts.push(`**Procedure/Transação:** \`${endpoint.procedure_transacao}\``);
  if (endpoint.anotacoes) descriptionParts.push(`**Anotações:**\n${endpoint.anotacoes}`);

  const postmanRequest: PostmanRequest = {
    method,
    header: headers,
    body: bodyObject,
    url: url as any,
    description: descriptionParts.length > 0 ? descriptionParts.join("\n\n") : undefined,
  };

  const responseExamples = buildResponseExamples(endpoint, postmanRequest);

  return {
    name,
    request: postmanRequest,
    response: responseExamples,
  };
}

/**
 * Handler POST para exportação de endpoints para Postman Collection v2.1.0
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json();

    // Aceita tanto { endpoints: [...], collectionName: "..." } quanto um array direto [...]
    let payload: ExportPostmanPayload;
    if (Array.isArray(rawBody)) {
      payload = { endpoints: rawBody };
    } else if (rawBody && typeof rawBody === "object" && Array.isArray(rawBody.endpoints)) {
      payload = rawBody as ExportPostmanPayload;
    } else {
      return NextResponse.json(
        {
          error: "Payload inválido.",
          message: "O corpo da requisição deve conter um array 'endpoints' ou ser uma lista de endpoints.",
        },
        { status: 400 }
      );
    }

    const { endpoints, collectionName, collectionDescription, baseUrl } = payload;

    if (!endpoints || endpoints.length === 0) {
      return NextResponse.json(
        {
          error: "Lista de endpoints vazia.",
          message: "Ao menos um endpoint deve ser selecionado para exportação.",
        },
        { status: 400 }
      );
    }

    // Organiza os itens por Pasta (Tag) ou adiciona direto na raiz
    const itemsByTag = new Map<string, PostmanItem[]>();
    const rootItems: PostmanItem[] = [];

    for (const endpoint of endpoints) {
      const postmanItem = convertEndpointToPostmanItem(endpoint);
      const tag = endpoint.tag?.trim();

      if (tag) {
        if (!itemsByTag.has(tag)) {
          itemsByTag.set(tag, []);
        }
        itemsByTag.get(tag)!.push(postmanItem);
      } else {
        rootItems.push(postmanItem);
      }
    }

    const finalItems: (PostmanItem | PostmanItemGroup)[] = [];

    // Adiciona pastas agrupadas por Tag
    for (const [tag, items] of itemsByTag.entries()) {
      finalItems.push({
        name: tag,
        description: `Endpoints do módulo / tag ${tag}`,
        item: items,
      });
    }

    // Adiciona endpoints sem tag na raiz
    finalItems.push(...rootItems);

    // Monta a estrutura oficial da Postman Collection v2.1.0
    const postmanCollection: PostmanCollection = {
      info: {
        _postman_id: crypto.randomUUID(),
        name: collectionName?.trim() || "projeto-api Collection",
        description:
          collectionDescription?.trim() ||
          `Coleção de APIs exportada automaticamente pelo sistema em ${new Date().toLocaleString("pt-BR")}.`,
        schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      },
      item: finalItems,
      variable: [
        {
          key: "baseUrl",
          value: baseUrl?.trim() || "https://api.exemplo.com",
          type: "string",
          description: "URL base do servidor da API",
        },
      ],
    };

    const jsonString = JSON.stringify(postmanCollection, null, 2);

    // Retorna o JSON com os cabeçalhos para download direto de anexo
    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="projeto-api-postman.json"',
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error: any) {
    console.error("[Postman Export Error]:", error);
    return NextResponse.json(
      {
        error: "Falha na geração da coleção Postman.",
        message: error.message || "Ocorreu um erro interno ao processar os endpoints.",
      },
      { status: 500 }
    );
  }
}
