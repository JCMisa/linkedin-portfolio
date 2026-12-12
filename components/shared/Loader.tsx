import { Logo } from "@/components/shared/Logo";
import { cn } from "@/lib/utils";

/**
 * `page`: the full-screen brand loader. `inline`: a compact version for the
 * bottom of a list while the next batch loads.
 */
const Loader = ({
  variant = "page",
  label = "Loading…",
  className,
}: {
  variant?: "page" | "inline";
  label?: string;
  className?: string;
}) => {
  if (variant === "inline") {
    return (
      <div
        role="status"
        className={cn("flex flex-col items-center gap-2 py-4", className)}
      >
        <span className="sr-only">{label}</span>
        <Logo className="size-7" />
        <span className="loader h-0.75 w-20 rounded-full bg-muted" />
      </div>
    );
  }

  return (
    <div
      role="status"
      className={cn(
        "mt-40 flex flex-col items-center justify-center gap-8",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <div className="flex items-center justify-center gap-1">
        <p aria-hidden className="text-6xl font-bold tracking-wider">
          JCM
        </p>
        <Logo className="size-16" />
      </div>

      <span className="loader h-0.75 w-[50%] rounded-full bg-muted lg:w-[10%]"></span>
    </div>
  );
};

export default Loader;
