import ContactButton from '@/components/ui/button';
import Link from 'next/link';

export default function Header() {
    return (
        <header className="w-full py-6 bg-white">
            <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between">
                    {/* Logo */}
                    <div className="flex items-center space-x-3">
                        <div className="relative w-12 h-12">
                            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-green-500 to-lime-500/60" />
                            <div className="absolute inset-0 rounded-full bg-lime-400" />
                            <div className="absolute top-1.5 left-1.5 w-9 h-9 rounded-full bg-neutral-600" />
                        </div>                        <div className="flex flex-col leading-none">
                            <span className="text-2xl font-black text-neutral-600 uppercase">AgroNexus</span>
                            <span className="text-xs text-stone-400 font-medium">Fazenda Inteligente</span>
                        </div>
                    </div>

                    {/* Navegação */}
                    <nav className="hidden md:flex items-center space-x-8">                        <a href="#" className="text-sm font-medium text-neutral-700 hover:text-green-600 transition-colors">
                            Início
                        </a>
                        <a href="#features" className="text-sm font-normal text-neutral-500 hover:text-green-600 transition-colors">
                            Funcionalidades
                        </a>
                        <a href="#how-it-works" className="text-sm font-normal text-neutral-500 hover:text-green-600 transition-colors">
                            Como Funciona
                        </a>
                        <a href="#pricing" className="text-sm font-normal text-neutral-500 hover:text-green-600 transition-colors">
                            Preços
                        </a>
                        <a href="#contact" className="text-sm font-normal text-neutral-500 hover:text-green-600 transition-colors">
                            Contato
                        </a>
                    </nav>

                    {/* Botões de Ação */}
                    <div className="flex items-center space-x-4">
                        <Link 
                            href="/login" 
                            className="text-sm font-medium text-neutral-700 hover:text-green-600 transition-colors"
                        >
                            Entrar
                        </Link>
                        <ContactButton type='button' />
                    </div>
                </div>
            </div>
        </header>
    );
}