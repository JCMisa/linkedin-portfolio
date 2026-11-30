import Link from "next/link";
import { FileXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";

export default function ResumeNotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 pt-14"
    >
      <div className="w-full max-w-md rounded-lg border bg-card">
        <EmptyState
          titleAs="h1"
          icon={FileXIcon}
          title="This resume isn't available"
          description="It may have been removed or renamed."
          action={
            <Button asChild>
              <Link href="/profile">Go to profile</Link>
            </Button>
          }
        />
      </div>
    </main>
  );
}
