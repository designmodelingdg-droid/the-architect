/*
 * Rango referencial del cotizador público (/cotizador). Pedido por Dayana el
 * 10/12/2026: un estimado para abrir la conversación por WhatsApp o llamada,
 * sin publicar cómo se calcula.
 *
 * Este repositorio es público, así que aquí no hay ninguna cifra: el cálculo
 * entero se configura en la variable de entorno COTIZADOR_CONFIG de Vercel
 * (solo servidor, nunca NEXT_PUBLIC_), con esta forma:
 *   { "tipos": { "<id>": <número> }, "bajo": n, "bajoVolumen": n,
 *     "umbralVolumen": n, "alto": n }
 * Al navegador solo le llegan el mínimo y el máximo ya redondeados. Sin la
 * variable, o con un tipo que no esté en ella, la respuesta es «a medida».
 */

type Config = {
  tipos: Record<string, number>;
  bajo: number;
  bajoVolumen: number;
  umbralVolumen: number;
  alto: number;
};

function leerConfig(): Config | null {
  try {
    const c = JSON.parse(process.env.COTIZADOR_CONFIG ?? "") as Config;
    const numeros = [c.bajo, c.bajoVolumen, c.umbralVolumen, c.alto, ...Object.values(c.tipos ?? {})];
    return numeros.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0) ? c : null;
  } catch {
    return null;
  }
}

const M2_MIN = 20;
const M2_MAX = 500000;

function redondear(valor: number, haciaArriba: boolean) {
  const paso = valor < 2000 ? 50 : valor < 20000 ? 100 : 500;
  return (haciaArriba ? Math.ceil(valor / paso) : Math.floor(valor / paso)) * paso;
}

const SIN_CACHE = { headers: { "Cache-Control": "no-store" } };

export async function POST(req: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return Response.json({ error: "Datos inválidos" }, { status: 400 });
  }
  const { tipo, m2 } = (cuerpo ?? {}) as { tipo?: unknown; m2?: unknown };
  const area = typeof m2 === "number" ? m2 : Number(m2);
  if (typeof tipo !== "string" || !Number.isFinite(area) || area < M2_MIN || area > M2_MAX) {
    return Response.json({ error: "Revisa el tipo de proyecto y el área" }, { status: 400 });
  }
  const config = leerConfig();
  const tarifa = config && Object.hasOwn(config.tipos, tipo) ? config.tipos[tipo] : undefined;
  if (!config || !tarifa) return Response.json({ aMedida: true }, SIN_CACHE);

  const base = area * tarifa;
  const factorBajo = area >= config.umbralVolumen ? config.bajoVolumen : config.bajo;
  const min = Math.max(redondear(base * factorBajo, false), 50);
  const max = Math.max(redondear(base * config.alto, true), min + 50);
  return Response.json({ min, max, moneda: "USD" }, SIN_CACHE);
}
