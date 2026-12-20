import {
  historicalInitialsText,
  safeImageSrc,
} from "~/lib/image-data-url";

type SafeImageProps = {
  src: string | null | undefined;
  alt: string;
  className?: string;
  maxChars: number;
  /** When true, show short historical initials text instead of a broken image. */
  allowHistoricalInitials?: boolean;
};

/** Render a persisted photo/signature only when the value is an allowed data URL. */
export function SafeImage({
  src,
  alt,
  className,
  maxChars,
  allowHistoricalInitials = false,
}: SafeImageProps) {
  const safeSrc = safeImageSrc(src, maxChars);
  if (safeSrc) {
    return <img src={safeSrc} alt={alt} className={className} />;
  }
  if (allowHistoricalInitials) {
    const initials = historicalInitialsText(src);
    if (initials) {
      return (
        <p className="text-sm font-medium tracking-wide text-foreground">
          {initials}
        </p>
      );
    }
  }
  return null;
}
