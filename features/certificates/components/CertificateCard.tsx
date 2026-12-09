"use client";

import { memo, useState } from "react";
import Image from "next/image";
import { CalendarIcon, EyeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import { inferCertificateIssuer } from "../lib/dashboard";
import { CertificateFormDialog, DeleteCertificate } from "./admin-dialogs";

const ACQUIRED_FMT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatAcquiredDate(date: Date | string | null | undefined) {
  if (!date) return "Date not available";
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "Date not available"
    : ACQUIRED_FMT.format(parsed);
}

const CertificateCard = memo(
  ({ cert, isFirst = false }: { cert: CertificateType; isFirst?: boolean }) => {
    const [open, setOpen] = useState(false);
    const issuer = inferCertificateIssuer(cert.title, cert.description ?? null);
    const dateLabel = formatAcquiredDate(cert.acquiredDate);

    return (
      <>
        <article className="group/card flex h-full w-full flex-col overflow-hidden rounded-lg bg-card">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`View ${cert.title} certificate`}
            className="relative aspect-video w-full cursor-pointer overflow-hidden bg-muted focus-visible:outline-offset-[-2px]"
          >
            <Image
              src={cert.image || "/empty-img.webp"}
              alt={`${cert.title} certificate`}
              width={640}
              height={360}
              sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 400px"
              loading={isFirst ? "eager" : undefined}
              fetchPriority={isFirst ? "high" : undefined}
              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover/card:scale-[1.02]"
            />
          </button>

          <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span
                  translate={issuer === "Other" ? undefined : "no"}
                  className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary"
                >
                  {issuer === "Other" ? "Certificate" : issuer}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <CalendarIcon className="size-3.5 shrink-0" aria-hidden />
                  {dateLabel}
                </span>
              </div>

              <AdminOnly>
                <div className="flex shrink-0 items-center gap-2">
                  <CertificateFormDialog certificate={cert} />
                  <DeleteCertificate certificate={cert} />
                </div>
              </AdminOnly>
            </div>

            <div className="space-y-1">
              <h3
                title={cert.title}
                className="line-clamp-2 text-base font-semibold text-foreground"
              >
                {cert.title}
              </h3>
              <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                {cert.description || "No description provided."}
              </p>
            </div>

            <div className="mt-auto border-t pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(true)}
                className="w-full text-xs"
              >
                <EyeIcon className="size-3.5 shrink-0" aria-hidden />
                View certificate
              </Button>
            </div>
          </div>
        </article>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            showCloseButton={false}
            className="max-w-200 border-none bg-transparent p-0"
          >
            <DialogHeader className="sr-only">
              <DialogTitle>{cert.title}</DialogTitle>
              <DialogDescription>Full view of certificate</DialogDescription>
            </DialogHeader>
            <div className="relative flex items-center justify-center">
              <Image
                src={cert.image || "/empty-img.webp"}
                alt={cert.title}
                width={1200}
                height={900}
                className="h-auto w-full rounded-lg object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  },
);

CertificateCard.displayName = "CertificateCard";

export default CertificateCard;
