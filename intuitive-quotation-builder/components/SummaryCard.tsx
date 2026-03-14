import { LineItem } from "@/types";

interface SummaryCardProps {
  lineItems:      LineItem[];
  currency?:      string;
  taxRate?:       number | string;
  shipping?:      number | string;
  overallMargin?: number | string;
}

export default function SummaryCard({
  lineItems,
  currency      = "USD",
  taxRate       = 0,
  shipping      = 0,
  overallMargin = 0,
}: SummaryCardProps) {
  const num = (v: unknown) => { const n = Number(v); return isNaN(n) ? 0 : n; };

  // Per-item totals already include individual margins (unit * (1 + margin%) * qty)
  const subtotal        = lineItems.reduce((sum, item) => {
    const qty          = num(item.qty);
    const unitPrice    = num(item.unitPrice);
    const margin       = num(item.margin);
    const effectiveUnit = unitPrice * (1 + margin / 100);
    // If a manual total was set use it, otherwise compute
    const lineTotal    = (item.total !== "" && item.total !== undefined)
      ? num(item.total)
      : effectiveUnit * qty;
    return sum + lineTotal;
  }, 0);

  const shippingAmt     = num(shipping);
  const overallMarginPct = num(overallMargin);
  const overallMarginAmt = subtotal * (overallMarginPct / 100);
  const subtotalWithMargin = subtotal + overallMarginAmt;
  const taxPercent       = num(taxRate);
  const taxAmt           = subtotalWithMargin * (taxPercent / 100);
  const quoteTotal       = subtotalWithMargin + shippingAmt + taxAmt;

  const fmt = (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div
      className="card"
      style={{
        background: "var(--surface2)",
        padding: "24px 24px 20px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Ambient glow */}
      <div
        aria-hidden
        style={{
          position: "absolute", bottom: -32, right: -24,
          width: 160, height: 160, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(212,148,58,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
            <polyline points="14,2 14,8 20,8"/>
            <line x1="8" y1="13" x2="16" y2="13"/>
            <line x1="8" y1="17" x2="16" y2="17"/>
          </svg>
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", fontFamily: "var(--mono)", color: "var(--text-muted)" }}>
            Summary
          </span>
        </div>
        <span className="tag tag-gray">
          {lineItems.length} item{lineItems.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* ── Rows ───────────────────────────────────────────────── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>

        {/* Subtotal (after per-item margins) */}
        <SummaryRow
          label="Subtotal"
          sublabel={lineItems.some(i => num(i.margin) > 0) ? "incl. item margins" : undefined}
          value={`${currency} ${fmt(subtotal)}`}
          icon={<ListIcon />}
          divider
        />

        {/* Overall Margin — only when set */}
        {overallMarginPct > 0 && (
          <SummaryRow
            label={<>Overall Margin <span style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text-dim)" }}>({overallMarginPct}%)</span></>}
            value={`+ ${currency} ${fmt(overallMarginAmt)}`}
            valueColor="var(--gold-light)"
            icon={<MarginIcon />}
            divider
          />
        )}

        {/* Shipping — always shown */}
        <SummaryRow
          label="Shipping & Handling"
          value={`${currency} ${fmt(shippingAmt)}`}
          icon={<ShippingIcon />}
          divider
        />

        {/* Tax — only when a rate is set */}
        {taxPercent > 0 && (
          <SummaryRow
            label={<>Tax <span style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text-dim)" }}>({taxPercent}%)</span></>}
            value={`${currency} ${fmt(taxAmt)}`}
            icon={<TaxIcon />}
            divider
          />
        )}

        {/* Quote Total — hero row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 16, marginTop: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="16"/>
              <line x1="8" y1="12" x2="16" y2="12"/>
            </svg>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text)", letterSpacing: "0.01em" }}>
              Quote Total
            </span>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              className="mono"
              style={{
                fontSize: 20, fontWeight: 800, color: "var(--gold-light)",
                letterSpacing: "-0.02em", lineHeight: 1, fontVariantNumeric: "tabular-nums",
                textShadow: "0 0 20px rgba(212,148,58,0.35)",
              }}
            >
              {fmt(quoteTotal)}
            </div>
            <div style={{ fontSize: 10, fontFamily: "var(--mono)", color: "var(--text-dim)", marginTop: 3, letterSpacing: "0.06em" }}>
              {currency} · {taxPercent > 0 ? "incl. tax" : "ex. tax"}
            </div>
          </div>
        </div>
      </div>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <div style={{ marginTop: 20, height: 1, background: "linear-gradient(90deg, transparent, rgba(212,148,58,0.2), transparent)" }} />
      <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <div style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--gold)", boxShadow: "0 0 6px rgba(212,148,58,0.6)", flexShrink: 0 }} />
        <span style={{ fontSize: 10, fontFamily: "var(--mono)", color: "var(--text-dim)", letterSpacing: "0.04em" }}>
          Prices subject to confirmation
        </span>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SummaryRow({
  label, value, icon, divider = false, sublabel, valueColor,
}: {
  label: React.ReactNode;
  value: string;
  icon: React.ReactNode;
  divider?: boolean;
  sublabel?: string;
  valueColor?: string;
}) {
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      padding: "9px 0",
      borderBottom: divider ? "1px solid var(--border)" : undefined,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
        {icon}
        <div>
          <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{label}</span>
          {sublabel && (
            <span style={{ fontSize: 10, fontFamily: "var(--mono)", color: "var(--text-dim)", marginLeft: 6 }}>
              {sublabel}
            </span>
          )}
        </div>
      </div>
      <span className="mono" style={{ fontSize: 13, color: valueColor ?? "var(--text-soft)", fontVariantNumeric: "tabular-nums" }}>
        {value}
      </span>
    </div>
  );
}

function ListIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="2" strokeLinecap="round">
      <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
      <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
    </svg>
  );
}

function MarginIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
      <polyline points="17 6 23 6 23 12"/>
    </svg>
  );
}

function ShippingIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="3" width="15" height="13"/>
      <path d="M16 8h4l3 3v5h-7V8z"/>
      <circle cx="5.5" cy="18.5" r="2.5"/>
      <circle cx="18.5" cy="18.5" r="2.5"/>
    </svg>
  );
}

function TaxIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z"/>
      <path d="M2 17l10 5 10-5"/>
      <path d="M2 12l10 5 10-5"/>
    </svg>
  );
}