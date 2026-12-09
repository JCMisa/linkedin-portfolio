"use client";

import { useState } from "react";
import { toast } from "sonner";
import { EditIconButton } from "@/components/forms/EditIconButton";
import { getActionError } from "@/lib/action-result";
import { showConfetti } from "@/lib/confetti";
import { updateAboutMessage } from "../../actions";
import { TextFieldEditorDialog } from "./TextFieldEditorDialog";

/** Pencil trigger + dialog for editing the About section (owner only). */
const EditAboutMessageDialog = ({ currentAbout }: { currentAbout: string }) => {
  const [open, setOpen] = useState(false);

  const save = async (about: string) => {
    const error = getActionError(await updateAboutMessage({ about }));
    if (error) throw new Error(error);
    toast.success("About section updated.");
    showConfetti();
  };

  return (
    <>
      <EditIconButton label="Edit about" onClick={() => setOpen(true)} />
      <TextFieldEditorDialog
        open={open}
        onOpenChange={setOpen}
        title="Edit about message"
        description="Your professional summary, shown in the About section."
        label="About"
        value={currentAbout}
        maxLength={5000}
        multiline
        onSave={save}
      />
    </>
  );
};

export default EditAboutMessageDialog;
