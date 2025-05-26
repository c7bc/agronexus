import Image from "next/image";
import { Button } from "@/components/ui/button";

const Partners = () => {
  const partnerLogos = Array.from({ length: 8 }, (_, index) => ({
    id: index + 1,
    src: `/partner-logo-${index + 1}.png`,
    alt: `Logo do Parceiro ${index + 1}`,
  }));

  return (
    <section className="relative bg-white py-16 overflow-hidden">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-16">
          <div className="flex items-center gap-9 mb-8">
            <div className="relative w-12 h-12 flex-shrink-0">
              <div className="absolute inset-0 bg-lime-400 rounded-full" />
              <div className="absolute inset-[6px] bg-neutral-600 rounded-full" />
              <div className="absolute inset-0 bg-gradient-to-b from-green-500 to-lime-500/60 rounded-full" />
            </div>
            <h2 className="text-6xl lg:text-8xl font-black uppercase text-neutral-600 leading-tight">
              Integrações
            </h2>
          </div>
          
          <div className="max-w-5xl">
            <p className="text-lg font-medium text-zinc-500 leading-relaxed">
              O AgroNexus se conecta com as principais ferramentas e serviços do agronegócio para 
              oferecer uma experiência completa. Previsão do tempo, sistemas de pagamento, 
              fornecedores de insumos e muito mais, tudo integrado em uma única plataforma.
            </p>
          </div>
        </div>

        {/* Partners Grid */}
        <div className="mb-16">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8 lg:gap-16">
            {partnerLogos.map((logo) => (
              <div 
                key={logo.id}
                className="flex items-center justify-center p-6 bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow duration-300 border border-gray-100"
              >
                <Image 
                  src={logo.src}
                  alt={logo.alt}
                  width={267} 
                  height={88}
                  className="max-w-full h-auto object-contain filter grayscale hover:grayscale-0 transition-all duration-300"
                />
              </div>
            ))}
          </div>
        </div>

        {/* CTA Button */}
        <div className="flex justify-center">
          <Button className="relative group bg-gradient-to-br from-green-500 to-lime-500 hover:from-green-600 hover:to-lime-600 text-white font-extrabold uppercase text-sm px-8 py-6 rounded-full shadow-[0px_20px_20px_0px_rgba(115,205,0,0.30)] overflow-hidden">
            {/* Striped Pattern */}
            <div className="absolute inset-0 opacity-20">
              <div className="w-full h-full bg-[repeating-linear-gradient(14.74deg,transparent,transparent_4px,black_4px,black_6px)]" />
            </div>
            <span className="relative z-10">Ver Todas as Integrações</span>
          </Button>
        </div>
      </div>

      {/* Background Decorative Elements */}
      <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-gray-50/30 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-1/4 h-1/2 bg-gradient-to-t from-green-50/20 to-transparent pointer-events-none" />
    </section>
  );
};

export default Partners;