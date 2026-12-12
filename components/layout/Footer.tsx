import { HashLink } from "@/components/shared/HashLink";
import { Logo } from "@/components/shared/Logo";
import { cacheLife } from "next/cache";

// Real destinations only (the old LinkedIn-style labels went nowhere)
const footerLinks = [
  { label: "About Me", href: "/profile" },
  { label: "Projects", href: "/projects" },
  { label: "Experience", href: "/experiences" },
  { label: "Certificates", href: "/certificates" },
  { label: "Skills", href: "/profile#skills" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy", href: "/privacy" },
];

// Cached: the copyright year is the only value that changes, so the footer
// stays in every static shell and refreshes daily.
const Footer = async () => {
  "use cache";
  cacheLife("days");

  return (
    <footer className="flex flex-col items-center justify-center gap-3">
      <nav aria-label="Footer">
        <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {footerLinks.map((link) => (
            <li key={link.href}>
              <HashLink
                href={link.href}
                className="rounded-sm transition-colors hover:text-primary hover:underline"
              >
                {link.label}
              </HashLink>
            </li>
          ))}
        </ul>
      </nav>

      <p className="flex items-center gap-1 text-xs font-bold">
        <Logo className="size-4" />
        <span translate="no">JCM Portfolio</span> © {new Date().getFullYear()}
      </p>
    </footer>
  );
};

export default Footer;
