"use client";

import { useState } from "react";
import { InfoBox, InfoRows } from "@/components/account/InfoBox";
import { useServerData } from "@/components/account/queries";
import type { Member } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { site } from "@/data/site";
import { postJson, reportFromBrowser } from "@/lib/api";
import { openCheckout } from "@/lib/checkout";
import { canPay, findNextEnd, isPaid, mustPayFirst, yearlyFees } from "@/lib/fees";
import type { PublicRole } from "@/lib/registration";
import { roleLabels } from "@/lib/roles";
import { formatDate } from "@/lib/utils";

type Payment = {
  id: string;
  paymentId: string;
  /** In paise. */
  amount: number;
  status: "paid" | "refunded";
  validUntil: string | null;
  paidAt: string | null;
};

type StartedPayment = { state: "paid" | "changed" } | {
  state: "open";
  keyId: string;
  orderId: string;
  amount: number;
  payer: { name: string; email: string; contact: string };
};

const BRAND_COLOUR = "#0b1261";
const PAID = "Payment received. Thank you.";
const CHANGED = "Your membership changed since you opened this page. Please check the date above.";
const NOT_CONFIRMED = "Your payment is not confirmed yet. Do not pay again. Please look here again in a few minutes.";

function Receipts({ memberId }: { memberId: string }) {
  const { data, error } = useServerData<{ payments: Payment[] }>(`/api/payments?id=${memberId}`);
  if (error) return <Message text={`Your receipts could not be loaded. ${error}`} isError />;
  if (!data || data.payments.length === 0) return null;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <h4 className="mb-2 text-[13px]/[17px] font-semibold text-ink">Receipts</h4>
      <ul className="grid gap-3">
        {data.payments.map(({ id, paymentId, amount, status, validUntil, paidAt }) => (
          <li key={id}>
            <InfoRows
              rows={[
                { label: "Amount", value: `₹${amount / 100}${status === "refunded" ? " (refunded)" : ""}` },
                { label: "Paid on", value: paidAt && formatDate(paidAt) },
                { label: "Valid up to", value: status === "paid" && validUntil && formatDate(validUntil) },
                { label: "Payment ID", value: paymentId },
              ]}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function describeForOffice({ status, memberId, paidUntil }: Member) {
  if (status === "refused") return paidUntil ? "The fee is on its way back." : "No fee is held.";
  if (!paidUntil) return "Not paid yet.";
  // The year of a first fee is only certain after the approval.
  if (!memberId) return "Paid.";
  return `${isPaid(paidUntil) ? "Paid up to" : "Ended on"} ${formatDate(paidUntil)}.`;
}

function describeFee(member: Member) {
  const { status, memberId, paidUntil, role } = member;
  const fee = `₹${yearlyFees[role as PublicRole]}`;
  if (status === "pending") {
    if (isPaid(paidUntil) || (!memberId && paidUntil)) {
      return "Your fee is paid. The association is checking your registration now.";
    }
    if (memberId) return `The association is checking your registration now. You can pay the yearly fee of ${fee} after that.`;
    return `Please pay the yearly fee of ${fee}. The association checks your registration after that. `
      + "If it is not accepted, the full fee is returned.";
  }
  const nextEnd = formatDate(findNextEnd(paidUntil));
  if (!paidUntil) return `The yearly fee is ${fee}. If you pay today, your ID card is valid up to ${nextEnd}.`;
  const day = formatDate(paidUntil);
  if (!isPaid(paidUntil)) return `Your membership ended on ${day}. Renew for ${fee}, valid up to ${nextEnd}.`;
  if (canPay(paidUntil)) return `Your membership ends on ${day}. You can already renew for ${fee}, valid up to ${nextEnd}.`;
  return `Your fee is paid. Your membership is valid up to ${day}.`;
}

type FeeBoxProps = {
  member: Member;
  /** Missing for the office, which can only look. */
  onPaid?: () => void;
};

/** The yearly fee of one registration: what is due, the button to pay, and the receipts. */
export function FeeBox({ member, onPaid }: FeeBoxProps) {
  const [message, setMessage] = useState({ text: "", isError: false });
  const [isBusy, setIsBusy] = useState(false);
  const { id, role, paidUntil } = member;
  const isRenewal = paidUntil !== null;
  // Someone who waits for approval pays once. The next year starts only after that.
  const isDue = member.status === "pending" ? mustPayFirst(member, true) : canPay(paidUntil);

  /** Returns what to show afterwards. An empty text means that the member closed the window. */
  async function pay(): Promise<typeof message> {
    const started = await postJson<StartedPayment>("/api/payment/start", { id, seenPaidUntil: paidUntil });
    if (started.error !== undefined) return { text: started.error, isError: true };
    if (started.data.state !== "open") {
      return { text: started.data.state === "paid" ? PAID : CHANGED, isError: false };
    }

    const { keyId, orderId, amount, payer } = started.data;
    const ending = await openCheckout({
      key: keyId,
      order_id: orderId,
      amount,
      currency: "INR",
      name: site.name,
      description: `Yearly fee - ${roleLabels[role]}`,
      prefill: payer,
      theme: { color: BRAND_COLOUR },
    });
    if (ending === "failed") {
      reportFromBrowser("payment-window", navigator.userAgent);
      return { text: "The payment window could not be opened. Please check your internet and try again.", isError: true };
    }
    if (ending === "closed") return { text: "", isError: false };

    const { data } = await postJson<{ isPaid: boolean; message?: string }>("/api/payment/confirm", {
      id,
      seenPaidUntil: paidUntil,
    });
    if (data?.isPaid) return { text: PAID, isError: false };
    return { text: data?.message ?? NOT_CONFIRMED, isError: false };
  }

  async function handlePay() {
    setIsBusy(true);
    setMessage({ text: "", isError: false });
    setMessage(await pay());
    setIsBusy(false);
    onPaid?.();
  }

  return (
    <InfoBox title="Yearly fee">
      <p className="text-sm/[22px] text-body">{onPaid ? describeFee(member) : describeForOffice(member)}</p>
      {onPaid && isDue && (
        <ActionButton className="mt-3" disabled={isBusy} onClick={handlePay}>
          {isBusy ? "Please wait..." : `${isRenewal ? "Renew for" : "Pay"} ₹${yearlyFees[role as PublicRole]}`}
        </ActionButton>
      )}
      {onPaid && <Message text={message.text} isError={message.isError} />}
      <Receipts memberId={id} />
    </InfoBox>
  );
}
