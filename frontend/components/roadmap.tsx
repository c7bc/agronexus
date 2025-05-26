import Image from "next/image";
import { Button } from "@/components/ui/button";

const Roadmap = () => {
  return (
    <section className="relative bg-white overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <Image 
          src="/background-pattern.jpg" 
          alt="Background Pattern" 
          fill
          className="object-cover"
        />
      </div>

      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 relative z-10">
        {/* Header */}
        <div className="mb-16">
          <div className="flex items-center gap-9 mb-4">
            <div className="relative w-12 h-12 flex-shrink-0">
              <div className="absolute inset-0 bg-lime-400 rounded-full" />
              <div className="absolute inset-[6px] bg-neutral-600 rounded-full" />
              <div className="absolute inset-0 bg-gradient-to-b from-green-500 to-lime-500/60 rounded-full" />
            </div>
            <h2 className="text-6xl lg:text-8xl font-black uppercase text-neutral-600 leading-tight">
              Roadmap
            </h2>
          </div>
          <p className="text-sm font-semibold text-neutral-600 ml-[72px] leading-tight">
            Nossa jornada de desenvolvimento<br/>
            para revolucionar a gestão agrícola<br/>
            e conectar o agronegócio
          </p>
        </div>

        {/* Hero Image */}
        <div className="relative mb-16 rounded-[20px] overflow-hidden">
          <Image 
            src="/roadmap-image.jpg" 
            alt="Roadmap de desenvolvimento AgroNexus" 
            width={1340} 
            height={531} 
            className="w-full h-[300px] lg:h-[531px] object-cover"
          />
          
          {/* Phase Indicators */}
          <div className="absolute top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-full font-bold text-sm">
            Fase 1: MVP
          </div>
          
          {/* Value Proposition Overlay */}
          <div className="absolute bottom-8 left-8 text-white">
            <h3 className="text-2xl lg:text-5xl font-bold leading-tight">
              <span className="text-zinc-800 bg-white/90 px-2 rounded">Do MVP até</span><br/>
              <span className="text-green-500 bg-white/90 px-2 rounded">a plataforma</span>
              <span className="text-zinc-800 bg-white/90 px-2 rounded"> mais</span><br/>
              <span className="text-zinc-800 bg-white/90 px-2 rounded">completa do</span><br/>
              <span className="text-zinc-800 bg-white/90 px-2 rounded">agronegócio</span>
            </h3>
          </div>
        </div>

        {/* Roadmap Phases */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
          {/* Current Phase - MVP */}
          <div className="space-y-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <h3 className="text-2xl font-bold text-neutral-600">
                Fase 1 - MVP (Atual)
              </h3>
              <span className="text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full">
                1-2 meses
              </span>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 bg-lime-400 rounded-full mt-2 flex-shrink-0"></div>
                <span className="text-lg font-medium text-neutral-600">
                  Gestão de lavoura simples
                </span>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 bg-lime-400 rounded-full mt-2 flex-shrink-0"></div>
                <span className="text-lg font-medium text-neutral-600">
                  Controle de estoque de insumos
                </span>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 bg-lime-400 rounded-full mt-2 flex-shrink-0"></div>
                <span className="text-lg font-medium text-neutral-600">
                  Agenda agrícola inteligente
                </span>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 bg-lime-400 rounded-full mt-2 flex-shrink-0"></div>
                <span className="text-lg font-medium text-neutral-600">
                  Marketplace básico
                </span>
              </div>
            </div>
          </div>

          {/* Future Phases */}
          <div className="space-y-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-3 h-3 bg-neutral-300 rounded-full"></div>
              <h3 className="text-2xl font-bold text-neutral-600">
                Próximas Fases
              </h3>
            </div>
            
            <div className="space-y-6">
              <div className="border-l-4 border-green-500 pl-4">
                <h4 className="font-bold text-neutral-600 mb-2">Fase 2 - Validação</h4>
                <p className="text-sm text-neutral-500">Feedback dos produtores e métricas de uso</p>
              </div>
              
              <div className="border-l-4 border-lime-400 pl-4">
                <h4 className="font-bold text-neutral-600 mb-2">Fase 3 - Avançado</h4>
                <p className="text-sm text-neutral-500">Marketplace completo, BI simples, pagamentos</p>
              </div>
              
              <div className="border-l-4 border-neutral-300 pl-4">
                <h4 className="font-bold text-neutral-600 mb-2">Fase 4 - Fintech</h4>
                <p className="text-sm text-neutral-500">Integrações de crédito, vendas e IA agrícola</p>
              </div>
              
              <div className="border-l-4 border-neutral-300 pl-4">
                <h4 className="font-bold text-neutral-600 mb-2">Fase 5 - Enterprise</h4>
                <p className="text-sm text-neutral-500">Cooperativas, IoT, créditos de carbono</p>
              </div>
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div className="bg-neutral-50 rounded-2xl p-8 mb-8">
          <h3 className="text-xl font-bold text-neutral-600 mb-6 text-center">
            Cronograma de Desenvolvimento
          </h3>
          <div className="flex flex-col lg:flex-row justify-between items-center gap-4 text-center">
            <div className="flex-1">
              <div className="w-12 h-12 bg-green-500 rounded-full mx-auto mb-2 flex items-center justify-center text-white font-bold">1</div>
              <p className="text-sm font-semibold">MVP</p>
              <p className="text-xs text-neutral-500">1-2 meses</p>
            </div>
            <div className="hidden lg:block w-8 h-0.5 bg-neutral-300"></div>
            <div className="flex-1">
              <div className="w-12 h-12 bg-lime-400 rounded-full mx-auto mb-2 flex items-center justify-center text-white font-bold">2</div>
              <p className="text-sm font-semibold">Validação</p>
              <p className="text-xs text-neutral-500">1 mês</p>
            </div>
            <div className="hidden lg:block w-8 h-0.5 bg-neutral-300"></div>
            <div className="flex-1">
              <div className="w-12 h-12 bg-neutral-300 rounded-full mx-auto mb-2 flex items-center justify-center text-white font-bold">3</div>
              <p className="text-sm font-semibold">Avançado</p>
              <p className="text-xs text-neutral-500">2-4 meses</p>
            </div>
            <div className="hidden lg:block w-8 h-0.5 bg-neutral-300"></div>
            <div className="flex-1">
              <div className="w-12 h-12 bg-neutral-300 rounded-full mx-auto mb-2 flex items-center justify-center text-white font-bold">4</div>
              <p className="text-sm font-semibold">Escala</p>
              <p className="text-xs text-neutral-500">4-6 meses</p>
            </div>
            <div className="hidden lg:block w-8 h-0.5 bg-neutral-300"></div>
            <div className="flex-1">
              <div className="w-12 h-12 bg-neutral-300 rounded-full mx-auto mb-2 flex items-center justify-center text-white font-bold">5</div>
              <p className="text-sm font-semibold">Enterprise</p>
              <p className="text-xs text-neutral-500">6-12 meses</p>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <p className="text-sm font-medium text-stone-400 mb-8 text-center">
          * Cronograma sujeito a alterações conforme validação do mercado e feedback dos usuários
        </p>

        {/* CTA Button */}
        <div className="flex justify-center">
          <Button className="relative group bg-gradient-to-br from-green-500 to-lime-500 hover:from-green-600 hover:to-lime-600 text-white font-extrabold uppercase text-sm px-8 py-6 rounded-full shadow-[0px_20px_20px_0px_rgba(115,205,0,0.30)] overflow-hidden">
            {/* Striped Pattern */}
            <div className="absolute inset-0 opacity-20">
              <div className="w-full h-full bg-[repeating-linear-gradient(14.74deg,transparent,transparent_4px,black_4px,black_6px)]" />
            </div>
            <span className="relative z-10">Acompanhar Desenvolvimento</span>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default Roadmap;