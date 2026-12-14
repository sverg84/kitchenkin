const SOURCE_URL = "https://github.com/sverg84/kitchenkin";

/** Thin notice shown on the public demo deployment only. */
export function DemoBanner() {
  return (
    <div className="border-b bg-muted/60 text-muted-foreground">
      <p className="mx-auto max-w-7xl px-4 py-2 text-center text-xs sm:text-sm">
        Demo environment with sample recipes. Read-only: sign-in and editing
        are disabled.{" "}
        <a
          href={SOURCE_URL}
          className="font-medium underline underline-offset-2 hover:text-foreground"
        >
          View source
        </a>
      </p>
    </div>
  );
}
