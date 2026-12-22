"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { DeleteSubjectDialog } from "@/components/subjects/delete-subject-dialog";
import { SubjectFormDialog } from "@/components/subjects/subject-form-dialog";
import { Button } from "@/components/ui/button";
import type { Subject } from "@/lib/subjects";

type SubjectsGridProps = {
  subjects: Subject[];
};

export function SubjectsGrid({ subjects }: SubjectsGridProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Subjects
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize your notes, tasks, and study sessions by class.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setShowCreate(true)}
          className="w-full sm:w-auto"
        >
          <Plus className="size-4" />
          Add subject
        </Button>
      </div>

      {subjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <BookOpen className="size-6" />
          </div>
          <h2 className="text-base font-medium text-foreground">
            No subjects yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Create your first class to keep all its notes, assignments, and
            Pomodoro sessions together.
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="size-4" />
            Add your first subject
          </Button>
        </div>
      ) : (
        <motion.div layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {subjects.map((subject) => (
              <motion.div
                layout
                key={subject.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/20"
              >
                <Link
                  href={`/subjects/${subject.id}`}
                  className="flex flex-1 items-start gap-3"
                >
                  <span
                    className="mt-1 size-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: subject.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-medium text-foreground group-hover:underline">
                      {subject.name}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      View notes, tasks & focus time →
                    </p>
                  </div>
                </Link>

                <div className="mt-4 flex items-center justify-end gap-1 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(subject)}
                    aria-label={`Edit ${subject.name}`}
                  >
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setDeleting(subject)}
                    aria-label={`Delete ${subject.name}`}
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {showCreate && (
        <SubjectFormDialog onClose={() => setShowCreate(false)} />
      )}

      {editing && (
        <SubjectFormDialog
          key={editing.id}
          subject={editing}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <DeleteSubjectDialog
          key={deleting.id}
          subject={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
