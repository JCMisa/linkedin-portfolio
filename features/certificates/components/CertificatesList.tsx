"use client";

import { useId, useRef } from "react";
import { AwardIcon, SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListEnd } from "@/components/shared/ListEnd";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { useCertificatesList, type CertificatesPage } from "../hooks";
import { useCertificateFilters } from "../use-certificate-filters";
import CertificateCard from "./CertificateCard";
import { CertificateCardSkeleton } from "./CertificateCardSkeleton";

/**
 * Filterable certificate grid (1/2/3 columns). The unfiltered first batch
 * comes from the static page; later batches and filtered searches load from
 * /api/certificates.
 */
export default function CertificatesList({
  firstPage,
  availableYears,
}: {
  firstPage: CertificatesPage;
  availableYears: number[];
}) {
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const { search, setSearch, year, setYear, reset } = useCertificateFilters();
  const query = useDebounce(search, 300).trim();

  const {
    certificates,
    total,
    list,
    batches,
    isLoading,
    isUpdating,
    isError,
    refetch,
  } = useCertificatesList(firstPage, { q: query, year });

  const filtered = Boolean(query || year);

  return (
    <section
      id="certificates-list"
      aria-labelledby={headingId}
      className="flex w-full min-w-0 scroll-mt-20 flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-semibold">
          All certificates
        </h2>

        {certificates.length > 0 && (
          <div
            role="status"
            className="flex min-w-0 items-center gap-3 text-sm"
          >
            <p className="min-w-0 truncate text-muted-foreground">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {total.toLocaleString()}
              </span>{" "}
              {total === 1 ? "certificate" : "certificates"}
              {query && (
                <>
                  {" "}
                  for{" "}
                  <span className="font-semibold text-foreground">
                    “{query}”
                  </span>
                </>
              )}
              {year && (
                <>
                  {" "}
                  in{" "}
                  <span className="font-semibold text-foreground">{year}</span>
                </>
              )}
            </p>
            {filtered && (
              <button
                type="button"
                onClick={reset}
                className="shrink-0 cursor-pointer rounded-sm font-semibold text-primary hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 rounded-lg bg-card p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="relative flex h-10 min-w-0 flex-1 items-center rounded-full border border-input transition-colors focus-within:border-foreground hover:bg-accent focus-within:hover:bg-transparent">
          <SearchIcon
            aria-hidden
            className="pointer-events-none ml-3.5 size-4 shrink-0 text-muted-foreground"
          />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            placeholder="Search certificates or issuers"
            aria-label="Search certificates"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && search) {
                e.preventDefault();
                setSearch("");
              }
            }}
            className="h-full min-w-0 flex-1 cursor-text bg-transparent px-3 text-sm font-medium outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                inputRef.current?.focus();
              }}
              className="mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>

        {availableYears.length > 0 && (
          <div
            role="group"
            aria-label="Filter by year"
            data-drag-scroll
            className="no-scrollbar flex max-w-full shrink-0 items-center gap-1 self-start overflow-x-auto rounded-full border bg-background p-0.5 sm:self-auto"
          >
            <button
              type="button"
              aria-pressed={year === null}
              onClick={() => setYear(null)}
              className={cn(
                "shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                year === null
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              All years
            </button>
            {availableYears.map((y) => {
              const active = year === y;
              return (
                <button
                  key={y}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setYear(active ? null : y)}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {y}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {certificates.length === 0 ? (
        isLoading || isUpdating ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <CertificateCardSkeleton />
            <CertificateCardSkeleton />
            <CertificateCardSkeleton />
          </div>
        ) : isError ? (
          <EmptyState
            icon={AwardIcon}
            title="Couldn't load certificates"
            description="Check your connection and try again."
            action={
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try again
              </Button>
            }
            className="rounded-lg bg-card"
          />
        ) : filtered ? (
          <EmptyState
            icon={SearchXIcon}
            title="No matching certificates"
            description="Try another keyword, issuer name, or clear the year filter."
            action={
              <Button variant="outline" size="sm" onClick={reset}>
                Clear filters
              </Button>
            }
            className="rounded-lg bg-card"
          />
        ) : (
          <EmptyState
            icon={AwardIcon}
            title="No certificates yet"
            description="Certifications will appear here as they're earned."
            className="rounded-lg bg-card"
          />
        )
      ) : (
        <>
          <div
            aria-busy={isUpdating}
            className={cn(
              "grid grid-cols-1 gap-4 transition-opacity md:grid-cols-2 xl:grid-cols-3",
              isUpdating && "pointer-events-none opacity-60",
            )}
          >
            {certificates.map((cert, i) => (
              <CertificateCard key={cert.id} cert={cert} isFirst={i === 0} />
            ))}
          </div>
          <ListEnd
            query={list}
            itemCount={certificates.length}
            noun="certificates"
            showEnd={batches > 1}
            paused={isUpdating}
          />
        </>
      )}
    </section>
  );
}
