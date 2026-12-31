import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/shared/utils/cn";
export function DetailButton({ href, context, className }: { href: string; context: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-11 md:h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-primary/15 bg-secondary px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        className,
      )}
    >
      Ver detalles
      <ArrowUpRight className="size-3" aria-hidden="true" />
      <span className="sr-only"> · {context}</span>
    </Link>
  );
}
