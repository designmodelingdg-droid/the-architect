import { Section, SectionHead } from "@/components/site/section";
import { TarjetaNovedad, deDestacado, deEvento, type Novedad } from "@/components/site/tarjeta-novedad";
import { novedadesWeb } from "@/lib/operaciones";

/*
 * Ofertas marcadas «inicio» y eventos publicados en la app de operaciones,
 * justo después del hero: es lo primero que la gente busca cuando hay una
 * campaña. Sin nada vigente, la sección no se pinta.
 */
/* Noticias de la empresa (Dayana, 15/12/2026), después de lo que publique la app. */
const NOTICIAS: Novedad[] = [
  {
    tipo: "oferta",
    id: "modeling-dg-llc-2026",
    etiqueta: "Noticia · 2 de diciembre de 2026",
    titulo: "Modeling DG LLC: sumamos una empresa en Estados Unidos",
    texto: "Modeling DG LLC quedó constituida en Nuevo México. Ahora operamos con dos empresas, MODELING-DG S.A.S. en Quito y Modeling DG LLC, para trabajar de manera más formal con clientes dentro y fuera de Ecuador, con el mismo equipo de modelado BIM y cálculo estructural.",
    imagen: "/images/novedades/modeling-dg-llc-2026.webp",
    enlace: "/nosotros",
    textoEnlace: "Conoce al equipo",
  },
  {
    tipo: "oferta",
    id: "marca-registrada-senadi-2026",
    etiqueta: "Noticia · 21 de octubre de 2026",
    titulo: "Registramos nuestra marca «Design Modeling DG» en Ecuador",
    texto: "El SENADI del Ecuador otorgó el registro de la marca «Design Modeling DG» con su logotipo, vigente hasta 2036.",
    imagen: "/images/novedades/marca-registrada-senadi-2026.webp",
    enlace: "/nosotros",
    textoEnlace: "Conoce al equipo",
  },
];

export async function NovedadesInicio() {
  const nov = await novedadesWeb();
  const app = [...(nov?.destacados ?? []).map(deDestacado), ...(nov?.eventos ?? []).map(deEvento)];
  const lista = [...app, ...NOTICIAS].slice(0, 3);
  if (!lista.length) return null;
  return (
    <Section tone="base">
      <SectionHead eyebrow="Ahora" title={app.length ? "Ofertas, eventos y noticias" : "Novedades"} center={false} />
      <ul className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {lista.map((n) => (
          <li key={`${n.tipo}-${n.id}`}>
            <TarjetaNovedad n={n} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
