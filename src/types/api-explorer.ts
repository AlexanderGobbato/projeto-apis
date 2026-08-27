export interface ApiExplorerEndpoint {
  id?: string;
  metodo: string;
  path: string;
  request?: string | null;
  response?: string | null;
  descricao?: string | null;
  anotacoes?: string | null;
  procedure_transacao?: string | null;
  tag?: string | null;
  publicado_dev?: boolean;
  publicado_hml?: boolean;
  publicado_prd?: boolean;
  projeto?: {
    id?: string;
    nome_projeto?: string;
    url_base?: string | null;
    server?: string | null;
  } | null;
}

export interface RunnerRequestPayload {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: any;
}

export interface RunnerResponsePayload {
  status: number;
  statusText: string;
  timeMs: number;
  headers: Record<string, string>;
  data: any;
  isError?: boolean;
  error?: string;
}

export interface FormParamField {
  key: string;
  label: string;
  type: "text" | "number" | "checkbox" | "textarea";
  defaultValue: any;
  description?: string;
}
