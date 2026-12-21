import type { TransactionClassification, TransactionKind } from './types';

export interface ParsedMpesaSms {
  kind: TransactionKind;
  title: string;
  amount: number;
  fee: number;
  classification: TransactionClassification;
  reference?: string;
  newBalance?: number;
  notes?: string;
}

function parseKshAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const n = Number(raw.replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
}

/**
 * Parses standard Kenyan Safaricom M-Pesa SMS messages:
 * - Sent to person / Paybill / Buy Goods Till / Airtime / Withdraw
 * - Received from person / Business / Fuliza loan
 * Extracts principal amount, transaction cost, counterparty name, ref code, and new balance.
 */
export function parseMpesaSms(text: string): ParsedMpesaSms | null {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  const refMatch = clean.match(/^([A-Z0-9]{8,12})\s+Confirmed/i);
  const reference = refMatch?.[1]?.toUpperCase();

  const feeMatch = clean.match(/Transaction cost,?\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const fee = parseKshAmount(feeMatch?.[1]);

  const balMatch = clean.match(/New M-PESA balance is\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const newBalance = balMatch ? parseKshAmount(balMatch[1]) : undefined;

  // 1. Received money
  const receivedMatch = clean.match(
    /You have received\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*from\s+(.+?)\s+on\s+/i
  );
  if (receivedMatch) {
    return {
      kind: 'inflow',
      title: `From ${receivedMatch[2].trim()}`,
      amount: parseKshAmount(receivedMatch[1]),
      fee: 0,
      classification: 'income',
      reference,
      newBalance,
      notes: reference ? `M-Pesa Ref ${reference}` : 'M-Pesa SMS',
    };
  }

  // 2. Sent to person / paid to till or paybill
  const sentMatch = clean.match(
    /Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:sent to|paid to)\s+(.+?)\s+(?:on|for account)\s+/i
  );
  if (sentMatch) {
    return {
      kind: 'outflow',
      title: sentMatch[2].trim(),
      amount: parseKshAmount(sentMatch[1]) + fee,
      fee,
      classification: 'essential',
      reference,
      newBalance,
      notes: [
        reference ? `Ref ${reference}` : null,
        fee > 0 ? `incl. KES ${fee} fee` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    };
  }

  // 3. Airtime purchase
  const airtimeMatch = clean.match(/You bought\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*of airtime/i);
  if (airtimeMatch) {
    return {
      kind: 'outflow',
      title: 'Safaricom Airtime',
      amount: parseKshAmount(airtimeMatch[1]),
      fee,
      classification: 'essential',
      reference,
      newBalance,
      notes: reference ? `M-Pesa Ref ${reference}` : 'M-Pesa Airtime',
    };
  }

  // 4. Cash withdrawal from agent
  const withdrawMatch = clean.match(/Withdraw\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*from\s+(.+?)\s+New/i);
  if (withdrawMatch) {
    return {
      kind: 'outflow',
      title: `Cash Withdrawal · ${withdrawMatch[2].trim()}`,
      amount: parseKshAmount(withdrawMatch[1]) + fee,
      fee,
      classification: 'flex',
      reference,
      newBalance,
      notes: reference ? `Ref ${reference}` : 'M-Pesa Agent Withdrawal',
    };
  }

  // 5. Fallback generic Ksh amount
  const genericAmount = clean.match(/Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (genericAmount) {
    const amount = parseKshAmount(genericAmount[1]);
    if (amount > 0) {
      const isInflow = /received|deposited|credited/i.test(clean);
      return {
        kind: isInflow ? 'inflow' : 'outflow',
        title: isInflow ? 'M-Pesa Deposit' : 'M-Pesa Payment',
        amount: isInflow ? amount : amount + fee,
        fee,
        classification: isInflow ? 'income' : 'essential',
        reference,
        newBalance,
        notes: reference ? `M-Pesa Ref ${reference}` : 'Parsed from M-Pesa SMS',
      };
    }
  }

  return null;
}
