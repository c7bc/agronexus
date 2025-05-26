import Hero from "@/components/hero";
import VideoShowcase from "@/components/video-showcase";
import Services from "@/components/services";
import HowItWorks from "@/components/how-it-works";
import Pricing from "@/components/pricing";
import Roadmap from "@/components/roadmap";
import Partners from "@/components/partners";
import Contact from "@/components/contact";
import Footer from "@/components/footer";
import Header from "@/components/header";

export default function Page() {
  return (
    <main className="min-h-screen">
      <Header />
      <Hero />
      <VideoShowcase />
      <Services />
      <HowItWorks />
      <Pricing />
      <Roadmap />
      <Partners />
      <Contact />
      <Footer />
    </main>
  );
}
