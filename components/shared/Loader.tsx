import { Logo } from "@/components/shared/Logo";

const Loader = () => {
  return (
    <div
      role="status"
      className="mt-40 flex flex-col items-center justify-center gap-8"
    >
      <span className="sr-only">Loading…</span>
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
