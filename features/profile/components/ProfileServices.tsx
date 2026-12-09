import { BriefcaseBusinessIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import type { PersonalInfoType } from "@/db/schema";
import { ServicesEditorDialog } from "@/features/profile/components/dialogs/admin-dialogs";
import { getPersonalInfo } from "@/features/profile/queries";
import { AdminOnly } from "@/features/users/components/AdminOnly";

const ProfileServices = async () => {
  const personalInfo: PersonalInfoType | null = await getPersonalInfo();

  if (!personalInfo) {
    return null;
  }

  const services = personalInfo.services || [];

  return (
    <section
      aria-labelledby="services-heading"
      className="w-full rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="services-heading" className="text-xl font-semibold">
          Services
        </h2>
        <AdminOnly>
          <ServicesEditorDialog currentServices={services} />
        </AdminOnly>
      </div>

      <div className="mt-4">
        {services.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {services.map((service, index) => (
              <li
                key={`${service}-${index}`}
                className="rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-medium text-foreground"
              >
                {service}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            size="compact"
            icon={BriefcaseBusinessIcon}
            title="No services listed yet"
          />
        )}
      </div>
    </section>
  );
};

export default ProfileServices;
