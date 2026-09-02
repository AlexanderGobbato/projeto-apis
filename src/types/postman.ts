/**
 * Tipagens para o Módulo de Exportação Postman Collection v2.1.0
 * Projeto: projeto-api
 */

// ==========================================
// 1. Modelos Internos de Endpoint da Aplicação
// ==========================================

export interface EndpointHeader {
  key: string;
  value: string;
  description?: string;
  disabled?: boolean;
}

export interface EndpointQueryParam {
  key: string;
  value: string;
  description?: string;
  disabled?: boolean;
}

export interface EndpointPathVariable {
  key: string;
  value?: string;
  description?: string;
}

export interface EndpointResponseExample {
  id?: string;
  name: string;
  code: number;
  statusText?: string;
  headers?: EndpointHeader[] | Record<string, string>;
  body?: string | Record<string, unknown> | unknown[];
  description?: string;
}

export interface AppEndpoint {
  id: string;
  name?: string;
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS" | string;
  path: string;
  description?: string;
  tag?: string;
  headers?: EndpointHeader[] | Record<string, string>;
  queryParams?: EndpointQueryParam[] | Record<string, string>;
  pathVariables?: EndpointPathVariable[];
  body?: string | Record<string, unknown> | unknown[] | null;
  responses?: EndpointResponseExample[];
  
  // Compatibilidade com campos em português / Prisma Recurso
  metodo?: string;
  request?: string | null;
  response?: string | null;
  descricao?: string | null;
  anotacoes?: string | null;
  procedure_transacao?: string | null;
  modelo_json?: unknown;
  publicado_dev?: boolean;
  publicado_hml?: boolean;
  publicado_prd?: boolean;
}

export interface ExportPostmanPayload {
  collectionName?: string;
  collectionDescription?: string;
  baseUrl?: string;
  endpoints: AppEndpoint[];
}

// ==========================================
// 2. Schema Oficial Postman Collection v2.1.0
// ==========================================

export interface PostmanInfo {
  _postman_id: string;
  name: string;
  description?: string;
  schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json";
}

export interface PostmanHeaderItem {
  key: string;
  value: string;
  type?: string;
  description?: string;
  disabled?: boolean;
}

export interface PostmanUrlQuery {
  key: string;
  value: string;
  description?: string;
  disabled?: boolean;
}

export interface PostmanUrlVariable {
  key: string;
  value?: string;
  description?: string;
}

export interface PostmanUrl {
  raw: string;
  protocol?: string;
  host?: string[];
  path: string[];
  query?: PostmanUrlQuery[];
  variable?: PostmanUrlVariable[];
}

export interface PostmanBodyOptions {
  raw?: {
    language: "json" | "text" | "javascript" | "html" | "xml";
  };
}

export interface PostmanBody {
  mode: "raw" | "urlencoded" | "formdata" | "file" | "graphql";
  raw?: string;
  options?: PostmanBodyOptions;
}

export interface PostmanRequest {
  method: string;
  header: PostmanHeaderItem[];
  body?: PostmanBody;
  url: PostmanUrl;
  description?: string;
}

export interface PostmanResponseExample {
  name: string;
  originalRequest: PostmanRequest;
  status: string;
  code: number;
  _postman_previewlanguage: "json" | "text" | "xml" | "html";
  header: PostmanHeaderItem[];
  cookie: unknown[];
  body: string;
}

export interface PostmanItem {
  name: string;
  request: PostmanRequest;
  response: PostmanResponseExample[];
}

export interface PostmanItemGroup {
  name: string;
  description?: string;
  item: (PostmanItem | PostmanItemGroup)[];
}

export interface PostmanVariable {
  key: string;
  value: string;
  type?: string;
  description?: string;
}

export interface PostmanCollection {
  info: PostmanInfo;
  item: (PostmanItem | PostmanItemGroup)[];
  variable?: PostmanVariable[];
}
