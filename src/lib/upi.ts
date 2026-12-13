export function formatPaiseToInr(paise: number): string {
  const rupees = (paise / 100).toFixed(2);
  return rupees.endsWith(".00") ? rupees.slice(0, -3) : rupees;
}

export function buildUpiUri(params: {
  vpa: string;
  payeeName: string;
  amountPaise: number;
  orderId: string;
  note?: string;
}): string {
  const amountInr = (params.amountPaise / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.vpa,
    pn: params.payeeName,
    am: amountInr,
    cu: "INR",
    tr: params.orderId,
    tn: params.note || `Order ${params.orderId}`,
  });
  return `upi://pay?${query.toString()}`;
}

export function buildUpiAppIntentLinks(upiUri: string) {
  const queryPart = upiUri.replace(/^upi:\/\/pay\?/, "");
  return {
    gpay: `tez://upi/pay?${queryPart}`,
    phonepe: `phonepe://pay?${queryPart}`,
    paytm: `paytmmp://pay?${queryPart}`,
    bhim: `bhim://pay?${queryPart}`,
    cred: `credpay://upi/pay?${queryPart}`,
    generic: upiUri,
  };
}

export interface ParsedBankAlert {
  isCredit: boolean;
  amountPaise: number | null;
  utr: string | null;
}

/**
 * Parses Indian bank SMS, UPI app push notifications, and credit-alert emails.
 */
export function parseBankCreditAlert(rawText: string): ParsedBankAlert {
  const text = rawText.replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();

  const creditKeywords = [
    "credited",
    "received",
    "deposited",
    "cr ",
    "cr.",
    "paid you",
    "sent you",
    "money received",
    "upi credit",
  ];
  const debitKeywords = ["debited", "spent", "paid to", "sent to", "withdrawn", "dr "];

  const hasCredit = creditKeywords.some((kw) => lower.includes(kw));
  const hasDebit = debitKeywords.some((kw) => lower.includes(kw));

  if (!hasCredit || (hasDebit && !lower.includes("credited"))) {
    return { isCredit: false, amountPaise: null, utr: null };
  }

  // Match currency amounts like Rs. 1,250.50, INR 499, ₹100.01, credited by 500.00
  const amountRegex =
    /(?:rs\.?|inr|₹|by|of)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;
  const amtMatch = text.match(amountRegex);
  let amountPaise: number | null = null;
  if (amtMatch && amtMatch[1]) {
    const cleaned = amtMatch[1].replace(/,/g, "");
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isNaN(parsed) && parsed > 0) {
      amountPaise = Math.round(parsed * 100);
    }
  }

  // Match 12-digit UTR / UPI Ref No
  const utrRegex =
    /(?:utr|ref(?:\s*no)?|upi\s*ref|rrn|txn\s*id)[:\s#-]*([0-9]{12})\b/i;
  const utrMatch = text.match(utrRegex) || text.match(/\b([0-9]{12})\b/);
  const utr = utrMatch ? utrMatch[1] : null;

  return {
    isCredit: true,
    amountPaise,
    utr,
  };
}
