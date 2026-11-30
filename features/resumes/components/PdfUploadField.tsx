"use client";

import { useState } from "react";
import { useDropzone } from "react-dropzone";
import {
  FileTextIcon,
  FileUpIcon,
  LoaderCircleIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadPdfFile } from "@/lib/upload-image";
import { cn } from "@/lib/utils";

/** "…/jcm/resumes/abc123.pdf" → "abc123.pdf" (for display only). */
const fileName = (url: string) =>
  decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? "resume.pdf");

/**
 * Resume PDF picker: upload (or drop) a PDF straight to Cloudinary; shows
 * the current file with View / Replace / Remove.
 */
export function PdfUploadField({
  value,
  onChange,
  onUploadingChange,
  invalid,
}: {
  value: string;
  onChange: (url: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  invalid?: boolean;
}) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    onUploadingChange?.(true);
    try {
      onChange(await uploadPdfFile(file));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't upload the PDF. Please try again.",
      );
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
    noClick: true,
    disabled: uploading,
    onDropAccepted: (files) => void upload(files[0]),
    onDropRejected: () => toast.error("Use a single PDF, up to 10 MB."),
  });

  return (
    <div
      {...getRootProps({
        className: cn(
          "flex items-center gap-3 rounded-lg border p-3 transition-colors",
          isDragActive && "bg-primary-soft ring-2 ring-primary",
          invalid && "border-destructive",
        ),
      })}
    >
      <input {...getInputProps()} />
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
        {uploading ? (
          <LoaderCircleIcon className="size-5 animate-spin" />
        ) : (
          <FileTextIcon className="size-5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        {value && !uploading ? (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="block truncate text-sm font-semibold hover:underline"
          >
            {fileName(value)}
          </a>
        ) : (
          <p className="text-sm font-semibold">
            {uploading
              ? "Uploading…"
              : isDragActive
                ? "Drop to upload"
                : "No PDF yet"}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          PDF, up to 10 MB. Or drag it here.
        </p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={open}
          disabled={uploading}
        >
          <FileUpIcon />
          {value ? "Replace" : "Upload PDF"}
        </Button>
        {value && !uploading && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => onChange("")}
            aria-label="Remove PDF"
          >
            <Trash2Icon />
          </Button>
        )}
      </div>
    </div>
  );
}
