const SOURCE_URL = "https://github.com/sverg84/kitchenkin";
/** Attribution for the demo's Wikimedia Commons photos (CC BY / CC BY-SA). */
const PHOTO_CREDITS_URL = `${SOURCE_URL}/blob/main/docs/demo-photo-credits.md`;

const linkClassName =
  "font-medium underline underline-offset-2 hover:text-foreground";

/** Thin notice shown on the public demo deployment only. */
export function DemoBanner() {
  return (
    <div className="border-b bg-muted/60 text-muted-foreground">
      <p className="mx-auto max-w-7xl px-4 py-2 text-center text-xs sm:text-sm">
        Demo environment with sample recipes. Read-only: sign-in and editing
        are disabled.{" "}
        <a href={SOURCE_URL} className={linkClassName}>
          View source
        </a>
        {" · "}
        <a href={PHOTO_CREDITS_URL} className={linkClassName}>
          Photo credits
        </a>
      </p>
    </div>
  );
}
