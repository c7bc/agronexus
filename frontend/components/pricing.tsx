import { Button } from './ui/button';

export default function Pricing() {
  const plans = [
    {
      name: "Básico",
      subtitle: "Ideal para começar",
      price: "Grátis",
      period: "para sempre",
      description: "Perfeito para produtores que querem experimentar a tecnologia",
      features: [
        "Gestão de até 3 talhões",
        "Controle básico de estoque",
        "Previsão do tempo",
        "Agenda agrícola simples",
        "Marketplace básico (consulta)",
        "Suporte por email"
      ],
      highlighted: false,
      buttonText: "Começar Grátis",
      mostPopular: false
    },
    {
      name: "Profissional",
      subtitle: "Mais popular",
      price: "R$ 89",
      period: "/mês",
      description: "Ideal para produtores que querem maximizar sua produtividade",
      features: [
        "Talhões ilimitados",
        "Gestão completa de estoque",
        "Alertas automáticos",
        "Recomendações de irrigação",
        "Marketplace completo",
        "Pagamentos integrados",
        "Relatórios detalhados",
        "Suporte prioritário"
      ],
      highlighted: true,
      buttonText: "Teste 30 Dias Grátis",
      mostPopular: true
    },
    {
      name: "Cooperativa",
      subtitle: "Para múltiplas fazendas",
      price: "R$ 249",
      period: "/mês",
      description: "Solução completa para cooperativas e grandes produtores",
      features: [
        "Tudo do Profissional",
        "Múltiplas fazendas",
        "Gestão de produtores",
        "Relatórios consolidados",
        "Dashboard de cooperativa",
        "API básica",
        "Suporte dedicado",
        "Consultoria especializada"
      ],
      highlighted: false,
      buttonText: "Falar com Especialista",
      mostPopular: false
    }
  ];

  return (
    <section className="py-16 lg:py-24 bg-white relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="w-96 h-96 absolute -top-48 -left-48 bg-lime-500/5 rounded-full blur-3xl" />
        <div className="w-96 h-96 absolute -bottom-48 -right-48 bg-green-500/5 rounded-full blur-3xl" />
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
          
          <h2 className="text-4xl lg:text-6xl xl:text-8xl font-black uppercase text-neutral-600 mb-8">
            Planos e Preços
          </h2>
          
          <p className="text-stone-400 text-lg font-normal max-w-3xl mx-auto mb-8">
            Escolha o plano ideal para sua operação. Comece grátis e evolua conforme sua fazenda cresce.
          </p>

          {/* Toggle anual/mensal */}
          <div className="inline-flex items-center bg-zinc-100 rounded-full p-1 mb-12">
            <button className="px-6 py-2 rounded-full text-sm font-medium bg-white text-neutral-600 shadow-sm">
              Mensal
            </button>
            <button className="px-6 py-2 rounded-full text-sm font-medium text-neutral-500 hover:text-neutral-600">
              Anual <span className="text-green-600 font-bold ml-1">-20%</span>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
            <div
              key={index}
              className={`relative rounded-2xl border-2 p-8 ${
                plan.highlighted
                  ? 'border-lime-500 bg-gradient-to-b from-lime-50/50 to-green-50/50 shadow-xl scale-105'
                  : 'border-zinc-200 bg-white shadow-lg hover:shadow-xl'
              } transition-all duration-300 hover:scale-105`}
            >
              {/* Most Popular Badge */}
              {plan.mostPopular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <div className="bg-gradient-to-r from-green-500 to-lime-500 text-white px-6 py-2 rounded-full text-sm font-bold uppercase">
                    Mais Popular
                  </div>
                </div>
              )}

              {/* Plan Header */}
              <div className="text-center mb-8">
                <h3 className="text-2xl font-bold text-neutral-600 mb-2">{plan.name}</h3>
                <p className="text-sm text-stone-400 mb-4">{plan.subtitle}</p>
                
                <div className="mb-4">
                  <span className="text-4xl lg:text-5xl font-black text-neutral-600">{plan.price}</span>
                  <span className="text-stone-400 ml-1">{plan.period}</span>
                </div>
                
                <p className="text-sm text-stone-500">{plan.description}</p>
              </div>

              {/* Features List */}
              <div className="mb-8">
                <ul className="space-y-3">
                  {plan.features.map((feature, featureIndex) => (
                    <li key={featureIndex} className="flex items-start">
                      <div className="flex-shrink-0 w-5 h-5 rounded-full bg-gradient-to-br from-green-500 to-lime-500 flex items-center justify-center mt-0.5">
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                        </svg>
                      </div>
                      <span className="ml-3 text-sm text-neutral-600">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* CTA Button */}
              <Button 
                className={`w-full py-4 text-sm font-bold uppercase rounded-xl transition-all duration-300 ${
                  plan.highlighted
                    ? 'bg-gradient-to-r from-green-500 to-lime-500 hover:from-green-600 hover:to-lime-600 text-white shadow-lg hover:shadow-xl'
                    : 'bg-white border-2 border-neutral-200 text-neutral-600 hover:border-lime-500 hover:text-lime-600'
                }`}
              >
                {plan.buttonText}
              </Button>
            </div>
          ))}
        </div>

        {/* Additional Info */}
        <div className="text-center mt-16">
          <p className="text-sm text-stone-400 mb-4">
            * Todos os planos incluem atualizações gratuitas e podem ser cancelados a qualquer momento
          </p>
          <p className="text-sm text-stone-400">
            Precisa de algo personalizado? <a href="#contact" className="text-lime-600 hover:text-lime-700 font-medium">Entre em contato</a> para um plano sob medida.
          </p>
        </div>

        {/* Money-back guarantee */}
        <div className="bg-zinc-50 rounded-2xl p-8 mt-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-green-500 to-lime-500 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M12,7C13.4,7 14.8,8.6 14.8,10V11H16V18H8V11H9.2V10C9.2,8.6 10.6,7 12,7M12,8.2C11.2,8.2 10.4,8.7 10.4,10V11H13.6V10C13.6,8.7 12.8,8.2 12,8.2Z"/>
            </svg>
          </div>
          <h3 className="text-xl font-bold text-neutral-600 mb-2">Garantia de 30 Dias</h3>
          <p className="text-stone-500 max-w-2xl mx-auto">
            Não ficou satisfeito? Devolvemos 100% do seu dinheiro em até 30 dias, sem perguntas.
          </p>
        </div>
      </div>
    </section>
  );
}