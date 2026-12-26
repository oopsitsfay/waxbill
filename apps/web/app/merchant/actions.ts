"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions";
import { cancelDemoInvoice, enterDemo, payOutFromDemo, tidyDemo, useUp } from "@/lib/demo";
import { readDraft } from "@/lib/draft";
import { parseAmount } from "@/lib/format";
import { createInvoice } from "@/lib/invoices";

// Open to everyone. These only ever work on the demo vault.

const why = (error: unknown) => {
  console.error(error);
  return error instanceof Error ? error.message : "That didn't work. Try again.";
};

export async function createDemoInvoiceAction(_: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    const invoice = readDraft(form);
    const { shop, visitor } = await enterDemo();
    await useUp("invoice", visitor);
    await tidyDemo();
    id = await createInvoice(invoice, shop, visitor);
  } catch (error) {
    return { error: why(error).replace(/\.?$/, ".") };
  }
  redirect(`/merchant/invoices/${id}`);
}

export async function cancelDemoInvoiceAction(id: string): Promise<{ error: string }> {
  try {
    if (typeof id !== "string" || !/^\d{1,20}$/.test(id)) throw new Error("That isn't an invoice");
    const { shop, visitor } = await enterDemo();
    await cancelDemoInvoice(shop, visitor, id);
    revalidatePath("/merchant");
    return { error: "" };
  } catch (error) {
    return { error: why(error) };
  }
}

export async function payOutDemoAction(to: string, amount: string): Promise<{ error: string; hash?: string }> {
  try {
    if (typeof to !== "string" || typeof amount !== "string") throw new Error("Enter an address and an amount");
    const { visitor } = await enterDemo();
    const hash = await payOutFromDemo(visitor, to.trim(), parseAmount(amount));
    revalidatePath("/merchant/payouts");
    return { error: "", hash };
  } catch (error) {
    return { error: why(error) };
  }
}
