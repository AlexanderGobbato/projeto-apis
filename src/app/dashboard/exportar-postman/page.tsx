import PostmanExporter from "@/components/PostmanExporter";

export const metadata = {
  title: "Exportar Postman Collection | API Governance",
  description: "Exporte seus endpoints para o Postman Collection Schema v2.1.0.",
};

export default function ExportPostmanPage() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-[1400px] mx-auto">
      <div>
        <h1 className="text-4xl font-bold text-[#1f1f1f] tracking-tight">
          Exportação de Endpoints
        </h1>
        <p className="text-[#5f6368] mt-2 text-base">
          Converta seus endpoints documentados diretamente para o Postman Collection Schema v2.1.0 compatível com a Vercel.
        </p>
      </div>

      <PostmanExporter />
    </div>
  );
}
