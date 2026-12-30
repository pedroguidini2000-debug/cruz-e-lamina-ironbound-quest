import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import "@/game/art/malik-anims";

const Game = lazy(() => import("@/components/Game"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Entre a Cruz e a Espada — OGuida Produções" },
      { name: "description", content: "Hack and slash 2D em pixel art: lute como Malik contra os cruzados nas muralhas de Al-Qadir." },
      { property: "og:title", content: "Entre a Cruz e a Espada" },
      { property: "og:description", content: "Hack and slash 2D em pixel art ambientado nas cruzadas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const fallback = <div className="flex h-screen items-center justify-center bg-background font-pixel text-primary">Carregando...</div>;
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}><Game /></Suspense>
    </ClientOnly>
  );
}
