import { NextRequest, NextResponse } from "next/server";
import { RunnerRequestPayload, RunnerResponsePayload } from "@/types/api-explorer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const startTime = performance.now();

  try {
    const payload: RunnerRequestPayload = await req.json();
    const { url, method = "GET", headers = {}, body } = payload;

    if (!url || typeof url !== "string") {
      return NextResponse.json<RunnerResponsePayload>(
        {
          status: 400,
          statusText: "Bad Request",
          timeMs: 0,
          headers: {},
          data: { error: "A URL do endpoint é obrigatória e deve ser uma string válida." },
          isError: true,
          error: "URL inválida ou ausente.",
        },
        { status: 400 }
      );
    }

    // Normalização dos headers
    const requestHeaders: Record<string, string> = {
      ...headers,
    };

    // Prepara as opções de requisição para o fetch nativo
    const fetchOptions: RequestInit = {
      method: method.toUpperCase(),
      headers: requestHeaders,
      cache: "no-store",
    };

    // Anexa o body caso não seja método GET ou HEAD
    const upperMethod = method.toUpperCase();
    if (upperMethod !== "GET" && upperMethod !== "HEAD" && body !== undefined && body !== null) {
      if (typeof body === "object") {
        fetchOptions.body = JSON.stringify(body);
        if (!requestHeaders["Content-Type"] && !requestHeaders["content-type"]) {
          requestHeaders["Content-Type"] = "application/json";
        }
      } else if (typeof body === "string" && body.trim() !== "") {
        fetchOptions.body = body;
        if (!requestHeaders["Content-Type"] && !requestHeaders["content-type"]) {
          requestHeaders["Content-Type"] = "application/json";
        }
      }
    }

    // Timeout de segurança de 30 segundos
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    fetchOptions.signal = controller.signal;

    // Execução da chamada HTTP nativa
    const response = await fetch(url, fetchOptions);
    clearTimeout(timeoutId);

    const timeMs = Math.round(performance.now() - startTime);

    // Extração dos headers de resposta
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((val, key) => {
      responseHeaders[key] = val;
    });

    // Leitura do body (tenta JSON, se falhar lê como texto)
    let responseData: any = null;
    const contentType = response.headers.get("content-type") || "";

    try {
      if (contentType.includes("application/json") || contentType.includes("application/problem+json")) {
        responseData = await response.json();
      } else {
        const textData = await response.text();
        try {
          responseData = JSON.parse(textData);
        } catch {
          responseData = textData;
        }
      }
    } catch {
      responseData = await response.text().catch(() => null);
    }

    const runnerResponse: RunnerResponsePayload = {
      status: response.status,
      statusText: response.statusText || (response.ok ? "OK" : "Error"),
      timeMs,
      headers: responseHeaders,
      data: responseData,
      isError: !response.ok,
    };

    return NextResponse.json(runnerResponse, { status: 200 });
  } catch (error: any) {
    const timeMs = Math.round(performance.now() - startTime);
    const isTimeout = error.name === "AbortError";
    const errorMessage = isTimeout
      ? "Tempo limite de conexão excedido (30s timeout)."
      : error.message || "Erro desconhecido ao conectar com o servidor remoto.";

    const errorResponse: RunnerResponsePayload = {
      status: isTimeout ? 504 : 502,
      statusText: isTimeout ? "Gateway Timeout" : "Bad Gateway / Network Error",
      timeMs,
      headers: {},
      data: {
        error: isTimeout ? "Timeout" : "NetworkError",
        message: errorMessage,
        details: error.cause || error.stack || null,
      },
      isError: true,
      error: errorMessage,
    };

    return NextResponse.json(errorResponse, { status: 200 });
  }
}
