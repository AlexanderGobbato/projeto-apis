import { prisma } from "@/auth";
import ApiExplorer from "@/components/ApiExplorer";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ endpointId?: string; projetoId?: string }>;
}) {
  const { endpointId, projetoId } = await searchParams;

  // Busca todos os projetos e recursos disponíveis
  const projetos = await prisma.projeto.findMany({
    include: {
      recursos: {
        orderBy: { path: "asc" },
      },
    },
    orderBy: { nome_projeto: "asc" },
  });

  // Encontra o recurso selecionado ou o primeiro disponível como default
  let selectedRecurso = null;
  let selectedProjeto = null;

  if (endpointId) {
    selectedRecurso = await prisma.recurso.findUnique({
      where: { id: endpointId },
      include: { projeto: true },
    });
    if (selectedRecurso) {
      selectedProjeto = selectedRecurso.projeto;
    }
  }

  // Se nenhum selecionado, pega o primeiro recurso do primeiro projeto disponível
  if (!selectedRecurso && projetos.length > 0) {
    const firstWithResources = projetos.find((p) => p.recursos.length > 0) || projetos[0];
    selectedProjeto = firstWithResources;
    selectedRecurso = firstWithResources.recursos[0] ? {
      ...firstWithResources.recursos[0],
      projeto: firstWithResources,
    } : null;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1400px] mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-8 rounded-[32px] border border-[#e0e0e0] shadow-sm">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="w-10 h-10 rounded-2xl bg-[#1a73e8] text-white flex items-center justify-center font-bold text-lg shadow-sm">
              ⚡
            </span>
            <h1 className="text-3xl font-bold text-[#1f1f1f]">API Explorer</h1>
          </div>
          <p className="text-[#5f6368] text-sm max-w-2xl">
            Ambiente interativo de testes para requisições de APIs com inferência dinâmica de formulários, query parameters e proxy de execução seguro.
          </p>
        </div>
      </div>

      {/* Grid Principal: Seletor lateral de Endpoints + Canvas do Explorer */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        {/* Barra Lateral de Seleção de Endpoints */}
        <div className="xl:col-span-1 space-y-4">
          <div className="card-md3 p-6 bg-white border border-[#e0e0e0] shadow-sm">
            <h3 className="text-sm font-bold text-[#1f1f1f] uppercase tracking-wider mb-4 flex items-center justify-between">
              <span>Endpoints ({projetos.reduce((acc, p) => acc + p.recursos.length, 0)})</span>
            </h3>

            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
              {projetos.map((proj) => (
                <div key={proj.id} className="space-y-1">
                  <div className="text-xs font-bold text-[#5f6368] px-2 py-1 bg-[#f8f9fa] rounded-lg">
                    {proj.nome_projeto}
                  </div>
                  <div className="space-y-1 pl-2">
                    {proj.recursos.map((rec) => {
                      const isSelected = selectedRecurso?.id === rec.id;
                      return (
                        <Link
                          key={rec.id}
                          href={`/dashboard/explorer?endpointId=${rec.id}`}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono transition-all ${
                            isSelected
                              ? "bg-[#e8f0fe] text-[#1a73e8] font-bold border border-[#d2e3fc]"
                              : "text-[#444746] hover:bg-[#f1f3f4]"
                          }`}
                        >
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              rec.metodo === "GET"
                                ? "bg-[#e8f0fe] text-[#1a73e8]"
                                : rec.metodo === "POST"
                                ? "bg-[#e6f4ea] text-[#1e8e3e]"
                                : rec.metodo === "PUT"
                                ? "bg-[#fef7e0] text-[#b06000]"
                                : "bg-[#fde8e8] text-[#d93025]"
                            }`}
                          >
                            {rec.metodo}
                          </span>
                          <span className="truncate">{rec.path}</span>
                        </Link>
                      );
                    })}
                    {proj.recursos.length === 0 && (
                      <div className="text-[11px] text-[#9aa0a6] italic px-2 py-1">
                        Sem endpoints cadastrados
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Área Central: API Explorer */}
        <div className="xl:col-span-3">
          {selectedRecurso ? (
            <ApiExplorer
              key={selectedRecurso.id}
              endpoint={{
                id: selectedRecurso.id,
                metodo: selectedRecurso.metodo,
                path: selectedRecurso.path,
                request: selectedRecurso.request,
                response: selectedRecurso.response,
                descricao: selectedRecurso.descricao,
                anotacoes: selectedRecurso.anotacoes,
                procedure_transacao: selectedRecurso.procedure_transacao,
                publicado_dev: selectedRecurso.publicado_dev,
                publicado_hml: selectedRecurso.publicado_hml,
                publicado_prd: selectedRecurso.publicado_prd,
                projeto: selectedRecurso.projeto || selectedProjeto,
              }}
            />
          ) : (
            <div className="bg-white p-12 rounded-[28px] border border-[#e0e0e0] text-center space-y-3">
              <div className="text-4xl">⚡</div>
              <h3 className="text-lg font-bold text-[#1f1f1f]">Nenhum endpoint selecionado</h3>
              <p className="text-sm text-[#5f6368] max-w-md mx-auto">
                Cadastre um endpoint em seus projetos ou selecione um recurso na barra lateral para iniciar os testes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
