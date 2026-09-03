import { prisma } from "@/auth";
import PostmanExporter from "@/components/PostmanExporter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Exportar Postman Collection | API Governance",
  description: "Exporte seus endpoints para o Postman Collection Schema v2.1.0.",
};

export default async function ExportPostmanPage() {
  // Busca todos os projetos com seus recursos do banco
  const projetos = await prisma.projeto.findMany({
    include: {
      recursos: {
        orderBy: { path: "asc" },
      },
    },
    orderBy: { nome_projeto: "asc" },
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-[1400px] mx-auto">
      <div>
        <h1 className="text-4xl font-bold text-[#1f1f1f] tracking-tight">
          Exportação de Endpoints
        </h1>
        <p className="text-[#5f6368] mt-2 text-base">
          Filtre por projeto, método ou ambiente e gere uma Postman Collection
          v2.1.0 com os recursos selecionados.
        </p>
      </div>

      <PostmanExporter projetos={projetos} />
    </div>
  );
}
