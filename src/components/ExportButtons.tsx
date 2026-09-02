"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { AppEndpoint, ExportPostmanPayload } from "@/types/postman";

interface ExportButtonsProps {
  projeto: {
    nome_projeto: string;
    server: string | null;
    url_base: string | null;
    git_url: string | null;
    anotacoes: string | null;
    scopes: { identificador_scope: string }[];
    recursos: {
      id: string;
      metodo: string;
      path: string;
      procedure_transacao: string | null;
      request: string | null;
      response: string | null;
      publicado_dev: boolean;
      publicado_hml: boolean;
      publicado_prd: boolean;
      tag?: string | null;
      descricao?: string | null;
    }[];
  };
}

export default function ExportButtons({ projeto }: ExportButtonsProps) {
  const [isExportingPostman, setIsExportingPostman] = useState(false);

  const handleExportExcel = () => {
    const scopesStr = projeto.scopes.map((s) => s.identificador_scope).join(", ");

    const data = projeto.recursos.map((rec) => ({
      "Projeto Name": projeto.nome_projeto,
      "Base URL": projeto.url_base || "",
      "Git Repository": projeto.git_url || "",
      "Project Scopes": scopesStr,
      "Method": rec.metodo,
      "Path": rec.path,
      "Procedure/Transação": rec.procedure_transacao || "",
      "Request (JSON)": rec.request || "",
      "Response (JSON)": rec.response || "",
      "Deploy DEV": rec.publicado_dev ? "SIM" : "NÃO",
      "Deploy HML": rec.publicado_hml ? "SIM" : "NÃO",
      "Deploy PRD": rec.publicado_prd ? "SIM" : "NÃO",
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Resources");

    // Setting column widths
    const maxWidths = [20, 30, 30, 20, 10, 30, 20, 40, 40, 12, 12, 12];
    worksheet["!cols"] = maxWidths.map((w) => ({ wch: w }));

    XLSX.writeFile(workbook, `projeto-${projeto.nome_projeto.toLowerCase()}.xlsx`);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF("l", "pt", "a4");
    const scopesStr = projeto.scopes.map((s) => s.identificador_scope).join(", ");

    // Header
    doc.setFontSize(22);
    doc.setTextColor(31, 31, 31);
    doc.text(`Projeto: ${projeto.nome_projeto}`, 40, 40);

    doc.setFontSize(10);
    doc.setTextColor(95, 99, 104);
    doc.text(`URL Base: ${projeto.url_base || "N/A"}`, 40, 60);
    doc.text(`Git: ${projeto.git_url || "N/A"}`, 40, 75);
    doc.text(`Scopes: ${scopesStr || "N/A"}`, 40, 90);

    const tableData = projeto.recursos.map((rec) => [
      rec.metodo,
      rec.path,
      rec.procedure_transacao || "-",
      `${rec.publicado_dev ? "D " : ""}${rec.publicado_hml ? "H " : ""}${rec.publicado_prd ? "P" : ""}` || "-",
      rec.request ? "Sim" : "Não",
      rec.response ? "Sim" : "Não",
    ]);

    autoTable(doc, {
      startY: 110,
      head: [["Método", "Path", "Proc/Trans", "Deploy", "Req", "Res"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [26, 115, 232], textColor: 255, fontSize: 10, fontStyle: "bold" },
      bodyStyles: { fontSize: 9, textColor: 31 },
      alternateRowStyles: { fillColor: [248, 249, 250] },
      margin: { left: 40, right: 40 },
    });

    doc.save(`projeto-${projeto.nome_projeto.toLowerCase()}.pdf`);
  };

  const handleExportPostman = async () => {
    try {
      setIsExportingPostman(true);

      const endpoints: AppEndpoint[] = projeto.recursos.map((rec) => ({
        id: rec.id,
        method: rec.metodo,
        path: rec.path,
        name: `${rec.metodo} ${rec.path}`,
        tag: rec.tag || projeto.nome_projeto,
        description: rec.descricao || undefined,
        procedure_transacao: rec.procedure_transacao || undefined,
        request: rec.request,
        response: rec.response,
      }));

      const payload: ExportPostmanPayload = {
        collectionName: `${projeto.nome_projeto} - Postman Collection`,
        collectionDescription: `Coleção exportada do projeto ${projeto.nome_projeto} (${projeto.recursos.length} endpoints).`,
        baseUrl: projeto.url_base || "https://api.exemplo.com",
        endpoints,
      };

      const response = await fetch("/api/export-postman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Erro ao exportar coleção Postman.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projeto.nome_projeto.toLowerCase()}-postman.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert("Não foi possível exportar a Postman Collection.");
    } finally {
      setIsExportingPostman(false);
    }
  };

  return (
    <div className="flex gap-2 flex-wrap">
      <button
        onClick={handleExportExcel}
        className="flex items-center gap-2 bg-[#1e8e3e] hover:bg-[#137333] text-white text-xs font-bold px-4 py-2 rounded-full transition shadow-sm cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        Exportar Excel
      </button>

      <button
        onClick={handleExportPDF}
        className="flex items-center gap-2 bg-[#d93025] hover:bg-[#b31412] text-white text-xs font-bold px-4 py-2 rounded-full transition shadow-sm cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
          />
        </svg>
        Exportar PDF
      </button>

      <button
        onClick={handleExportPostman}
        disabled={isExportingPostman || projeto.recursos.length === 0}
        className={`flex items-center gap-2 text-white text-xs font-bold px-4 py-2 rounded-full transition shadow-sm ${
          isExportingPostman || projeto.recursos.length === 0
            ? "bg-gray-300 cursor-not-allowed"
            : "bg-gradient-to-r from-[#FF6C37] to-[#e0531c] hover:shadow-orange-500/20 cursor-pointer"
        }`}
      >
        {isExportingPostman ? (
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
        )}
        Exportar Postman
      </button>
    </div>
  );
}
