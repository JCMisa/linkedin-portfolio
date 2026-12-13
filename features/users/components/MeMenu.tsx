"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import {
  ChevronDownIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  PencilIcon,
  SettingsIcon,
  UserPenIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "../hooks";

const loadHeadlineDialog = () => import("./EditHeadlineDialog");
const preloadHeadlineDialog = () => void loadHeadlineDialog();
const EditHeadlineDialog = dynamic(() =>
  loadHeadlineDialog().then((m) => m.EditHeadlineDialog),
);

/**
 * LinkedIn's "Me ▾": one button (avatar and label) that opens the account
 * menu. Our own menu instead of Clerk's <UserButton>, which only opens from
 * its avatar. `nav` is the desktop navbar item, `icon` the phone one.
 */
export function MeMenu({
  variant = "icon",
  className,
}: {
  variant?: "nav" | "icon";
  className?: string;
}) {
  const { user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  // UI only: /admin checks the owner on the server
  const { user: me, isAdmin } = useCurrentUser();
  const [headlineMounted, setHeadlineMounted] = useState(false);
  const [headlineOpen, setHeadlineOpen] = useState(false);

  if (!user) return null;
  const name = user.fullName || user.username || "Your account";

  const avatar = (size: string) => (
    <Avatar className={size}>
      <AvatarImage src={user.imageUrl} alt="" />
      <AvatarFallback className="text-xs">
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <>
      {/* Not modal: "Manage account" opens Clerk's own dialog, and a modal menu
          would fight it for focus */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={variant === "nav" ? "Me: account menu" : "Account menu"}
          className={cn(
            "cursor-pointer",
            variant === "nav"
              ? "text-muted-foreground hover:text-foreground data-[state=open]:text-foreground"
              : "flex size-9 items-center justify-center rounded-full",
            className,
          )}
        >
          {avatar(variant === "nav" ? "size-6" : "size-7")}
          {variant === "nav" && (
            <span className="hidden items-center text-xs leading-none xl:flex">
              Me
              <ChevronDownIcon className="size-3.5" />
            </span>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex items-center gap-3 py-2">
            {avatar("size-12")}
            <div className="min-w-0 flex-1">
              <p translate="no" className="truncate text-base font-semibold">
                {name}
              </p>
              {me?.headline && (
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {me.headline}
                </p>
              )}
            </div>
          </DropdownMenuLabel>
          {/* "View profile" goes here (backlog task 13) */}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer py-2"
            onPointerEnter={preloadHeadlineDialog}
            onFocus={preloadHeadlineDialog}
            onSelect={() => {
              setHeadlineMounted(true);
              setHeadlineOpen(true);
            }}
          >
            <PencilIcon />
            Edit headline
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer py-2"
            onSelect={() => openUserProfile()}
          >
            <SettingsIcon />
            Manage account
          </DropdownMenuItem>
          {isAdmin && (
            <>
              <DropdownMenuItem asChild className="cursor-pointer py-2">
                <Link href="/admin/profile">
                  <UserPenIcon />
                  Edit profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="cursor-pointer py-2">
                <Link href="/admin">
                  <LayoutDashboardIcon />
                  Admin
                </Link>
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer py-2"
            onSelect={() => signOut({ redirectUrl: "/" })}
          >
            <LogOutIcon />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {headlineMounted && (
        <EditHeadlineDialog
          open={headlineOpen}
          onOpenChange={setHeadlineOpen}
          currentHeadline={me?.headline ?? ""}
        />
      )}
    </>
  );
}
