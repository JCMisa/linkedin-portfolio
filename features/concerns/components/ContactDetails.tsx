import { MailIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import {
  FaFacebook,
  FaGithub,
  FaInstagram,
  FaLinkedin,
  FaXTwitter,
} from "react-icons/fa6";
import { CopyButton } from "@/components/shared/CopyButton";
import { Button } from "@/components/ui/button";
import type { PersonalInfoType } from "@/db/schema";

/** Email/phone with copy buttons, social links and a compact map. */
export function ContactDetails({ info }: { info: PersonalInfoType }) {
  const direct = [
    {
      icon: MailIcon,
      label: "Email",
      value: info.email,
      href: `mailto:${info.email}`,
    },
    {
      icon: PhoneIcon,
      label: "Phone",
      value: info.contactNumber,
      href: `tel:${info.contactNumber}`,
    },
  ].filter((item) => item.value);

  const socials = [
    { icon: FaLinkedin, label: "LinkedIn", href: info.linkedinLink },
    { icon: FaGithub, label: "GitHub", href: info.githubLink },
    { icon: FaXTwitter, label: "X (Twitter)", href: info.xLink },
    { icon: FaFacebook, label: "Facebook", href: info.facebookLink },
    { icon: FaInstagram, label: "Instagram", href: info.instagramLink },
  ].filter((s) => s.href);

  const place = `${info.city}, ${info.province}, ${info.country}`;

  return (
    <section
      aria-labelledby="direct-contact-heading"
      className="overflow-hidden rounded-lg bg-card"
    >
      <div className="space-y-4 p-5">
        <h2 id="direct-contact-heading" className="text-base font-semibold">
          Direct contact
        </h2>
        <ul className="space-y-2">
          {direct.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{label}</p>
                <a
                  href={href}
                  translate="no"
                  className="block truncate text-sm font-semibold hover:text-primary hover:underline"
                >
                  {value}
                </a>
              </div>
              <CopyButton value={value} label={label} />
            </li>
          ))}
        </ul>

        {socials.length > 0 && (
          <div className="flex flex-wrap gap-1 border-t pt-4">
            {socials.map(({ icon: Icon, label, href }) => (
              <Button
                key={label}
                variant="ghost"
                size="icon"
                asChild
                className="text-muted-foreground hover:text-primary"
              >
                <a
                  href={href!}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                >
                  <Icon className="size-5" />
                </a>
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="relative aspect-16/10 border-t">
        <iframe
          title={`Map of ${place}`}
          loading="lazy"
          src={`https://maps.google.com/maps?q=${encodeURIComponent(`${info.city}, ${info.country}`)}&t=&z=11&ie=UTF8&iwloc=&output=embed`}
          className="absolute inset-0 size-full border-0 grayscale-[0.4]"
        />
        <p className="absolute right-3 bottom-3 left-3 flex items-center gap-1.5 rounded-md border bg-card/90 px-3 py-2 text-xs font-medium backdrop-blur-sm">
          <MapPinIcon className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="truncate">{place}</span>
        </p>
      </div>
    </section>
  );
}
