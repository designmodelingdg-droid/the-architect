# DMA SmartQuote — Blueprint

> Generado el 2026-12-08 por The Architect
> Tipo: SaaS / Web App (primero herramienta interna de Design Modeling DG; preparada para ser producto)
> Repo: `dma-smartquote` (nuevo) · Supabase: proyecto **nuevo e independiente** · Dominio: `cotizador.dgdesignmodeling.com`
> Fuentes de verdad: la Oferta B del BIM Fast Track (PDF del 7-dic-2026) y la especificación «Cotizador de Design Modeling v1» redactada con Gabriel. Nada de lo que sigue las contradice; donde ellas no fijan un valor, este documento tampoco lo inventa.

---

## 1. Visión

> **Decisión del 8-dic-2026 (Dayana):** la base de datos NO es un proyecto Supabase nuevo (costaría
> ≈ USD 10/mes adicionales). El cotizador vive en el proyecto compartido de la academia
> (`dg-contenido-ia`, ref `wykwcbohcsqfojsgkfxp`) dentro de su **propio esquema `cotizador`**, con
> las reglas de `references/supabase-compartido.md`: sin tocar `public`, sin triggers en
> `auth.users`, sin `revoke` globales a `anon`, migraciones aditivas aplicadas solo con el «sí» de
> Dayana y avisando a Patricio. Los clientes de Supabase usan `db: { schema: "cotizador" }` y el
> esquema se expone en Settings → Data API. La tabla de personas se llama `perfiles` (no
> `profiles`, que ya existe en `public` para la app de operaciones). El SQL real y vigente está
> en el repo `dma-smartquote` (`supabase/migrations/0001`–`0013`, con `0013_guardar_revision.sql`
> y `fijar_total` como RPC adicionales); este documento es el plano, el repo es la verdad.

**DMA SmartQuote** es el cotizador de la consultoría de Design Modeling DG. Hoy Gabriel arma cada
propuesta a mano: mide áreas, decide qué se contrata exactamente (diseño y cálculo, modelado desde
planos aprobados, coordinación), elige una base de precio por partida, compara con proyectos
anteriores, cierra un valor comercial y lo amarra a hitos de cobro. Ese método funciona, pero vive en
su cabeza, en PDFs sueltos y en un tarifario que nadie versiona. El equipo de consultoría no puede
cotizar sin él, y cada cambio de alcance obliga a rehacer el documento desde cero.

SmartQuote convierte ese método en una aplicación. El equipo de consultoría crea clientes, arma
propuestas por partidas y pide aprobación; Gabriel ve costos y margen, aprueba cada revisión y es el
único que puede cambiar tarifas. El PDF corporativo sale **solo** de una revisión aprobada, con el
formato exacto de la Oferta B. El cálculo lo hace un motor determinista con pruebas: una tarifa que
no existe no vale cero, un descuento no se aplica dos veces, y los hitos suman el total al centavo.

Se construye como aplicación independiente del campus y de las apps de operaciones de la academia,
en su propio proyecto de Supabase, porque está pensada para venderse después a otras empresas de
ingeniería. Desde el primer día cada tabla lleva `organizacion_id`, aunque en la v1 solo exista
Design Modeling DG.

### Objetivos

- Que un consultor arme una cotización completa (áreas, partidas, hitos, condiciones) en menos de
  30 minutos, sin Gabriel al lado.
- Que Gabriel apruebe o devuelva una revisión desde el celular en menos de 5 minutos, viendo margen
  y antecedentes comparables en la misma pantalla.
- Que el PDF salga idéntico al de la Oferta B, sin retocarlo en Word.
- Que ninguna cotización aprobada cambie jamás, aunque cambien tarifas, áreas o descuentos: todo
  cambio es una revisión nueva.
- Que los costos internos y el margen sean invisibles para consultoría en pantalla, API,
  exportaciones y PDF.

### Cómo sabremos que funcionó

- Los **5 casos de prueba** (CMC, Human Tech, Campbell, YA ESTÁ, Fast Track B) y los 2 antecedentes
  (Vedia, Boonker) pasan en la suite del motor, y Gabriel los valida uno por uno en el bloque 4.
- La primera propuesta real enviada a un cliente sale de la app antes de terminar el bloque 9.
- Una cotización de consultoría pasa por borrador → en revisión → aprobada → enviada → aceptada sin
  tocar la base de datos a mano.
- El arnés de RLS demuestra que un consultor no puede leer `costos_partida` ni `perfiles_horas.costo_hora`
  ni aunque llame a la API directamente.
- **Costo de operación: $0/mes al arrancar.** Vercel Hobby, Supabase Free (proyecto nuevo), Upstash
  Free. Cuando entre el equipo de consultoría completo o se venda a terceros, se pasa Supabase a Pro.

---

## 2. Stack

| Capa | Tecnología | Por qué |
|------|-----------|---------|
| Framework | Next.js 16.4 (App Router, Turbopack) | El mismo que Grabaciones DMA: Claude Code ya conoce sus convenciones (`proxy.ts`, no `middleware.ts`). Server Components + server actions evitan escribir una API aparte |
| Lenguaje | TypeScript strict | Sin `any`, sin `as` para silenciar errores |
| Estilos | Tailwind CSS v4 | Sin `tailwind.config`: todo vive en `globals.css` con `@theme inline`, como en las demás apps DMA |
| Componentes | shadcn/ui (`new-york`, `cssVariables`), **vendorizados a mano** | Primitivas accesibles con control total del estilo. `npx shadcn init` no es fiable en este stack; se copian los archivos |
| Iconos | `lucide-react` | El mismo set que Control Financiero y Mi Agenda |
| Base de datos | Supabase (Postgres 16), **proyecto nuevo `dma-smartquote`**, esquema `public` | Separado por completo de la academia: datos de clientes de terceros no pueden compartir proyecto con las apps internas |
| Acceso a datos | `@supabase/ssr` + tipos generados (`supabase gen types`) | Sin ORM: la seguridad vive en RLS y a esta escala un ORM solo añade capas |
| Auth | Supabase Auth (Google OAuth) + lista de invitados en tabla `invitaciones` | Registro cerrado: entra solo quien Gabriel invitó. **Sin triggers en `auth.users`** (regla heredada de Mi Agenda; aquí no hay otra app, pero la regla se mantiene por higiene) |
| Dinero | `numeric(14,2)` en Postgres + `decimal.js` en el motor | Decimales exactos. El motor jamás usa `number` para dinero |
| Motor de cálculo | Módulo puro `src/lib/motor/` con Vitest | Sin base de datos ni React: se prueba con fixtures JSON y Gabriel valida los resultados |
| PDF | `@react-pdf/renderer` en un route handler del servidor; archivo en Supabase Storage (bucket privado) | Mismo diseño que la Oferta B; se genera solo desde una revisión aprobada y se guarda con hash |
| Validación | Zod v4 | Toda entrada del cliente se valida en el servidor |
| Rate limiting | `@upstash/ratelimit`, con ventana en memoria si no hay Upstash | Igual que Grabaciones DMA |
| Fechas | `date-fns` + `date-fns-tz`, `America/Guayaquil` | Vigencias y seguimientos con zona horaria explícita |
| Tests | Vitest (motor y utilidades) + arnés SQL de RLS con Postgres efímero + Playwright (acceso y flujo crítico) | El arnés cubre lo que los unitarios no ven: la RLS |
| Hosting | Vercel (proyecto nuevo) + subdominio `cotizador.dgdesignmodeling.com` | Deploy automático; el dominio raíz y las apps publicadas no se tocan |
| IA | **Ninguna en v1.** Cuando entre (v2), por OpenRouter como en el asistente | La IA nunca tocará un número: solo leerá pliegos y redactará alcances |

**Cómo conectan las piezas.** Hay un solo sistema y una regla que lo ordena.

El **panel** (Vercel) lee y escribe en Supabase con la sesión de cada persona, filtrada por RLS. El
**motor** es una función pura: recibe una *entrada* (áreas, partidas, ajustes, hitos, impuestos,
tarifario) y devuelve un *resultado* (importes por partida, subtotales, total, hitos en dinero,
referencia por m², y —solo si hay costos— margen). El servidor ejecuta el motor en cada guardado y
congela *entrada* y *resultado* como JSON dentro de la revisión. El **PDF** se renderiza desde ese
JSON congelado, nunca recalculando.

La regla que lo ordena: **una revisión aprobada es inmutable.** Un trigger de Postgres rechaza
cualquier `UPDATE`/`DELETE` sobre sus áreas, partidas, ajustes, hitos y costos. Para cambiar algo se
crea la revisión siguiente (R1, R2…), que nace como copia de la anterior y vuelve a aprobación.

---

## 3. Estructura de directorios

```
dma-smartquote/
├── BLUEPRINT.md                    # este documento
├── CLAUDE.md                       # §15
├── AGENTS.md                       # aviso de Next 16 (igual que en Grabaciones DMA)
├── README.md                       # qué es, cómo correr, cómo desplegar (lenguaje llano)
├── next.config.ts                  # cabeceras de seguridad (CSP, HSTS, frame-ancestors 'none')
├── postcss.config.mjs              # @tailwindcss/postcss
├── components.json                 # shadcn: new-york, rsc, cssVariables, lucide
├── vitest.config.ts                # environment node, include src/**/*.test.ts
├── playwright.config.ts
├── package.json
├── .env.example                    # nombres de variables, nunca valores
├── .github/workflows/ci.yml        # lint + typecheck + test + build + test:db en cada PR
├── public/
│   ├── dm-logo-blanco.png          # copiado de dg-contenido-ia/public (mismo logo que las demás apps)
│   ├── dm-icono-color.png
│   ├── icon.png · apple-icon.png   # generados por scripts/icons.mjs desde dm-icono-color.png
│   └── fonts/                      # Oswald y Nunito en TTF para @react-pdf (no acepta Google Fonts)
│       ├── Oswald-SemiBold.ttf
│       ├── Nunito-Regular.ttf
│       └── Nunito-Bold.ttf
├── scripts/
│   ├── icons.mjs                   # PNG + favicon sin dependencias nativas
│   ├── test-db.sh                  # Postgres 16 efímero + migraciones + supabase/tests
│   └── capturas.mjs                # capturas 390 px y 1280 px; falla si hay desborde horizontal
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 0001_organizaciones_perfiles.sql
│   │   ├── 0002_funciones_seguridad.sql
│   │   ├── 0003_clientes.sql
│   │   ├── 0004_tarifarios.sql
│   │   ├── 0005_cotizaciones_revisiones.sql
│   │   ├── 0006_partidas_ajustes_hitos.sql
│   │   ├── 0007_costos.sql
│   │   ├── 0008_antecedentes_seguimiento_documentos.sql
│   │   ├── 0009_bitacora_inmutabilidad.sql
│   │   ├── 0010_rls.sql
│   │   ├── 0011_storage.sql
│   │   └── 0012_seed_dma.sql       # organización DMA, tarifario CMC v1, 7 antecedentes
│   └── tests/
│       ├── 00_stub_auth.sql        # simula auth.users, auth.uid(), roles anon/authenticated
│       └── 99_rls_tests.sql        # aserciones: consultor no ve costos, no aprueba, no edita aprobadas
├── docs/
│   ├── DEPLOY.md                   # pasos que ejecuta Dayana (Supabase, Google OAuth, Vercel, DNS)
│   ├── MOTOR.md                    # las reglas del motor en lenguaje llano, para que Gabriel las valide
│   └── capturas/                   # una captura por bloque, para el PR
└── src/
    ├── proxy.ts                    # deny-by-default: lista negra de estáticos; todo lo demás exige sesión activa
    ├── actions/                    # server actions: TODA mutación pasa por aquí
    │   ├── auth.ts                 # entrar con Google, salir
    │   ├── clientes.ts
    │   ├── cotizaciones.ts         # crear, duplicar, cambiar responsable
    │   ├── revisiones.ts           # guardar borrador, enviar a revisión, nueva revisión, fijar total
    │   ├── aprobacion.ts           # aprobar / devolver (solo aprobador)
    │   ├── costos.ts               # costos internos (solo aprobador)
    │   ├── tarifarios.ts           # publicar versión (solo aprobador)
    │   ├── seguimiento.ts          # registrar envío, contacto, aceptación, rechazo
    │   ├── antecedentes.ts
    │   └── equipo.ts               # invitar, desactivar, cambiar rol (solo aprobador)
    ├── app/
    │   ├── layout.tsx              # fuentes Oswald/Nunito/Geist Mono, metadata, viewport
    │   ├── globals.css             # tokens de marca (§7)
    │   ├── not-found.tsx
    │   ├── manifest.ts
    │   ├── acceso/page.tsx         # única pantalla pública: logo + botón Google
    │   ├── auth/callback/route.ts  # intercambia el código, activa el perfil invitado
    │   ├── api/
    │   │   └── pdf/[revisionId]/route.ts   # genera/entrega el PDF (revalida sesión y estado)
    │   └── (app)/
    │       ├── layout.tsx          # sidebar + cabecera; exige perfil activo
    │       ├── page.tsx            # Inicio
    │       ├── clientes/
    │       │   ├── page.tsx
    │       │   └── [id]/page.tsx
    │       ├── cotizaciones/
    │       │   ├── page.tsx        # lista con filtros por estado y responsable
    │       │   ├── nueva/page.tsx
    │       │   └── [id]/
    │       │       ├── page.tsx                # resumen + historial de revisiones + seguimiento
    │       │       └── r/[numero]/
    │       │           ├── page.tsx            # editor (si borrador) o vista (si aprobada)
    │       │           ├── costos/page.tsx     # solo aprobador
    │       │           └── aprobar/page.tsx    # solo aprobador
    │       ├── antecedentes/
    │       │   ├── page.tsx
    │       │   └── [id]/page.tsx
    │       ├── seguimiento/page.tsx            # agenda de próximos seguimientos y vencimientos
    │       └── ajustes/                        # solo aprobador
    │           ├── page.tsx                    # datos de la empresa para el PDF
    │           ├── tarifario/page.tsx
    │           ├── perfiles/page.tsx           # tarifa/hora y costo/hora por perfil
    │           ├── politicas/page.tsx          # mínimos, margen objetivo, impuestos por entidad
    │           └── equipo/page.tsx
    ├── components/
    │   ├── ui/                     # shadcn vendorizado: button, input, select, dialog, sheet, table, badge, tabs, textarea, tooltip, dropdown-menu
    │   ├── app/                    # Sidebar, AppHeader, MobileNav, BotonGoogle, EstadoBadge, Dinero, VacioEstado
    │   ├── cotizador/              # AreasEditor, PartidasEditor, PartidaFila, AjustesEditor, HitosEditor, CondicionesEditor, ResumenCalculo, SelectorTarifa, Comparables
    │   ├── aprobacion/             # PanelMargen, CostosEditor, BotonesAprobacion
    │   ├── clientes/
    │   ├── seguimiento/
    │   └── pdf/                    # Propuesta.tsx (documento @react-pdf), estilos, Cabecera, TablaPartidas, TablaHitos
    ├── lib/
    │   ├── motor/                  # PURO. Sin imports de React, Next ni Supabase
    │   │   ├── tipos.ts            # EntradaMotor, ResultadoMotor, Partida, Ajuste, Hito…
    │   │   ├── dinero.ts           # Decimal, redondeo al centavo, formato
    │   │   ├── partidas.ts         # importe de cada base de precio
    │   │   ├── ajustes.ts          # recargos y descuentos sobre su base
    │   │   ├── impuestos.ts
    │   │   ├── hitos.ts            # reparto con el último hito absorbiendo el residuo
    │   │   ├── margen.ts
    │   │   ├── calcular.ts         # calcular(entrada): ResultadoMotor — la única función pública
    │   │   ├── calcular.test.ts
    │   │   └── casos/              # fixtures JSON validados por Gabriel
    │   │       ├── cmc-tarifario.json
    │   │       ├── human-tech.json
    │   │       ├── campbell.json
    │   │       ├── ya-esta.json
    │   │       ├── fast-track-b.json
    │   │       ├── vedia.json
    │   │       └── boonker.json
    │   ├── supabase/{client,server,proxy}.ts   # los tres clientes
    │   ├── queries/                # lecturas del servidor, una por módulo
    │   │   ├── sesion.ts           # perfilActual(): { id, nombre, rol, organizacionId }
    │   │   ├── clientes.ts · cotizaciones.ts · revisiones.ts · tarifarios.ts
    │   │   ├── antecedentes.ts · seguimiento.ts · inicio.ts · costos.ts (solo aprobador)
    │   ├── validations/            # Zod compartido cliente/servidor
    │   ├── pdf/
    │   │   ├── generar.ts          # renderiza Propuesta.tsx a Buffer y sube a Storage
    │   │   └── fuentes.ts          # Font.register de Oswald/Nunito
    │   ├── codigos.ts              # COT-2026-0001
    │   ├── estados.ts              # máquina de estados de cotización y revisión
    │   ├── fechas.ts               # hoy en America/Guayaquil, vigencias
    │   ├── ratelimit.ts
    │   ├── respuesta.ts            # type Resultado<T> = { ok: true; data: T } | { ok: false; error: string }
    │   ├── rutas.ts                # esRutaPublica(), rutaSegura()
    │   └── navegacion.ts           # NAV_ITEMS con el rol que ve cada uno
    └── types/
        └── database.ts             # generado por supabase gen types
```

---

## 4. Modelo de datos

### Entidades

**organizaciones** — la empresa que cotiza. En v1 solo Design Modeling DG.
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| nombre | text | «Design Modeling DG» |
| slug | text unique | `dma` |
| razon_social, identificacion_fiscal, correo, telefono, sitio_web | text | Van al PDF |
| firmante_nombre, firmante_cargo | text | «Ing. Gabriel Pantoja Linares» |
| prefijo_codigo | text | `COT` |
| creado_en | timestamptz | |

**perfiles** — una fila por persona con sesión. `id` = `auth.users.id`.
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid pk | referencia a `auth.users` (sin cascade: si se borra el usuario, el perfil queda inactivo) |
| organizacion_id | uuid fk | |
| nombre, correo, foto | text | |
| rol | text | `aprobador` \| `consultor` |
| activo | boolean | desactivar = perder acceso al instante |

**invitaciones** — la lista de correos que pueden entrar. Sin fila aquí, Google autentica pero la app
no crea perfil.
| Campo | Tipo | Notas |
|---|---|---|
| correo | text pk (lower) | |
| organizacion_id | uuid fk | |
| rol | text | |
| creado_por | uuid fk perfiles | |
| usada_en | timestamptz null | se marca al crear el perfil |

**clientes** y **contactos** — empresas y personas.
| clientes | | |
|---|---|---|
| id, organizacion_id | | |
| nombre | text | empresa o persona natural |
| pais, ciudad | text | informativos: **no** disparan conversión de moneda |
| identificacion_fiscal, direccion, notas | text | |
| activo | boolean | |

| contactos | | |
|---|---|---|
| id, cliente_id | | |
| nombre, cargo, correo, telefono | text | `nombre` va en «Dirigida a:» del PDF |
| principal | boolean | |

**tarifarios** y **tarifas** — el tarifario CMC con versiones. Solo el aprobador publica.
| tarifarios | | |
|---|---|---|
| id, organizacion_id | | |
| version | int | 1, 2, 3… único por organización |
| nombre | text | «CMC 2026» |
| estado | text | `borrador` \| `publicado` \| `retirado` |
| publicado_por, publicado_en | | |
| notas | text | qué cubre cada tarifa |

| tarifas | | |
|---|---|---|
| id, tarifario_id | | |
| tipologia | text | `nave_industrial` \| `residencial` \| `edificacion` \| `tanque` \| `torre` \| `muro` \| `estudio_especial` \| `otra` |
| nombre | text | «Nave industrial» |
| precio_m2 | numeric(14,4) null | **null = requiere revisión manual.** Tanques, torres, muros y estudios especiales nacen con null |
| moneda | char(3) | `USD` |
| alcance_incluido | text | qué cubre: se muestra al elegir la tarifa |
| minimo | numeric(14,2) null | mínimo por proyecto; **nace vacío** |

**cotizaciones** — la carpeta comercial. Lo que persiste entre revisiones.
| Campo | Tipo | Notas |
|---|---|---|
| id, organizacion_id | | |
| codigo | text unique | `COT-2026-0001` (secuencia por organización y año) |
| cliente_id, contacto_id | fk | |
| titulo | text | «Cotización de servicios BIM Fast Track» |
| modalidad | text | `consultoria` \| `diseno` \| `modelado` \| `coordinacion` \| `capacitacion` \| `mixta` |
| estado | text | `borrador` \| `en_revision` \| `aprobada` \| `enviada` \| `aceptada` \| `rechazada` \| `vencida` |
| revision_vigente_id | uuid fk null | la última revisión (aprobada o en curso) |
| responsable_id | uuid fk perfiles | quien la lleva en consultoría |
| proximo_seguimiento | date null | |
| creado_por, creado_en, actualizado_en | | |

**revisiones** — R0, R1, R2… Cada una congela entrada y resultado.
| Campo | Tipo | Notas |
|---|---|---|
| id, cotizacion_id | | |
| numero | int | 0, 1, 2… único por cotización |
| estado | text | `borrador` \| `en_revision` \| `aprobada` \| `devuelta` \| `reemplazada` |
| tarifario_id | fk | versión usada; se fija al crear la revisión |
| fecha_oferta | date | la del PDF |
| vigencia_dias | int | 30 por defecto; vencida = fecha_oferta + vigencia |
| etiqueta | text null | «Oferta B» |
| resumen_alcance | text | el párrafo bajo el título |
| plazo_meses | numeric(5,1) null | «nueve meses totales» |
| plazo_texto | text | cronograma en prosa o por mes (v1: texto estructurado por mes) |
| moneda_calculo, moneda_oferta | char(3) | USD/USD en todos los antecedentes; distintas solo si Gabriel lo decide |
| tipo_cambio, tc_fuente, tc_fecha | numeric(14,6) null, text, date | obligatorios si las monedas difieren |
| impuesto_tratamiento | text | `incluido` \| `excluido` \| `pendiente` |
| impuesto_tasa | numeric(5,2) null | 15 solo si Gabriel la pone; **no hay valor por defecto** |
| impuesto_base | text null | `total` \| `partidas_gravadas` |
| entidad_facturadora | text null | |
| total_fijado | numeric(14,2) null | si Gabriel fija el total a mano |
| total_fijado_motivo | text null | obligatorio si hay total fijado |
| condiciones | jsonb | `{ insumos: string[], revisiones_incluidas: string, cambios: string, exclusiones: string[] }` |
| entrada | jsonb | snapshot de EntradaMotor al último guardado |
| resultado | jsonb | snapshot de ResultadoMotor |
| incompleta | boolean | true si alguna partida está en revisión manual sin importe |
| enviada_a_revision_por/en, aprobada_por/en, devuelta_por/en, devuelta_motivo | | |
| creado_por, creado_en | | |

**areas** — metraje por tipo. Varias por revisión.
| Campo | Tipo | Notas |
|---|---|---|
| id, revision_id, orden | | |
| tipo | text | `techada` \| `exterior` \| `bloque` \| `nivel` \| `intervencion` |
| nombre | text | «Edificio», «Módulo 3», «Exteriores» |
| m2 | numeric(14,2) | |
| origen | text | `planos` \| `cliente` \| `estimado` |
| confirmada | boolean | |
| tipo_obra | text | `nueva` \| `diagnostico` \| `refuerzo` \| `remodelacion` |

**partidas** — cada línea con precio. Una base de precio por partida.
| Campo | Tipo | Notas |
|---|---|---|
| id, revision_id, orden | | |
| grupo | text | `modelado` \| `gestion` \| `exteriores` \| `usos_bim` \| `diseno` \| `capacitacion` \| `otro` — agrupa en el PDF |
| nombre | text | «Modelado de arquitectura, estructura e instalaciones» |
| disciplina | text null | `ARQ` \| `EST` \| `MEP_ELE` \| `MEP_HID` \| `MEP_HVAC` \| `MEP_PCI` \| `GESTION` \| `4D` \| `5D` \| `6D` \| `OTRA` |
| lod, loi | text null | «LOD 350», «LOI 300» |
| base | text | `m2_tarifa` \| `cantidad_pu` \| `horas_tarifa` \| `precio_fijo` \| `paquete` \| `revision_manual` |
| tarifa_id | fk null | solo `m2_tarifa` |
| area_id | fk null | solo `m2_tarifa`: a qué área aplica (nunca «todo» por defecto) |
| cantidad, unidad | numeric(14,2) null, text | `cantidad_pu`: 15500 m², 12 participantes |
| precio_unitario | numeric(14,4) null | `cantidad_pu` |
| horas, tarifa_hora | numeric null | `horas_tarifa` |
| precio_fijo | numeric(14,2) null | `precio_fijo` y `paquete` |
| incluida | boolean | false = «extra no incluido»: se lista, no se suma |
| entregables | text[] | |
| formatos, entregas, rondas | text | |
| exclusiones | text[] | |
| importe | numeric(14,2) null | calculado por el motor; null = pendiente |

**partida_desglose** — composición explicativa de un `paquete` o `precio_fijo`. **No se suma.**
| id, partida_id, orden, nombre, importe |

**ajustes** — recargos y descuentos, cada uno sobre su base.
| Campo | Tipo | Notas |
|---|---|---|
| id, revision_id, orden | | se aplican en orden |
| tipo | text | `recargo` \| `descuento` |
| modo | text | `porcentaje` \| `monto` |
| valor | numeric(14,4) | 30 = 30 % |
| base | text | `todo` \| `partidas` |
| motivo | text | obligatorio |
| vigencia | date null | |

**ajuste_partidas** — (ajuste_id, partida_id) para `base = partidas`.

**hitos** — forma de pago.
| id, revision_id, orden, nombre, porcentaje numeric(5,2), entregable text, importe numeric(14,2) null |
Restricción: la suma de porcentajes de una revisión debe ser 100.00 para aprobar.

**costos_partida** — **solo aprobador.** Vive en tabla aparte para que la RLS la oculte entera.
| Campo | Tipo | Notas |
|---|---|---|
| id, revision_id, partida_id null | | null = costo general de la revisión |
| tipo | text | `externo` \| `horas_propias` \| `coordinacion` \| `direccion` \| `control_calidad` \| `licencias` \| `viajes` \| `garantia` \| `contingencia` |
| descripcion | text | |
| perfil_id | fk null | si es `horas_propias` |
| horas, costo_hora | numeric null | |
| importe | numeric(14,2) | |
| periodicidad | text | `encargo` \| `mensual` — se distingue costo total de costo mensual |

**perfiles_horas** — tarifa/hora y costo/hora por perfil. **Nacen vacíos.**
| id, organizacion_id, nombre («Modelador BIM», «Coordinador», «Director»), tarifa_hora null, costo_hora null |
La columna `costo_hora` se expone a consultoría solo a través de la vista `perfiles_horas_publica` (sin ese campo).

**politicas** — parámetros configurables sin valor inventado.
| clave text pk por organización | valor numeric null | nota text |
Claves iniciales: `margen_objetivo_pct`, `descuento_max_pct_consultor`, `vigencia_dias_default` (=30), `iva_pct_ecuador` (null hasta que Gabriel lo confirme).

**antecedentes** — proyectos cerrados para comparar. Se consultan, nunca se extrapolan solos.
| Campo | Tipo | Notas |
|---|---|---|
| id, organizacion_id | | |
| nombre, cliente, anio | | |
| modalidad, disciplinas text[], tipo_proyecto | | |
| m2_techada, m2_exterior | numeric null | |
| precio_neto, moneda | | |
| referencia_m2 | numeric null | calculado al guardar: precio_neto / m2_techada |
| plazo_meses, hitos_texto, alcance_resumen, lecciones | text | |
| cotizacion_id | fk null | si nació en la app |

**seguimientos** — la bitácora comercial.
| Campo | Tipo | Notas |
|---|---|---|
| id, cotizacion_id, revision_id | | |
| tipo | text | `envio` \| `contacto` \| `aceptacion` \| `rechazo` \| `vencimiento` \| `nota` |
| fecha | timestamptz | |
| canal | text null | `correo` \| `whatsapp` \| `reunion` \| `llamada` \| `otro` |
| responsable_id | fk | |
| nota | text | |
| referencia_cliente | text null | obligatoria en `aceptacion`: correo, orden de compra, mensaje |
| proximo_seguimiento | date null | |

**documentos** — PDFs generados.
| id, revision_id, tipo (`propuesta`), storage_path, sha256, tamano_bytes, generado_por, generado_en |

**bitacora** — quién hizo qué.
| id, organizacion_id, actor_id, entidad, entidad_id, accion, detalle jsonb, creado_en |

### Relaciones

- organizaciones 1—N perfiles, invitaciones, clientes, tarifarios, cotizaciones, antecedentes, perfiles_horas, politicas.
- clientes 1—N contactos; cotizaciones N—1 clientes y contactos.
- cotizaciones 1—N revisiones; `revision_vigente_id` apunta a la última.
- revisiones 1—N areas, partidas, ajustes, hitos, costos_partida, documentos, seguimientos.
- partidas N—1 tarifas (opcional) y areas (opcional); 1—N partida_desglose.
- ajustes N—N partidas vía ajuste_partidas.

### SQL completo

```sql
-- 0001_esquema_organizaciones_perfiles.sql
create schema if not exists cotizador;
set search_path = cotizador, public;
-- Esta app vive en su propio esquema del proyecto Supabase COMPARTIDO de la academia.
create extension if not exists pgcrypto;

create table organizaciones (
  id                    uuid primary key default gen_random_uuid(),
  nombre                text not null check (char_length(nombre) between 1 and 120),
  slug                  text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  razon_social          text not null default '',
  identificacion_fiscal text not null default '',
  correo                text not null default '',
  telefono              text not null default '',
  sitio_web             text not null default '',
  firmante_nombre       text not null default '',
  firmante_cargo        text not null default '',
  prefijo_codigo        text not null default 'COT' check (prefijo_codigo ~ '^[A-Z]{2,5}$'),
  creado_en             timestamptz not null default now()
);

create table perfiles (
  id              uuid primary key references auth.users(id),
  organizacion_id uuid not null references organizaciones(id),
  nombre          text not null default '',
  correo          text not null,
  foto            text,
  rol             text not null check (rol in ('aprobador','consultor')),
  activo          boolean not null default true,
  creado_en       timestamptz not null default now()
);
create unique index perfiles_correo_idx on perfiles (lower(correo));

create table invitaciones (
  correo          text primary key check (correo = lower(correo) and correo ~ '^[^@]+@[^@]+$'),
  organizacion_id uuid not null references organizaciones(id),
  rol             text not null check (rol in ('aprobador','consultor')),
  creado_por      uuid references perfiles(id),
  creado_en       timestamptz not null default now(),
  usada_en        timestamptz
);

-- 0002_funciones_seguridad.sql
set search_path = cotizador, public;

create or replace function organizacion_actual() returns uuid
language sql stable security definer set search_path = cotizador, public as $$
  select organizacion_id from perfiles where id = auth.uid() and activo
$$;

create or replace function es_aprobador() returns boolean
language sql stable security definer set search_path = cotizador, public as $$
  select coalesce((select rol = 'aprobador' from perfiles where id = auth.uid() and activo), false)
$$;

create or replace function es_del_equipo() returns boolean
language sql stable security definer set search_path = cotizador, public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo)
$$;

-- La llama /auth/callback con la sesión recién creada. Crea el perfil SOLO si el
-- correo está invitado. No hay trigger en auth.users.
create or replace function activar_perfil() returns perfiles
language plpgsql security definer set search_path = cotizador, public as $$
declare
  u auth.users%rowtype;
  inv invitaciones%rowtype;
  p perfiles%rowtype;
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null then raise exception 'sin sesión'; end if;
  select * into p from perfiles where id = u.id;
  if p.id is not null then return p; end if;
  select * into inv from invitaciones where correo = lower(u.email) and usada_en is null;
  if inv.correo is null then raise exception 'no_invitado'; end if;
  insert into perfiles (id, organizacion_id, nombre, correo, foto, rol)
  values (u.id, inv.organizacion_id,
          coalesce(u.raw_user_meta_data->>'full_name', u.email),
          lower(u.email), u.raw_user_meta_data->>'avatar_url', inv.rol)
  returning * into p;
  update invitaciones set usada_en = now() where correo = inv.correo;
  return p;
end $$;
revoke all on function activar_perfil() from public;
grant execute on function activar_perfil() to authenticated;

-- 0003_clientes.sql
set search_path = cotizador, public;
create table clientes (
  id                    uuid primary key default gen_random_uuid(),
  organizacion_id       uuid not null default organizacion_actual() references organizaciones(id),
  nombre                text not null check (char_length(nombre) between 1 and 160),
  pais                  text not null default '',
  ciudad                text not null default '',
  identificacion_fiscal text not null default '',
  direccion             text not null default '',
  notas                 text not null default '',
  activo                boolean not null default true,
  creado_por            uuid not null default auth.uid() references perfiles(id),
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now()
);
create index clientes_org_idx on clientes (organizacion_id, lower(nombre));

create table contactos (
  id         uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  nombre     text not null check (char_length(nombre) between 1 and 120),
  cargo      text not null default '',
  correo     text not null default '',
  telefono   text not null default '',
  principal  boolean not null default false
);
create index contactos_cliente_idx on contactos (cliente_id);

-- 0004_tarifarios.sql
set search_path = cotizador, public;
create table tarifarios (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null default organizacion_actual() references organizaciones(id),
  version         int not null check (version >= 1),
  nombre          text not null,
  estado          text not null default 'borrador' check (estado in ('borrador','publicado','retirado')),
  notas           text not null default '',
  publicado_por   uuid references perfiles(id),
  publicado_en    timestamptz,
  creado_en       timestamptz not null default now(),
  unique (organizacion_id, version)
);

create table tarifas (
  id               uuid primary key default gen_random_uuid(),
  tarifario_id     uuid not null references tarifarios(id) on delete cascade,
  tipologia        text not null check (tipologia in
    ('nave_industrial','residencial','edificacion','tanque','torre','muro','estudio_especial','otra')),
  nombre           text not null,
  precio_m2        numeric(14,4) check (precio_m2 is null or precio_m2 > 0),  -- null = revisión manual
  moneda           char(3) not null default 'USD',
  alcance_incluido text not null default '',
  minimo           numeric(14,2) check (minimo is null or minimo >= 0),
  unique (tarifario_id, tipologia)
);

-- 0005_cotizaciones_revisiones.sql
set search_path = cotizador, public;
create table cotizaciones (
  id                   uuid primary key default gen_random_uuid(),
  organizacion_id      uuid not null default organizacion_actual() references organizaciones(id),
  codigo               text not null,
  cliente_id           uuid not null references clientes(id),
  contacto_id          uuid references contactos(id),
  titulo               text not null check (char_length(titulo) between 1 and 160),
  modalidad            text not null check (modalidad in
    ('consultoria','diseno','modelado','coordinacion','capacitacion','mixta')),
  estado               text not null default 'borrador' check (estado in
    ('borrador','en_revision','aprobada','enviada','aceptada','rechazada','vencida')),
  revision_vigente_id  uuid,                       -- fk diferida más abajo
  responsable_id       uuid not null default auth.uid() references perfiles(id),
  proximo_seguimiento  date,
  creado_por           uuid not null default auth.uid() references perfiles(id),
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  unique (organizacion_id, codigo)
);

create table revisiones (
  id                      uuid primary key default gen_random_uuid(),
  cotizacion_id           uuid not null references cotizaciones(id) on delete cascade,
  numero                  int not null check (numero >= 0),
  estado                  text not null default 'borrador' check (estado in
    ('borrador','en_revision','aprobada','devuelta','reemplazada')),
  tarifario_id            uuid not null references tarifarios(id),
  fecha_oferta            date not null default (now() at time zone 'America/Guayaquil')::date,
  vigencia_dias           int not null default 30 check (vigencia_dias between 1 and 365),
  etiqueta                text not null default '',
  resumen_alcance         text not null default '',
  plazo_meses             numeric(5,1) check (plazo_meses is null or plazo_meses > 0),
  plazo_texto             text not null default '',
  moneda_calculo          char(3) not null default 'USD',
  moneda_oferta           char(3) not null default 'USD',
  tipo_cambio             numeric(14,6) check (tipo_cambio is null or tipo_cambio > 0),
  tc_fuente               text,
  tc_fecha                date,
  impuesto_tratamiento    text not null default 'pendiente' check (impuesto_tratamiento in ('incluido','excluido','pendiente')),
  impuesto_tasa           numeric(5,2) check (impuesto_tasa is null or impuesto_tasa between 0 and 100),
  impuesto_base           text check (impuesto_base is null or impuesto_base in ('total','partidas_gravadas')),
  entidad_facturadora     text,
  total_fijado            numeric(14,2) check (total_fijado is null or total_fijado >= 0),
  total_fijado_motivo     text,
  condiciones             jsonb not null default '{"insumos":[],"revisiones_incluidas":"","cambios":"","exclusiones":[]}',
  entrada                 jsonb not null default '{}',
  resultado               jsonb not null default '{}',
  incompleta              boolean not null default true,
  enviada_a_revision_por  uuid references perfiles(id),
  enviada_a_revision_en   timestamptz,
  aprobada_por            uuid references perfiles(id),
  aprobada_en             timestamptz,
  devuelta_por            uuid references perfiles(id),
  devuelta_en             timestamptz,
  devuelta_motivo         text,
  creado_por              uuid not null default auth.uid() references perfiles(id),
  creado_en               timestamptz not null default now(),
  actualizado_en          timestamptz not null default now(),
  unique (cotizacion_id, numero),
  constraint tc_completo check (
    moneda_calculo = moneda_oferta
    or (tipo_cambio is not null and tc_fuente is not null and tc_fecha is not null)),
  constraint total_fijado_con_motivo check (total_fijado is null or coalesce(total_fijado_motivo,'') <> ''),
  constraint impuesto_coherente check (
    impuesto_tratamiento = 'pendiente' or (impuesto_tasa is not null and impuesto_base is not null))
);
alter table cotizaciones
  add constraint cotizaciones_revision_vigente_fk
  foreign key (revision_vigente_id) references revisiones(id) deferrable initially deferred;
create index revisiones_cotizacion_idx on revisiones (cotizacion_id, numero desc);

-- Código COT-AAAA-NNNN, secuencial por organización y año.
create table secuencias_codigo (
  organizacion_id uuid not null references organizaciones(id),
  anio            int not null,
  ultimo          int not null default 0,
  primary key (organizacion_id, anio)
);
create or replace function siguiente_codigo(org uuid) returns text
language plpgsql security definer set search_path = cotizador, public as $$
declare a int := extract(year from now() at time zone 'America/Guayaquil'); n int; p text;
begin
  insert into secuencias_codigo (organizacion_id, anio, ultimo) values (org, a, 1)
  on conflict (organizacion_id, anio) do update set ultimo = secuencias_codigo.ultimo + 1
  returning ultimo into n;
  select prefijo_codigo into p from organizaciones where id = org;
  return format('%s-%s-%s', p, a, lpad(n::text, 4, '0'));
end $$;

-- 0006_partidas_ajustes_hitos.sql
set search_path = cotizador, public;
create table areas (
  id          uuid primary key default gen_random_uuid(),
  revision_id uuid not null references revisiones(id) on delete cascade,
  orden       int not null default 0,
  tipo        text not null check (tipo in ('techada','exterior','bloque','nivel','intervencion')),
  nombre      text not null,
  m2          numeric(14,2) not null check (m2 > 0),
  origen      text not null default 'estimado' check (origen in ('planos','cliente','estimado')),
  confirmada  boolean not null default false,
  tipo_obra   text not null default 'nueva' check (tipo_obra in ('nueva','diagnostico','refuerzo','remodelacion'))
);
create index areas_revision_idx on areas (revision_id, orden);

create table partidas (
  id              uuid primary key default gen_random_uuid(),
  revision_id     uuid not null references revisiones(id) on delete cascade,
  orden           int not null default 0,
  grupo           text not null default 'otro' check (grupo in
    ('modelado','gestion','exteriores','usos_bim','diseno','capacitacion','otro')),
  nombre          text not null check (char_length(nombre) between 1 and 200),
  disciplina      text check (disciplina is null or disciplina in
    ('ARQ','EST','MEP_ELE','MEP_HID','MEP_HVAC','MEP_PCI','GESTION','4D','5D','6D','OTRA')),
  lod             text, loi text,
  base            text not null check (base in
    ('m2_tarifa','cantidad_pu','horas_tarifa','precio_fijo','paquete','revision_manual')),
  tarifa_id       uuid references tarifas(id),
  area_id         uuid references areas(id) on delete set null,
  cantidad        numeric(14,2) check (cantidad is null or cantidad > 0),
  unidad          text,
  precio_unitario numeric(14,4) check (precio_unitario is null or precio_unitario >= 0),
  horas           numeric(14,2) check (horas is null or horas > 0),
  tarifa_hora     numeric(14,4) check (tarifa_hora is null or tarifa_hora >= 0),
  precio_fijo     numeric(14,2) check (precio_fijo is null or precio_fijo >= 0),
  incluida        boolean not null default true,
  entregables     text[] not null default '{}',
  formatos        text not null default '',
  entregas        text not null default '',
  rondas          text not null default '',
  exclusiones     text[] not null default '{}',
  importe         numeric(14,2),
  constraint base_completa check (
    (base = 'm2_tarifa'     and tarifa_id is not null and area_id is not null) or
    (base = 'cantidad_pu'   and cantidad is not null and precio_unitario is not null) or
    (base = 'horas_tarifa'  and horas is not null and tarifa_hora is not null) or
    (base in ('precio_fijo','paquete') and precio_fijo is not null) or
    (base = 'revision_manual'))
);
create index partidas_revision_idx on partidas (revision_id, orden);

create table partida_desglose (
  id         uuid primary key default gen_random_uuid(),
  partida_id uuid not null references partidas(id) on delete cascade,
  orden      int not null default 0,
  nombre     text not null,
  importe    numeric(14,2) not null check (importe >= 0)
);

create table ajustes (
  id          uuid primary key default gen_random_uuid(),
  revision_id uuid not null references revisiones(id) on delete cascade,
  orden       int not null default 0,
  tipo        text not null check (tipo in ('recargo','descuento')),
  modo        text not null check (modo in ('porcentaje','monto')),
  valor       numeric(14,4) not null check (valor > 0),
  base        text not null default 'todo' check (base in ('todo','partidas')),
  motivo      text not null check (char_length(motivo) >= 3),
  vigencia    date
);
create table ajuste_partidas (
  ajuste_id  uuid not null references ajustes(id) on delete cascade,
  partida_id uuid not null references partidas(id) on delete cascade,
  primary key (ajuste_id, partida_id)
);

create table hitos (
  id          uuid primary key default gen_random_uuid(),
  revision_id uuid not null references revisiones(id) on delete cascade,
  orden       int not null default 0,
  nombre      text not null,
  porcentaje  numeric(5,2) not null check (porcentaje > 0 and porcentaje <= 100),
  entregable  text not null default '',
  importe     numeric(14,2)
);

-- 0007_costos.sql  (solo aprobador; la RLS la oculta entera)
set search_path = cotizador, public;
create table perfiles_horas (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null default organizacion_actual() references organizaciones(id),
  nombre          text not null,
  tarifa_hora     numeric(14,4) check (tarifa_hora is null or tarifa_hora >= 0),
  costo_hora      numeric(14,4) check (costo_hora is null or costo_hora >= 0),
  activo          boolean not null default true,
  unique (organizacion_id, nombre)
);
-- Consultoría NO lee esta tabla: usa perfiles_horas_para_cotizar() (0010), que omite costo_hora.

create table costos_partida (
  id           uuid primary key default gen_random_uuid(),
  revision_id  uuid not null references revisiones(id) on delete cascade,
  partida_id   uuid references partidas(id) on delete cascade,
  tipo         text not null check (tipo in
    ('externo','horas_propias','coordinacion','direccion','control_calidad','licencias','viajes','garantia','contingencia')),
  descripcion  text not null default '',
  perfil_id    uuid references perfiles_horas(id),
  horas        numeric(14,2) check (horas is null or horas > 0),
  costo_hora   numeric(14,4) check (costo_hora is null or costo_hora >= 0),
  importe      numeric(14,2) not null check (importe >= 0),
  periodicidad text not null default 'encargo' check (periodicidad in ('encargo','mensual')),
  creado_por   uuid not null default auth.uid() references perfiles(id),
  creado_en    timestamptz not null default now()
);
create index costos_revision_idx on costos_partida (revision_id);

create table politicas (
  organizacion_id uuid not null default organizacion_actual() references organizaciones(id),
  clave           text not null,
  valor           numeric(14,4),
  nota            text not null default '',
  primary key (organizacion_id, clave)
);

-- 0008_antecedentes_seguimiento_documentos.sql
set search_path = cotizador, public;
create table antecedentes (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null default organizacion_actual() references organizaciones(id),
  nombre          text not null,
  cliente         text not null default '',
  anio            int,
  modalidad       text not null check (modalidad in ('consultoria','diseno','modelado','coordinacion','capacitacion','mixta')),
  disciplinas     text[] not null default '{}',
  tipo_proyecto   text not null default '',
  m2_techada      numeric(14,2),
  m2_exterior     numeric(14,2),
  precio_neto     numeric(14,2) not null,
  moneda          char(3) not null default 'USD',
  referencia_m2   numeric(14,4) generated always as
    (case when m2_techada is null or m2_techada = 0 then null else round(precio_neto / m2_techada, 4) end) stored,
  plazo_meses     numeric(5,1),
  hitos_texto     text not null default '',
  alcance_resumen text not null default '',
  lecciones       text not null default '',
  cotizacion_id   uuid references cotizaciones(id),
  creado_en       timestamptz not null default now()
);

create table seguimientos (
  id                  uuid primary key default gen_random_uuid(),
  cotizacion_id       uuid not null references cotizaciones(id) on delete cascade,
  revision_id         uuid references revisiones(id),
  tipo                text not null check (tipo in ('envio','contacto','aceptacion','rechazo','vencimiento','nota')),
  fecha               timestamptz not null default now(),
  canal               text check (canal is null or canal in ('correo','whatsapp','reunion','llamada','otro')),
  responsable_id      uuid not null default auth.uid() references perfiles(id),
  nota                text not null default '',
  referencia_cliente  text,
  proximo_seguimiento date,
  constraint aceptacion_con_referencia check (tipo <> 'aceptacion' or coalesce(referencia_cliente,'') <> ''),
  constraint envio_con_canal check (tipo <> 'envio' or canal is not null)
);
create index seguimientos_cotizacion_idx on seguimientos (cotizacion_id, fecha desc);

create table documentos (
  id            uuid primary key default gen_random_uuid(),
  revision_id   uuid not null references revisiones(id) on delete cascade,
  tipo          text not null default 'propuesta' check (tipo in ('propuesta')),
  storage_path  text not null unique,
  sha256        text not null,
  tamano_bytes  bigint not null,
  generado_por  uuid not null default auth.uid() references perfiles(id),
  generado_en   timestamptz not null default now()
);

-- 0009_bitacora_inmutabilidad.sql
set search_path = cotizador, public;
create table bitacora (
  id              bigserial primary key,
  organizacion_id uuid not null references organizaciones(id),
  actor_id        uuid references perfiles(id),
  entidad         text not null,
  entidad_id      uuid,
  accion          text not null,
  detalle         jsonb not null default '{}',
  creado_en       timestamptz not null default now()
);
create index bitacora_org_idx on bitacora (organizacion_id, creado_en desc);

-- Una revisión aprobada o reemplazada no cambia. Nunca. Ni con service_role.
create or replace function revision_editable(rid uuid) returns boolean
language sql stable security definer set search_path = cotizador, public as $$
  select estado in ('borrador','devuelta') from revisiones where id = rid
$$;

create or replace function bloquear_si_revision_cerrada() returns trigger
language plpgsql as $$
declare rid uuid;
begin
  rid := coalesce(new.revision_id, old.revision_id);
  if tg_table_name = 'partida_desglose' or tg_table_name = 'ajuste_partidas' then
    select p.revision_id into rid from partidas p where p.id = coalesce(new.partida_id, old.partida_id);
  end if;
  if not revision_editable(rid) then
    raise exception 'revision_cerrada: la revisión % no admite cambios', rid;
  end if;
  return coalesce(new, old);
end $$;

do $$ declare t text;
begin
  foreach t in array array['areas','partidas','partida_desglose','ajustes','ajuste_partidas','hitos','costos_partida'] loop
    execute format('create trigger %I_inmutable before insert or update or delete on %I
                    for each row execute function bloquear_si_revision_cerrada()', t, t);
  end loop;
end $$;

-- En revisiones: una vez aprobada solo cambia `estado` → 'reemplazada' (lo hace nueva_revision()).
create or replace function revisiones_inmutables() returns trigger
language plpgsql as $$
begin
  if old.estado in ('aprobada','reemplazada') then
    if new.estado = 'reemplazada' and old.estado = 'aprobada'
       and row_to_json(new)::jsonb - 'estado' - 'actualizado_en' = row_to_json(old)::jsonb - 'estado' - 'actualizado_en' then
      return new;
    end if;
    raise exception 'revision_cerrada';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.actualizado_en := now();
  return new;
end $$;
create trigger revisiones_inmutables before update or delete on revisiones
  for each row execute function revisiones_inmutables();

-- Transiciones de estado: solo por RPC, nunca por UPDATE directo desde la app.
create or replace function enviar_a_revision(rid uuid) returns void
language plpgsql security definer set search_path = cotizador, public as $$
declare r revisiones%rowtype; suma numeric;
begin
  select * into r from revisiones where id = rid for update;
  if r.id is null then raise exception 'no_existe'; end if;
  if r.estado not in ('borrador','devuelta') then raise exception 'estado_invalido'; end if;
  if r.incompleta then raise exception 'incompleta: hay partidas en revisión manual sin importe'; end if;
  select coalesce(sum(porcentaje),0) into suma from hitos where revision_id = rid;
  if suma <> 100 then raise exception 'hitos_no_suman_100'; end if;
  update revisiones set estado = 'en_revision', enviada_a_revision_por = auth.uid(), enviada_a_revision_en = now() where id = rid;
  update cotizaciones set estado = 'en_revision', revision_vigente_id = rid, actualizado_en = now() where id = r.cotizacion_id;
  insert into bitacora (organizacion_id, actor_id, entidad, entidad_id, accion)
    select organizacion_id, auth.uid(), 'revision', rid, 'enviar_a_revision' from cotizaciones where id = r.cotizacion_id;
end $$;

create or replace function aprobar_revision(rid uuid) returns void
language plpgsql security definer set search_path = cotizador, public as $$
declare r revisiones%rowtype;
begin
  if not es_aprobador() then raise exception 'solo_aprobador'; end if;
  select * into r from revisiones where id = rid for update;
  if r.estado <> 'en_revision' then raise exception 'estado_invalido'; end if;
  if r.incompleta then raise exception 'incompleta'; end if;
  update revisiones set estado = 'aprobada', aprobada_por = auth.uid(), aprobada_en = now() where id = rid;
  update revisiones set estado = 'reemplazada' where cotizacion_id = r.cotizacion_id and id <> rid and estado = 'aprobada';
  update cotizaciones set estado = 'aprobada', revision_vigente_id = rid, actualizado_en = now() where id = r.cotizacion_id;
  insert into bitacora (organizacion_id, actor_id, entidad, entidad_id, accion)
    select organizacion_id, auth.uid(), 'revision', rid, 'aprobar' from cotizaciones where id = r.cotizacion_id;
end $$;

create or replace function devolver_revision(rid uuid, motivo text) returns void
language plpgsql security definer set search_path = cotizador, public as $$
declare r revisiones%rowtype;
begin
  if not es_aprobador() then raise exception 'solo_aprobador'; end if;
  if coalesce(motivo,'') = '' then raise exception 'motivo_obligatorio'; end if;
  select * into r from revisiones where id = rid for update;
  if r.estado <> 'en_revision' then raise exception 'estado_invalido'; end if;
  update revisiones set estado = 'devuelta', devuelta_por = auth.uid(), devuelta_en = now(), devuelta_motivo = motivo where id = rid;
  update cotizaciones set estado = 'borrador', actualizado_en = now() where id = r.cotizacion_id;
end $$;

-- Nueva revisión = copia profunda de la vigente, en borrador. Los costos se copian solo
-- si quien llama es aprobador (un consultor nunca los ve, así que tampoco los arrastra).
create or replace function nueva_revision(cid uuid) returns uuid
language plpgsql security definer set search_path = cotizador, public as $$
declare origen revisiones%rowtype; nuevo uuid; n int;
begin
  select r.* into origen from revisiones r join cotizaciones c on c.id = r.cotizacion_id
   where c.id = cid and c.organizacion_id = organizacion_actual()
   order by r.numero desc limit 1;
  if origen.id is null then raise exception 'no_existe'; end if;
  if origen.estado in ('borrador','devuelta','en_revision') then raise exception 'ya_hay_revision_abierta'; end if;
  n := origen.numero + 1;
  insert into revisiones (cotizacion_id, numero, tarifario_id, vigencia_dias, etiqueta, resumen_alcance, plazo_meses, plazo_texto,
    moneda_calculo, moneda_oferta, tipo_cambio, tc_fuente, tc_fecha, impuesto_tratamiento, impuesto_tasa, impuesto_base,
    entidad_facturadora, condiciones, entrada, resultado, incompleta)
  select cotizacion_id, n, tarifario_id, vigencia_dias, etiqueta, resumen_alcance, plazo_meses, plazo_texto,
    moneda_calculo, moneda_oferta, tipo_cambio, tc_fuente, tc_fecha, impuesto_tratamiento, impuesto_tasa, impuesto_base,
    entidad_facturadora, condiciones, entrada, resultado, incompleta
  from revisiones where id = origen.id returning id into nuevo;

  -- áreas y partidas con mapa de ids para conservar vínculos
  create temp table mapa (viejo uuid, nuevo uuid) on commit drop;
  insert into mapa select id, gen_random_uuid() from areas where revision_id = origen.id;
  insert into areas (id, revision_id, orden, tipo, nombre, m2, origen, confirmada, tipo_obra)
    select m.nuevo, nuevo, a.orden, a.tipo, a.nombre, a.m2, a.origen, a.confirmada, a.tipo_obra
    from areas a join mapa m on m.viejo = a.id where a.revision_id = origen.id;
  insert into mapa select id, gen_random_uuid() from partidas where revision_id = origen.id;
  insert into partidas (id, revision_id, orden, grupo, nombre, disciplina, lod, loi, base, tarifa_id, area_id, cantidad, unidad,
    precio_unitario, horas, tarifa_hora, precio_fijo, incluida, entregables, formatos, entregas, rondas, exclusiones, importe)
    select m.nuevo, nuevo, p.orden, p.grupo, p.nombre, p.disciplina, p.lod, p.loi, p.base, p.tarifa_id,
      (select ma.nuevo from mapa ma where ma.viejo = p.area_id), p.cantidad, p.unidad,
      p.precio_unitario, p.horas, p.tarifa_hora, p.precio_fijo, p.incluida, p.entregables, p.formatos, p.entregas, p.rondas, p.exclusiones, p.importe
    from partidas p join mapa m on m.viejo = p.id where p.revision_id = origen.id;
  insert into partida_desglose (partida_id, orden, nombre, importe)
    select m.nuevo, d.orden, d.nombre, d.importe from partida_desglose d join mapa m on m.viejo = d.partida_id
    where d.partida_id in (select id from partidas where revision_id = origen.id);
  insert into mapa select id, gen_random_uuid() from ajustes where revision_id = origen.id;
  insert into ajustes (id, revision_id, orden, tipo, modo, valor, base, motivo, vigencia)
    select m.nuevo, nuevo, a.orden, a.tipo, a.modo, a.valor, a.base, a.motivo, a.vigencia
    from ajustes a join mapa m on m.viejo = a.id where a.revision_id = origen.id;
  insert into ajuste_partidas (ajuste_id, partida_id)
    select ma.nuevo, mp.nuevo from ajuste_partidas ap join mapa ma on ma.viejo = ap.ajuste_id join mapa mp on mp.viejo = ap.partida_id;
  insert into hitos (revision_id, orden, nombre, porcentaje, entregable, importe)
    select nuevo, orden, nombre, porcentaje, entregable, importe from hitos where revision_id = origen.id;
  if es_aprobador() then
    insert into costos_partida (revision_id, partida_id, tipo, descripcion, perfil_id, horas, costo_hora, importe, periodicidad)
      select nuevo, (select m.nuevo from mapa m where m.viejo = c.partida_id), c.tipo, c.descripcion, c.perfil_id, c.horas, c.costo_hora, c.importe, c.periodicidad
      from costos_partida c where c.revision_id = origen.id;
  end if;
  update cotizaciones set revision_vigente_id = nuevo, estado = 'borrador', actualizado_en = now() where id = cid;
  return nuevo;
end $$;

-- 0010_rls.sql
set search_path = cotizador, public;
do $$ declare t text;
begin
  foreach t in array array['organizaciones','perfiles','invitaciones','clientes','contactos','tarifarios','tarifas',
    'cotizaciones','revisiones','secuencias_codigo','areas','partidas','partida_desglose','ajustes','ajuste_partidas','hitos',
    'perfiles_horas','costos_partida','politicas','antecedentes','seguimientos','documentos','bitacora'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
  end loop;
end $$;

-- Lectura por organización (equipo activo).
create policy org_select on organizaciones for select to authenticated using (id = organizacion_actual());
create policy org_update on organizaciones for update to authenticated using (id = organizacion_actual() and es_aprobador());
create policy perfiles_select on perfiles for select to authenticated using (organizacion_id = organizacion_actual());
create policy perfiles_admin on perfiles for update to authenticated using (organizacion_id = organizacion_actual() and es_aprobador());
create policy invitaciones_admin on invitaciones for all to authenticated
  using (organizacion_id = organizacion_actual() and es_aprobador()) with check (organizacion_id = organizacion_actual() and es_aprobador());

create policy clientes_rw on clientes for all to authenticated
  using (organizacion_id = organizacion_actual()) with check (organizacion_id = organizacion_actual());
create policy contactos_rw on contactos for all to authenticated
  using (exists (select 1 from clientes c where c.id = cliente_id and c.organizacion_id = organizacion_actual()))
  with check (exists (select 1 from clientes c where c.id = cliente_id and c.organizacion_id = organizacion_actual()));

create policy tarifarios_select on tarifarios for select to authenticated using (organizacion_id = organizacion_actual());
create policy tarifarios_admin on tarifarios for all to authenticated
  using (organizacion_id = organizacion_actual() and es_aprobador()) with check (organizacion_id = organizacion_actual() and es_aprobador());
create policy tarifas_select on tarifas for select to authenticated
  using (exists (select 1 from tarifarios t where t.id = tarifario_id and t.organizacion_id = organizacion_actual()));
create policy tarifas_admin on tarifas for all to authenticated
  using (es_aprobador() and exists (select 1 from tarifarios t where t.id = tarifario_id and t.organizacion_id = organizacion_actual() and t.estado = 'borrador'))
  with check (es_aprobador() and exists (select 1 from tarifarios t where t.id = tarifario_id and t.organizacion_id = organizacion_actual() and t.estado = 'borrador'));

create policy cotizaciones_rw on cotizaciones for all to authenticated
  using (organizacion_id = organizacion_actual()) with check (organizacion_id = organizacion_actual());
create policy secuencias_none on secuencias_codigo for select to authenticated using (false);  -- solo vía siguiente_codigo()

create policy revisiones_select on revisiones for select to authenticated
  using (exists (select 1 from cotizaciones c where c.id = cotizacion_id and c.organizacion_id = organizacion_actual()));
create policy revisiones_insert on revisiones for insert to authenticated
  with check (exists (select 1 from cotizaciones c where c.id = cotizacion_id and c.organizacion_id = organizacion_actual()));
-- UPDATE directo solo en borrador/devuelta y nunca sobre los campos de estado (los cambia el RPC).
create policy revisiones_update on revisiones for update to authenticated
  using (estado in ('borrador','devuelta') and exists (select 1 from cotizaciones c where c.id = cotizacion_id and c.organizacion_id = organizacion_actual()))
  with check (estado in ('borrador','devuelta'));

-- Hijas de la revisión: misma organización, y escribir solo si la revisión está abierta.
do $$ declare t text;
begin
  foreach t in array array['areas','partidas','ajustes','hitos'] loop
    execute format($p$create policy %1$I_select on %1$I for select to authenticated using (
      exists (select 1 from revisiones r join cotizaciones c on c.id = r.cotizacion_id
              where r.id = revision_id and c.organizacion_id = organizacion_actual()))$p$, t);
    execute format($p$create policy %1$I_write on %1$I for all to authenticated using (
      revision_editable(revision_id) and exists (select 1 from revisiones r join cotizaciones c on c.id = r.cotizacion_id
              where r.id = revision_id and c.organizacion_id = organizacion_actual()))
      with check (revision_editable(revision_id) and exists (select 1 from revisiones r join cotizaciones c on c.id = r.cotizacion_id
              where r.id = revision_id and c.organizacion_id = organizacion_actual()))$p$, t);
  end loop;
end $$;
create policy desglose_rw on partida_desglose for all to authenticated
  using (exists (select 1 from partidas p join revisiones r on r.id = p.revision_id join cotizaciones c on c.id = r.cotizacion_id
                 where p.id = partida_id and c.organizacion_id = organizacion_actual()))
  with check (exists (select 1 from partidas p where p.id = partida_id and revision_editable(p.revision_id)));
create policy ajuste_partidas_rw on ajuste_partidas for all to authenticated
  using (exists (select 1 from ajustes a join revisiones r on r.id = a.revision_id join cotizaciones c on c.id = r.cotizacion_id
                 where a.id = ajuste_id and c.organizacion_id = organizacion_actual()))
  with check (exists (select 1 from ajustes a where a.id = ajuste_id and revision_editable(a.revision_id)));

-- COSTOS: solo aprobador. Un consultor no ve ni una fila.
create policy costos_aprobador on costos_partida for all to authenticated
  using (es_aprobador() and exists (select 1 from revisiones r join cotizaciones c on c.id = r.cotizacion_id
         where r.id = revision_id and c.organizacion_id = organizacion_actual()))
  with check (es_aprobador() and revision_editable(revision_id));
create policy perfiles_horas_aprobador on perfiles_horas for all to authenticated
  using (es_aprobador() and organizacion_id = organizacion_actual()) with check (es_aprobador() and organizacion_id = organizacion_actual());
-- Consultoría obtiene los perfiles por esta función, que nunca devuelve costo_hora.
create or replace function perfiles_horas_para_cotizar() returns table (id uuid, nombre text, tarifa_hora numeric)
language sql stable security definer set search_path = cotizador, public as $$
  select id, nombre, tarifa_hora from perfiles_horas where organizacion_id = organizacion_actual() and activo
$$;

create policy politicas_select on politicas for select to authenticated using (organizacion_id = organizacion_actual() and es_aprobador());
create policy politicas_admin on politicas for all to authenticated
  using (organizacion_id = organizacion_actual() and es_aprobador()) with check (organizacion_id = organizacion_actual() and es_aprobador());

create policy antecedentes_select on antecedentes for select to authenticated using (organizacion_id = organizacion_actual());
create policy antecedentes_write on antecedentes for all to authenticated
  using (organizacion_id = organizacion_actual() and es_aprobador()) with check (organizacion_id = organizacion_actual() and es_aprobador());

create policy seguimientos_rw on seguimientos for all to authenticated
  using (exists (select 1 from cotizaciones c where c.id = cotizacion_id and c.organizacion_id = organizacion_actual()))
  with check (exists (select 1 from cotizaciones c where c.id = cotizacion_id and c.organizacion_id = organizacion_actual()));
create policy documentos_select on documentos for select to authenticated
  using (exists (select 1 from revisiones r join cotizaciones c on c.id = r.cotizacion_id where r.id = revision_id and c.organizacion_id = organizacion_actual()));
create policy documentos_insert on documentos for insert to authenticated
  with check (exists (select 1 from revisiones r join cotizaciones c on c.id = r.cotizacion_id
              where r.id = revision_id and c.organizacion_id = organizacion_actual() and r.estado = 'aprobada'));
create policy bitacora_select on bitacora for select to authenticated using (organizacion_id = organizacion_actual());
create policy bitacora_insert on bitacora for insert to authenticated with check (organizacion_id = organizacion_actual());

grant usage on schema cotizador to authenticated;  -- anon: ningún permiso (nunca se le concede nada)
grant select, insert, update, delete on all tables in schema cotizador to authenticated;
revoke all on secuencias_codigo from authenticated;
grant execute on function organizacion_actual(), es_aprobador(), es_del_equipo(), siguiente_codigo(uuid),
  enviar_a_revision(uuid), aprobar_revision(uuid), devolver_revision(uuid, text), nueva_revision(uuid),
  revision_editable(uuid), perfiles_horas_para_cotizar() to authenticated;

-- 0011_storage.sql
insert into storage.buckets (id, name, public) values ('cotizador-propuestas', 'cotizador-propuestas', false) on conflict do nothing;
-- Lectura: equipo de la organización dueña de la revisión (la ruta empieza por el slug de la organización).
create policy propuestas_select on storage.objects for select to authenticated
  using (bucket_id = 'cotizador-propuestas' and (storage.foldername(name))[1] = (select slug from organizaciones where id = organizacion_actual()));
create policy propuestas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'cotizador-propuestas' and (storage.foldername(name))[1] = (select slug from organizaciones where id = organizacion_actual()));

-- 0012_seed_dma.sql
set search_path = cotizador, public;
insert into organizaciones (id, nombre, slug, razon_social, correo, firmante_nombre, firmante_cargo)
values ('00000000-0000-0000-0000-000000000001', 'Design Modeling DG', 'dma', 'Design Modeling DG', 'designmodelingdg@gmail.com',
        'Ing. Gabriel Pantoja Linares', 'Director');
-- Las invitaciones iniciales (correo de Gabriel y de Dayana) se insertan en docs/DEPLOY.md, no aquí:
-- los correos no se versionan en el repo.
insert into tarifarios (id, organizacion_id, version, nombre, estado, notas, publicado_en)
values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-000000000001', 1, 'CMC 2026', 'publicado',
        'Tarifas de arranque tomadas del esquema económico trabajado para CMC. Qué cubre exactamente cada una está PENDIENTE de validar con Gabriel.', now());
insert into tarifas (tarifario_id, tipologia, nombre, precio_m2, alcance_incluido) values
  ('00000000-0000-0000-0000-00000000c001', 'nave_industrial', 'Nave industrial', 3.0000, 'Pendiente de validar con Gabriel'),
  ('00000000-0000-0000-0000-00000000c001', 'residencial', 'Proyecto residencial', 5.0000, 'Pendiente de validar con Gabriel'),
  ('00000000-0000-0000-0000-00000000c001', 'edificacion', 'Otras edificaciones', 6.0000, 'Pendiente de validar con Gabriel'),
  ('00000000-0000-0000-0000-00000000c001', 'tanque', 'Tanque', null, 'Sin tarifa: revisión manual'),
  ('00000000-0000-0000-0000-00000000c001', 'torre', 'Torre', null, 'Sin tarifa: revisión manual'),
  ('00000000-0000-0000-0000-00000000c001', 'muro', 'Muro', null, 'Sin tarifa: revisión manual'),
  ('00000000-0000-0000-0000-00000000c001', 'estudio_especial', 'Estudio especial', null, 'Sin tarifa: revisión manual');
insert into politicas (organizacion_id, clave, valor, nota) values
  ('00000000-0000-0000-0000-000000000001', 'vigencia_dias_default', 30, ''),
  ('00000000-0000-0000-0000-000000000001', 'margen_objetivo_pct', null, 'Sin definir: no se asume ninguno'),
  ('00000000-0000-0000-0000-000000000001', 'descuento_max_pct_consultor', null, 'Sin definir: consultoría puede proponer; Gabriel aprueba'),
  ('00000000-0000-0000-0000-000000000001', 'iva_pct_ecuador', null, 'El 15 % apareció en algunas ofertas; no es regla hasta que Gabriel lo confirme');
insert into antecedentes (organizacion_id, nombre, cliente, anio, modalidad, disciplinas, tipo_proyecto, m2_techada, m2_exterior, precio_neto, plazo_meses, hitos_texto, alcance_resumen, lecciones) values
  ('00000000-0000-0000-0000-000000000001', 'BIM Fast Track · Oferta B', 'Ing. Juan Fernando Álvarez', 2026, 'coordinacion',
   '{ARQ,EST,MEP_HVAC,MEP_HID,MEP_ELE,MEP_PCI,GESTION,4D,5D,6D}', 'Edificio de cinco módulos y tres niveles', 20000, 9500, 100000, 9,
   '20 % anticipo · 30 % primer frente y modelos iniciales ARQ+EST · 30 % modelos multidisciplinarios y expediente BIM · 20 % cierre',
   'Modelado y coordinación desde diseños suministrados, con 4D, 5D y 6D. Exteriores incluidos en el paquete.',
   'USD 5/m² techado es la equivalencia del paquete completo, no una tarifa para otros proyectos. Los exteriores no se cobran aparte.'),
  ('00000000-0000-0000-0000-000000000001', 'Human Tech', 'Human Tech', null, 'modelado', '{ARQ}', 'Modelado solo arquitectura, LOD 350', 15500, null, 23250, null, '',
   '15.500 m² × USD 1,50.', 'Antecedente de modelado ARQ LOD 350. No es una tarifa global por LOD.'),
  ('00000000-0000-0000-0000-000000000001', 'Campbell', 'Campbell', null, 'diseno', '{EST,MEP_ELE,MEP_HID}', 'Dos proyectos iguales', null, null, 5917.44, null, '',
   'Estructura USD 1.814,40 × 1,30 = 2.358,72 por proyecto; paquete MEP USD 600 por proyecto sin recargo.',
   'El recargo aplica solo a su base (estructura), no al MEP.'),
  ('00000000-0000-0000-0000-000000000001', 'YA ESTÁ', 'YA ESTÁ', null, 'mixta', '{}', '', null, null, 50797.14, null, '20/30/30/20 por entregables',
   '', 'Los hitos suman exactamente el neto. No extrapolar su precio por m² a otros alcances.'),
  ('00000000-0000-0000-0000-000000000001', 'Vedia', 'Vedia', null, 'diseno', '{ARQ,EST}', '', null, null, 8500, null, '40/30/30', 'ARQ + EST por USD 8.500.', ''),
  ('00000000-0000-0000-0000-000000000001', 'Boonker', 'Boonker', null, 'capacitacion', '{}', 'Taller con credenciales', null, null, 3600, null, '',
   '12 participantes × USD 300 antes de IVA, taller y credenciales incluidos.', 'Capacitación es otra modalidad comercial; no mezclar con el tarifario CMC.'),
  ('00000000-0000-0000-0000-000000000001', 'Maigualida', 'Maigualida', 2026, 'consultoria', '{}', '', null, null, 100000, null, '', 'Propuesta en curso (dato ilustrativo de la conversación inicial).', 'Confirmar con Gabriel antes de usar como comparable.');
```

---

## 5. Acciones y rutas

Toda mutación es una **server action** con la firma `(input) => Promise<Resultado<T>>` que hace, en
orden: sesión → rate limit → Zod → consulta bajo RLS → `revalidatePath`. Las transiciones de estado
llaman a los RPC de la base, nunca hacen `update` directo del campo `estado`.

### Server actions

| Archivo | Acción | Quién | Qué hace |
|---|---|---|---|
| `auth.ts` | `entrarConGoogle(volver)` | público | `signInWithOAuth` con `redirectTo` a `/auth/callback?volver=` |
| `auth.ts` | `salir()` | todos | `signOut` + redirect `/acceso` |
| `clientes.ts` | `crearCliente`, `editarCliente`, `desactivarCliente`, `crearContacto`, `editarContacto` | todos | CRUD bajo RLS |
| `cotizaciones.ts` | `crearCotizacion({ clienteId, contactoId, titulo, modalidad })` | todos | `siguiente_codigo()` + inserta cotización + revisión R0 con el tarifario publicado vigente |
| `cotizaciones.ts` | `duplicarCotizacion(id)` | todos | nueva cotización con R0 copiada de la revisión vigente (sin costos para consultor) |
| `cotizaciones.ts` | `cambiarResponsable(id, perfilId)` | todos | |
| `revisiones.ts` | `guardarRevision(revisionId, datos)` | todos | guarda cabecera, áreas, partidas, desglose, ajustes, hitos, condiciones en una transacción (RPC `guardar_revision_json`); **ejecuta el motor** y escribe `entrada`, `resultado`, `importe` de cada partida y hito, `incompleta` |
| `revisiones.ts` | `enviarARevision(revisionId)` | todos | RPC `enviar_a_revision` |
| `revisiones.ts` | `nuevaRevision(cotizacionId)` | todos | RPC `nueva_revision` |
| `revisiones.ts` | `fijarTotal(revisionId, total, motivo)` | aprobador | escribe `total_fijado` + motivo; recalcula |
| `aprobacion.ts` | `aprobar(revisionId)` | aprobador | recalcula con el motor, compara con `resultado` guardado (si difiere, aborta: «la revisión cambió»), RPC `aprobar_revision` |
| `aprobacion.ts` | `devolver(revisionId, motivo)` | aprobador | RPC `devolver_revision` |
| `costos.ts` | `guardarCostos(revisionId, costos[])` | aprobador | reemplaza costos de la revisión; recalcula margen |
| `tarifarios.ts` | `crearVersionTarifario()`, `editarTarifa()`, `publicarTarifario(id)` | aprobador | publicar = estado `publicado` y el anterior `retirado`. Las revisiones ya creadas conservan su `tarifario_id` |
| `seguimiento.ts` | `registrarEnvio({ cotizacionId, canal, fecha, nota, proximo })` | todos | exige `estado = aprobada`; inserta seguimiento y pasa la cotización a `enviada` |
| `seguimiento.ts` | `registrarContacto`, `registrarAceptacion({ referencia })`, `registrarRechazo`, `marcarVencida` | todos | cambian estado según §8 (máquina de estados) |
| `antecedentes.ts` | `crearAntecedente`, `editarAntecedente`, `archivarComoAntecedente(cotizacionId)` | aprobador | el último crea un antecedente desde una cotización aceptada |
| `equipo.ts` | `invitar(correo, rol)`, `cambiarRol`, `desactivar` | aprobador | un aprobador no puede desactivarse a sí mismo |

### Route handlers

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| GET | `/auth/callback` | público | intercambia `code` por sesión, llama `activar_perfil()`; si lanza `no_invitado` cierra sesión y redirige a `/acceso?error=no-autorizado` |
| GET | `/api/pdf/[revisionId]` | equipo | revalida sesión **por su cuenta** (el proxy no basta para un handler), comprueba `estado = aprobada`; si ya hay `documentos` devuelve el archivo del Storage; si no, lo genera, lo sube, inserta la fila y lo devuelve. Para consultoría y aprobador el PDF es el mismo: **nunca contiene costos** |

### Detalle de las acciones críticas

**`guardarRevision`** — la única puerta de entrada de datos al motor.
```
entrada Zod (RevisionInputSchema):
  cabecera: { etiqueta, resumenAlcance, plazoMeses?, plazoTexto, fechaOferta, vigenciaDias,
              monedaCalculo, monedaOferta, tipoCambio?, tcFuente?, tcFecha?,
              impuesto: { tratamiento, tasa?, base?, entidad? },
              condiciones: { insumos[], revisionesIncluidas, cambios, exclusiones[] } }
  areas[]:   { id?, orden, tipo, nombre, m2: string decimal, origen, confirmada, tipoObra }
  partidas[]:{ id?, orden, grupo, nombre, disciplina?, lod?, loi?, base, tarifaId?, areaRef?, cantidad?, unidad?,
               precioUnitario?, horas?, tarifaHora?, precioFijo?, incluida, entregables[], formatos, entregas, rondas,
               exclusiones[], desglose[]: { nombre, importe } }
  ajustes[]: { orden, tipo, modo, valor, base, partidasRef[], motivo, vigencia? }
  hitos[]:   { orden, nombre, porcentaje, entregable }
reglas de validación:
  - todo dinero llega como string decimal con máximo 2 decimales (4 en precios unitarios); se rechaza number
  - partida.base define qué campos son obligatorios (refine); m2_tarifa exige areaRef
  - hitos: suma de porcentajes = 100.00 (se permite guardar sin cumplir, pero enviarARevision lo exige)
  - ajuste.base = partidas exige partidasRef no vacío
  - monedas distintas exigen tipoCambio, fuente y fecha
flujo:
  1. perfilActual() → 401 si no hay
  2. limitar(`guardar:${perfil.id}`, [30, 60])
  3. parse Zod → errores en español por campo
  4. leer tarifario de la revisión + tarifas (no el vigente: el de la revisión)
  5. calcular(entrada) → resultado (puro, sin IO)
  6. RPC guardar_revision_json(revision_id, payload, resultado): reemplaza hijas en una transacción,
     escribe importes, entrada, resultado, incompleta. El trigger de inmutabilidad protege lo cerrado.
  7. revalidatePath(`/cotizaciones/${cotizacionId}`)
errores: revision_cerrada → «Esta revisión ya está aprobada. Crea una revisión nueva.»
```

**`aprobar`** — doble cálculo para que lo aprobado sea exactamente lo que se vio.
```
1. es aprobador, rate limit [10, 60]
2. lee revisión + hijas + costos; recalcula con el motor
3. si JSON.stringify(resultado nuevo) !== resultado guardado → { ok:false, error:"La revisión cambió después del último guardado. Ábrela, guarda y vuelve a aprobar." }
4. si resultado.incompleta → error
5. RPC aprobar_revision(id)
6. revalidatePath de la cotización y de /
```

**`GET /api/pdf/[revisionId]`**
```
1. crearClienteServidor(); auth.getUser(); si no hay → 401
2. select revisiones + cotización + cliente + contacto + organización bajo RLS → 404 si no
3. si estado !== 'aprobada' → 409 { error: "Solo se genera el PDF de una revisión aprobada" }
4. select documentos where revision_id → si existe, storage.download(path) → Response application/pdf,
   Content-Disposition: inline; filename="COT-2026-0001-R1.pdf"
5. si no existe: renderToBuffer(<Propuesta datos={resultado congelado + textos} />) → sha256 →
   storage.upload(`${slug}/${codigo}/${codigo}-R${numero}.pdf`) → insert documentos → Response
6. el componente Propuesta recibe SOLO el tipo PropuestaDatos, que no tiene ningún campo de costo ni margen (lo garantiza el tipo, no un filtro)
```

---

## 6. Frontend

### Rutas

| Ruta | Página | Quién | Qué ve |
|---|---|---|---|
| `/acceso` | Acceso | público | Logo blanco de Design Modeling, «DMA SmartQuote», botón «Entrar con Google», mensaje de error si lo hay |
| `/` | Inicio | todos | Tarjetas: cotizaciones activas, valor en curso (suma de totales de revisiones vigentes en `en_revision`+`aprobada`+`enviada`), aceptadas del año, tasa de aceptación. **Solo aprobador:** margen promedio de aprobadas con costos. Lista «Pendientes de mí»: para consultor, sus devueltas y seguimientos de hoy; para aprobador, las que esperan aprobación |
| `/clientes`, `/clientes/[id]` | Clientes | todos | tabla con buscador; ficha con contactos y cotizaciones del cliente |
| `/cotizaciones` | Cotizaciones | todos | tabla: código, cliente, título, estado (badge), total oferta, responsable, próximo seguimiento. Filtros por estado y responsable en `searchParams` |
| `/cotizaciones/nueva` | Nueva | todos | modal/página corta: cliente, contacto, título, modalidad → crea R0 y redirige al editor |
| `/cotizaciones/[id]` | Resumen | todos | cabecera, revisión vigente con total, historial de revisiones (R0 reemplazada, R1 aprobada…), seguimientos, botones según estado |
| `/cotizaciones/[id]/r/[n]` | Editor / Vista | todos | si editable: editor por pestañas (Alcance · Áreas · Partidas · Ajustes · Hitos · Condiciones) con `ResumenCalculo` fijo a la derecha. Si cerrada: la misma estructura en solo lectura + botón «Descargar PDF» (si aprobada) |
| `/cotizaciones/[id]/r/[n]/costos` | Costos | aprobador | costos por partida y generales, `PanelMargen` |
| `/cotizaciones/[id]/r/[n]/aprobar` | Aprobar | aprobador | resumen, margen, comparables (antecedentes con misma modalidad/disciplinas, ordenados por cercanía de m²), botones Aprobar / Devolver con motivo |
| `/antecedentes`, `/antecedentes/[id]` | Antecedentes | todos ven; aprobador edita | tabla filtrable por modalidad y disciplina; ficha con lecciones |
| `/seguimiento` | Seguimiento | todos | agenda: hoy, atrasados, próximos 7 días, vencen esta semana |
| `/ajustes/*` | Ajustes | aprobador | empresa, tarifario, perfiles, políticas, equipo. **No aparece en el menú del consultor** y la ruta devuelve 404 para él |

### Componentes clave

```
(app)/layout
├── Sidebar (escritorio, fija 240 px; móvil: cajón desde MobileNav)
│   └── NAV_ITEMS filtrados por rol
├── AppHeader (logo, nombre, rol como badge, salir)
└── children

cotizaciones/[id]/r/[n]/page  (editor)
├── CabeceraRevision (código, R-n, estado, cliente, botones: Guardar · Enviar a revisión · Nueva revisión)
├── Tabs
│   ├── AlcanceEditor (etiqueta, resumen, modalidad, plazo, moneda, impuesto)
│   ├── AreasEditor (filas: tipo, nombre, m², origen, confirmada, tipo de obra)
│   ├── PartidasEditor
│   │   └── PartidaFila ×N (base → campos dinámicos; SelectorTarifa muestra alcance_incluido y avisa si la tarifa es null)
│   │       └── DesgloseEditor (solo paquete/precio_fijo; muestra «no se suma al total»)
│   ├── AjustesEditor (tipo, modo, valor, base, partidas elegidas, motivo)
│   ├── HitosEditor (porcentaje + entregable; muestra suma y el importe calculado por hito)
│   └── CondicionesEditor (insumos, revisiones incluidas, cambios, exclusiones)
└── ResumenCalculo (sticky): subtotal partidas · extras no incluidos · ajustes · neto · impuesto · total oferta ·
    referencia USD/m² techado · hitos · avisos («2 partidas en revisión manual», «hitos suman 90 %»)
    ─ Solo aprobador: línea «Margen: 31,4 %» o «Margen no calculable: faltan costos»
```

El editor es un **Client Component** que mantiene el estado del formulario y llama a `calcular()`
del motor **también en el navegador** para mostrar el resumen al instante (el motor es puro, así que
corre en ambos lados). Lo que vale es siempre el cálculo del servidor al guardar.

### Estado

- Server Components por defecto. Clientes: el editor de revisión, los formularios en modal, el
  selector de filtros.
- Filtros y período en `searchParams`; nada de estado global.
- Tras cada server action: `revalidatePath`. Sin SWR ni React Query.
- El editor guarda con botón explícito («Guardar») y avisa si hay cambios sin guardar al salir
  (`beforeunload`). Autoguardado no: una cotización a medias no debe pisar una que se estaba revisando.

---

## 7. Design system

**Es el mismo sistema visual de las apps de operaciones de Design Modeling** (`dg-contenido-ia`,
Grabaciones DMA): fondo azul profundo, superficies navy, acento naranja, Oswald para títulos y Nunito
para el texto. Los archivos de logo se **copian tal cual** de `dg-contenido-ia/public/`:
`dm-logo-blanco.png` (cabecera y acceso) y `dm-icono-color.png` (favicon, PWA, icono del PDF).

### Colores

| Rol | Token | Hex | Uso |
|---|---|---|---|
| Fondo | `--background` | `#081420` | página |
| Superficie | `--dm-navy-deep` | `#0d2537` | tarjetas, sidebar, filas alternas |
| Primario | `--dm-navy` | `#004a70` | cabeceras de tabla, botones secundarios, foco |
| Acento | `--dm-accent` | `#d78631` | botón principal, enlaces, badge «aprobada» |
| Acento hover | `--dm-accent-soft` | `#e0903a` | |
| Texto | `--foreground` | `#ededed` | |
| Texto secundario | `--dm-muted` | `#9fb3c2` | etiquetas, ayudas |
| Borde | `--dm-border` | `#1b3a52` | 1 px en tarjetas y tablas |
| Éxito | `--dm-success` | `#3fb950` | aceptada, hitos que suman 100 |
| Aviso | `--dm-warning` | `#f5a524` | en revisión, revisión manual pendiente, vence pronto |
| Error | `--dm-danger` | `#e5484d` | rechazada, vencida, errores de formulario |

Badges de estado: borrador `muted` · en revisión `warning` · aprobada `accent` · enviada `navy` ·
aceptada `success` · rechazada/vencida `danger`.

El **PDF** no usa el tema oscuro: reproduce la Oferta B sobre blanco. Cabecera «DESIGN MODELING DG /
CONSULTORÍA BIM» con regla naranja `#d78631`; cabeceras de tabla navy `#0d2a4a` con texto blanco;
filas alternas `#f3f4f6`; fila de total `#fbeee0`; títulos en Oswald `#0d2a4a`; cuerpo Nunito 10,5 pt;
pie «Design Modeling DG / Confidencial» + número de página; última página con firmante y correo.

### Tipografía

| Rol | Fuente | Tamaño | Peso |
|---|---|---|---|
| H1 | Oswald | 30 px | 600 |
| H2 | Oswald | 22 px | 600 |
| H3 / cabecera de tabla | Nunito | 14 px | 700, mayúsculas con tracking 0,04em |
| Cuerpo | Nunito | 15 px | 400 |
| Cifras | Geist Mono, `font-variant-numeric: tabular-nums` | 15 px | 500 |
| Ayuda | Nunito | 13 px | 400, `--dm-muted` |

Las cifras de dinero siempre alineadas a la derecha, con separador de miles y dos decimales:
`USD 100.000,00` en pantalla y en el PDF (formato es-EC: punto de miles, coma decimal, como en la
Oferta B). El componente `<Dinero valor moneda />` es la única forma de pintar dinero.

### Espaciado y forma

- Base 4 px. Escala: 4, 8, 12, 16, 24, 32, 48.
- Radios: tarjetas 12 px, botones e inputs 10 px, badges 999 px.
- Sombras: ninguna; la jerarquía la dan los dos tonos de navy y el borde de 1 px.
- Ancho máximo del contenido 1280 px. Sidebar 240 px desde `lg`. En móvil: barra inferior con
  Inicio · Cotizaciones · Seguimiento y un botón «Menú» para el resto.
- Tablas densas (filas 40 px) porque el trabajo real es comparar números.
- Formularios **en modal o en página propia**, nunca siempre abiertos. Sin «próximamente».
- Un solo modo (oscuro), igual que las apps hermanas.

---

## 8. Autenticación y permisos

### Flujo de entrada

1. `/acceso` → «Entrar con Google» → `signInWithOAuth` (proveedor Google configurado en Supabase con
   el mismo Client ID de Google que usan las otras apps o uno nuevo: lo decide Dayana en `DEPLOY.md`).
2. Google → `/auth/callback?code=…&volver=/cotizaciones` → `exchangeCodeForSession` → RPC
   `activar_perfil()`.
   - Si el correo está en `invitaciones` y no tiene perfil: se crea el perfil con el rol invitado.
   - Si ya tiene perfil activo: entra.
   - Si no está invitado o está inactivo: `signOut()` y `/acceso?error=no-autorizado`.
3. `proxy.ts` refresca la cookie en cada petición y, en toda ruta no pública, exige `es_del_equipo()`.

### Registro

Cerrado. No hay formulario de registro. Gabriel (aprobador) invita desde `/ajustes/equipo`
escribiendo correo y rol. Las dos primeras invitaciones (Gabriel aprobador, Dayana aprobadora) se
insertan a mano en el SQL Editor siguiendo `docs/DEPLOY.md`.

### Rutas protegidas

Deny-by-default. `esRutaPublica()` solo acepta `/acceso`, `/auth/callback`, `/manifest.webmanifest`
y los estáticos del matcher. Todo lo demás, incluidos los route handlers, exige sesión. Los route
handlers además revalidan la sesión por su cuenta.

### Roles

| Rol | Puede | No puede |
|---|---|---|
| **consultor** | crear y editar clientes y contactos; crear cotizaciones; editar revisiones en borrador/devuelta; enviar a revisión; crear revisión nueva; ver precio de venta, partidas, entregables, hitos; ver antecedentes; registrar envíos, contactos, aceptación y rechazo; descargar el PDF aprobado; ver tarifa/hora de perfiles | ver `costos_partida`, `costo_hora`, margen, políticas; aprobar o devolver; fijar total; editar tarifarios; invitar; editar antecedentes; entrar a `/ajustes` |
| **aprobador** | todo lo anterior + costos, margen, aprobar/devolver, fijar total con motivo, tarifarios, perfiles, políticas, equipo, antecedentes | desactivarse a sí mismo; editar una revisión aprobada (nadie puede) |

La autoridad es la **RLS** (`es_aprobador()` en las policies) y los RPC. La interfaz solo esconde
lo que la base ya niega. El tipo `PropuestaDatos` del PDF y el tipo `ResumenConsultor` de las
consultas no tienen campos de costo: el compilador impide filtrarlos a destiempo.

### Máquina de estados

```
cotización:  borrador ─enviarARevision→ en_revision ─aprobar→ aprobada ─registrarEnvio→ enviada
             ▲             │ devolver                 │ nuevaRevision        │
             └─────────────┘◄─────────────────────────┘                      ├─registrarAceptacion→ aceptada
             (nuevaRevision desde enviada/aceptada/rechazada/vencida vuelve a borrador con R+1)
                                                                              ├─registrarRechazo→ rechazada
                                                                              └─marcarVencida (hoy > fecha_oferta + vigencia)→ vencida
revisión:    borrador → en_revision → aprobada → reemplazada
                 ▲          │ devolver
                 └── devuelta
```
«Aceptada» en v1 se registra a mano con `referencia_cliente` obligatoria. Un job no es necesario para
«vencida»: `inicio.ts` y `seguimiento.ts` calculan vencimiento al leer y ofrecen el botón.

### Sesiones

Cookies de Supabase SSR (`sb-*`), refrescadas por `proxy.ts`. Sin JWT propios. `auth.uid()` es la
única identidad: ningún formulario manda `user_id`, `organizacion_id` ni `rol`.

### Datos sensibles

- Costos y margen: tabla aparte con policy exclusiva de aprobador; funciones `security definer`
  que devuelven subconjuntos sin costo para consultoría.
- Las claves `SUPABASE_SERVICE_ROLE_KEY` **no existen en el repo ni en Vercel**. La app no la usa
  para nada. El CI falla si aparece `SERVICE_ROLE` en el código.
- El bucket `propuestas` es privado; el PDF se sirve a través de `/api/pdf` con sesión, nunca por URL
  pública.
- Las propuestas contienen nombres de clientes y precios: la bitácora registra cada descarga.

---

## 9. Orden de construcción

Diez bloques. Cada uno termina con `npm run lint && npm run typecheck && npm run test && npm run build`
en verde, una captura en `docs/capturas/`, commit en rama, PR y **resumen a Dayana en lenguaje llano**.
No se empieza el siguiente sin su confirmación. Los bloques 2 y 3 son de seguridad y van antes de
cualquier pantalla de valor: no se dejan para el final.

### Bloque 0 — Lo que hace Dayana antes · **BLOQUEANTE**

Claude Code no puede hacer esto desde el entorno remoto. Queda escrito en `docs/DEPLOY.md`:

1. Crear el repo privado `designmodelingdg-droid/dma-smartquote` en GitHub (o pedirle a Claude que lo
   cree con `gh api user/repos` y lo adjunte a la sesión).
2. Crear el proyecto Supabase **nuevo** `dma-smartquote` (región `us-east-1`, plan Free). Copiar URL
   y `anon key`. **No** copiar la `service_role` a ningún sitio.
3. En Supabase → Authentication → Providers → Google: habilitar con Client ID y Secret de Google Cloud
   (consola → credenciales OAuth → URI de redirección `https://<ref>.supabase.co/auth/v1/callback`).
4. En Authentication → URL Configuration: Site URL `https://cotizador.dgdesignmodeling.com`;
   Redirect URLs: esa + `http://localhost:3000/auth/callback` + `https://*.vercel.app/auth/callback`.
5. Crear base de datos Upstash Redis (Free) y copiar URL REST y token.
6. Crear proyecto en Vercel conectado al repo; variables de §10; dominio `cotizador.dgdesignmodeling.com`
   → CNAME en el DNS de `dgdesignmodeling.com` apuntando a `cname.vercel-dns.com`.
7. Correos de Gabriel y Dayana para las dos invitaciones iniciales.

### Bloque 1 — Scaffolding + design system

- `npx create-next-app@latest dma-smartquote --ts --tailwind --eslint --app --src-dir --turbopack --import-alias "@/*"`;
  fijar Next `16.4.x` exacto, React `19.2.x`.
- Leer `node_modules/next/dist/docs/` (proxy, cabeceras, `searchParams` como Promise) antes de
  escribir código. Crear `AGENTS.md` con el aviso.
- `globals.css` con los tokens de §7; fuentes Oswald/Nunito/Geist Mono en `layout.tsx` con
  `next/font/google`; copiar logos; `scripts/icons.mjs`; `manifest.ts`.
- Vendorizar shadcn: button, input, textarea, select, dialog, sheet, table, badge, tabs, tooltip,
  dropdown-menu, label. Componentes `app/`: Sidebar, AppHeader, MobileNav, Dinero, EstadoBadge,
  VacioEstado.
- `lib/navegacion.ts`, `lib/rutas.ts`, `lib/respuesta.ts`, `lib/fechas.ts`, `lib/ratelimit.ts`.
- `next.config.ts` con cabeceras: CSP estricta (self + supabase + fonts), HSTS, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`.
- Vitest, Playwright, CI (`.github/workflows/ci.yml`: lint, typecheck, test, build, `test:db`, y un
  `grep` que falla si aparece `SERVICE_ROLE`).
- Pantalla `/acceso` maquetada (sin Supabase aún) y layout `(app)` con página Inicio vacía.
- **Entrega:** captura de acceso e inicio en 390 px y 1280 px.

### Bloque 2 — Base de datos + RLS · **seguridad**

- `supabase init`; migraciones 0001–0012 exactamente como §4.
- `scripts/test-db.sh`: levanta Postgres 16 en Docker (o usa `PG_URL` si existe), aplica
  `supabase/tests/00_stub_auth.sql`, las migraciones y `99_rls_tests.sql`.
- `99_rls_tests.sql` afirma, como mínimo:
  - un consultor de la org A no ve clientes ni cotizaciones de la org B;
  - un consultor **no obtiene ninguna fila** de `costos_partida` ni de `politicas`, y
    `perfiles_horas_para_cotizar()` no devuelve `costo_hora`;
  - `aprobar_revision` lanza `solo_aprobador` para un consultor;
  - tras `aprobar_revision`, un `update partidas` lanza `revision_cerrada` incluso como superusuario;
  - `enviar_a_revision` falla si `incompleta` o si los hitos no suman 100;
  - `nueva_revision` copia áreas, partidas, desglose, ajustes, hitos y conserva los vínculos
    partida→área; como consultor no copia costos; como aprobador sí;
  - `activar_perfil` lanza `no_invitado` para un correo sin invitación;
  - `anon` no puede leer ninguna tabla ni el bucket.
- `npx supabase db push` al proyecto nuevo **solo con el «sí» de Dayana** (regla 2 de §16);
  `supabase gen types` → `src/types/database.ts`.
- **Entrega:** salida del arnés en verde pegada en el PR.

### Bloque 3 — Acceso end-to-end · **seguridad**

- Clientes de Supabase (`client`, `server`, `proxy`), `proxy.ts` deny-by-default, `/auth/callback`
  con `activar_perfil`, `queries/sesion.ts`, acciones `auth.ts`, `BotonGoogle`.
- `(app)/layout.tsx` exige perfil activo; sin perfil muestra «Sin acceso» con botón de salir (no
  redirige a `/acceso`, para no entrar en bucle).
- Playwright: `/` sin sesión → `/acceso`; `/api/pdf/x` sin sesión → 401; `/ajustes` como consultor →
  404 (se simula con cookie de un usuario de prueba del stub o se marca como manual documentado).
- **Entrega:** Dayana y Gabriel entran con Google en el preview de Vercel.

### Bloque 4 — Motor de cálculo + los 7 casos · **Gabriel valida**

- `lib/motor/` completo. Reglas, en el orden en que se aplican:
  1. **Partidas.** `m2_tarifa`: `m2(área) × precio_m2(tarifa)`; si `precio_m2` es null → importe
     `null`, partida marcada `pendiente`, revisión `incompleta`. Si la tarifa tiene `minimo` y el
     importe es menor → se aplica el mínimo y se anota en `avisos`. `cantidad_pu`: `cantidad × pu`.
     `horas_tarifa`: `horas × tarifa_hora`. `precio_fijo` y `paquete`: `precio_fijo`; el desglose se
     valida (si su suma ≠ precio_fijo se anota aviso «desglose no coincide», pero no se suma).
     `revision_manual`: `null` → `incompleta`. Las partidas `incluida = false` se calculan pero van a
     `extrasNoIncluidos`, no al subtotal.
  2. **Subtotal** = suma de partidas incluidas con importe.
  3. **Ajustes**, en orden. Base `todo` = subtotal; base `partidas` = suma de las partidas elegidas.
     Porcentaje: `base × valor/100`; monto: `valor`. Recargo suma, descuento resta. Cada ajuste se
     calcula sobre su base original, **no sobre el acumulado** (dos descuentos del 10 % sobre
     `todo` restan 20 % del subtotal, no 19 %). Un ajuste con vigencia vencida (respecto a
     `fecha_oferta`) se ignora con aviso.
  4. **Neto** = subtotal + recargos − descuentos. Si `total_fijado` existe → neto = total_fijado y se
     guarda `ajusteCierre = total_fijado − (subtotal ± ajustes)` con su motivo. Nada se reaplica
     encima.
  5. **Conversión de moneda**: si `moneda_oferta ≠ moneda_calculo`, `netoOferta = neto × tipo_cambio`,
     redondeado al centavo; se conserva `netoCalculo`. Nunca se convierte por el país del cliente.
  6. **Impuesto**: `excluido` → `impuesto = base × tasa/100`, `totalConImpuesto = neto + impuesto`;
     `incluido` → `neto` ya lo contiene, se informa `impuestoContenido = neto − neto/(1+tasa/100)`;
     `pendiente` → sin cálculo, con nota «se desglosará al definir entidad y lugar de facturación».
  7. **Hitos**: `importe_i = round(neto × pct_i/100, 2)` para todos menos el último; el último =
     `neto − suma(anteriores)`. Si los porcentajes no suman 100 → aviso y `hitosValidos = false`.
  8. **Referencia por m²**: `neto / m2_techada` si hay área techada; solo informativo.
  9. **Margen** (solo si se pasan costos): `costoCompleto = suma(costos con periodicidad encargo) +
     suma(mensual × plazo_meses)`; si falta `plazo_meses` con costos mensuales → `margen = null`,
     motivo «falta plazo». `margen = (neto − costoCompleto) / neto`. Si no hay costos → `null`,
     motivo «sin costos cargados».
- Todo con `Decimal` (`decimal.js`, `ROUND_HALF_UP`, 2 decimales en dinero, 4 en tasas). La función
  pública es `calcular(entrada: EntradaMotor): ResultadoMotor` y es **síncrona y sin IO**.
- Fixtures en `casos/*.json` con `entrada` y `esperado`. Valores esperados:

| Caso | Entrada | Esperado |
|---|---|---|
| `cmc-tarifario` | 1.000 m² techada con cada tarifa; 4ª partida tanque | nave 3.000,00; residencial 5.000,00; edificación 6.000,00; tanque `null` + `incompleta = true` |
| `human-tech` | `cantidad_pu` 15.500 m² × 1,50 | 23.250,00; `referenciaM2 = 1,5000` |
| `campbell` | EST `cantidad_pu` 2 × 1.814,40; MEP `cantidad_pu` 2 × 600; recargo 30 % base partidas [EST] | subtotal 4.828,80; recargo 1.088,64; neto **5.917,44**; EST por proyecto 2.358,72 |
| `ya-esta` | `precio_fijo` 50.797,14; hitos 20/30/30/20 | hitos 10.159,43 / 15.239,14 / 15.239,14 / **10.159,43**; suma exacta 50.797,14 |
| `fast-track-b` | 6 `precio_fijo` (50.000, 12.000, 8.000, 12.000, 10.000, 8.000) con desglose del edificio (12k+12k+8k+6k+8k+4k) y exteriores (4k+2k+2k); áreas 20.000 techada + 9.500 exterior; impuesto `pendiente`; hitos 20/30/30/20 | neto **100.000,00**; `referenciaM2 = 5,0000`; hitos 20.000/30.000/30.000/20.000; sin impuesto; el desglose no altera el neto |
| `vedia` | `precio_fijo` 8.500 (ARQ+EST); hitos 40/30/30 | 3.400 / 2.550 / 2.550 |
| `boonker` | `cantidad_pu` 12 participantes × 300; impuesto excluido 15 % | neto 3.600,00; impuesto 540,00; total con impuesto 4.140,00 |
| `margen` | neto 1.300 con costo 1.000 | margen 23,08 %, **no** 30 % |
| `descuento-doble` | subtotal 1.000, dos descuentos 10 % base todo | neto 800,00 |
| `total-fijado` | subtotal 1.000, descuento 5 %, total fijado 900 con motivo | neto 900,00; `ajusteCierre = −50,00`; no se reaplica el 5 % |

- `docs/MOTOR.md`: las 9 reglas en lenguaje llano con los ejemplos numéricos. **Gabriel lo lee y
  confirma caso por caso.** Si discrepa, se corrige el fixture, no el PDF.
- **Entrega:** `npm run test` con los 10 casos en verde y `MOTOR.md` para Gabriel.

### Bloque 5 — Clientes

- Páginas, componentes y acciones de clientes y contactos. Formularios en modal (Sheet en móvil).
- Buscador por nombre en `searchParams`.
- **Entrega:** captura de lista y ficha.

### Bloque 6 — Cotizador y revisiones · **primer valor real**

- `crearCotizacion` (R0 con tarifario publicado), editor completo de revisión con las 6 pestañas,
  `ResumenCalculo` en vivo con el motor en el navegador, `guardarRevision` con RPC
  `guardar_revision_json`, `enviarARevision`, `nuevaRevision`, vista de solo lectura para revisiones
  cerradas, historial de revisiones en el resumen.
- Página `/cotizaciones` con filtros.
- Cargar la Oferta B como cotización de prueba completa (áreas, 6 partidas con desglose, hitos,
  condiciones y exclusiones del PDF) para que el bloque 8 tenga con qué comparar.
- **Entrega:** Gabriel crea una cotización real en el preview.

### Bloque 7 — Aprobación, costos y antecedentes

- `/costos` (CostosEditor por partida y generales, perfiles con tarifa/costo hora), `PanelMargen`
  con «margen no calculable» cuando falte algo, `/aprobar` con comparables, `aprobar`/`devolver`,
  `fijarTotal` con motivo.
- `/antecedentes` con los 7 del seed; `archivarComoAntecedente` desde una cotización aceptada.
- `/ajustes/*`: empresa, tarifario (crear versión, editar tarifas, publicar), perfiles, políticas,
  equipo (invitar, rol, desactivar).
- Inicio: tarjetas con las métricas de §6 y «Pendientes de mí».
- **Entrega:** Gabriel aprueba la Oferta B de prueba desde el celular.

### Bloque 8 — PDF corporativo

- `components/pdf/Propuesta.tsx` con `@react-pdf/renderer`: cabecera, bloque título/dirigida
  a/resumen/total grande, tabla de partidas por grupo con fila de total, nota de referencia por m² y
  de impuestos, forma de pago, «Alcance y entregables» (resumen + entregables y exclusiones de cada
  partida agrupadas), «Composición de los honorarios» (desgloses), «Usos BIM incluidos» (partidas del
  grupo `usos_bim` con su entregable), «Cronograma» (plazo_texto), «Condiciones de ejecución»
  (condiciones), firmante. Pie con «Confidencial» y página.
- Fuentes registradas desde `public/fonts`. Formato de números es-EC.
- `/api/pdf/[revisionId]`, `lib/pdf/generar.ts`, bucket `propuestas`, tabla `documentos`, bitácora
  de descargas.
- Prueba: generar el PDF de la Oferta B cargada en el bloque 6 y compararlo lado a lado con el
  original (captura en el PR). Las cifras y el orden de secciones deben coincidir.
- Test unitario: `PropuestaDatos` se construye desde una revisión con costos y el JSON resultante no
  contiene las claves `costo`, `margen` ni `costoHora` (búsqueda recursiva).
- **Entrega:** PDF de la Oferta B generado por la app, para Gabriel.

### Bloque 9 — Seguimiento, pulido y despliegue

- `/seguimiento`, acciones de envío/contacto/aceptación/rechazo/vencida, `proximo_seguimiento` en la
  lista y en Inicio, botones por estado en el resumen de la cotización.
- Estados vacíos, cargas (`loading.tsx`), errores (`error.tsx`), `not-found`. Revisión de contraste
  (texto `#9fb3c2` sobre `#0d2537` ≥ 4,5:1; blanco sobre `#d78631` queda para texto grande/botones ≥
  3:1, como en la web de la academia).
- `scripts/capturas.mjs` sobre las 8 pantallas principales en 390 y 1280 px; sin desborde horizontal.
- `README.md` y `docs/DEPLOY.md` finales; variables en Vercel; dominio; prueba de humo en producción
  con las cuentas reales (lista en `DEPLOY.md`: entrar, crear cliente, cotizar, aprobar, PDF, registrar
  envío, aceptar).
- Checklist de seguridad final: RLS forzada en todas las tablas (consulta a `pg_tables`), `anon` sin
  privilegios, `SERVICE_ROLE` ausente, bucket privado, cabeceras presentes (`curl -I`), rate limit
  respondiendo 429.
- **Entrega:** `cotizador.dgdesignmodeling.com` en producción y el resumen final para Gabriel.

### v2 (fuera de este blueprint, en orden de valor)

1. Lectura de pliegos/TDR/planos con IA (OpenRouter) que **propone** partidas y entregables en
   borrador; nunca escribe precios.
2. Cronograma Gantt desde `plazo_texto` estructurado.
3. Envío por correo desde la app y aceptación en línea con firma.
4. Multi-organización real: alta de organizaciones, facturación, dominio por cliente.
5. Integración con el CRM (GoHighLevel) para crear la oportunidad al enviar.

---

## 10. Entorno

### Prerrequisitos

- Node.js 22 LTS, npm 10.
- Supabase CLI ≥ 2 (`npx supabase`).
- Docker (solo para `npm run test:db`); si no hay Docker, `PG_URL` a un Postgres 16 vacío.
- Chromium de Playwright (ya instalado en el entorno remoto de Claude).

### Variables

| Variable | Descripción | De dónde sale |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto nuevo (pública) | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave anónima, limitada por RLS (pública) | idem |
| `NEXT_PUBLIC_SITE_URL` | `https://cotizador.dgdesignmodeling.com` (en local `http://localhost:3000`) | — |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limit (⚠️ solo servidor; sin ellas usa memoria) | Upstash → pestaña REST |
| `APP_TIMEZONE` | `America/Guayaquil` | — |
| `PG_URL` | Solo para `test:db` en CI/local | — |

**No existen** `SUPABASE_SERVICE_ROLE_KEY`, ni claves de IA, ni de correo. Si una aparece en un PR, el
CI falla.

### Comandos iniciales

```bash
npx create-next-app@latest dma-smartquote --ts --tailwind --eslint --app --src-dir --turbopack --import-alias "@/*"
cd dma-smartquote
npm i next@16.4 react@19.2 react-dom@19.2 @supabase/ssr @supabase/supabase-js @upstash/ratelimit @upstash/redis \
      zod decimal.js date-fns date-fns-tz lucide-react @react-pdf/renderer server-only class-variance-authority clsx tailwind-merge
npm i -D vitest @playwright/test @types/node @types/react @types/react-dom supabase
cp .env.example .env.local   # y rellenar
npx supabase init
npx supabase link --project-ref <ref>
npx supabase db push                                   # solo con el «sí» de Dayana
npx supabase gen types typescript --linked > src/types/database.ts
npm run dev
```

---

## 11. Dependencias

### Núcleo

| Paquete | Para qué |
|---|---|
| `next@16.4`, `react@19.2`, `react-dom@19.2` | framework |
| `@supabase/ssr`, `@supabase/supabase-js` | clientes con cookies, tipos |
| `zod@4` | validación en servidor y cliente |
| `decimal.js` | dinero exacto en el motor |
| `@react-pdf/renderer@4` | PDF en el servidor |
| `@upstash/ratelimit`, `@upstash/redis` | rate limit |
| `date-fns`, `date-fns-tz` | fechas en Guayaquil |
| `lucide-react` | iconos |
| `class-variance-authority`, `clsx`, `tailwind-merge` | shadcn |
| `server-only` | marca módulos que no pueden llegar al cliente (supabase/server, pdf, costos) |

### Desarrollo

| Paquete | Para qué |
|---|---|
| `typescript@5`, `eslint@9`, `eslint-config-next` | |
| `tailwindcss@4`, `@tailwindcss/postcss` | |
| `vitest@5` | motor, utilidades, PDF sin costos |
| `@playwright/test` | acceso, redirecciones, 401/404 |
| `supabase` (CLI) | migraciones y tipos |

---

## 12. Despliegue

### Hosting

Vercel, proyecto `dma-smartquote`, framework Next.js, Node 22. Región `iad1` (cerca de Supabase
`us-east-1`). Plan Hobby al arrancar.

### CI/CD

- PR → GitHub Actions (`ci.yml`): `npm ci`, lint, typecheck, test, build, `test:db` con servicio
  Postgres 16, y `! grep -r SERVICE_ROLE src supabase`.
- PR → Vercel Preview automático. Las variables de preview apuntan al **mismo** Supabase (no hay
  datos reales hasta el bloque 9; después, los previews se prueban con una cotización marcada
  «PRUEBA» que se borra).
- Merge a `main` → producción. Nunca push directo a `main`.

### Dominio

`cotizador.dgdesignmodeling.com` → CNAME `cname.vercel-dns.com`. Vercel emite el certificado. El
dominio raíz y `www` siguen apuntando a la web de la academia; no se toca ningún otro registro.

### Entornos

| | Supabase | URL | Datos |
|---|---|---|---|
| Local | proyecto nuevo (o `supabase start` local) | localhost:3000 | seed |
| Preview | proyecto nuevo | `*.vercel.app` | reales con cuidado |
| Producción | proyecto nuevo | `cotizador.dgdesignmodeling.com` | reales |

Cuando se venda a la primera empresa externa: Supabase Pro, backups diarios (PITR) y un entorno de
staging con su propio proyecto Supabase. No antes.

---

## 13. Pruebas

### Unidad (Vitest, `src/**/*.test.ts`, junto al código)

- `lib/motor/calcular.test.ts`: los 10 fixtures de §9-B4, más propiedades: la suma de hitos siempre
  es igual al neto para cualquier reparto de porcentajes que sume 100 (100 casos aleatorios); un
  ajuste `base = partidas` nunca cambia una partida fuera de su base; `incompleta` es true si y solo si
  hay una partida incluida con importe null.
- `lib/motor/dinero.test.ts`: redondeo `ROUND_HALF_UP`, formato es-EC.
- `lib/codigos.test.ts`, `lib/estados.test.ts` (transiciones permitidas y prohibidas),
  `lib/fechas.test.ts` (vencimiento en Guayaquil).
- `lib/pdf/datos.test.ts`: `PropuestaDatos` no contiene claves de costo.
- `lib/validations/*.test.ts`: rechaza `number` en dinero, exige motivo en ajustes, exige
  `referencia_cliente` en aceptación.

### Integración / seguridad — el arnés SQL

`npm run test:db` (bloque 2). Corre en CI contra Postgres 16 real. Si una aserción falla, el PR no se
mezcla.

### E2E (Playwright)

- Sin sesión: `/` → `/acceso`; `/cotizaciones` → `/acceso?volver=/cotizaciones`; `/api/pdf/x` → 401.
- Con sesión simulada (cookie del stub): consultor en `/ajustes` → 404; aprobador ve el menú completo.
- Flujo crítico manual documentado en `docs/DEPLOY.md` (porque exige Google real): entrar → crear
  cliente → cotizar la Oferta B → enviar a revisión → aprobar → PDF → registrar envío → aceptar.

---

## 14. Skills durante la construcción

| Skill | Cuándo | Para qué |
|---|---|---|
| `/app-dma` | Antes del bloque 1 y al cerrar cada bloque | Es la metodología de construcción por bloques de las apps DMA: verificación, commit, resumen, espera |
| `/frontend-design` | Bloques 1, 6, 7 | Layout, editor de revisión y panel de aprobación con el sistema visual de §7 sin caer en plantilla |
| `/shadcn-ui` | Bloque 1 | Elegir y vendorizar los componentes |
| `/pdf` | Bloque 8 | Reproducir la Oferta B con `@react-pdf/renderer` (fuentes, tablas, paginación) |
| `/playwright-cli` | Bloques 3 y 9 | Capturas y pruebas de acceso |
| `/security-review` | Al cerrar los bloques 2, 3, 8 y 9 | Revisión de RLS, cabeceras, route handlers y Storage |
| `/humanizer` | Bloque 8 y textos de la interfaz | Que los textos del PDF y de la app suenen a Design Modeling, no a plantilla |
| `/code-review` | Antes de cada PR | Bugs y cumplimiento de `CLAUDE.md` |

Durante la construcción **no** se usa ninguna skill de IA generativa sobre precios ni alcances: el
motor es determinista y los textos de la propuesta los escribe el consultor.

---

## 15. CLAUDE.md del proyecto

```markdown
# DMA SmartQuote

Cotizador de la consultoría de Design Modeling DG: clientes, cotizaciones por partidas con
revisiones inmutables, aprobación de Gabriel, PDF corporativo y seguimiento comercial. Primero
herramienta interna; preparada para venderse (cada tabla lleva `organizacion_id`). Un solo
proyecto Supabase, propio, separado de la academia. El plano completo está en `BLUEPRINT.md`;
este archivo es el resumen operativo. Se construye por bloques (BLUEPRINT §9) y no se pasa al
siguiente sin confirmación de Dayana.

## Antes de escribir código
Next.js 16 cambia APIs respecto a versiones anteriores (`proxy.ts` en vez de `middleware.ts`,
`params`/`searchParams` son Promise). Lee `node_modules/next/dist/docs/` y respeta los avisos.

## Comandos
- `npm run dev` · `npm run lint` · `npm run typecheck` · `npm run test` · `npm run build`
- `npm run test:db` — arnés de RLS contra Postgres 16 real (también en CI)
- `npm run test:e2e` — Playwright (acceso, redirecciones, 401/404)
- `node scripts/capturas.mjs <url> <carpeta> <prefijo>` — capturas 390/1280 px; falla con desborde
- `npx supabase db push` — migraciones (solo con el «sí» de Dayana)
- `npx supabase gen types typescript --linked > src/types/database.ts`

## Stack
Next.js 16.4 (App Router) + TypeScript strict + Tailwind 4 + shadcn/ui vendorizado + Supabase
(Postgres, Auth Google, RLS, Storage) + decimal.js + @react-pdf/renderer + Upstash + Vercel.

## Arquitectura
### Directorios
- `src/app/(app)/` — todo lo protegido. `acceso/`, `auth/callback/` son lo único público.
- `src/actions/` — TODA mutación: sesión → rate limit → Zod → RLS → `revalidatePath`.
- `src/lib/motor/` — el motor de cálculo. **Puro**: sin React, Next ni Supabase. `calcular(entrada)`.
- `src/lib/queries/` — lecturas del servidor, una por módulo. `costos.ts` es `server-only` y solo aprobador.
- `src/lib/pdf/` + `src/components/pdf/` — el PDF; recibe `PropuestaDatos`, un tipo sin costos.
- `supabase/migrations/` — SQL numerado; `supabase/tests/` — arnés de RLS.

### Flujo de datos
Lecturas: Server Component → cliente de servidor de Supabase → RLS. Escrituras: formulario →
server action → Zod → motor → RPC `guardar_revision_json` → `revalidatePath`. Las transiciones
de estado (enviar, aprobar, devolver, nueva revisión) son RPC de Postgres; la app nunca hace
`update … set estado`. El PDF se renderiza desde el `resultado` congelado en la revisión aprobada.

### Patrones clave
- `calcular()` corre en el navegador para el resumen en vivo y en el servidor al guardar. Vale el del servidor.
- Dinero: `numeric(14,2)` en la base, `Decimal` en el motor, `string` decimal en Zod. Nunca `number`.
- Identidad: `auth.uid()`; `organizacion_id` sale de `organizacion_actual()`. Ningún formulario los manda.
- Una revisión aprobada es inmutable (trigger). Cambiar algo = `nueva_revision()`.
- Toda acción responde `{ ok: true, data? } | { ok: false, error }` con el error en español.
- Formato de dinero solo con `<Dinero />` (es-EC: `USD 100.000,00`).

## Design system
Mismo de `dg-contenido-ia` y Grabaciones DMA. Fondo `#081420` · superficie `#0d2537` · navy
`#004a70` · acento `#d78631` (hover `#e0903a`) · texto `#ededed` / `#9fb3c2` · borde `#1b3a52` ·
éxito `#3fb950` · aviso `#f5a524` · error `#e5484d`. Oswald títulos, Nunito cuerpo, Geist Mono
cifras (tabulares). Radios: tarjetas 12 px, botones 10 px. Logos: `public/dm-logo-blanco.png`,
`public/dm-icono-color.png` (copiados de dg-contenido-ia). Formularios en modal; sin «próximamente».
El PDF reproduce la Oferta B sobre blanco (BLUEPRINT §7).

## Variables de entorno
| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase (públicas, RLS) |
| `NEXT_PUBLIC_SITE_URL` | URL base |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | ⚠️ solo servidor; sin ellas, memoria |
| `APP_TIMEZONE` | `America/Guayaquil` |
No existe `SUPABASE_SERVICE_ROLE_KEY` en el repo ni en Vercel. El CI falla si aparece.

## Reglas no negociables
1. Ningún precio lo decide código que no sea `lib/motor/`, y el motor no tiene IO. Una tarifa
   inexistente da `null` e `incompleta = true`; nunca cero.
2. Una revisión aprobada no se edita. Cambiar tarifario, área, alcance, moneda, impuesto o
   descuento crea otra revisión que vuelve a aprobación.
3. Costos y margen solo para el aprobador: tabla aparte con RLS, tipos sin esos campos en
   consultas, exportaciones y PDF. No es un filtro en la vista.
4. Los hitos suman el neto al centavo; el último absorbe el redondeo. No se aprueba si no suman 100 %.
5. Ajustes sobre su propia base; un total fijado a mano no se reajusta. Sin descuentos ni
   recargos aplicados dos veces.
6. No se inventan valores: mínimos, tarifa/costo por hora, margen objetivo e IVA nacen vacíos.
   Faltan costos → «margen no calculable».
7. RLS forzada en el 100 % de las tablas; `anon` sin privilegios; bucket privado; `service_role` jamás.
8. Zod en el servidor para toda entrada; rate limit en toda acción; identidad de `auth.uid()`.
9. TypeScript strict, sin `any` ni `as` para callar errores; componentes de ≤ 300 líneas; lógica fuera de la vista.
10. Interfaz en español latino neutro, sin tecnicismos; móvil utilizable, escritorio primero para el editor.
11. Nunca push directo a `main`: rama + PR; Dayana revisa y mezcla. Migraciones solo con su «sí».
12. Al terminar cada bloque: lint, typecheck, test, build en verde, captura, resumen llano, **esperar**.
```

---

## 16. Reglas no negociables

1. **El motor es la única fuente de precios y es puro.** `src/lib/motor/` no importa React, Next ni
   Supabase; `calcular()` es síncrona y determinista. Ninguna otra parte del código suma dinero.
2. **Tarifa inexistente ≠ cero.** Tanques, torres, muros, estudios especiales y cualquier partida sin
   base de precio quedan en `null`, marcan la revisión como `incompleta` y bloquean el envío a
   revisión. No hay excepción «provisional».
3. **Una revisión aprobada es inmutable, también para `service_role`.** Lo garantiza el trigger, no
   la aplicación. Cambiar metraje, alcance, moneda, impuesto, descuento o tarifario crea R+1.
4. **Costos y margen invisibles para consultoría en todas las capas:** RLS en `costos_partida` y
   `politicas`, función `perfiles_horas_para_cotizar()` sin `costo_hora`, tipos `ResumenConsultor` y
   `PropuestaDatos` sin esos campos, test que lo comprueba en el PDF.
5. **Dinero exacto.** `numeric` en Postgres, `Decimal` en el motor, `string` en Zod. `number` para
   dinero no compila (tipo `Dinero = string & { __brand }`).
6. **Hitos al centavo.** Suma de porcentajes = 100,00 para aprobar; el último hito absorbe el residuo;
   los pagos se amarran a entregables, no a fechas.
7. **Ajustes sobre su base y una sola vez.** `base = partidas` no toca partidas fuera de ella; un
   `total_fijado` reemplaza el neto y no recibe ajustes encima; el desglose de un paquete no se suma.
8. **Nada inventado.** Mínimos, tarifa/hora, costo/hora, margen objetivo, IVA por entidad y
   multiplicadores por LOD/disciplina/país/urgencia **no existen** hasta que Gabriel los escriba en
   `/ajustes`. Sin dato → «no calculable», nunca un supuesto.
9. **La moneda no se adivina.** `moneda_oferta` la elige quien cotiza; convertir exige tipo de cambio,
   fuente y fecha. El país del cliente es informativo.
10. **El PDF sale solo de una revisión aprobada**, desde su `resultado` congelado, y se guarda con
    hash. No hay «PDF borrador».
11. **Seguridad desde el bloque 2.** RLS forzada en el 100 % de las tablas, `anon` sin privilegios,
    bucket privado, cabeceras estrictas, rate limit con 429, identidad solo de `auth.uid()`, sin
    triggers en `auth.users`, sin `service_role` en ningún sitio.
12. **Supabase propio, nunca el de la academia.** Ni una migración de este repo se aplica al proyecto
    compartido. Migraciones solo aditivas, en el PR, con el «sí» de Dayana.
13. **TypeScript strict**, sin `any` ni `as` para silenciar; un componente por archivo, ≤ 300 líneas;
    la lógica financiera fuera de los componentes.
14. **Interfaz en español**, textos para el equipo de consultoría de DMA, sin tecnicismos; mismo
    sistema visual y logos que las apps hermanas.
15. **Por bloques, con verificación.** Al cerrar cada bloque: lint, typecheck, test, build en verde,
    captura, commit en rama, PR, resumen llano y **esperar confirmación**. Si una decisión de
    seguridad o de precio no está en este documento, se pregunta; no se inventa.
