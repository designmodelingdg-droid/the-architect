import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { Section, SectionHead } from "@/components/site/section";
import { Reveal } from "@/components/site/reveal";
import { Cotizador } from "@/components/site/cotizador";
import { alternos } from "@/lib/site";

export const metadata: Metadata = {
  alternates: alternos("/cotizador.md"),
  title: "Cotizador de modelado BIM: precio por m²",
  description:
    "¿Cuánto cuesta el modelado BIM de tu proyecto? Calcula un rango aproximado según el tipo de proyecto y los m², y recibe la cotización exacta por WhatsApp.",
};

const PASOS = [
  ["Eliges el tipo y el área", "Vivienda, edificio, nave industrial u otro, y los metros cuadrados de construcción."],
  ["Ves un rango aproximado", "Una referencia para saber de qué orden de magnitud hablamos antes de conversar."],
  ["Te enviamos la cotización exacta", "Por escrito, con alcance, plazos y precio cerrado, después de revisar tu proyecto."],
];

export default function CotizadorPagina() {
  return (
    <>
      <PageHero
        num="06"
        eyebrow="Cotizador"
        title="¿Cuánto cuesta el modelado BIM de tu proyecto?"
        lead="El modelado BIM se cotiza por metro cuadrado de construcción. Indica el tipo de proyecto y el área, y te mostramos un rango aproximado para empezar a conversar."
        crumb={{ label: "Cotizador", href: "/cotizador" }}
      />

      <Section tone="base">
        <Reveal>
          <Cotizador />
        </Reveal>
      </Section>

      <Section tone="panel">
        <SectionHead num="01" eyebrow="Cómo funciona" title="Del rango a la cotización exacta" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {PASOS.map(([t, d], i) => (
            <Reveal key={t} delay={i * 0.07}>
              <article className="panel h-full border-border bg-white p-6">
                <span className="font-heading text-[13px] font-bold text-naranja-texto">{String(i + 1).padStart(2, "0")}/</span>
                <h2 className="mt-2 font-heading text-lg font-bold text-navy">{t}</h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-tinta-suave">{d}</p>
              </article>
            </Reveal>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-3xl text-center text-[14px] leading-relaxed text-tinta-suave">
          El precio por m² cambia según el tipo de proyecto, el nivel de detalle del modelo, las disciplinas (arquitectura, estructura, instalaciones) y lo que necesites recibir. En proyectos grandes baja por volumen.
        </p>
      </Section>
    </>
  );
}
