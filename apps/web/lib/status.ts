export type Status = "unpaid" | "part-paid" | "paid" | "overpaid" | "cancelled";

export const statusOf = (amount: bigint, received: bigint, cancelled: boolean): Status =>
  cancelled && received < amount ? "cancelled"
  : received === 0n ? "unpaid" : received < amount ? "part-paid" : received === amount ? "paid" : "overpaid";

export const STATUS_TEXT: Record<Status, string> = {
  unpaid: "Not paid", "part-paid": "Part paid", paid: "Paid", overpaid: "Overpaid", cancelled: "Cancelled",
};
