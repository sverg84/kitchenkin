import Image from "next/image";

import { ShareRecipeLink } from "./share-recipe-link";

export function ShareRecipe() {
  return (
    <section
      aria-labelledby="share-title"
      className="overflow-hidden bg-primary text-primary-foreground"
    >
      <div className="mx-auto grid max-w-7xl items-end gap-x-16 px-4 lg:grid-cols-2">
        <div className="flex flex-col items-start gap-5 py-14 md:py-20">
          <h2
            id="share-title"
            className="text-4xl leading-tight font-bold tracking-tight text-balance md:text-5xl"
          >
            What&rsquo;s the dish everyone asks you for?
          </h2>
          <p className="text-lg font-medium text-pretty">
            Put it where they can find it. Your recipes and your favorites stay
            together on your profile.
          </p>
          <ShareRecipeLink />
        </div>
        <Image
          src="/home/cookies.jpg"
          alt="A plate piled with chocolate chip cookies"
          width={900}
          height={900}
          sizes="(min-width: 512px) 480px, 100vw"
          className="-mb-28 aspect-square w-full max-w-[480px] justify-self-center rounded-full object-cover"
        />
      </div>
    </section>
  );
}
