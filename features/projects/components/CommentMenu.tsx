"use client";

import {
  EyeIcon,
  EyeOffIcon,
  LinkIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * A comment's ⋯ menu. CommentItem loads it with next/dynamic the first time
 * someone opens a menu (it shows a plain button until then), so it opens
 * right away when it mounts.
 */
export function CommentMenu({
  label,
  triggerClassName,
  canEdit,
  canHide,
  canDelete,
  hidden,
  onCopyLink,
  onEdit,
  onToggleHidden,
  onDelete,
}: {
  label: string;
  triggerClassName: string;
  canEdit: boolean;
  canHide: boolean;
  canDelete: boolean;
  hidden: boolean;
  onCopyLink: () => void;
  onEdit: () => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu modal={false} defaultOpen>
      <DropdownMenuTrigger aria-label={label} className={triggerClassName}>
        <MoreHorizontalIcon className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 bg-card">
        <DropdownMenuItem onSelect={onCopyLink}>
          <LinkIcon /> Copy link to comment
        </DropdownMenuItem>
        {canEdit && (
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon /> Edit
          </DropdownMenuItem>
        )}
        {canHide && (
          <DropdownMenuItem onSelect={onToggleHidden}>
            {hidden ? (
              <>
                <EyeIcon /> Unhide
              </>
            ) : (
              <>
                <EyeOffIcon /> Hide from others
              </>
            )}
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Trash2Icon /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
