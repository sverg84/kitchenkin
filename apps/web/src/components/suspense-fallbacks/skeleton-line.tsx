import { Skeleton, cn } from "@sverg84/kkds-react/server";

interface SkeletonLineProps {
  /** Width of the bar, e.g. "w-40" or "w-3/4". */
  width: string;
  /** Height of the line box it stands in for; match the text's line height. */
  height?: string;
  /** Height of the bar inside the line box. */
  bar?: string;
  className?: string;
}

/**
 * A placeholder for one line of text: a line box as tall as the real text's
 * line height, with a shorter bar centred in it. Sizing by line box rather
 * than bar keeps skeletons the same height as the content that replaces them.
 */
export function SkeletonLine({
  width,
  height = "h-6",
  bar = "h-4",
  className,
}: Readonly<SkeletonLineProps>) {
  return (
    <div className={cn("flex items-center", height, className)}>
      <Skeleton className={cn(bar, width)} />
    </div>
  );
}
