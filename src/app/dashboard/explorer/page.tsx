import { prisma } from "@/auth";
import ApiExplorerWorkbench from "@/components/ApiExplorerWorkbench";
import { ExplorerProjeto } from "@/types/api-explorer";

export const dynamic = "force-dynamic";

export default async function ExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ endpointId?: string; projetoId?: string }>;
}) {
  const { endpointId, projetoId } = await searchParams;

  // Busca todos os projetos e seus recursos ordenados
  const projetosDb = await prisma.projeto.findMany({
    include: {
      recursos: {
        orderBy: { path: "asc" },
      },
    },
    orderBy: { nome_projeto: "asc" },
  });

  // Converte para a interface ExplorerProjeto tipada
  const projetos: ExplorerProjeto[] = projetosDb.map((p) => ({
    id: p.id,
    nome_projeto: p.nome_projeto,
    server: p.server,
    url_base: p.url_base,
    git_url: p.git_url,
    anotacoes: p.anotacoes,
    recursos: p.recursos.map((r) => ({
      id: r.id,
      projeto_id: r.projeto_id,
      metodo: r.metodo,
      path: r.path,
      request: r.request,
      response: r.response,
      procedure_transacao: r.procedure_transacao,
      anotacoes: r.anotacoes,
      publicado_dev: r.publicado_dev,
      publicado_hml: r.publicado_hml,
      publicado_prd: r.publicado_prd,
      tag: r.tag,
      descricao: r.descricao,
    })),
  }));

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1400px] mx-auto">
      {/* Cabeçalho */}
      <div className="bg-white p-8 rounded-[32px] border border-[#e0e0e0] shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="w-10 h-10 rounded-2xl bg-[#1a73e8] text-white flex items-center justify-center font-bold text-lg shadow-sm">
              ⚡
            </span>
            <h1 className="text-3xl font-bold text-[#1f1f1f]">API Explorer</h1>
          </div>
          <p className="text-[#5f6368] text-sm max-w-2xl">
            Selecione uma API cadastrada para visualizar seus endpoints e testar chamadas HTTP com inferência dinâmica e proxy seguro.
          </p>
        </div>
      </div>

      {/* Bancada Interativa com Seletor de API e Listagem Dinâmica de Recursos */}
      <ApiExplorerWorkbench
        projetos={projetos}
        initialProjetoId={projetoId}
        initialEndpointId={endpointId}
      />
    </div>
  );
}
