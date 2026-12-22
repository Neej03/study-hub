"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  DEFAULT_SUBJECT_COLOR,
  isValidHexColor,
  isValidUuid,
} from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

export type SubjectActionResult = {
  error?: string;
};

function parseSubjectInput(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const rawColor = String(formData.get("color") ?? DEFAULT_SUBJECT_COLOR).trim();
  const color = isValidHexColor(rawColor) ? rawColor : DEFAULT_SUBJECT_COLOR;

  if (!name) {
    return { error: "Please enter a subject name." as const };
  }

  if (name.length > 60) {
    return { error: "Subject name must be 60 characters or fewer." as const };
  }

  return { name, color };
}

export async function createSubject(
  formData: FormData,
): Promise<SubjectActionResult> {
  const parsed = parseSubjectInput(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/login");
  }

  const { error } = await supabase.from("subjects").insert({
    user_id: userId,
    name: parsed.name,
    color: parsed.color,
  });

  if (error) {
    return { error: "Could not save this subject. Please try again." };
  }

  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  return {};
}

export async function updateSubject(
  id: string,
  formData: FormData,
): Promise<SubjectActionResult> {
  if (!isValidUuid(id)) {
    return { error: "Invalid subject ID." };
  }

  const parsed = parseSubjectInput(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("subjects")
    .update({
      name: parsed.name,
      color: parsed.color,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: "Could not update this subject. Please try again." };
  }

  if (!data) {
    return { error: "Subject not found or you do not have access to it." };
  }

  revalidatePath("/subjects");
  revalidatePath(`/subjects/${id}`);
  revalidatePath("/dashboard");
  return {};
}

export async function deleteSubject(
  id: string,
  redirectAfter?: string,
): Promise<SubjectActionResult> {
  if (!isValidUuid(id)) {
    return { error: "Invalid subject ID." };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: "Could not delete this subject. Please try again." };
  }

  if (!data) {
    return { error: "Subject not found or already deleted." };
  }

  revalidatePath("/subjects");
  revalidatePath(`/subjects/${id}`);
  revalidatePath("/dashboard");

  if (redirectAfter && redirectAfter.startsWith("/") && !redirectAfter.startsWith("//")) {
    redirect(redirectAfter);
  }

  return {};
}
