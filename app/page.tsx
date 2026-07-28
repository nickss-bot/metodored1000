import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 font-sans">
      
      {/* Container da Logo com Animação */}
      <div className="relative mb-10 flex items-center justify-center">
        {/* Efeito de brilho animado em volta */}
        <div className="absolute inset-0 rounded-full blur-2xl bg-blue-500/40 animate-pulse"></div>
        
        {/* Texto do Logo */}
        <h1 className="relative text-5xl md:text-6xl font-extrabold text-gray-900 z-10 tracking-tight">
          Red<span className="text-blue-500">1000</span>
        </h1>
      </div>
      
      {/* Botão Iniciar */}
      <Link 
        href="/cadastro" 
        className="relative px-10 py-4 bg-red-500 text-white rounded-lg font-bold text-xl hover:bg-red-600 transition-all duration-300 shadow-lg hover:shadow-red-500/30 hover:-translate-y-1"
      >
        Iniciar
      </Link>
      
    </div>
  );
}
