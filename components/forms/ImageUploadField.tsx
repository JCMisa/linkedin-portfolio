"use client";

import { useState } from "react";
import Image from "next/image";
import { useDropzone } from "react-dropzone";
import {
  ImageIcon,
  ImageUpIcon,
  LoaderCircleIcon,
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { UploadFolder } from "@/lib/upload-folders";
import { uploadImageFile } from "@/lib/upload-image";
import { cn } from "@/lib/utils";

const ACCEPT = {
  "image/jpeg": [],
  "image/png": [],
  "image/webp": [],
  "image/svg+xml": [],
};
const HINT = "JPG, PNG, WebP or SVG, up to 10 MB";

interface ImageUploadFieldProps {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  folder: UploadFolder;
  /** Reports upload progress so the parent can block submit meanwhile. */
  onUploadingChange?: (uploading: boolean) => void;
  allowClear?: boolean;
  /**
   * "avatar": small round photo with buttons beside it (people).
   * "media": wide preview with buttons over it (covers, projects, banners).
   */
  variant?: "avatar" | "media";
  /** Avatar variant size: "sm" inline row, or "lg" centered portrait preview. */
  avatarSize?: "sm" | "lg";
  /** Media variant only: preview height/aspect, e.g. "aspect-video". */
  previewClassName?: string;
}

/**
 * LinkedIn-style image picker. Click "Upload" or drop a file anywhere on the
 * field; it uploads straight to Cloudinary and stores the URL.
 */
export function ImageUploadField({
  value,
  onChange,
  folder,
  onUploadingChange,
  allowClear = false,
  variant = "media",
  avatarSize = "sm",
  previewClassName = "aspect-video",
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    onUploadingChange?.(true);
    try {
      onChange(await uploadImageFile(file, folder));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Image upload failed",
      );
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: ACCEPT,
    multiple: false,
    noClick: true, // the buttons open the picker; the whole field is a drop target
    disabled: uploading,
    onDropAccepted: (files) => void upload(files[0]),
    onDropRejected: () => toast.error(`Use a single image: ${HINT}.`),
  });

  const actions = (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={open}
        disabled={uploading}
      >
        {uploading ? (
          <LoaderCircleIcon className="animate-spin" />
        ) : (
          <ImageUpIcon />
        )}
        {uploading ? "Uploading…" : value ? "Change" : "Upload photo"}
      </Button>
      {allowClear && value && !uploading && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange(null)}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2Icon />
          Remove
        </Button>
      )}
    </>
  );

  const dropRing = isDragActive && "ring-2 ring-primary bg-primary-soft";

  if (variant === "avatar") {
    const isLarge = avatarSize === "lg";
    return (
      <div
        {...getRootProps({
          className: cn(
            "flex rounded-lg transition-colors",
            isLarge
              ? "flex-col items-center gap-4 border border-dashed border-border p-5 text-center"
              : "items-center gap-4 p-2",
            dropRing,
          ),
        })}
      >
        <input {...getInputProps()} />
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted",
            isLarge ? "size-40" : "size-16",
          )}
        >
          {value ? (
            <Image
              src={value}
              alt="Selected photo"
              fill
              sizes={isLarge ? "160px" : "64px"}
              className={cn("object-cover", uploading && "opacity-50")}
            />
          ) : (
            <UserRoundIcon
              className={cn(
                "text-muted-foreground",
                isLarge ? "size-14" : "size-7",
              )}
            />
          )}
        </div>
        <div
          className={cn(
            "flex min-w-0 flex-col gap-1.5",
            isLarge && "items-center",
          )}
        >
          <div
            className={cn(
              "flex flex-wrap items-center gap-1.5",
              isLarge && "justify-center",
            )}
          >
            {actions}
          </div>
          <p className="text-xs text-muted-foreground">
            {isDragActive ? "Drop to upload" : `${HINT}. Or drag it here.`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      {...getRootProps({
        className: cn(
          "relative w-full overflow-hidden rounded-lg border bg-muted/40 transition-colors",
          previewClassName,
          dropRing,
        ),
      })}
    >
      <input {...getInputProps()} />
      {value ? (
        <>
          <Image
            src={value}
            alt="Selected image"
            fill
            sizes="(min-width: 640px) 32rem, 100vw"
            className={cn("object-cover", uploading && "opacity-50")}
          />
          <div className="absolute right-2 bottom-2 flex gap-1 rounded-full bg-background/90 p-1 shadow-sm">
            {actions}
          </div>
        </>
      ) : (
        <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 p-4 text-center">
          <ImageIcon className="size-8 text-muted-foreground" />
          <p className="text-sm font-medium">
            {isDragActive ? "Drop to upload" : "Drag an image here"}
          </p>
          <div className="flex gap-1">{actions}</div>
          <p className="text-xs text-muted-foreground">{HINT}</p>
        </div>
      )}
    </div>
  );
}
