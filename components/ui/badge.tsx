import { cn } from "@/lib/utils";

export function Badge({
  children,
  tone = "neutral",
  className
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "warn" | "bad";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "neutral" && "bg-paper text-muted",
        tone === "good" && "bg-sage/15 text-moss",
        tone === "warn" && "bg-gold/20 text-gold-ink",
        tone === "bad" && "bg-coral/15 text-coral",
        className
      )}
    >
      {children}
    </span>
  );
}
