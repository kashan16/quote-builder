// ─── Quote Info ───────────────────────────────────────────────────────────────
// Fields the user fills in on the QuoteInfoForm (Step 3).
// Intuitive company name, address and email are hardcoded in the backend — not sent.

export interface QuoteInfo {
    // ── Quote identity ────────────────────────────────────────────────────────
    quoteNumber:             string;           // auto-generated; user may override
    validUntil?:             string;           // Quote Expiration Date
    paymentTerm?:            string;           // e.g. "Net 30", "Due on Shipment"

    // ── Reseller / partner (hardcoded — read-only on the frontend) ────────────
    resellerPartnerName?:    string;           // always "Intuitive Technology Partners"
    resellerPartnerAddress?: string;           // always "33 Wood Ave South…"

    // ── Customer ──────────────────────────────────────────────────────────────
    customerLegalName?:      string;
    customerContactName?:    string;
    billToAddress?:          string;
    shipToAddress?:          string;
    projectName?:            string;           // user-entered project / opportunity name

    // ── Financial ─────────────────────────────────────────────────────────────
    currency?:               string;           // default "USD"
    overallMargin?:          number | string;  // % added on top of the full subtotal
    taxRate?:                number | string;  // percentage, e.g. 8.5 → 8.5%
    shipping?:               number | string;  // flat shipping & handling charge

    // ── Misc ──────────────────────────────────────────────────────────────────
    notes?:                  string;
}

// ─── Line Item ────────────────────────────────────────────────────────────────

export interface LineItem {
    mfrPart?:       string;                    // manufacturer part number (primary key)
    sku?:           string;                    // internal / reseller part code (fallback)
    description?:   string;
    qty?:           number | string | unknown;
    unit?:          string;
    unitPrice?:     number | string | unknown;
    margin?:        number | string;           // per-item margin %; effective price = unitPrice × (1 + margin/100)
    total?:         number | string | unknown; // line total after per-item margin × qty
    serviceMonths?: number | string;           // subscription / service term in months
    _source?:       string;                    // originating filename (set by parser)
}

// ─── API Request ──────────────────────────────────────────────────────────────

export interface RequestBody {
    quoteInfo:  QuoteInfo;
    lineItems:  LineItem[];
}

// ─── Parser ───────────────────────────────────────────────────────────────────

export interface ParsedFile {
    headers:   string[];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dataRows:  any[];
    fileName:  string;
}

export type ColumnMapping = {
    description:   number;
    qty:           number;
    unit:          number;
    unitPrice:     number;
    total:         number;
    mfrPart:       number;                     // manufacturer part number column
    sku:           number;                     // internal part code column (fallback)
    serviceMonths: number;
};