import type { TransactionClassification, TransactionKind } from './types';

export interface ParsedMpesaSms {
  kind: TransactionKind;
  title: string;
  amount: number;
  fee: number;
  classification: TransactionClassification;
  walletId: string;
  toWalletId?: string;
  occurredOn?: string; // YYYY-MM-DD
  occurredTime?: string; // HH:MM (24-hour)
  reference?: string;
  newBalance?: number;
  notes?: string;
}

function parseKshAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const n = Number(raw.replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
}

function parseMpesaDate(text: string): string | undefined {
  // Matches DD/MM/YY or DD/MM/YYYY (e.g. "on 22/12/26")
  const m = text.match(/on\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i);
  if (!m) return undefined;
  const day = m[1].padStart(2, '0');
  const month = m[2].padStart(2, '0');
  const year = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${year}-${month}-${day}`;
}

function parseMpesaTime(text: string): string | undefined {
  // Matches "on 22/12/26 5:10 PM", "on 22/12/26 at 5:17 PM", or "at 17:10"
  const m = text.match(
    /(?:on\s+\d{1,2}\/\d{1,2}\/\d{2,4}\s+(?:at\s+)?|at\s+)(\d{1,2}):(\d{2})\s*(AM|PM)?/i
  );
  if (!m) return undefined;
  let hours = Number(m[1]);
  const minutes = m[2].padStart(2, '0');
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return undefined;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

function matchInternalEndpoint(counterparty: string): { endpointId: string; label: string } | null {
  const c = counterparty.toLowerCase();
  if (c.includes('ziidi')) return { endpointId: 'sub:w-mpesa:sub-ziidi', label: 'Ziidi MMF' };
  if (c.includes('m-shwari') || c.includes('mshwari')) {
    return { endpointId: 'sub:w-mpesa:sub-mshwari', label: 'M-Shwari' };
  }
  if (c.includes('kcb m-pesa') || c.includes('kcb mpesa')) {
    return { endpointId: 'sub:w-mpesa:sub-kcb-mpesa', label: 'KCB M-Pesa' };
  }
  if (c.includes('equity')) return { endpointId: 'sub:w-bank:sub-equity', label: 'Equity Bank' };
  if (c.includes('kcb')) return { endpointId: 'sub:w-bank:sub-kcb-bank', label: 'KCB Bank' };
  if (c.includes('co-op') || c.includes('coop') || c.includes('ncba') || c.includes('absa') || c.includes('stanbic')) {
    return { endpointId: 'w-bank', label: 'Bank' };
  }
  return null;
}

/**
 * Parses Kenyan Safaricom M-Pesa SMS messages and automatically classifies:
 * - In-app transfers (M-Pesa <-> Ziidi, M-Shwari, KCB M-Pesa, Banks, Agent Cash Withdraw/Deposit)
 * - External inflows (received from person/business)
 * - External outflows (paid to till/paybill, sent to person, airtime)
 */
export function parseMpesaSms(text: string): ParsedMpesaSms | null {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  const refMatch = clean.match(/^([A-Z0-9]{8,12})\s+Confirmed\.?/i);
  const reference = refMatch?.[1]?.toUpperCase();

  const feeMatch = clean.match(/Transaction cost,?\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const fee = parseKshAmount(feeMatch?.[1]);

  const balMatch = clean.match(/New M-PESA balance is\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const newBalance = balMatch ? parseKshAmount(balMatch[1]) : undefined;
  const occurredOn = parseMpesaDate(clean);
  const occurredTime = parseMpesaTime(clean);

  const buildNotes = (extra?: string) =>
    [reference ? `Ref ${reference}` : null, fee > 0 ? `Fee KES ${fee}` : null, extra ?? null]
      .filter(Boolean)
      .join(' · ') || 'M-Pesa SMS';

  // 1. Received money (either internal transfer from Ziidi/M-Shwari/Bank OR external inflow)
  const receivedMatch = clean.match(
    /You have received\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*from\s+(.+?)\.?\s+on\s+/i
  );
  if (receivedMatch) {
    const amount = parseKshAmount(receivedMatch[1]);
    const sender = receivedMatch[2].replace(/\.$/, '').trim();
    const internal = matchInternalEndpoint(sender);

    if (internal) {
      return {
        kind: 'transfer',
        title: `${internal.label} to M-Pesa`,
        amount,
        fee: 0,
        classification: 'savings',
        walletId: internal.endpointId,
        toWalletId: 'w-mpesa',
        occurredOn,
        occurredTime,
        reference,
        newBalance,
        notes: buildNotes(),
      };
    }

    return {
      kind: 'inflow',
      title: `From ${sender}`,
      amount,
      fee: 0,
      classification: 'income',
      walletId: 'w-mpesa',
      occurredOn,
      occurredTime,
      reference,
      newBalance,
      notes: buildNotes(),
    };
  }

  // 2. Sent to / paid to / transferred to (either internal transfer to Ziidi/M-Shwari/Bank OR external outflow)
  const sentMatch = clean.match(
    /Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:sent to|paid to|transferred to)\s+(.+?)\.?\s+(?:on|for account)\s+/i
  );
  if (sentMatch) {
    const principal = parseKshAmount(sentMatch[1]);
    const recipient = sentMatch[2].replace(/\.$/, '').trim();
    const internal = matchInternalEndpoint(recipient);

    if (internal) {
      return {
        kind: 'transfer',
        title: `M-Pesa to ${internal.label}`,
        amount: principal,
        fee,
        classification: 'savings',
        walletId: 'w-mpesa',
        toWalletId: internal.endpointId,
        occurredOn,
        occurredTime,
        reference,
        newBalance,
        notes: buildNotes(),
      };
    }

    return {
      kind: 'outflow',
      title: recipient,
      amount: principal,
      fee,
      classification: 'essential',
      walletId: 'w-mpesa',
      occurredOn,
      occurredTime,
      reference,
      newBalance,
      notes: buildNotes(),
    };
  }

  // 3. M-Shwari explicit transfer phrasing ("transferred from M-Shwari")
  const mshwariFrom = clean.match(
    /Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*transferred from\s+M-?Shwari/i
  );
  if (mshwariFrom) {
    return {
      kind: 'transfer',
      title: 'M-Shwari to M-Pesa',
      amount: parseKshAmount(mshwariFrom[1]),
      fee: 0,
      classification: 'savings',
      walletId: 'sub:w-mpesa:sub-mshwari',
      toWalletId: 'w-mpesa',
      occurredOn,
      occurredTime,
      reference,
      newBalance,
      notes: buildNotes(),
    };
  }

  // 4. Cash withdrawal from agent -> Transfer M-Pesa -> Cash
  const withdrawMatch = clean.match(/Withdraw\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*from\s+(.+?)\s+New/i);
  if (withdrawMatch) {
    return {
      kind: 'transfer',
      title: 'M-Pesa to Cash (Withdrawal)',
      amount: parseKshAmount(withdrawMatch[1]),
      fee,
      classification: 'flex',
      walletId: 'w-mpesa',
      toWalletId: 'w-cash',
      occurredOn,
      occurredTime,
      reference,
      newBalance,
      notes: buildNotes(withdrawMatch[2].trim()),
    };
  }

  // 5. Cash deposit at agent ("Give Ksh... cash to ...") -> Transfer Cash -> M-Pesa
  const depositMatch = clean.match(/Give\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*cash\s+to\s+/i);
  if (depositMatch) {
    return {
      kind: 'transfer',
      title: 'Cash to M-Pesa (Deposit)',
      amount: parseKshAmount(depositMatch[1]),
      fee: 0,
      classification: 'savings',
      walletId: 'w-cash',
      toWalletId: 'w-mpesa',
      occurredOn,
      occurredTime,
      reference,
      newBalance,
      notes: buildNotes('Agent deposit'),
    };
  }

  // 6. Airtime purchase -> Outflow
  const airtimeMatch = clean.match(/You bought\s*Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)\s*of airtime/i);
  if (airtimeMatch) {
    return {
      kind: 'outflow',
      title: 'Safaricom Airtime',
      amount: parseKshAmount(airtimeMatch[1]),
      fee,
      classification: 'essential',
      walletId: 'w-mpesa',
      occurredOn,
      occurredTime,
      reference,
      newBalance,
      notes: buildNotes(),
    };
  }

  // 7. Fallback generic Ksh amount
  const genericAmount = clean.match(/Ksh\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (genericAmount) {
    const amount = parseKshAmount(genericAmount[1]);
    if (amount > 0) {
      const isInflow = /received|deposited|credited/i.test(clean);
      return {
        kind: isInflow ? 'inflow' : 'outflow',
        title: isInflow ? 'M-Pesa Inflow' : 'M-Pesa Outflow',
        amount,
        fee: isInflow ? 0 : fee,
        classification: isInflow ? 'income' : 'essential',
        walletId: 'w-mpesa',
        occurredOn,
        occurredTime,
        reference,
        newBalance,
        notes: buildNotes(),
      };
    }
  }

  return null;
}
