import Image from 'next/image';

export default function Services() {
  return (
    <section className="py-16 lg:py-24 bg-white relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="w-56 h-[512px] left-[-322.12px] top-[310.05px] absolute origin-top-left rotate-[-30deg] opacity-50 bg-zinc-100 rounded-[116px]" />
        <div className="w-56 h-[911px] left-[-4.85px] top-[139.58px] absolute origin-top-left rotate-[-30deg] opacity-50 bg-zinc-100 rounded-[116px]" />
        <div className="w-56 h-80 left-[516.42px] top-[322.44px] absolute origin-top-left rotate-[-30deg] opacity-50 bg-zinc-100 rounded-[116px]" />
        <div className="w-56 h-[923px] left-[785.19px] top-[67.97px] absolute origin-top-left rotate-[-30deg] opacity-50 bg-zinc-100 rounded-[116px]" />
        <div className="w-56 h-[472px] left-[1322.45px] top-[278.54px] absolute origin-top-left rotate-[-30deg] opacity-50 bg-zinc-100 rounded-[116px]" />
      </div>

      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center mb-16">
          <div className="flex items-center justify-center mb-6">
            <div className="relative w-12 h-12">
              <div className="absolute inset-0 rounded-full bg-lime-400" />
              <div className="absolute top-1.5 left-1.5 w-9 h-9 rounded-full bg-neutral-600" />
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-green-500 to-lime-500/60" />
            </div>
          </div>
          <h2 className="text-4xl lg:text-6xl xl:text-8xl font-black uppercase text-neutral-600 mb-8">
            Funcionalidades
          </h2>
          <p className="text-zinc-500 text-lg font-medium leading-relaxed max-w-4xl mx-auto">
            Nossa plataforma integrada oferece todas as ferramentas essenciais para uma gestão agrícola inteligente. Do controle da lavoura ao marketplace, tudo em um só lugar.
          </p>
        </div>

        {/* Service Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-8">
          {/* Card 1 - Gestão de Lavoura */}
          <div className="group">
            <div className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow duration-300 p-8 text-center h-96 flex flex-col justify-between">
              {/* Icon */}
              <div className="flex justify-center mb-6">
                <div className="w-32 h-32">
                  <Image 
                    src="/harvest-icon.svg" 
                    alt="Gestão de Lavoura" 
                    width={128} 
                    height={128}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              
              {/* Content */}
              <div className="space-y-2 mb-6">
                <h3 className="text-zinc-500 text-2xl font-bold">Gestão de Lavoura</h3>
                <p className="text-stone-300 text-sm font-medium">
                  (Cadastro e Controle)
                </p>
              </div>
              
              {/* CTA Button */}
              <button className="relative w-48 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full shadow-lg hover:shadow-xl transition-shadow duration-300 group overflow-hidden mx-auto">
                <span className="relative z-10 text-white text-sm font-extrabold uppercase">
                  Explorar Recurso
                </span>
              </button>
            </div>
          </div>

          {/* Card 2 - Agenda Agrícola */}
          <div className="group">
            <div className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow duration-300 p-8 text-center h-96 flex flex-col justify-between">
              {/* Icon */}
              <div className="flex justify-center mb-6">
                <div className="w-32 h-32">
                  <Image 
                    src="/agriculture-icon.svg" 
                    alt="Agenda Agrícola" 
                    width={128} 
                    height={128}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              
              {/* Content */}
              <div className="space-y-2 mb-6">
                <h3 className="text-zinc-500 text-2xl font-bold">Agenda Agrícola</h3>
                <p className="text-stone-300 text-sm font-medium">
                  (Tarefas e Alertas)
                </p>
              </div>
              
              {/* CTA Button */}
              <button className="relative w-48 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full shadow-lg hover:shadow-xl transition-shadow duration-300 group overflow-hidden mx-auto">
                <span className="relative z-10 text-white text-sm font-extrabold uppercase">
                  Explorar Recurso
                </span>
              </button>
            </div>
          </div>

          {/* Card 3 - Marketplace Básico */}
          <div className="group">
            <div className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow duration-300 p-8 text-center h-96 flex flex-col justify-between">
              {/* Icon */}
              <div className="flex justify-center mb-6">
                <div className="w-32 h-32">
                  <Image 
                    src="/lightning-icon.svg" 
                    alt="Marketplace Básico" 
                    width={128} 
                    height={128}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              
              {/* Content */}
              <div className="space-y-2 mb-6">
                <h3 className="text-zinc-500 text-2xl font-bold">Marketplace Básico</h3>
                <p className="text-stone-300 text-sm font-medium">
                  (Catálogo de Insumos)
                </p>
              </div>
              
              {/* CTA Button */}
              <button className="relative w-48 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full shadow-lg hover:shadow-xl transition-shadow duration-300 group overflow-hidden mx-auto">
                <span className="relative z-10 text-white text-sm font-extrabold uppercase">
                  Explorar Recurso
                </span>
              </button>
            </div>
          </div>

          {/* Card 4 - Controle de Estoque */}
          <div className="group">
            <div className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow duration-300 p-8 text-center h-96 flex flex-col justify-between">
              {/* Icon */}
              <div className="flex justify-center mb-6">
                <div className="w-32 h-32">
                  <Image 
                    src="/tractor-icon.svg" 
                    alt="Controle de Estoque" 
                    width={128} 
                    height={128}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              
              {/* Content */}
              <div className="space-y-2 mb-6">
                <h3 className="text-zinc-500 text-2xl font-bold">Controle de Estoque</h3>
                <p className="text-stone-300 text-sm font-medium">
                  (Insumos e Alertas)
                </p>
              </div>
              
              {/* CTA Button */}
              <button className="relative w-48 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full shadow-lg hover:shadow-xl transition-shadow duration-300 group overflow-hidden mx-auto">
                <span className="relative z-10 text-white text-sm font-extrabold uppercase">
                  Explorar Recurso
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}