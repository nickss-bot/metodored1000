'use client'

import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 font-sans">
      
      {/* Texto de Boas-vindas */}
      <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
        Bem-vindo ao
      </h2>

      {/* Animação Exata do Claude (HandWrittenTitle) */}
      <div className="relative w-full max-w-2xl mx-auto pt-4 pb-10 px-4 flex flex-col items-center min-h-[140px]">
        {/* SVG Background Animation */}
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            viewBox="0 60 1200 480"
            className="w-full max-w-[240px] sm:max-w-sm h-auto opacity-60"
          >
            <path
              d="M 950 90 
                 C 1250 300, 1050 480, 600 520
                 C 250 520, 150 480, 150 300
                 C 150 120, 350 80, 600 80
                 C 850 80, 950 180, 950 180"
              fill="none"
              strokeWidth="12"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="text-blue-700 draw-path"
            />
          </svg>
        </div>

        {/* Texto Red1000 com a formatação original */}
        <div className="relative z-20 flex flex-col items-center justify-center text-center">
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-bold tracking-tighter fade-title">
            <span className="text-black">Red</span>
            <span className="text-blue-700">1000</span>
          </h1>
        </div>
      </div>
      
      {/* Botão Iniciar (Leva para o Cadastro) */}
      <Link 
        href="/cadastro" 
        className="mt-4 px-10 py-4 bg-red-500 text-white rounded-lg font-bold text-xl hover:bg-red-600 transition-all duration-300 shadow-lg hover:shadow-red-500/30 hover:-translate-y-1"
      >
        Iniciar
      </Link>
      
    </div>
  );
}
