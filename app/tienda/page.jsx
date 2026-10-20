import { ShopPage } from "@/components/pages/ShopPage";
import { getAllProducts } from "@/lib/queries/products";

// Stock en tiempo real: el listado NO se cachea (antes ISR revalidate=60). Así
// el badge "Agotado" refleja al instante la disponibilidad real, incluida la
// derivada de componentes en los conjuntos.
export const dynamic = "force-dynamic";

// [TOGGLE] Mientras solo se venden arneses y correas, los productos marcados
// coming_soon (conjuntos y portabolsas) se ocultan por completo de la tienda.
// Poner a false si se prefiere listarlos con su badge "Próximamente" (visibles,
// no comprables). Reversible también desde Supabase: al hacer restock
// (coming_soon=false) reaparecen sin tocar código.
const OCULTAR_PROXIMAMENTE = true;

// Mapeo de la categoría legible en URL (?cat=arneses) a la del esquema
// Supabase (products.category). Coincide con los CTAs del hero.
const CAT_URL_TO_DB = {
  conjuntos: "conjunto",
  arneses: "arnes",
  correas: "correa",
  portabolsas: "portabolsas",
};

export default async function Page({ searchParams }) {
  const catParam = typeof searchParams?.cat === "string" ? searchParams.cat : null;

  // Se consulta todo el catálogo y se filtra en memoria: así los filtros de la
  // tienda solo ofrecen categorías con productos realmente listados.
  let products = await getAllProducts();
  if (OCULTAR_PROXIMAMENTE) {
    products = products.filter((p) => !p.coming_soon);
  }
  const availableCategories = [...new Set(products.map((p) => p.category))];

  // Una categoría sin productos listados (p. ej. URL directa a ?cat=conjuntos
  // mientras está oculta) cae al listado completo en vez de a una página vacía.
  const dbCategory = catParam ? CAT_URL_TO_DB[catParam] ?? null : null;
  const activeCategory =
    dbCategory && availableCategories.includes(dbCategory) ? dbCategory : null;
  const shown = activeCategory
    ? products.filter((p) => p.category === activeCategory)
    : products;

  return (
    <ShopPage
      products={shown}
      initialCategory={activeCategory}
      availableCategories={availableCategories}
    />
  );
}
