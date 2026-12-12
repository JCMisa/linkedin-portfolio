"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { TrashIcon } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { deleteCertificate } from "@/features/certificates/actions";
import { certificateKeys } from "@/features/certificates/hooks";
import { showConfetti } from "@/lib/confetti";
import { getActionError } from "@/lib/action-result";

const DeleteCertificate = ({
  certificate,
}: {
  certificate: CertificateType;
}) => {
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      const result = await deleteCertificate({ certificateId: certificate.id });
      const error = getActionError(result);
      if (error) {
        toast.error(error);
      } else {
        showConfetti();
        setOpen(false);
        toast.success("Certificate deleted.");
        void queryClient.invalidateQueries({ queryKey: certificateKeys.all });
      }
    } catch {
      toast.error("Couldn't delete the certificate. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      preventAutoClose
      pending={isLoading}
      confirmLabel="Continue"
      trigger={
        <button
          type="button"
          aria-label="Delete certificate"
          title="Delete certificate"
          className="flex cursor-pointer items-center justify-center rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
        >
          <TrashIcon className="size-3.5" />
        </button>
      }
      title="Delete this certificate?"
      description="This action cannot be undone. This will permanently delete this certificate and remove related data from the servers."
      onConfirm={handleDelete}
    />
  );
};

export default DeleteCertificate;
