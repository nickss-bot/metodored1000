'use client'

import { motion } from 'framer-motion'

export function HandWrittenTitle() {
  const draw = {
    hidden: { pathLength: 0, opacity: 0 },
    visible: {
      pathLength: 1,
      opacity: 1,
      transition: {
        pathLength: { duration: 2.5, ease: [0.43, 0.13, 0.23, 0.96] as const },
        opacity: { duration: 0.5 },
      },
    },
  }

  return (
    <div className="relative w-full max-w-2xl mx-auto pt-8 pb-2 px-4 flex flex-col items-center min-h-[140px]">
      {/* SVG Background Animation */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.svg
          viewBox="0 60 1200 480"
          initial="hidden"
          animate="visible"
          className="w-full max-w-[240px] sm:max-w-sm h-auto opacity-60"
        >
          <motion.path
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
            variants={draw}
            className="text-blue-700"
          />
        </motion.svg>
      </div>

      {/* Content */}
      <div className="relative z-20 flex flex-col items-center justify-center text-center">
        <motion.h1
          className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tighter"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.8 }}
        >
          <span className="text-black">Red</span>
          <span className="text-blue-700">1000</span>
        </motion.h1>
      </div>
    </div>
  )
}