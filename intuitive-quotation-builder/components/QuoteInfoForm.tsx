"use client";

import { QuoteInfo } from "@/types";

// ─── Hardcoded constants (never sent as user input) ───────────────────────────
const RESELLER_NAME    = "Intuitive Technology Partners";
const RESELLER_ADDRESS = "33 Wood Ave South, Suite 600, Iselin, NJ 08830 USA";
const INTUITIVE_EMAIL  = "email : accounting@intuitive.ai";

// ─── Primitive field components ───────────────────────────────────────────────

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}

function Field({ label, value, onChange, placeholder, type = "text", required }: FieldProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{
        fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
        color: "var(--text-muted)", fontFamily: "var(--mono)",
      }}>
        {label}{required && <span style={{ color: "var(--gold-light)", marginLeft: 3 }}>*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? label}
        style={{
          background: "var(--bg-card, rgba(255,255,255,0.04))",
          border: "1px solid var(--border)",
          borderRadius: 8,
          padding: "9px 13px",
          fontSize: 13,
          color: "var(--text)",
          fontFamily: "inherit",
          outline: "none",
          transition: "border-color 0.15s",
          width: "100%",
          boxSizing: "border-box",
        }}
        onFocus={(e) => (e.currentTarget.style.borderColor = "rgba(212,148,58,0.5)")}
        onBlur={(e) =>  (e.currentTarget.style.borderColor = "var(--border)")}
      />
    </div>
  );
}

function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{
        fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
        color: "var(--text-muted)", fontFamily: "var(--mono)",
      }}>
        {label}
      </label>
      <div style={{
        background: "rgba(212,148,58,0.04)",
        border: "1px solid rgba(212,148,58,0.18)",
        borderRadius: 8,
        padding: "9px 13px",
        fontSize: 12,
        color: "var(--text-soft, var(--text-muted))",
        fontFamily: "var(--mono)",
        lineHeight: 1.5,
        userSelect: "all",
      }}>
        {value}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase",
      color: "var(--gold-dim, var(--text-muted))", fontFamily: "var(--mono)",
      paddingBottom: 10, borderBottom: "1px solid var(--border)",
      marginBottom: 2,
    }}>
      {children}
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  info: QuoteInfo;
  onChange: (key: keyof QuoteInfo, value: string | number) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function QuoteInfoForm({ info, onChange }: Props) {
  const s = (key: keyof QuoteInfo) => String(info[key] ?? "");
  const n = (key: keyof QuoteInfo, v: string) =>
    onChange(key, v === "" ? "" : Number(v));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>

      {/* ── Intuitive / Reseller Info (read-only — hardcoded) ──────────── */}
      <div>
        <SectionLabel>Reseller Info</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginTop: 14 }}>
          <ReadonlyField label="Reseller Name"    value={RESELLER_NAME} />
          <ReadonlyField label="Reseller Address" value={RESELLER_ADDRESS} />
          <ReadonlyField label="Intuitive Email"  value={INTUITIVE_EMAIL} />
        </div>
      </div>

      {/* ── Customer ────────────────────────────────────────────────────── */}
      <div>
        <SectionLabel>Customer</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 14 }}>
          <Field
            label="Customer Legal Name"
            value={s("customerLegalName")}
            onChange={(v) => onChange("customerLegalName", v)}
            placeholder="Full legal entity name"
          />
          <Field
            label="Customer Contact Name"
            value={s("customerContactName")}
            onChange={(v) => onChange("customerContactName", v)}
            placeholder="Primary contact person"
          />
          <Field
            label="Bill To Address"
            value={s("billToAddress")}
            onChange={(v) => onChange("billToAddress", v)}
            placeholder="Billing address"
          />
          <Field
            label="Ship To Address"
            value={s("shipToAddress")}
            onChange={(v) => onChange("shipToAddress", v)}
            placeholder="Shipping / delivery address"
          />
          {/* Project Name — full width below the address pair */}
          <div style={{ gridColumn: "1 / -1" }}>
            <Field
              label="Project Name"
              value={s("projectName")}
              onChange={(v) => onChange("projectName", v)}
              placeholder="e.g. Office Network Refresh Q3-2025"
            />
          </div>
        </div>
      </div>

      {/* ── Quote Details ──────────────────────────────────────────────── */}
      <div>
        <SectionLabel>Quote Details</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginTop: 14 }}>
          <Field
            label="Quotation Number"
            value={s("quoteNumber")}
            onChange={(v) => onChange("quoteNumber", v)}
            placeholder="Auto-generated"
            required
          />
          <Field
            label="Quote Expiration Date"
            value={s("validUntil")}
            onChange={(v) => onChange("validUntil", v)}
            type="date"
          />
          <Field
            label="Payment Terms"
            value={s("paymentTerm")}
            onChange={(v) => onChange("paymentTerm", v)}
            placeholder="e.g. Net 30, Due on Shipment"
          />
        </div>
      </div>

      {/* ── Financial ──────────────────────────────────────────────────── */}
      <div>
        <SectionLabel>Financial</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 14, marginTop: 14 }}>

          {/* Currency */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{
              fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
              color: "var(--text-muted)", fontFamily: "var(--mono)",
            }}>
              Currency
            </label>
            <select
              value={s("currency") || "USD"}
              onChange={(e) => onChange("currency", e.target.value)}
              style={{
                background: "var(--bg-card, rgba(255,255,255,0.04))",
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: "9px 13px",
                fontSize: 13,
                color: "var(--text)",
                fontFamily: "inherit",
                outline: "none",
                cursor: "pointer",
                appearance: "none",
                WebkitAppearance: "none",
              }}
            >
              {["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR"].map((c) => (
                <option key={c} value={c} style={{ background: "#0e1117" }}>{c}</option>
              ))}
            </select>
          </div>

          {/* Overall Margin */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{
              fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
              color: "var(--text-muted)", fontFamily: "var(--mono)",
            }}>
              Overall Margin (%)
              <span style={{
                display: "block", fontSize: 9.5, fontWeight: 400, textTransform: "none",
                letterSpacing: "0.02em", color: "var(--text-dim)", marginTop: 2,
              }}>
                applied to quote total
              </span>
            </label>
            <div style={{ position: "relative" }}>
              <input
                type="number"
                min={0} max={100} step={0.1}
                value={s("overallMargin")}
                onChange={(e) => n("overallMargin", e.target.value)}
                placeholder="0.00"
                style={{
                  background: "var(--bg-card, rgba(255,255,255,0.04))",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "9px 36px 9px 13px",
                  fontSize: 13,
                  color: "var(--text)",
                  fontFamily: "inherit",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = "rgba(212,148,58,0.5)")}
                onBlur={(e) =>  (e.currentTarget.style.borderColor = "var(--border)")}
              />
              <span style={{
                position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--mono)",
                pointerEvents: "none",
              }}>%</span>
            </div>
          </div>

          {/* Tax Rate */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{
              fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
              color: "var(--text-muted)", fontFamily: "var(--mono)",
            }}>
              Sales Tax Rate (%)
            </label>
            <div style={{ position: "relative" }}>
              <input
                type="number"
                min={0} max={100} step={0.1}
                value={s("taxRate")}
                onChange={(e) => n("taxRate", e.target.value)}
                placeholder="0.00"
                style={{
                  background: "var(--bg-card, rgba(255,255,255,0.04))",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "9px 36px 9px 13px",
                  fontSize: 13,
                  color: "var(--text)",
                  fontFamily: "inherit",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = "rgba(212,148,58,0.5)")}
                onBlur={(e) =>  (e.currentTarget.style.borderColor = "var(--border)")}
              />
              <span style={{
                position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--mono)",
                pointerEvents: "none",
              }}>%</span>
            </div>
          </div>

          {/* Shipping & Handling */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{
              fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
              color: "var(--text-muted)", fontFamily: "var(--mono)",
            }}>
              Shipping &amp; Handling
            </label>
            <div style={{ position: "relative" }}>
              <span style={{
                position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)",
                fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--mono)",
                pointerEvents: "none",
              }}>$</span>
              <input
                type="number"
                min={0} step={0.01}
                value={s("shipping")}
                onChange={(e) => n("shipping", e.target.value)}
                placeholder="0.00"
                style={{
                  background: "var(--bg-card, rgba(255,255,255,0.04))",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "9px 13px 9px 26px",
                  fontSize: 13,
                  color: "var(--text)",
                  fontFamily: "inherit",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = "rgba(212,148,58,0.5)")}
                onBlur={(e) =>  (e.currentTarget.style.borderColor = "var(--border)")}
              />
            </div>
          </div>
        </div>

        {/* Overall margin note */}
        {Number(info.overallMargin) > 0 && (
          <div style={{
            marginTop: 10,
            padding: "8px 14px",
            borderRadius: 7,
            background: "rgba(212,148,58,0.06)",
            border: "1px solid rgba(212,148,58,0.18)",
            fontSize: 11.5,
            fontFamily: "var(--mono)",
            color: "var(--gold-light)",
            display: "flex", alignItems: "center", gap: 8,
          }}>
            <span style={{ opacity: 0.7 }}>▲</span>
            Overall margin of <strong>{info.overallMargin}%</strong> will be added on top of the subtotal (after per-item margins) to produce the final quote total.
          </div>
        )}
      </div>

      {/* ── Notes ──────────────────────────────────────────────────────── */}
      <div>
        <SectionLabel>Notes</SectionLabel>
        <div style={{ marginTop: 14 }}>
          <label style={{
            fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
            color: "var(--text-muted)", fontFamily: "var(--mono)", display: "block", marginBottom: 6,
          }}>
            Additional Notes
          </label>
        </div>
      </div>
    </div>
  );
}