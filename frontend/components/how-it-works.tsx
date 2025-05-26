export default function HowItWorks() {
  return (
    <section className="py-16 lg:py-24 bg-white relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="w-56 h-[1012px] absolute -left-80 top-1/3 origin-top-left -rotate-30 opacity-50 bg-zinc-100 rounded-full" />
        <div className="w-56 h-[669px] absolute left-2 top-1/5 origin-top-left -rotate-30 opacity-50 bg-zinc-100 rounded-full" />
        <div className="w-56 h-[923px] absolute left-1/3 top-1/3 origin-top-left -rotate-30 opacity-50 bg-zinc-100 rounded-full" />
        <div className="w-56 h-[497px] absolute right-1/3 top-1/6 origin-top-left -rotate-30 opacity-50 bg-zinc-100 rounded-full" />
        <div className="w-56 h-[549px] absolute -right-40 top-1/4 origin-top-left -rotate-30 opacity-50 bg-zinc-100 rounded-full" />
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
            Como Funciona
          </h2>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
          {/* Left Column - Steps 1-3 */}
          <div className="space-y-12">
            {/* Step 1 */}
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                <div className="relative inline-block">
                  <div className="text-green-500 text-6xl lg:text-8xl font-black uppercase leading-none relative z-10">1</div>
                </div>
              </div>
              <div className="flex-1 pt-2">
                <h3 className="text-neutral-600 text-xl lg:text-2xl font-bold mb-4">
                  Cadastre sua Fazenda
                </h3>
                <p className="text-zinc-500 text-sm font-normal leading-relaxed max-w-sm">
                  Registre suas propriedades, talhões, culturas e dados básicos na plataforma AgroNexus para começar a gerenciar sua operação agrícola.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                <div className="relative inline-block">
                  <div className="text-green-500 text-6xl lg:text-8xl font-black uppercase leading-none relative z-10">2</div>
                </div>
              </div>
              <div className="flex-1 pt-2">
                <h3 className="text-neutral-600 text-xl lg:text-2xl font-bold mb-4">
                  Configure sua Agenda Agrícola
                </h3>
                <p className="text-zinc-500 text-sm font-normal leading-relaxed max-w-sm">
                  Defina tarefas por cultura, acompanhe as fases da lavoura e receba alertas automáticos baseados em dados climáticos.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                <div className="relative inline-block">
                  <div className="text-green-500 text-6xl lg:text-8xl font-black uppercase leading-none relative z-10">3</div>
                </div>
              </div>
              <div className="flex-1 pt-2">
                <h3 className="text-neutral-600 text-xl lg:text-2xl font-bold mb-4">
                  Monitore Clima e Irrigação
                </h3>
                <p className="text-zinc-500 text-sm font-normal leading-relaxed max-w-sm">
                  Acompanhe previsões do tempo por localização e receba recomendações simples de irrigação baseadas no clima e tipo de solo.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column - Steps 4-5 */}
          <div className="space-y-12">
            {/* Step 4 */}
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                <div className="relative inline-block">
                  <div className="text-green-500 text-6xl lg:text-8xl font-black uppercase leading-none relative z-10">4</div>
                </div>
              </div>
              <div className="flex-1 pt-2">
                <h3 className="text-neutral-600 text-xl lg:text-2xl font-bold mb-4">
                  Controle seu Estoque
                </h3>
                <p className="text-zinc-500 text-sm font-normal leading-relaxed max-w-sm">
                  Gerencie entradas e saídas de insumos, sementes e defensivos com alertas automáticos de baixo estoque.
                </p>
              </div>
            </div>

            {/* Step 5 */}
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                <div className="relative inline-block">
                  <div className="text-green-500 text-6xl lg:text-8xl font-black uppercase leading-none relative z-10">5</div>
                </div>
              </div>
              <div className="flex-1 pt-2">
                <h3 className="text-neutral-600 text-xl lg:text-2xl font-bold mb-4">
                  Compre no Marketplace
                </h3>
                <p className="text-zinc-500 text-sm font-normal leading-relaxed max-w-sm">
                  Acesse catálogo de insumos por categoria e região, compare preços e realize compras com pagamento via PIX ou cartão.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="text-center mt-16">
          <button className="relative w-48 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full shadow-lg hover:shadow-xl transition-shadow duration-300 group overflow-hidden mx-auto">
            <span className="relative z-10 text-white text-sm font-extrabold uppercase">
              Começar Agora - Grátis
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}