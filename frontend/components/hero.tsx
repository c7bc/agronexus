import Image from 'next/image';

export default function Hero() {
  return (
    <section className=" bg-white">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Conteúdo da Esquerda */}
          <div className="space-y-8">
            {/* Título Principal */}
            <div className="space-y-2">
              <h1 className="text-6xl lg:text-8xl xl:text-9xl font-black font-roboto uppercase leading-tight">                <span className="text-lime-500">Agro</span>
                <span className="text-neutral-600">Sync</span>
              </h1>
            </div>

            {/* Descrição Principal */}
            <div className="space-y-4">              <p className="text-stone-300 text-lg font-medium max-w-lg">
                Plataforma inteligente e integrada para gestão, irrigação e comércio digital no agronegócio
              </p>
              <p className="text-zinc-500 text-sm font-normal max-w-lg leading-relaxed">
                Revolucione sua fazenda com gestão completa, irrigação inteligente e marketplace integrado. Maximize sua produtividade, reduza custos e acesse os melhores preços do mercado.
              </p>
            </div>

            {/* Botão de Ação */}
            <div className="relative">
              <button className="relative w-48 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full shadow-lg hover:shadow-xl transition-shadow duration-300 group overflow-hidden">
                {/* Padrão do Botão - oculto em telas menores para melhor performance */}
                <div className="absolute inset-0 hidden lg:block">
                  {Array.from({ length: 15 }).map((_, index) => (
                    <div 
                      key={index}
                      className="absolute w-0.5 h-full bg-black/10 transform rotate-12"
                      style={{ 
                        left: `${10 + index * 8}%`,
                        transformOrigin: 'top'
                      }}
                    />
                  ))}
                </div>                <span className="relative z-10 text-white text-sm font-extrabold uppercase">
                  Começar Agora - Grátis
                </span>
              </button>
            </div>

            {/* Mensagem do Assistente */}
            <div className="flex items-start space-x-4 pt-8">
              <div className="flex-shrink-0 w-16 h-16 lg:w-20 lg:h-20 rounded-full bg-gradient-to-br from-green-500 to-lime-500 flex items-center justify-center">
                <Image 
                  src="/bot-icon.svg" 
                  alt="Ícone do bot" 
                  width={32} 
                  height={32}
                  className="w-8 h-8 lg:w-10 lg:h-10"
                />
              </div>
              <div className="flex-1">
                <p className="text-stone-300 text-sm font-normal leading-relaxed max-w-sm">
                  Seu departamento pessoal de compras está pronto para trabalhar. Faça um pedido de produto e escolha as condições mais vantajosas!
                </p>
              </div>
            </div>
          </div>

          {/* Conteúdo da Direita - Cards de Recursos */}
          <div className="relative">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6">
              {/* Card de Recurso 1 */}
              <div className="group">
                <div className="text-center mb-4">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-green-500 to-lime-500 mb-3">
                    <Image 
                      src="/handshake-icon.svg" 
                      alt="Aperto de mão" 
                      width={24} 
                      height={24}
                      className="w-6 h-6"
                    />
                  </div>
                  <h3 className="text-zinc-500 text-lg font-medium">
                    Negócio Honesto
                  </h3>
                </div>
                <div className="h-48 sm:h-64 lg:h-80 bg-gradient-to-b from-lime-500/0 to-green-700/50 rounded-t-3xl rounded-bl-3xl transform hover:scale-105 transition-transform duration-300" />
              </div>

              {/* Card de Recurso 2 */}
              <div className="group sm:mt-12">
                <div className="text-center mb-4">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-green-500 to-lime-500 mb-3">
                    <Image 
                      src="/search-icon.svg" 
                      alt="Buscar" 
                      width={24} 
                      height={24}
                      className="w-6 h-6"
                    />
                  </div>
                  <h3 className="text-zinc-500 text-lg font-medium">
                    Busca Rápida
                  </h3>
                </div>
                <div className="h-56 sm:h-72 lg:h-96 bg-gradient-to-b from-lime-500/0 to-green-700/25 rounded-t-3xl transform hover:scale-105 transition-transform duration-300" />
              </div>

              {/* Card de Recurso 3 */}
              <div className="group sm:mt-24">
                <div className="text-center mb-4">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-green-500 to-lime-500 mb-3">
                    <Image 
                      src="/verified-icon.svg" 
                      alt="Verificado" 
                      width={24} 
                      height={24}
                      className="w-6 h-6"
                    />
                  </div>
                  <h3 className="text-zinc-500 text-lg font-medium text-center">
                    Apenas Verificados
                  </h3>
                </div>
                <div className="h-64 sm:h-80 lg:h-[420px] bg-gradient-to-b from-lime-500/0 to-green-700/50 rounded-3xl transform hover:scale-105 transition-transform duration-300" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}