import {
  EyeIcon,
  MessageSquareMoreIcon,
  ThumbsUpIcon,
  UsersIcon,
} from "lucide-react";

/** Portfolio engagement summary card (cached counts streamed inside Suspense). */
const ProfileAnalytics = ({
  numberOfUsers,
  numberOfPostLikes,
  numberOfPostComments,
}: {
  numberOfUsers: number;
  numberOfPostLikes: number;
  numberOfPostComments: number;
}) => {
  const members = numberOfUsers || 0;
  const likes = numberOfPostLikes || 0;
  const comments = numberOfPostComments || 0;

  const metrics = [
    {
      icon: UsersIcon,
      title: `${members} ${members === 1 ? "member" : "members"}`,
      caption: "People who signed in to explore this portfolio.",
    },
    {
      icon: ThumbsUpIcon,
      title: `${likes} project ${likes === 1 ? "reaction" : "reactions"}`,
      caption: "Total reactions across published project posts.",
    },
    {
      icon: MessageSquareMoreIcon,
      title: `${comments} project ${comments === 1 ? "comment" : "comments"}`,
      caption: "Discussions started across project posts.",
    },
  ];

  return (
    <section
      aria-labelledby="engagements-heading"
      className="w-full rounded-lg bg-card p-4 sm:p-6"
    >
      <h2 id="engagements-heading" className="text-xl font-semibold">
        Engagements
      </h2>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        <EyeIcon className="size-4 shrink-0" aria-hidden />
        <span>Portfolio activity across members and project posts.</span>
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {metrics.map(({ icon: Icon, title, caption }) => (
          <div key={title + caption} className="flex items-start gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
              <Icon className="size-4" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{title}</p>
              <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                {caption}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ProfileAnalytics;
