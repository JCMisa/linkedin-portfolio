"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ActivityIcon,
  BriefcaseBusinessIcon,
  GalleryVerticalEndIcon,
  HomeIcon,
  LaptopMinimalIcon,
  LayoutDashboardIcon,
  MenuIcon,
  PhoneIcon,
  ShieldCheckIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { HashLink } from "@/components/shared/HashLink";
import { Logo } from "@/components/shared/Logo";
import { useCurrentUser } from "@/features/users/hooks";
import { cn } from "@/lib/utils";
import ModeToggle from "./ModeToggle";
import SearchDialog from "./SearchDialog";
import { SignInLink } from "@/features/auth/components/SignInLink";
import { LanguageMenu } from "@/features/translation/components/LanguageMenu";

/** Signed-out visitors never download the account menu either. */
const MeMenu = dynamic(
  () => import("@/features/users/components/MeMenu").then((m) => m.MeMenu),
  // Holds the avatar's place so the navbar doesn't shift
  {
    ssr: false,
    loading: () => (
      <span aria-hidden className="w-9 md:w-14 xl:w-18 2xl:w-20" />
    ),
  },
);

/** Signed-out visitors never download the bell. */
const NotificationBell = dynamic(
  () => import("@/features/notifications/components/NotificationBell"),
  { ssr: false },
);

type NavLink = { title: string; icon: LucideIcon; path: string };

const menuItems: NavLink[] = [
  { title: "Home", icon: HomeIcon, path: "/" },
  { title: "Projects", icon: LaptopMinimalIcon, path: "/projects" },
  { title: "Experience", icon: BriefcaseBusinessIcon, path: "/experiences" },
  {
    title: "Certificates",
    icon: GalleryVerticalEndIcon,
    path: "/certificates",
  },
  { title: "Skills", icon: ActivityIcon, path: "/profile#skills" },
];

/** Right of the divider, like LinkedIn's "For Business" and "Premium". */
const secondaryItems: NavLink[] = [
  { title: "About me", icon: UserIcon, path: "/profile" },
  { title: "Contact me", icon: PhoneIcon, path: "/contact" },
];
/**
 * Footer links phones can't reach otherwise: the side panels with the footer
 * are desktop-only, so the ☰ menu carries them.
 */
const footerItems: NavLink[] = [
  { title: "Privacy", icon: ShieldCheckIcon, path: "/privacy" },
];
const adminItem: NavLink = {
  title: "Admin",
  icon: LayoutDashboardIcon,
  path: "/admin",
};

/**
 * LinkedIn nav item: 24px icon over a 12px label, underlined when active.
 * Below xl there's no room for labels, so (like LinkedIn) only icons show;
 * the label stays as the accessible name.
 */
const navItemClass =
  "relative flex h-13 w-14 shrink-0 flex-col items-center justify-center gap-1 transition-colors xl:w-18 2xl:w-20";
// Translated labels can be longer than the item: cut, never wrap
const navLabelClass =
  "sr-only text-xs leading-none xl:not-sr-only xl:max-w-full xl:truncate xl:py-px";

function DesktopNavLink({
  item,
  active = false,
}: {
  item: NavLink;
  active?: boolean;
}) {
  const Icon = item.icon;
  return (
    <HashLink
      href={item.path}
      aria-current={active ? "page" : undefined}
      className={cn(
        navItemClass,
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="size-6" aria-hidden />
      <span className={navLabelClass}>{item.title}</span>
      {active && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground" />
      )}
    </HashLink>
  );
}

function MobileNavLink({
  item,
  active = false,
}: {
  item: NavLink;
  active?: boolean;
}) {
  const Icon = item.icon;
  return (
    <SheetClose asChild>
      <HashLink
        href={item.path}
        delayMs={220}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-4 rounded-lg p-2 transition-colors",
          active
            ? "bg-accent text-accent-foreground"
            : "hover:bg-accent hover:text-accent-foreground",
        )}
      >
        <Icon className="size-5" aria-hidden />
        <span className="text-base">{item.title}</span>
      </HashLink>
    </SheetClose>
  );
}

type NavVariant = "desktop" | "mobile";

/** Main links; `pathname` is null in the prerendered shell (no active tab). */
function NavItems({
  variant,
  pathname,
}: {
  variant: NavVariant;
  pathname: string | null;
}) {
  const ItemLink = variant === "desktop" ? DesktopNavLink : MobileNavLink;
  return menuItems.map((item) => (
    <ItemLink key={item.path} item={item} active={pathname === item.path} />
  ));
}

// usePathname() is request data under Cache Components, so the active state
// streams in behind <Suspense> while the plain links stay in the static shell.
function ActiveNavItems({ variant }: { variant: NavVariant }) {
  return <NavItems variant={variant} pathname={usePathname()} />;
}

function MainNavItems({ variant }: { variant: NavVariant }) {
  return (
    <Suspense fallback={<NavItems variant={variant} pathname={null} />}>
      <ActiveNavItems variant={variant} />
    </Suspense>
  );
}

/** The ☰ menu (phones and tablets): every page, plus the footer links. */
function MenuSheet({ isAdmin }: { isAdmin: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu">
          <MenuIcon className="size-6" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-75 overflow-y-auto bg-card sm:w-100"
      >
        <SheetHeader className="space-y-4">
          <SheetTitle className="flex items-center gap-2 text-left text-lg font-bold">
            <Logo className="size-7" />
            Explore my portfolio
          </SheetTitle>
          <SheetDescription className="sr-only">
            Navigate through pages and view more about me.
          </SheetDescription>
          <nav aria-label="Mobile" className="space-y-2">
            <MainNavItems variant="mobile" />
          </nav>
          <Separator />
          <nav aria-label="More pages" className="space-y-2">
            {secondaryItems.map((item) => (
              <MobileNavLink key={item.path} item={item} />
            ))}
            {isAdmin && <MobileNavLink item={adminItem} />}
          </nav>
          <Separator />
          <nav aria-label="Site" className="space-y-2">
            <LanguageMenu variant="sheet" />
            {footerItems.map((item) => (
              <MobileNavLink key={item.path} item={item} />
            ))}
          </nav>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}

const Navbar = () => {
  const { user } = useUser();
  // UI only: /admin checks the owner on the server and 404s for everyone else
  const { isAdmin } = useCurrentUser();

  return (
    <header className="fixed top-0 z-50 h-13.25 w-full border-b bg-card px-4 md:px-6">
      {/* Desktop: three columns like LinkedIn, so the page links sit in the
          exact center whatever the side groups hold */}
      <div className="mx-auto flex h-full max-w-screen-2xl items-center gap-2 md:grid md:grid-cols-[1fr_auto_1fr]">
        {/* Left: logo + search (fills the row on phones) */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Link
            href="/"
            aria-label="JCM Portfolio home"
            className="shrink-0 rounded-sm"
          >
            <Logo />
          </Link>
          <SearchDialog className="w-full md:w-48 lg:w-60 xl:w-70" />
        </div>

        {/* Center: page links */}
        <nav aria-label="Main" className="hidden h-full items-center md:flex">
          <MainNavItems variant="desktop" />
        </nav>

        {/* Right: theme, account | about, contact (admin) */}
        <div className="hidden h-full items-center justify-end md:flex">
          <ModeToggle variant="nav" />
          {/* Tablets have no room: it's in the ☰ menu there */}
          <LanguageMenu
            variant="nav"
            className={cn(
              navItemClass,
              "hidden justify-center text-muted-foreground hover:text-foreground lg:flex",
            )}
          />
          {user && <NotificationBell variant="nav" />}
          {user ? (
            <MeMenu variant="nav" className={navItemClass} />
          ) : (
            <Button variant="outline" size="sm" className="mx-2" asChild>
              <SignInLink>Sign in</SignInLink>
            </Button>
          )}
          <div
            aria-hidden
            className="mx-1 hidden h-full w-px shrink-0 bg-border lg:block"
          />
          <nav aria-label="More" className="hidden items-center lg:flex">
            {secondaryItems.map((item) => (
              <DesktopNavLink key={item.path} item={item} />
            ))}
            {isAdmin && <DesktopNavLink item={adminItem} />}
          </nav>
          {/* Tablets: About, Contact and Privacy have no room up here */}
          <div className="ml-1 lg:hidden">
            <MenuSheet isAdmin={isAdmin} />
          </div>
        </div>

        {/* Phones: theme, account and the menu sheet */}
        <div className="flex shrink-0 items-center gap-1 md:hidden">
          <ModeToggle />
          {user && <NotificationBell variant="icon" />}
          {user ? (
            <MeMenu />
          ) : (
            <Button variant="outline" size="sm" asChild>
              <SignInLink>Sign in</SignInLink>
            </Button>
          )}
          <MenuSheet isAdmin={isAdmin} />
        </div>
      </div>
    </header>
  );
};

export default Navbar;
