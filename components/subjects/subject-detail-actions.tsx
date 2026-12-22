"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { DeleteSubjectDialog } from "@/components/subjects/delete-subject-dialog";
import { SubjectFormDialog } from "@/components/subjects/subject-form-dialog";
import { Button } from "@/components/ui/button";
import type { Subject } from "@/lib/subjects";

type SubjectDetailActionsProps = {
  subject: Subject;
};

export function SubjectDetailActions({ subject }: SubjectDetailActionsProps) {
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowEdit(true)}
        >
          <Pencil className="size-3.5" />
          Edit
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => setShowDelete(true)}
        >
          <Trash2 className="size-3.5" />
          Delete
        </Button>
      </div>

      {showEdit && (
        <SubjectFormDialog
          key={subject.id}
          subject={subject}
          onClose={() => setShowEdit(false)}
        />
      )}

      {showDelete && (
        <DeleteSubjectDialog
          key={subject.id}
          subject={subject}
          redirectAfter="/subjects"
          onClose={() => setShowDelete(false)}
        />
      )}
    </>
  );
}
