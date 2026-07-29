"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { UserPlus, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

function Hero() {
  const [titleNumber, setTitleNumber] = useState(0);
  const titles = useMemo(
    () => ["nota 1000", "estruturada", "corrigida", "aprovada", "com clareza"],
    []
  );

  useEffect(() => {
    const intervalId = setInterval(() => {
      setTitleNumber((prev) => (prev === titles.length - 1 ? 0 : prev + 1));
    }, 2000);
    return () => clearInterval(intervalId);
  }, [titles]);

  return (
    <div className="w-full min-h-screen bg-white">
      <div className="container mx-auto">
        <div className="flex gap-8 py-20 lg:py-40 items-center justify-center flex-col">
          <div className="flex gap-4 flex-col">
            <h1 className="text-5xl md:text-7xl max-w-2xl tracking-tighter text-center font-regular">
              <span className="text-black">Red</span>
              <span className="text-blue-700">1000</span>
              <span className="relative flex h-[1.1em] md:h-[1.2em] w-full justify-center overflow-hidden text-center">
                {titles.map((title, index) => (
                  <span
                    key={index}
                    className={`absolute font-semibold text-blue-700 transition-all duration-500 ease-out ${
                      titleNumber === index
                        ? "translate-y-0 opacity-100"
                        : titleNumber > index
                        ? "-translate-y-full opacity-0"
                        : "translate-y-full opacity-0"
                    }`}
                  >
                    {title}
                  </span>
                ))}
              </span>
            </h1>

            <p className="text-lg md:text-xl leading-relaxed tracking-tight text-black max-w-2xl text-center">
              Sua plataforma de acompanhamento e correção de redações.
            </p>
          </div>
          <div className="flex flex-row gap-3">
            <Button
              size="lg"
              className="gap-2 bg-white text-black border border-black hover:bg-gray-100"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Entrar <LogIn className="w-4 h-4" />
            </Button>
            <Button
              size="lg"
              className="gap-2 bg-black hover:bg-gray-800 text-white"
              nativeButton={false}
              render={<Link href="/cadastro" />}
            >
              Cadastre-se <UserPlus className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { Hero };