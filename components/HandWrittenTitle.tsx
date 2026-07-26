'use client'

export function HandWrittenTitle() {
  return (
    <div className="relative w-full max-w-2xl mx-auto pt-10 sm:pt-8 pb-2 px-4 flex flex-col items-center min-h-[140px]">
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

      {/* Content */}
      <div className="relative z-20 flex flex-col items-center justify-center text-center">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tighter fade-title">
          <span className="text-black">Red</span>
          <span className="text-blue-700">1000</span>
        </h1>
      </div>
    </div>
  )
}
