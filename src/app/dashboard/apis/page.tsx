import { PrismaClient } from "@prisma/client";
export const dynamic = 'force-dynamic';
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/auth";
import ApiExplorerModal from "@/components/ApiExplorerModal";

async function SearchResults({ query, page }: { query: string; page: number }) {
  if (!query) {
    return (
      <div className="text-gray-500 text-center py-12">
        Digite um termo para pesquisar nos Paths, Requests e Responses armazenados.
      </div>
    );
  }

  const ITEMS_PER_PAGE = 20;
  const skip = (page - 1) * ITEMS_PER_PAGE;

  // Busca profunda com ILIKE (contains com mode: 'insensitive' no PostgreSQL via Prisma)
  // Requisito atendido: "O sistema deve encontrar termos específicos dentro das strings JSON armazenadas"
  // Buscamos resultados e o total simultaneamente
  const [resultados, total] = await Promise.all([
    prisma.recurso.findMany({
      where: {
        OR: [
          { path: { contains: query, mode: "insensitive" } },
          { procedure_transacao: { contains: query, mode: "insensitive" } },
          { request: { contains: query, mode: "insensitive" } },
          { response: { contains: query, mode: "insensitive" } },
          { anotacoes: { contains: query, mode: "insensitive" } },
        ],
      },
      include: {
        projeto: true,
      },
      orderBy: {
        id: 'desc'
      },
      skip,
      take: ITEMS_PER_PAGE,
    }),
    prisma.recurso.count({
      where: {
        OR: [
          { path: { contains: query, mode: "insensitive" } },
          { procedure_transacao: { contains: query, mode: "insensitive" } },
          { request: { contains: query, mode: "insensitive" } },
          { response: { contains: query, mode: "insensitive" } },
          { anotacoes: { contains: query, mode: "insensitive" } },
        ],
      },
    })
  ]);

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);

  if (resultados.length === 0) {
    return <div className="text-gray-500 py-8">Nenhum endpoint encontrado para "{query}".</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-6">
        <p className="text-sm text-gray-400">{total} resultados encontrados. Exibindo página {page} de {totalPages}.</p>
      </div>

      {resultados.map((recurso) => (
        <div key={recurso.id} className="card-md3 p-6 bg-white overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${
                recurso.metodo === 'GET' ? 'bg-[#e8f0fe] text-[#1a73e8] border-[#d2e3fc]' : 
                recurso.metodo === 'POST' ? 'bg-[#e6f4ea] text-[#1e8e3e] border-[#ceead6]' : 
                recurso.metodo === 'PUT' ? 'bg-[#fef7e0] text-[#f4b400] border-[#fce8b2]' : 
                recurso.metodo === 'DELETE' ? 'bg-[#fde8e8] text-[#d93025] border-[#fad2cf]' : 
                'bg-[#f1f3f4] text-[#5f6368] border-[#e0e0e0]'
              }`}>
                {recurso.metodo}
              </span>
              <span className="text-lg text-[#1f1f1f] font-mono font-medium">{recurso.path}</span>
              {recurso.procedure_transacao && (
                <span className="text-[10px] text-[#1a73e8] font-bold uppercase bg-[#e8f0fe] px-2 py-0.5 rounded border border-[#d2e3fc]">PROC/TRANS: {recurso.procedure_transacao}</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <ApiExplorerModal
                endpoint={{
                  id: recurso.id,
                  metodo: recurso.metodo,
                  path: recurso.path,
                  request: recurso.request,
                  response: recurso.response,
                  procedure_transacao: recurso.procedure_transacao,
                  anotacoes: recurso.anotacoes,
                  publicado_dev: recurso.publicado_dev,
                  publicado_hml: recurso.publicado_hml,
                  publicado_prd: recurso.publicado_prd,
                  projeto: recurso.projeto,
                }}
              />
              <Link href={`/dashboard/projetos/${recurso.projeto_id}`} className="text-sm font-bold text-[#1a73e8] hover:underline transition">
                Acessar Projeto: {recurso.projeto.nome_projeto} &rarr;
              </Link>
            </div>
          </div>
          
          <div className="flex gap-2 mt-4 text-[10px] font-bold">
            <div className={`px-2.5 py-1 rounded-full border ${recurso.publicado_dev ? 'bg-[#e8f0fe] text-[#1a73e8] border-[#1a73e8]' : 'bg-gray-100 text-gray-300 border-transparent'}`}>DEV</div>
            <div className={`px-2.5 py-1 rounded-full border ${recurso.publicado_hml ? 'bg-[#fef7e0] text-[#f4b400] border-[#f4b400]' : 'bg-gray-100 text-gray-300 border-transparent'}`}>HML</div>
            <div className={`px-2.5 py-1 rounded-full border ${recurso.publicado_prd ? 'bg-[#e6f4ea] text-[#1e8e3e] border-[#1e8e3e]' : 'bg-gray-100 text-gray-300 border-transparent'}`}>PRD</div>
          </div>
        </div>
      ))}

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-10 pt-6 border-t border-[#e0e0e0]">
          <div className="text-sm text-[#5f6368]">
            Mostrando {skip + 1} - {Math.min(skip + ITEMS_PER_PAGE, total)} de {total} resultados
          </div>
          <div className="flex gap-3">
            {page > 1 && (
              <Link 
                href={`?q=${query}&page=${page - 1}`}
                className="px-6 py-2.5 border border-[#dadce0] rounded-full text-sm font-bold text-[#1a73e8] hover:bg-[#f8f9fa] hover:border-[#1a73e8] transition-all shadow-sm flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Anterior
              </Link>
            )}
            {page < totalPages && (
              <Link 
                href={`?q=${query}&page=${page + 1}`}
                className="px-6 py-2.5 border border-[#dadce0] rounded-full text-sm font-bold text-[#1a73e8] hover:bg-[#f8f9fa] hover:border-[#1a73e8] transition-all shadow-sm flex items-center gap-2"
              >
                Próxima
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Em vez de importar searchparams como prop dinâmico, na versão mais recente do nextjs o searchParams é uma promise:
export default async function GlobalSearchPage(props: { searchParams?: Promise<{ q?: string; page?: string }> }) {
  const searchParams = await props.searchParams;
  const q = searchParams?.q || "";
  const page = parseInt(searchParams?.page || "1", 10);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-[1400px] mx-auto">
      <div>
        <h1 className="text-4xl font-bold text-[#1f1f1f] tracking-tight">Rastreio Global de APIs</h1>
        <p className="text-[#5f6368] mt-2 text-base">Busque por rotas, fragmentos JSON de request/response e documentações entre todos os projetos.</p>
      </div>

      <div className="bg-white border border-[#e0e0e0] rounded-[24px] p-6 shadow-sm">
        <form className="flex gap-4">
          <div className="relative flex-1">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#5f6368]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input 
              name="q"
              defaultValue={q}
              className="w-full pl-12 pr-4 py-4 bg-[#f1f3f4] border-b-2 border-[#1a73e8] rounded-t-xl text-[#1f1f1f] focus:outline-none focus:bg-[#e8f0fe] transition-all" 
              placeholder='Buscar em JSON (... "idUsuario": 123 ...)' 
            />
          </div>
          <button type="submit" className="bg-[#1a73e8] hover:bg-[#1b66c9] text-white font-bold px-10 py-4 rounded-full transition shadow-md">
            Buscar
          </button>
        </form>
      </div>


      <Suspense key={`${q}-${page}`} fallback={<div className="flex justify-center p-12"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div></div>}>
        <SearchResults query={q} page={page} />
      </Suspense>
    </div>
  );
}

