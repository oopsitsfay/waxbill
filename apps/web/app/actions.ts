"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readDraft } from "@/lib/draft";
import { createInvoice, getInvoice, noteIfCancelled } from "@/lib/invoices";
import { markReviewed } from "@/lib/payments";
import { requireMerchant, signIn, signOut } from "@/lib/session";
import { MINE } from "@/lib/shop";

export interface FormState { error: string }

export async function signInAction(_: FormState, form: FormData): Promise<FormState> {
  // Slows down guessing.
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (!(await signIn(String(form.get("password") ?? "")))) return { error: "That password isn't right." };
  redirect("/dashboard");
}

export async function signOutAction() {
  await signOut();
  redirect("/login");
}

export async function markReviewedAction(form: FormData) {
  await requireMerchant();
  await markReviewed(form.getAll("event").map(String), MINE);
  revalidatePath("/dashboard");
}

// The browser says it cancelled this invoice. Stellar decides whether it did.
export async function recordCancelledAction(id: string): Promise<boolean> {
  await requireMerchant();
  if (typeof id !== "string" || !(await getInvoice(id, MINE))) return false;
  for (let i = 0; i < 6; i++) {
    if (await noteIfCancelled(id, MINE).catch(() => false)) {
      revalidatePath("/dashboard");
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_500)); // Stellar's servers can lag a moment
  }
  return false;
}

export async function createInvoiceAction(_: FormState, form: FormData): Promise<FormState> {
  await requireMerchant();
  let id: string;
  try {
    id = await createInvoice(readDraft(form), MINE);
  } catch (error) {
    console.error(error);
    return { error: error instanceof Error ? `${error.message}.` : "The invoice wasn't created." };
  }
  redirect(`/invoices/${id}`);
}
