"use client";

import React, { useState } from "react";
import ApiExplorer from "./ApiExplorer";
import { ApiExplorerEndpoint } from "@/types/api-explorer";

interface ApiExplorerModalProps {
  endpoint: ApiExplorerEndpoint;
  triggerButtonText?: string;
  triggerButtonVariant?: "button" | "icon" | "badge";
}

export default function ApiExplorerModal({
  endpoint,
  triggerButtonText = "Testar",
  triggerButtonVariant = "button",
}: ApiExplorerModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Gatilho do Modal */}
      {triggerButtonVariant === "button" && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#e8f0fe] text-[#1a73e8] hover:bg-[#d2e3fc] transition shadow-sm border border-[#d2e3fc]"
          title="Abrir API Explorer para testar este endpoint"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          {triggerButtonText}
        </button>
      )}

      {triggerButtonVariant === "icon" && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="p-1.5 text-[#1a73e8] hover:bg-[#e8f0fe] rounded-full transition"
          title="Testar no API Explorer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </button>
      )}

      {/* Modal Dialog Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-5xl max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200">
            <ApiExplorer endpoint={endpoint} onClose={() => setIsOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
