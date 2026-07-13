import { Hero } from "./Hero";
import { CategoryRow } from "./CategoryRow";
import { PromoPackSection } from "./PromoPackSection";
import { ProbadorBlock } from "./ProbadorBlock";
import { ValueProps } from "./ValueProps";
import { ModelsSection } from "./ModelsSection";
import { StorySection } from "./StorySection";
import { MaterialsSection } from "./MaterialsSection";
import { TestimonialsSection } from "./TestimonialsSection";
import { FAQSection } from "./FAQSection";
import { InstagramStrip } from "./InstagramStrip";
import { SizeGuideTable } from "@/components/shared/SizeGuideTable";

// Categorías del hero en orden de prioridad comercial: arneses y correas
// primero (lo único a la venta en el drop actual). Una categoría solo aparece
// si algún modelo la tiene sin "próximamente" — reversible desde Supabase.
const HERO_CATS = [
  { key: "arnes", label: "Arneses", urlCat: "arneses" },
  { key: "correa", label: "Correas", urlCat: "correas" },
  { key: "conjunto", label: "Conjuntos", urlCat: "conjuntos" },
  { key: "portabolsas", label: "Portabolsas", urlCat: "portabolsas" },
];

// Composer del home. Variante "boutique" del legacy (única que se migra).
// Recibe `models` desde el Server Component padre (app/page.jsx) que los
// consulta en Supabase. heroStyle: "single" | "mosaic".
export function HomePage({ models = [], heroModelId = "capri", heroStyle = "single" }) {
  const heroModel = models.find((m) => m.id === heroModelId) || models[0] || null;
  const onSale = HERO_CATS.filter((c) =>
    models.some((m) => m.comingSoon?.[c.key] === false)
  );
  // Si la BBDD no devuelve modelos, el hero mantiene al menos arneses/correas.
  const heroCats = onSale.length > 0 ? onSale : HERO_CATS.slice(0, 2);

  return (
    <>
      <Hero model={heroModel} models={models} heroStyle={heroStyle} categories={heroCats} />
      {/* CategoryRow eliminado — la nav de categorías del hero es el único acceso */}
      {/* Primer bloque comprable: los modelos con su arnés (lo que está a la venta) */}
      <ModelsSection models={models} />
      <SizeGuideTable variant="conjuntos" />
      <ProbadorBlock />
      <SizeGuideTable variant="probador" />
      <ValueProps />
      {/* Se auto-oculta mientras los conjuntos estén en "próximamente" */}
      <PromoPackSection models={models} />
      <StorySection />
      <MaterialsSection models={models} />
      <TestimonialsSection />
      <FAQSection />
      <InstagramStrip />
    </>
  );
}
