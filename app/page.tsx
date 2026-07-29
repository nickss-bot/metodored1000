<<<<<<< HEAD
import { Hero } from "@/components/ui/animated-hero";

export default function Home() {
  return <Hero />;
=======
'use client'

import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 font-sans px-4">
      
      {/* Texto de Boas-vindas */}
      <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-6">
        Bem-vindo ao
      </h2>

      {/* Container super justo para manter a animação e o texto SEMPRE colados */}
      <div className="relative inline-flex items-center justify-center mb-12">
        
        {/* SVG Background Animation - Centralizado milimetricamente */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140%] sm:w-[130%] flex items-center justify-center pointer-events-none">
          <svg
            viewBox="0 60 1200 480"
            className="w-full h-auto opacity-60"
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

        {/* Texto Red1000 */}
        <h1 className="relative z-20 text-6xl sm:text-7xl font-bold tracking-tighter fade-title">
          <span className="text-black">Red</span>
          <span className="text-blue-700">1000</span>
        </h1>
        
      </div>
      
      {/* Botão Iniciar (Leva para o Cadastro) */}
      <Link 
        href="/cadastro" 
        className="px-12 py-4 bg-red-500 text-white rounded-lg font-bold text-xl hover:bg-red-600 transition-all duration-300 shadow-lg hover:shadow-red-500/30 hover:-translate-y-1 z-30"
      >
        Iniciar
      </Link>
      
    </div>
  );
>>>>>>> 3acba190becd081cf1f89a43f2d745d9336e099f
}
