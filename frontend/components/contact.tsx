import Image from "next/image";
import { Button } from "@/components/ui/button";

const Contact = () => {
  return (
    <section className="relative bg-white py-16 overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-96 bg-zinc-100/40" />
      <div className="absolute bottom-0 right-0 w-full h-96 bg-zinc-100/40" />
      
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header */}
        <div className="mb-16">
          <div className="flex items-center gap-9 mb-8">
            <div className="relative w-12 h-12 flex-shrink-0">
              <div className="absolute inset-0 bg-lime-400 rounded-full" />
              <div className="absolute inset-[6px] bg-neutral-600 rounded-full" />
              <div className="absolute inset-0 bg-gradient-to-b from-green-500 to-lime-500/60 rounded-full" />
            </div>
            <h2 className="text-6xl lg:text-8xl font-black uppercase text-neutral-600 leading-tight">
              Fale Conosco
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          {/* Contact Form */}
          <div className="space-y-6">
            <div className="space-y-4">              <input 
                placeholder="Nome*"
                className="h-16 w-full bg-zinc-100 border-none rounded-[34px] px-8 text-xl placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              
              <input 
                placeholder="Propriedade rural*"
                type="text"
                className="h-16 w-full bg-zinc-100 border-none rounded-[34px] px-8 text-xl placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              
              <input 
                placeholder="Número de telefone*"
                type="tel"
                className="h-16 w-full bg-zinc-100 border-none rounded-[34px] px-8 text-xl placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              
              <input 
                placeholder="E-mail*"
                type="email"
                className="h-16 w-full bg-zinc-100 border-none rounded-[34px] px-8 text-xl placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              
              <textarea 
                placeholder="Conte-nos sobre sua operação agrícola e necessidades"
                rows={6}
                className="w-full bg-zinc-100 border-none rounded-[34px] px-8 py-6 text-xl placeholder:text-stone-300 resize-none focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            <Button className="relative group bg-gradient-to-br from-green-500 to-lime-500 hover:from-green-600 hover:to-lime-600 text-white font-extrabold uppercase text-sm px-8 py-6 rounded-full shadow-[0px_20px_20px_0px_rgba(115,205,0,0.30)] overflow-hidden">
              {/* Striped Pattern */}
              <div className="absolute inset-0 opacity-20">
                <div className="w-full h-full bg-[repeating-linear-gradient(14.74deg,transparent,transparent_4px,black_4px,black_6px)]" />
              </div>
              <span className="relative z-10">Solicitar Demonstração</span>
            </Button>
          </div>

          {/* Contact Info Card */}
          <div className="relative">
            {/* Background Gradient */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[500px] h-96 bg-gradient-to-b from-lime-500/50 to-green-700/60 rounded-[34px] -z-10" />
            
            <div className="bg-white rounded-[10px] p-6 shadow-lg max-w-md mx-auto lg:mx-0 lg:ml-auto relative">
              {/* Location Icon */}
              <div className="absolute -left-6 top-1/2 transform -translate-y-1/2 w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-lg">
                <Image src="/location-icon.svg" alt="Localização" width={24} height={24} />
              </div>              <div className="ml-8">
                <h3 className="text-sm font-bold text-neutral-600 mb-4">AGRONEXUS</h3>
                
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <Image src="/location-pin.svg" alt="Endereço" width={16} height={16} className="mt-1 flex-shrink-0" />
                    <p className="text-sm font-medium text-zinc-500">
                      Av. Faria Lima, 2000<br/>
                      São Paulo, SP 01451-000
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <Image src="/phone-icon.svg" alt="Telefone" width={16} height={16} className="flex-shrink-0" />
                    <p className="text-sm font-medium text-zinc-500">
                      +55 (11) 3000-3000
                    </p>
                  </div>
                </div>
              </div>

              {/* Office Image */}
              <div className="mt-4 -mb-6 -mr-6 ml-8">
                <Image 
                  src="/office-image.jpg" 
                  alt="Escritório" 
                  width={130} 
                  height={130}
                  className="rounded-tr-[10px] rounded-br-[10px] object-cover"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bot Icon */}
        <div className="fixed bottom-8 right-8 w-28 h-28 hover:scale-110 transition-transform duration-300 cursor-pointer z-50">
          <Image 
            src="/bot-icon-large.svg" 
            alt="Assistente Virtual" 
            width={112} 
            height={112}
            className="drop-shadow-lg"
          />
        </div>
      </div>
    </section>
  );
};

export default Contact;
