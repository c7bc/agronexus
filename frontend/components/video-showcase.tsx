export default function VideoShowcase() {
  return (
    <section className="py-16 lg:py-24 bg-zinc-50 relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-10 left-10 w-32 h-32 bg-lime-500/10 rounded-full blur-xl" />
        <div className="absolute bottom-10 right-10 w-48 h-48 bg-green-500/10 rounded-full blur-xl" />
      </div>

      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center mb-16">
          <div className="flex items-center justify-center mb-6">
            <div className="relative w-12 h-12 flex-shrink-0">
              <div className="absolute inset-0 bg-lime-400 rounded-full" />
              <div className="absolute inset-[6px] bg-neutral-600 rounded-full" />
              <div className="absolute inset-0 bg-gradient-to-b from-green-500 to-lime-500/60 rounded-full" />
            </div>
          </div>
          
          <h2 className="text-4xl lg:text-6xl xl:text-7xl font-black uppercase text-neutral-600 mb-8">
            Veja o AgroNexus em Ação
          </h2>
          
          <p className="text-stone-400 text-lg font-normal max-w-3xl mx-auto">
            Descubra como nossa plataforma pode simplificar a gestão da sua fazenda em apenas alguns minutos
          </p>
        </div>

        {/* Video Container */}
        <div className="relative max-w-5xl mx-auto">
          <div className="relative rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-br from-green-500/20 to-lime-500/20 p-1">
            <div className="relative aspect-video bg-black rounded-xl overflow-hidden">
              {/* Video placeholder - replace with actual video */}
              <div className="absolute inset-0 bg-gradient-to-br from-green-900 to-lime-900 flex items-center justify-center">
                <div className="text-center">
                  <div className="w-20 h-20 mx-auto mb-6 bg-white/20 rounded-full flex items-center justify-center hover:bg-white/30 transition-colors cursor-pointer group">
                    <svg className="w-8 h-8 text-white ml-1 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z"/>
                    </svg>
                  </div>
                  <h3 className="text-white text-xl font-bold mb-2">Demo do AgroNexus MVP</h3>
                  <p className="text-lime-200 text-sm">Veja as funcionalidades principais funcionando</p>
                </div>
              </div>
              
              {/* Actual video element (commented out - uncomment when you have a video) */}
              {/* 
              <video 
                className="w-full h-full object-cover"
                controls
                poster="/video-thumbnail.jpg"
              >
                <source src="/agronexus-demo.mp4" type="video/mp4" />
                Seu navegador não suporta o elemento de vídeo.
              </video>
              */}
            </div>
          </div>

          {/* Video overlay elements */}
          <div className="absolute -top-6 -left-6 w-12 h-12 bg-gradient-to-br from-green-500 to-lime-500 rounded-full opacity-80" />
          <div className="absolute -bottom-6 -right-6 w-16 h-16 bg-gradient-to-br from-lime-500 to-green-500 rounded-full opacity-60" />
        </div>

        {/* Key Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-green-500 to-lime-500 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L2 7L12 12L22 7L12 2M2 17L12 22L22 17M2 12L12 17L22 12"/>
              </svg>
            </div>
            <h3 className="text-neutral-600 text-lg font-bold mb-2">Interface Simples</h3>
            <p className="text-stone-400 text-sm">Dashboard intuitivo e fácil de usar, pensado para o produtor rural</p>
          </div>

          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-green-500 to-lime-500 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12,18.5C15.5,18.5 18.5,15.5 18.5,12C18.5,8.5 15.5,5.5 12,5.5C8.5,5.5 5.5,8.5 5.5,12C5.5,15.5 8.5,18.5 12,18.5M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7"/>
              </svg>
            </div>
            <h3 className="text-neutral-600 text-lg font-bold mb-2">Funciona Offline</h3>
            <p className="text-stone-400 text-sm">PWA que funciona mesmo sem internet, sincroniza quando conectar</p>
          </div>

          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-green-500 to-lime-500 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17,12C17,14.42 15.28,16.44 13,16.9V21H11V16.9C8.72,16.44 7,14.42 7,12C7,9.58 8.72,7.56 11,7.1V2H13V7.1C15.28,7.56 17,9.58 17,12M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9Z"/>
              </svg>
            </div>
            <h3 className="text-neutral-600 text-lg font-bold mb-2">Suporte Especializado</h3>
            <p className="text-stone-400 text-sm">Equipe com conhecimento em agronegócio para te ajudar</p>
          </div>
        </div>
      </div>
    </section>
  );
}