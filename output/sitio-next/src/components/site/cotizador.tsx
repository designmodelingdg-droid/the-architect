"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { WA_MSG } from "@/lib/site";

/*
 * Mini cotizador de modelado BIM (Dayana, 10/12/2026). La persona elige el
 * tipo de proyecto y el área; el servidor (/api/cotizador) devuelve un rango
 * referencial ya redondeado, y el botón de WhatsApp lleva sus datos escritos
 * para que el equipo cotice sin volver a preguntar. Aquí no hay tarifas.
 */

const TIPOS = [
  { id: "vivienda", label: "Vivienda o conjunto residencial" },
  { id: "edificio", label: "Edificio de departamentos, oficinas o comercial" },
  { id: "nave", label: "Nave industrial o bodega" },
  { id: "especial", label: "Otro: tanque, torre, muro o estudio especial" },
] as const;

const ENTREGABLES = ["Modelo BIM", "Planos", "Cantidades de obra"] as const;

const usd = (n: number) => `USD ${n.toLocaleString("es-EC", { maximumFractionDigits: 0 })}`;

type Resultado = { min: number; max: number } | { aMedida: true };

export function Cotizador() {
  const [tipo, setTipo] = useState<string>("vivienda");
  const [m2, setM2] = useState("");
  const [entregables, setEntregables] = useState<string[]>(["Modelo BIM"]);
  const [ciudad, setCiudad] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const etiqueta = TIPOS.find((t) => t.id === tipo)?.label ?? "";
  const area = Number(m2.replace(/\./g, "").replace(",", "."));

  async function calcular(e: FormEvent) {
    e.preventDefault();
    setError("");
    setResultado(null);
    if (!Number.isFinite(area) || area < 20) {
      setError("Escribe el área de construcción en m² (mínimo 20 m²).");
      return;
    }
    setCargando(true);
    try {
      const r = await fetch("/api/cotizador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo, m2: area }),
      });
      const datos = await r.json();
      if (!r.ok) setError(datos.error ?? "No pudimos calcular el rango. Escríbenos por WhatsApp.");
      else setResultado(datos);
    } catch {
      setError("No pudimos calcular el rango. Escríbenos por WhatsApp.");
    } finally {
      setCargando(false);
    }
  }

  const rango = resultado && "min" in resultado ? `${usd(resultado.min)} a ${usd(resultado.max)}` : null;
  const mensaje = [
    "Hola, usé el cotizador de la web y quiero la cotización exacta de mi proyecto:",
    `• Tipo: ${etiqueta}`,
    `• Área: ${Number.isFinite(area) && area > 0 ? `${area.toLocaleString("es-EC")} m²` : "por confirmar"}`,
    `• Necesito: ${entregables.length ? entregables.join(", ") : "por definir"}`,
    ciudad.trim() ? `• Ubicación: ${ciudad.trim()}` : "",
    rango ? `• Rango referencial de la web: ${rango}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const campo = "w-full rounded-lg border border-input bg-white px-4 py-3 text-[15px] text-navy outline-none focus:border-naranja";

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
      <form onSubmit={calcular} className="panel space-y-6 border-border p-6 md:p-8">
        <fieldset>
          <legend className="mb-3 font-heading text-[15px] font-semibold text-navy">1. Tipo de proyecto</legend>
          <div className="grid gap-2.5">
            {TIPOS.map((t) => (
              <label key={t.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-[14.5px] ${tipo === t.id ? "border-naranja bg-crema text-navy" : "border-input text-tinta"}`}>
                <input type="radio" name="tipo" value={t.id} checked={tipo === t.id} onChange={() => { setTipo(t.id); setResultado(null); }} className="accent-[#ca7520]" />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="cot-m2" className="mb-3 block font-heading text-[15px] font-semibold text-navy">2. Área de construcción (m²)</label>
          <input id="cot-m2" inputMode="decimal" autoComplete="off" placeholder="Por ejemplo, 850" value={m2} onChange={(e) => { setM2(e.target.value); setResultado(null); }} className={campo} />
        </div>

        <fieldset>
          <legend className="mb-3 font-heading text-[15px] font-semibold text-navy">3. ¿Qué necesitas recibir?</legend>
          <div className="flex flex-wrap gap-2.5">
            {ENTREGABLES.map((x) => {
              const activo = entregables.includes(x);
              return (
                <label key={x} className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-[14px] ${activo ? "border-naranja bg-crema text-navy" : "border-input text-tinta"}`}>
                  <input type="checkbox" checked={activo} onChange={() => setEntregables(activo ? entregables.filter((y) => y !== x) : [...entregables, x])} className="accent-[#ca7520]" />
                  {x}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="cot-ciudad" className="mb-3 block font-heading text-[15px] font-semibold text-navy">4. Ciudad y país <span className="font-normal text-tinta-suave">(opcional)</span></label>
          <input id="cot-ciudad" autoComplete="address-level2" placeholder="Por ejemplo, Quito, Ecuador" value={ciudad} onChange={(e) => setCiudad(e.target.value)} className={campo} />
        </div>

        <button type="submit" disabled={cargando} data-btn className="w-full rounded-lg bg-naranja px-6 py-3.5 font-heading text-[15px] font-bold text-white hover:brightness-105 disabled:opacity-60">
          {cargando ? "Calculando…" : "Ver rango aproximado"}
        </button>
        {error ? <p role="alert" className="text-[14px] font-semibold text-[#b3261e]">{error}</p> : null}
      </form>

      <div aria-live="polite" className="panel flex flex-col justify-center border-border bg-crema p-6 md:p-8">
        {!resultado ? (
          <>
            <p className="tag-tech mb-3">Tu estimado</p>
            <p className="text-[15px] leading-relaxed text-tinta-suave">
              Completa los datos y te mostramos un rango aproximado del modelado BIM de tu proyecto. Después te enviamos la cotización exacta por WhatsApp o en una llamada.
            </p>
          </>
        ) : "aMedida" in resultado ? (
          <>
            <p className="tag-tech mb-3">Cotización a medida</p>
            <p className="font-heading text-2xl font-bold leading-snug text-navy">Este tipo de proyecto lo cotizamos según su diseño</p>
            <p className="mt-3 text-[15px] leading-relaxed text-tinta-suave">
              {tipo === "especial" ? "Tanques, torres, muros y estudios especiales no tienen un precio por m² fijo. " : ""}Escríbenos con los datos de tu proyecto y te respondemos en menos de 24 horas.
            </p>
          </>
        ) : (
          <>
            <p className="tag-tech mb-3">Rango aproximado</p>
            <p className="font-heading text-3xl font-bold leading-tight text-navy md:text-4xl">{rango}</p>
            <p className="mt-2 text-[14px] text-tinta-suave">Modelado BIM · {etiqueta.toLowerCase()} · {area.toLocaleString("es-EC")} m²</p>
            <p className="mt-4 text-[14px] leading-relaxed text-tinta-suave">
              Es una referencia, no una oferta. El valor final depende del nivel de detalle, las disciplinas y los entregables. La cotización exacta te la enviamos por escrito.
            </p>
          </>
        )}
        <div className="mt-6 flex flex-col gap-2.5">
          <a href={WA_MSG(mensaje)} target="_blank" rel="noopener" data-btn className="rounded-lg bg-[#25D366] px-6 py-3 text-center font-heading text-[15px] font-bold text-navy hover:brightness-105">
            Recibir cotización exacta por WhatsApp
          </a>
          <Link href="/contactos" data-btn className="rounded-lg border border-input bg-white px-6 py-3 text-center font-heading text-[15px] font-bold text-azul hover:border-naranja hover:text-naranja-texto">
            Prefiero una llamada
          </Link>
        </div>
      </div>
    </div>
  );
}
