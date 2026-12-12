/**
 * A feed post while it loads. No activity line: not every post has one.
 */
const ProjectCardSkeleton = () => {
  return (
    <div className="flex w-full flex-col gap-3 overflow-hidden rounded-lg bg-card px-3 py-2">
      {/* author */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <div className="size-12 flex-none animate-pulse rounded-full bg-accent" />
          <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
            <div className="h-3 w-32 animate-pulse rounded-md bg-accent" />
            <div className="h-2 w-48 max-w-full animate-pulse rounded-md bg-accent" />
            <div className="h-2 w-12 animate-pulse rounded-md bg-accent" />
          </div>
        </div>
        <div className="size-5 animate-pulse rounded-md bg-accent" />
      </div>

      {/* caption: title, description, hashtags */}
      <div className="space-y-2">
        <div className="h-3 w-1/2 animate-pulse rounded-md bg-accent" />
        <div className="h-2 w-full animate-pulse rounded-md bg-accent" />
        <div className="h-2 w-3/4 animate-pulse rounded-md bg-accent" />
        <div className="h-2 w-40 animate-pulse rounded-md bg-accent" />
      </div>

      {/* image and link preview, edge to edge */}
      <div className="-mx-3">
        <div className="h-75 animate-pulse bg-accent" />
        <div className="space-y-2 bg-muted px-3 py-3">
          <div className="h-2 w-24 animate-pulse rounded-md bg-accent" />
          <div className="h-3 w-40 animate-pulse rounded-md bg-accent" />
        </div>
      </div>

      {/* stats */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="size-4 animate-pulse rounded-full bg-accent" />
          <div className="h-2 w-8 animate-pulse rounded-md bg-accent" />
        </div>
        <div className="h-2 w-16 animate-pulse rounded-md bg-accent" />
      </div>

      <div className="h-px w-full animate-pulse bg-accent" />

      {/* actions: react, comment, share */}
      <div className="flex items-center justify-around pb-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="size-5 animate-pulse rounded-md bg-accent"
          />
        ))}
      </div>
    </div>
  );
};

export default ProjectCardSkeleton;
