import Link from "next/link";
import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { QrCode, Smartphone, Zap, BarChart3, ArrowRight, CheckCircle2, BookOpen, Palette } from "lucide-react";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased overflow-x-hidden">

      {/* ======================== NAVIGATION ======================== */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#1062FE] flex items-center justify-center shadow-md shadow-blue-500/20">
              <span className="text-white font-extrabold text-xs">RQ</span>
            </div>
            <span className="text-lg font-extrabold">Resto<span className="text-[#1062FE]">QR</span></span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm font-semibold text-slate-600 hover:text-[#1062FE] transition-colors hidden sm:block">
              Connexion
            </Link>
            <Link href="/login" className="h-10 px-5 bg-[#1062FE] text-white text-sm font-bold rounded-xl flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-md shadow-blue-500/20 active:scale-[0.98]">
              Commencer
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* ======================== HERO ======================== */}
      <section className="relative pt-32 pb-24 px-6 overflow-hidden">
        {/* Background Effects */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-gradient-to-b from-[#1062FE]/8 via-blue-100/20 to-transparent rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <ScrollReveal>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 border border-blue-100 text-sm font-semibold text-[#1062FE] mb-8">
              <Zap className="w-4 h-4" /> La carte digitale nouvelle génération
            </div>
          </ScrollReveal>

          <ScrollReveal delay={100}>
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.1] mb-8">
              Votre carte en ligne,
              <br />
              <span className="bg-gradient-to-r from-[#1062FE] to-indigo-500 bg-clip-text text-transparent">
                prête en 5 minutes.
              </span>
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={200}>
            <p className="text-lg sm:text-xl text-slate-500 font-medium max-w-2xl mx-auto mb-10 leading-relaxed">
              Créez une carte de menu digitale élégante, générez un QR Code,
              et offrez à vos clients une expérience de consultation <strong className="text-slate-700">rapide et sans contact</strong>.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={300}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/login" className="h-14 px-8 bg-[#1062FE] text-white font-bold rounded-2xl flex items-center gap-2 hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/25 active:scale-[0.98] text-base">
                Créer ma carte gratuitement
                <ArrowRight className="w-5 h-5" />
              </Link>
              <a href="#how-it-works" className="h-14 px-8 bg-slate-100 text-slate-700 font-bold rounded-2xl flex items-center gap-2 hover:bg-slate-200 transition-all text-base">
                Comment ça marche ?
              </a>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ======================== FEATURES ======================== */}
      <section className="py-24 px-6 bg-slate-50/50">
        <div className="max-w-6xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Tout ce qu'il faut. <span className="text-[#1062FE]">Rien de trop.</span></h2>
              <p className="text-lg text-slate-500 font-medium max-w-xl mx-auto">Des outils simples et puissants pour gérer votre carte comme un pro.</p>
            </div>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: QrCode, title: "QR Code instantané", desc: "Générez des QR codes personnalisés en un clic. Nommez-les, téléchargez-les et imprimez-les." },
              { icon: BookOpen, title: "Multi-cartes", desc: "Carte du Jour, Happy Hour, Brunch — créez autant de cartes que nécessaire." },
              { icon: Smartphone, title: "Mobile-first", desc: "Vos clients scannent et consultent votre carte sur leur téléphone en moins de 2 secondes." },
              { icon: Palette, title: "Design Premium", desc: "Interface élégante, mode nuit, animations fluides. Votre carte fait honneur à votre établissement." },
            ].map((feature, i) => (
              <ScrollReveal key={feature.title} delay={i * 100}>
                <div className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-[#1062FE]/20 hover:shadow-lg hover:shadow-blue-500/5 transition-all h-full">
                  <div className="h-12 w-12 rounded-xl bg-blue-50 flex items-center justify-center mb-5">
                    <feature.icon className="h-6 w-6 text-[#1062FE]" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">{feature.title}</h3>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">{feature.desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ======================== HOW IT WORKS ======================== */}
      <section id="how-it-works" className="py-24 px-6">
        <div className="max-w-4xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">3 étapes. <span className="text-[#1062FE]">C'est tout.</span></h2>
              <p className="text-lg text-slate-500 font-medium">Pas besoin d'être développeur. Pas besoin de designer.</p>
            </div>
          </ScrollReveal>

          <div className="space-y-12">
            {[
              { step: "01", title: "Créez votre carte", desc: "Ajoutez vos catégories (Vins, Bières, Cocktails...) et vos plats avec leurs prix et formats. Réorganisez tout par glisser-déposer." },
              { step: "02", title: "Générez un QR Code", desc: "Choisissez la carte à afficher, nommez votre QR code (\"Table 5\", \"Comptoir\"), et téléchargez l'image haute définition pour l'imprimer." },
              { step: "03", title: "Vos clients scannent", desc: "Ils ouvrent la caméra de leur téléphone, scannent le QR code, et votre carte apparaît instantanément. Pas d'application à installer." },
            ].map((item, i) => (
              <ScrollReveal key={item.step} delay={i * 150}>
                <div className="flex gap-6 items-start">
                  <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#1062FE] to-indigo-600 flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/20">
                    <span className="text-white font-extrabold text-lg">{item.step}</span>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold mb-2">{item.title}</h3>
                    <p className="text-slate-500 font-medium leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ======================== CTA ======================== */}
      <section className="py-24 px-6">
        <ScrollReveal>
          <div className="max-w-3xl mx-auto text-center rounded-[2rem] bg-gradient-to-br from-[#1062FE] to-indigo-600 p-12 sm:p-16 shadow-2xl shadow-blue-500/20">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Prêt à moderniser votre carte ?</h2>
            <p className="text-blue-100 font-medium text-lg mb-8 max-w-lg mx-auto">
              Rejoignez les restaurateurs qui offrent une expérience digitale premium à leurs clients.
            </p>
            <Link href="/login" className="inline-flex items-center gap-2 h-14 px-8 bg-white text-[#1062FE] font-bold rounded-2xl hover:bg-blue-50 transition-all text-base shadow-lg active:scale-[0.98]">
              Commencer gratuitement
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </ScrollReveal>
      </section>

      {/* ======================== FOOTER ======================== */}
      <footer className="border-t border-slate-100 py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-[#1062FE] flex items-center justify-center">
              <span className="text-white font-extrabold text-[10px]">RQ</span>
            </div>
            <span className="text-sm font-bold text-slate-400">RestoQR © {new Date().getFullYear()}</span>
          </div>
          <p className="text-xs font-medium text-slate-400">Conçu avec ❤️ pour les restaurateurs</p>
        </div>
      </footer>
    </main>
  );
}
