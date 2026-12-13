"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  AwardIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  PencilIcon,
  PlusIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import {
  CertificateFormDialog,
  DeleteCertificate,
} from "@/features/certificates/components/admin-dialogs";
import type { PublicResume } from "@/features/resumes/constants";
import { formatMonthYear } from "@/lib/time";
import { AdminSectionCard } from "./AdminSectionCard";

const ResumesEditorDialog = dynamic(
  () => import("@/features/resumes/components/ResumesEditorDialog"),
);

function CertificatesSection({
  certificates,
}: {
  certificates: CertificateType[];
}) {
  return (
    <AdminSectionCard
      title={`Certificates (${certificates.length})`}
      description="Certifications and completions displayed on the Certificates and Profile pages."
      action={
        <CertificateFormDialog
          trigger={
            <Button type="button" size="sm">
              <PlusIcon />
              Add certificate
            </Button>
          }
        />
      }
    >
      {certificates.length === 0 ? (
        <EmptyState
          size="compact"
          title="No certificates yet"
          description="Add a certificate to showcase your credentials."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {certificates.map((cert) => (
            <li
              key={cert.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {cert.image ? (
                  <Image
                    src={cert.image}
                    alt=""
                    width={40}
                    height={40}
                    className="size-10 shrink-0 rounded-md border object-cover"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                    <AwardIcon className="size-4" aria-hidden />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{cert.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {cert.acquiredDate
                      ? formatMonthYear(cert.acquiredDate)
                      : "Date not set"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <CertificateFormDialog
                  certificate={cert}
                  trigger={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${cert.title}`}
                    >
                      <PencilIcon className="size-3.5" aria-hidden />
                      Edit
                    </Button>
                  }
                />
                <DeleteCertificate certificate={cert} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminSectionCard>
  );
}

function ResumesSection({ resumes }: { resumes: PublicResume[] }) {
  const [resumesOpen, setResumesOpen] = useState(false);

  return (
    <AdminSectionCard
      title={`Resumes (${resumes.length})`}
      description="PDFs and external resume links available from your Profile and Contact pages."
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setResumesOpen(true)}
        >
          <PencilIcon />
          Manage resumes
        </Button>
      }
    >
      {resumes.length === 0 ? (
        <EmptyState
          size="compact"
          title="No resumes configured"
          description="Upload a PDF or paste an external link for visitors to view and download."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {resumes.map((resume) => (
            <li
              key={resume.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                  <FileTextIcon className="size-4" aria-hidden />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">
                      {resume.title}
                    </p>
                    {resume.isDefault && (
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {resume.source === "upload"
                      ? "Uploaded PDF"
                      : "External link"}
                    {` · /resume/${resume.slug}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/resume/${resume.slug}`}>
                    View
                    <ExternalLinkIcon className="size-3.5" aria-hidden />
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <a href={`/resume/${resume.slug}/download`}>
                    <DownloadIcon className="size-3.5" aria-hidden />
                    Download
                  </a>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ResumesEditorDialog
        open={resumesOpen}
        onOpenChange={setResumesOpen}
        resumes={resumes}
      />
    </AdminSectionCard>
  );
}

/** Tab content for /admin/profile?tab=credentials (Certificates & Resumes). */
export function CredentialsTab({
  certificates,
  resumes,
}: {
  certificates: CertificateType[];
  resumes: PublicResume[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <CertificatesSection certificates={certificates} />
      <ResumesSection resumes={resumes} />
    </div>
  );
}
