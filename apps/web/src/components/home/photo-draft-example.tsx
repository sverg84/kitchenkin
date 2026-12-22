"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, Card, CardContent, cn } from "@sverg84/kkds-web";

import { GhostText } from "@/components/suspense-fallbacks/skeleton-line";

/** Long enough to see the draft arrive; nothing is sent or read here. */
const READING_MS = 1200;

const INGREDIENTS = [
  { amount: "6", name: "large eggs" },
  { amount: "800 g", name: "crushed tomatoes" },
  { amount: "1 cup", name: "red bell pepper, sliced" },
  { amount: "1 cup", name: "onion, sliced" },
  { amount: "1 tbsp", name: "garlic, minced" },
  { amount: "2 tsp", name: "smoked paprika" },
];

type Phase = "filled" | "reading" | "empty";

/** Announced only after someone uses the buttons, not on page load. */
const ANNOUNCEMENTS: Record<Phase, string> = {
  filled: "Example draft filled in",
  reading: "Reading your photo…",
  empty: "Example draft cleared",
};

/** The example's text, or a bar of the same size while there is no draft. */
function DraftText({
  phase,
  children,
}: Readonly<{ phase: Phase; children: string }>) {
  if (phase === "filled") return children;
  return (
    <GhostText className={phase === "empty" ? "animate-none" : undefined}>
      {children}
    </GhostText>
  );
}

function DraftField({
  label,
  empty,
  className,
  children,
}: Readonly<{
  label: string;
  empty: boolean;
  className?: string;
  children: ReactNode;
}>) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <dt className="font-medium">{label}</dt>
      <dd className="rounded-md border border-input px-2.5 py-1.5">
        {empty ? <span className="sr-only">Empty</span> : null}
        <span aria-hidden={empty}>{children}</span>
      </dd>
    </div>
  );
}

/**
 * Shows what "Fill in from photo" does on the recipe form, with a fixed
 * recipe. The draft is text rather than inputs, so nobody tabs through fields
 * that lead nowhere.
 */
export function PhotoDraftExample() {
  const [phase, setPhase] = useState<Phase>("filled");
  const [used, setUsed] = useState(false);
  const fillRef = useRef<HTMLButtonElement>(null);
  const empty = phase !== "filled";

  useEffect(() => {
    if (phase !== "reading") return;
    const timer = setTimeout(() => setPhase("filled"), READING_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <section aria-labelledby="photo-title" className="bg-muted">
      <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 py-14 md:py-20 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-6">
          <h2
            id="photo-title"
            className="text-3xl leading-tight font-bold text-balance md:text-4xl"
          >
            Add a photo and we&rsquo;ll draft the recipe
          </h2>
          <p className="text-lg text-pretty text-muted-foreground">
            Take a picture of the finished dish. KitchenKin fills in the title,
            ingredients, steps and times, and you fix whatever it got wrong
            before you share it.
          </p>
          <Image
            src="/demo/shakshuka.jpg"
            alt="Shakshuka in a brown clay pot beside a loaf of bread"
            width={1280}
            height={853}
            sizes="(min-width: 1280px) 592px, (min-width: 1024px) 50vw, 100vw"
            className="aspect-video w-full rounded-lg object-cover"
          />
          <div className="flex flex-wrap items-center gap-4">
            <Button
              ref={fillRef}
              variant="outline"
              size="lg"
              className="bg-background"
              loading={phase === "reading"}
              loadingText="Reading your photo…"
              onClick={() => {
                setUsed(true);
                setPhase("reading");
              }}
            >
              <Sparkles aria-hidden="true" />
              Fill in from photo
            </Button>
            {phase === "filled" ? (
              <Button
                variant="link"
                className="px-1"
                onClick={() => {
                  setUsed(true);
                  setPhase("empty");
                  // This button is about to go away; don't drop the focus.
                  fillRef.current?.focus();
                }}
              >
                Undo
              </Button>
            ) : null}
          </div>
          {/* Always mounted so changes are announced reliably. */}
          <p role="status" className="sr-only">
            {used ? ANNOUNCEMENTS[phase] : null}
          </p>
        </div>
        <Card role="group" aria-labelledby="draft-title">
          <CardContent className="flex flex-col gap-5">
            <h3 id="draft-title" className="text-lg font-semibold">
              Example draft
            </h3>
            <dl className="grid grid-cols-3 gap-x-3 gap-y-5">
              <DraftField
                label="Recipe title"
                empty={empty}
                className="col-span-3"
              >
                <DraftText phase={phase}>Shakshuka</DraftText>
              </DraftField>
              <DraftField
                label="Description"
                empty={empty}
                className="col-span-3"
              >
                <DraftText phase={phase}>
                  Eggs gently poached in a spiced tomato and pepper sauce,
                  cooked and served in the same skillet.
                </DraftText>
              </DraftField>
              <DraftField label="Prep (min)" empty={empty}>
                <DraftText phase={phase}>10</DraftText>
              </DraftField>
              <DraftField label="Cook (min)" empty={empty}>
                <DraftText phase={phase}>25</DraftText>
              </DraftField>
              <DraftField label="Servings" empty={empty}>
                <DraftText phase={phase}>3</DraftText>
              </DraftField>
            </dl>
            <div>
              <h4 className="font-medium">Ingredients</h4>
              {empty ? <p className="sr-only">Empty</p> : null}
              <ul aria-hidden={empty}>
                {INGREDIENTS.map(({ amount, name }) => (
                  <li
                    key={name}
                    className="flex gap-3 border-b border-foreground/15 py-2"
                  >
                    <span className="w-16 shrink-0 font-semibold">
                      <DraftText phase={phase}>{amount}</DraftText>
                    </span>
                    <span>
                      <DraftText phase={phase}>{name}</DraftText>
                    </span>
                  </li>
                ))}
              </ul>
              <p
                aria-hidden={empty}
                className={cn("mt-3 text-muted-foreground", empty && "invisible")}
              >
                Plus 3 more ingredients and 4 steps. Amounts, times and steps
                are estimates, so check them before you save.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
