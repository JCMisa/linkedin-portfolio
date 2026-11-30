import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRightIcon, ShieldCheckIcon } from "lucide-react";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { assertOwner } from "../guard";
import { getAdminBadges } from "../queries";
import { AdminNav } from "./AdminNav";

const GRID = "grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]";
const ASIDE = "sticky top-[calc(53px+1.5rem)] hidden self-start lg:block";

/**
 * The admin chrome (sidebar + section pills). Renders only for the owner:
 * everyone else gets a 404 before any of it reaches the browser.
 */
export async function AdminFrame({ children }: { children: ReactNode }) {
  const owner = await assertOwner();
  const badges = await getAdminBadges();

  return (
    <div className={GRID}>
      <aside aria-label="Admin" className={ASIDE}>
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="flex items-center gap-3 border-b p-4">
            <PersonAvatar name={owner.name} src={owner.image} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{owner.name}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <ShieldCheckIcon
                  className="size-3.5 text-primary"
                  aria-hidden
                />
                Owner
              </p>
            </div>
          </div>
          <nav aria-label="Admin sections" className="p-2">
            <AdminNav variant="sidebar" badges={badges} />
          </nav>
          <div className="border-t p-2">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ArrowUpRightIcon className="size-4" aria-hidden />
              View site
            </Link>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <nav aria-label="Admin sections" className="lg:hidden">
          <AdminNav variant="pills" badges={badges} />
        </nav>
        {children}
      </div>
    </div>
  );
}

/** Same frame while the owner check runs (no labels: they'd leak to visitors). */
export function AdminFrameSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div className={GRID}>
      <div className={ASIDE}>
        <div className="rounded-lg border bg-card">
          <div className="flex items-center gap-3 border-b p-4">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-14" />
            </div>
          </div>
          <div className="space-y-2 p-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex gap-2 lg:hidden">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>
        {children ?? <OverviewSkeleton />}
      </div>
    </div>
  );
}

/** The Overview page while its numbers load. */
export function OverviewSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-52 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-80 w-full rounded-lg xl:col-span-2" />
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    </>
  );
}
