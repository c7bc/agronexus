import Image from "next/image";
import Link from "next/link";

const Footer = () => {
  const socialLinks = [
    { name: "Facebook", icon: "/social-facebook.svg", href: "#" },
    { name: "Instagram", icon: "/social-instagram.svg", href: "#" },
    { name: "LinkedIn", icon: "/social-linkedin.svg", href: "#" },
    { name: "YouTube", icon: "/social-youtube.svg", href: "#" },
  ];
  const siteMapLeft = [
    { name: "Início", href: "#" },
    { name: "Funcionalidades", href: "#" },
    { name: "Como Funciona", href: "#" },
  ];

  const siteMapRight = [
    { name: "Preços", href: "#" },
    { name: "Soluções Financeiras", href: "#" },
    { name: "Contato", href: "#" },
  ];

  return (
    <footer className="bg-neutral-600 text-white py-16">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          {/* Logo and Brand */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 flex-shrink-0">
                <div className="absolute inset-0 bg-lime-400 rounded-full" />
                <div className="absolute inset-[6px] bg-zinc-100 rounded-full" />
                <div className="absolute inset-0 bg-gradient-to-b from-green-500 to-lime-500/60 rounded-full" />
              </div>              <span className="text-4xl font-bold uppercase text-zinc-100">
                AgroNexus
              </span>
            </div>
          </div>

          {/* Site Map */}
          <div>
            <h3 className="text-lg font-medium text-white mb-6">
              Mapa do Site
            </h3>
            <div className="space-y-3">
              {siteMapLeft.map((link, index) => (
                <div key={index}>
                  <Link 
                    href={link.href}
                    className={`text-sm transition-colors duration-300 ${
                      index === 0 
                        ? "text-stone-300 font-medium" 
                        : "text-zinc-500 hover:text-stone-300"
                    }`}
                  >
                    {link.name}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Additional Links */}
          <div>
            <h3 className="text-lg font-medium text-white mb-6 opacity-0">
              Links
            </h3>
            <div className="space-y-3">
              {siteMapRight.map((link, index) => (
                <div key={index}>
                  <Link 
                    href={link.href}
                    className="text-sm text-zinc-500 hover:text-stone-300 transition-colors duration-300"
                  >
                    {link.name}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Social Media */}
          <div>
            <h3 className="text-lg font-medium text-white mb-6">
              Redes Sociais
            </h3>
            <div className="flex gap-4">
              {socialLinks.map((social, index) => (
                <Link 
                  key={index}
                  href={social.href}
                  className="w-6 h-6 hover:scale-110 transition-transform duration-300"
                  aria-label={social.name}
                >
                  <Image 
                    src={social.icon} 
                    alt={social.name} 
                    width={24} 
                    height={24}
                    className="opacity-70 hover:opacity-100 transition-opacity duration-300"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="pt-8 border-t border-zinc-500">
          <div className="text-center md:text-left">            <p className="text-sm text-zinc-500 leading-relaxed">
              Todos os direitos autorais pertencem à{" "}
              <span className="text-zinc-500 font-bold">AGRONEXUS</span>{" "}
              2025. Regras de uso da marca{" "}
              <span className="text-stone-300 font-bold">AGRONEXUS</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
