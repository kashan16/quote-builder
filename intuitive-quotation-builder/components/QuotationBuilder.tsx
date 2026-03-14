"use client";

import ColumnMapper from "@/components/ColumnMapper";
import LineItemsTable from "@/components/LineItemsTable";
import QuoteInfoForm from "@/components/QuoteInfoForm";
import Stepper from "@/components/Stepper";
import SummaryCard from "@/components/SummaryCard";
import { useQuotationBuilder } from "@/hooks/useQuotationBuilder";
import Image from "next/image";
import { FaAngleLeft, FaAngleRight } from "react-icons/fa";
import DropZone from "./DropZone";

// ─── Icons ────────────────────────────────────────────────────────────────────
function SpinnerIcon({ size = 15 }: { size?: number }) {
  return (
    <svg className="spin" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────────
function Section({ title, subtitle, children, delay = 0 }: {
  title: string; subtitle?: string; children: React.ReactNode; delay?: number;
}) {
  return (
    <section className="fade-up" style={{ animationDelay: `${delay}s` }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{
          fontSize: 20, fontWeight: 700, color: "var(--text)",
          letterSpacing: "-0.01em", lineHeight: 1.3, marginBottom: subtitle ? 6 : 0,
        }}>
          {title}
        </h2>
        {subtitle && (
          <p style={{ fontSize: 13, color: "var(--text-muted)", fontFamily: "var(--mono)", lineHeight: 1.5 }}>
            {subtitle}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

// ─── Step Nav ─────────────────────────────────────────────────────────────────
function StepNav({ onBack, onNext, nextLabel = "Continue", nextDisabled = false, loading = false }: {
  onBack?: () => void; onNext?: () => void; nextLabel?: string;
  nextDisabled?: boolean; loading?: boolean;
}) {
  return (
    <div style={{
      marginTop: 36, display: "flex", alignItems: "center", justifyContent: "space-between",
      borderTop: "1px solid var(--border)", paddingTop: 28,
    }}>
      {onBack ? (
        <button className="btn btn-ghost" onClick={onBack} style={{ gap: 6 }}>
          <FaAngleLeft style={{ width: 14, height: 14 }} /> Back
        </button>
      ) : <span />}
      {onNext && (
        <button className="btn btn-amber" onClick={onNext} disabled={nextDisabled || loading}
          style={{ gap: 8, minWidth: 148 }}>
          {loading
            ? <><SpinnerIcon size={14} /> Processing…</>
            : <>{nextLabel} <FaAngleRight style={{ width: 13, height: 13 }} /></>}
        </button>
      )}
    </div>
  );
}

// ─── Sticky Summary Bar ───────────────────────────────────────────────────────
// Shows live Subtotal / Margin / Shipping / Tax / Quote Total as the user edits.
function StickySummaryBar({ lineItems, currency, taxRate, shipping, overallMargin }: {
  lineItems: { total?: unknown; qty?: unknown; unitPrice?: unknown; margin?: unknown }[];
  currency: string;
  taxRate: number | string;
  shipping: number | string;
  overallMargin: number | string;
}) {
  const num = (v: unknown) => { const n = Number(v); return isNaN(n) ? 0 : n; };

  const subtotal = lineItems.reduce((sum, item) => {
    const qty           = num(item.qty);
    const unitPrice     = num(item.unitPrice);
    const margin        = num(item.margin);
    const effectiveUnit = unitPrice * (1 + margin / 100);
    const lineTotal     = (item.total !== "" && item.total !== undefined)
      ? num(item.total)
      : effectiveUnit * qty;
    return sum + lineTotal;
  }, 0);

  const overallMarginPct  = num(overallMargin);
  const overallMarginAmt  = subtotal * (overallMarginPct / 100);
  const subtotalWithMargin = subtotal + overallMarginAmt;
  const shippingAmt       = num(shipping);
  const taxPercent        = num(taxRate);
  const taxAmt            = subtotalWithMargin * (taxPercent / 100);
  const quoteTotal        = subtotalWithMargin + shippingAmt + taxAmt;

  const fmt = (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const sep = (
    <div style={{ width: 1, alignSelf: "stretch", background: "var(--border-mid)", margin: "0 4px" }} />
  );

  return (
    <div style={{
      position: "sticky", bottom: 0, zIndex: 40,
      marginLeft: "calc(-50vw + 50%)", marginRight: "calc(-50vw + 50%)",
      background: "rgba(8, 11, 18, 0.92)",
      backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
      borderTop: "1px solid rgba(212,148,58,0.15)",
      boxShadow: "0 -12px 40px rgba(0,0,0,0.55), 0 -1px 0 rgba(255,255,255,0.04)",
    }}>
      {/* Gold shimmer top edge */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 1,
        background: "linear-gradient(90deg, transparent, rgba(212,148,58,0.55) 30%, rgba(245,196,106,0.8) 50%, rgba(212,148,58,0.55) 70%, transparent)",
      }} />

      <div style={{
        maxWidth: 1100, margin: "0 auto", padding: "13px 36px",
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24,
      }}>
        {/* Item count */}
        <div style={{ display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
          <div style={{
            width: 7, height: 7, borderRadius: "50%",
            background: "var(--gold-light)", boxShadow: "0 0 8px rgba(212,148,58,0.7)",
          }} />
          <span style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text-muted)", letterSpacing: "0.05em" }}>
            {lineItems.length} {lineItems.length === 1 ? "item" : "items"}
          </span>
        </div>

        {/* Financial breakdown */}
        <div style={{ display: "flex", alignItems: "stretch", flex: 1, justifyContent: "center" }}>

          {/* Subtotal */}
          <div style={{ padding: "0 24px", textAlign: "center" }}>
            <div style={{ fontSize: 9.5, fontFamily: "var(--mono)", color: "var(--text-dim)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 3 }}>
              Subtotal
            </div>
            <div className="mono" style={{ fontSize: 13.5, color: "var(--text-soft)", fontVariantNumeric: "tabular-nums" }}>
              {currency} {fmt(subtotal)}
            </div>
          </div>

          {/* Overall Margin — only when set */}
          {overallMarginPct > 0 && (
            <>
              {sep}
              <div style={{ padding: "0 24px", textAlign: "center" }}>
                <div style={{ fontSize: 9.5, fontFamily: "var(--mono)", color: "var(--text-dim)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 3 }}>
                  Margin ({overallMarginPct}%)
                </div>
                <div className="mono" style={{ fontSize: 13.5, color: "var(--gold-light)", fontVariantNumeric: "tabular-nums" }}>
                  + {currency} {fmt(overallMarginAmt)}
                </div>
              </div>
            </>
          )}

          {sep}

          {/* Shipping — always shown so user knows what they entered */}
          <div style={{ padding: "0 24px", textAlign: "center" }}>
            <div style={{ fontSize: 9.5, fontFamily: "var(--mono)", color: "var(--text-dim)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 3 }}>
              Shipping
            </div>
            <div className="mono" style={{ fontSize: 13.5, color: "var(--text-soft)", fontVariantNumeric: "tabular-nums" }}>
              {currency} {fmt(shippingAmt)}
            </div>
          </div>

          {/* Tax — only when a rate is set */}
          {taxPercent > 0 && (
            <>
              {sep}
              <div style={{ padding: "0 24px", textAlign: "center" }}>
                <div style={{ fontSize: 9.5, fontFamily: "var(--mono)", color: "var(--text-dim)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 3 }}>
                  Tax ({taxPercent}%)
                </div>
                <div className="mono" style={{ fontSize: 13.5, color: "var(--text-soft)", fontVariantNumeric: "tabular-nums" }}>
                  {currency} {fmt(taxAmt)}
                </div>
              </div>
            </>
          )}

          {sep}

          {/* Quote Total — hero */}
          <div style={{ padding: "0 24px", textAlign: "center" }}>
            <div style={{ fontSize: 9.5, fontFamily: "var(--mono)", color: "var(--gold-dim)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 3 }}>
              Quote Total
            </div>
            <div className="mono" style={{
              fontSize: 19, fontWeight: 800, color: "var(--gold-light)",
              fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em",
              textShadow: "0 0 20px rgba(212,148,58,0.45)",
            }}>
              {currency} {fmt(quoteTotal)}
            </div>
          </div>
        </div>

        {/* Tax / shipping note */}
        <div style={{
          fontSize: 10, fontFamily: "var(--mono)", color: "var(--text-dim)",
          textAlign: "right", flexShrink: 0, letterSpacing: "0.04em",
        }}>
          {taxPercent > 0 ? "incl. tax" : "ex. tax"}
        </div>
      </div>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function QuotationBuilder() {
  const {
    step, setStep, files, parsed, mappings, lineItems, quoteInfo, setQuoteInfo,
    isParsing, isGenerating, error, setError, activeFiles,
    handleFile, handleRemove, handleMappingChange, handleBuildItems,
    handleItemChange, handleItemDelete, handleItemAdd, handleGenerate,
  } = useQuotationBuilder();

  const canProceedStep1 = activeFiles.length > 0;
  const canProceedStep2 = mappings.some((m) => m !== null && m.description !== -1);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", paddingBottom: step === 3 ? 0 : 100 }}>

      {/* ── Header ──────────────────────────────────────────────────── */}
      <header style={{
        position: "sticky", top: 0, zIndex: 50,
        borderBottom: "1px solid var(--border)",
        background: "rgba(8, 11, 18, 0.88)",
        backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
        height: 64,
      }}>
        <div style={{
          maxWidth: 1100, margin: "0 auto", padding: "0 36px",
          height: "100%", display: "flex", alignItems: "center",
          justifyContent: "space-between", gap: 24,
        }}>
          <div style={{ display: "flex", alignItems: "center", height: "100%", flexShrink: 0 }}>
            <Image src="/logo2.png" alt="Logo" width={160} height={56}
              style={{ height: "100%", width: "auto", objectFit: "contain" }} priority />
          </div>
          <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
            <Stepper step={step} />
          </div>
          <div style={{ width: 140, display: "flex", justifyContent: "flex-end" }}>
            {isParsing && (
              <div style={{
                display: "flex", alignItems: "center", gap: 7,
                fontSize: 12, fontFamily: "var(--mono)", color: "var(--gold-light)",
                background: "rgba(212,148,58,0.08)", border: "1px solid rgba(212,148,58,0.2)",
                borderRadius: 20, padding: "5px 12px",
              }}>
                <SpinnerIcon size={12} /> Parsing…
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Main ────────────────────────────────────────────────────── */}
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "48px 36px 0" }}>

        {/* Error banner */}
        {error && (
          <div className="card fade-up" style={{
            padding: "14px 20px", marginBottom: 28,
            borderColor: "rgba(224,90,106,0.35)", background: "rgba(224,90,106,0.06)",
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 15, lineHeight: 1 }}>⚠</span>
              <span style={{ fontSize: 13, color: "var(--red)", fontFamily: "var(--mono)" }}>{error}</span>
            </div>
            <button className="btn btn-ghost"
              style={{ padding: "5px 12px", fontSize: 12, flexShrink: 0 }}
              onClick={() => setError("")}>Dismiss</button>
          </div>
        )}

        {/* ══ STEP 1: Upload ══════════════════════════════════════════ */}
        {step === 1 && (
          <Section
            title="Upload Source Files"
            subtitle="Import up to 3 Excel (.xlsx) files — line items will be mapped in the next step"
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 18 }}>
              {files.map((file, i) => (
                <DropZone key={i} index={i} file={file} onFile={handleFile} onRemove={handleRemove} />
              ))}
            </div>
            {!canProceedStep1 && (
              <p style={{ marginTop: 22, fontSize: 12, color: "var(--text-dim)", textAlign: "center", fontFamily: "var(--mono)", letterSpacing: "0.02em" }}>
                Upload at least one .xlsx file to continue
              </p>
            )}
            <StepNav
              onNext={() => setStep(2)}
              nextDisabled={!canProceedStep1 || isParsing}
              nextLabel="Map Columns"
              loading={isParsing}
            />
          </Section>
        )}

        {/* ══ STEP 2: Map Columns ══════════════════════════════════════ */}
        {step === 2 && (
          <Section
            title="Map Columns"
            subtitle="Match each file's columns to the corresponding field — only Description is required"
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {parsed.map((p, i) => {
                if (!p || !mappings[i]) return null;
                return (
                  <ColumnMapper
                    key={i} index={i}
                    fileName={p.fileName}
                    headers={p.headers}
                    mapping={mappings[i]!}
                    onChange={handleMappingChange}
                  />
                );
              })}
            </div>
            {!canProceedStep2 && (
              <p style={{ marginTop: 18, fontSize: 12, color: "var(--text-dim)", fontFamily: "var(--mono)", textAlign: "center" }}>
                Map at least the{" "}
                <em style={{ color: "var(--gold-light)", fontStyle: "normal", fontWeight: 600 }}>Description</em>{" "}
                column to continue
              </p>
            )}
            <StepNav
              onBack={() => setStep(1)}
              onNext={handleBuildItems}
              nextDisabled={!canProceedStep2}
              nextLabel="Review Items"
            />
          </Section>
        )}

        {/* ══ STEP 3: Review + Quote Details ══════════════════════════ */}
        {step === 3 && (
          <div style={{ display: "flex", flexDirection: "column" }}>

            <Section
              title="Review Line Items"
              subtitle="Edit quantities, prices, and service months — live totals update in the bar below"
              delay={0}
            >
              <div className="card" style={{ overflow: "hidden", width: "100%" }}>
                <LineItemsTable
                  items={lineItems}
                  overallMargin={quoteInfo.overallMargin ?? 0}
                  onChange={handleItemChange}
                  onDelete={handleItemDelete}
                  onAdd={handleItemAdd}
                />
              </div>
            </Section>

            <div className="divider" style={{ margin: "36px 0" }} />

            <Section
              title="Quote Details"
              subtitle="Partner, customer, and financial information for the final document"
              delay={0.05}
            >
              <div className="card" style={{ padding: "28px 32px" }}>
                <QuoteInfoForm
                  info={quoteInfo}
                  onChange={(key, value) => setQuoteInfo((prev) => ({ ...prev, [key]: value }))}
                />
              </div>
            </Section>

            <StepNav
              onBack={() => setStep(2)}
              onNext={handleGenerate}
              nextLabel="Generate Quotation"
              nextDisabled={lineItems.length === 0}
              loading={isGenerating}
            />

            {/* Spacer so content isn't hidden behind the sticky bar */}
            <div style={{ height: 72 }} />
          </div>
        )}

        {/* ══ STEP 4: Success ══════════════════════════════════════════ */}
        {step === 4 && (
          <div className="fade-up" style={{
            display: "flex", flexDirection: "column", alignItems: "center",
            paddingTop: 80, paddingBottom: 80, textAlign: "center",
          }}>
            <div className="pulse-green" style={{
              width: 72, height: 72, borderRadius: "50%",
              background: "radial-gradient(circle at 50% 30%, rgba(61,214,140,0.18), rgba(61,214,140,0.05))",
              border: "1px solid rgba(61,214,140,0.3)",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "var(--green)", marginBottom: 28,
              boxShadow: "0 0 32px rgba(61,214,140,0.12), 0 8px 20px rgba(0,0,0,0.4)",
            }}>
              <CheckIcon />
            </div>

            <h2 style={{ fontSize: 26, fontWeight: 700, color: "var(--text)", letterSpacing: "-0.02em", marginBottom: 10 }}>
              Quotation Generated
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-muted)", fontFamily: "var(--mono)", marginBottom: 40, lineHeight: 1.6 }}>
              <span style={{ color: "var(--gold-light)" }}>
                Intuitive-{quoteInfo.customerLegalName || "customer"}-{quoteInfo.projectName || "project"}-quote-{quoteInfo.quoteNumber}.xlsx
              </span>
              {" "}has been downloaded to your device
            </p>

            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn btn-ghost" onClick={() => setStep(3)}>← Back to Edit</button>
              <button className="btn btn-amber" onClick={() => window.location.reload()}>New Quotation</button>
            </div>

            <div style={{ maxWidth: 340, width: "100%", marginTop: 52 }}>
              <div style={{
                marginBottom: 14, fontSize: 10.5, fontWeight: 600,
                letterSpacing: "0.1em", textTransform: "uppercase",
                color: "var(--text-muted)", fontFamily: "var(--mono)",
              }}>
                Quote Summary
              </div>
              <SummaryCard
                lineItems={lineItems}
                currency={quoteInfo.currency}
                taxRate={quoteInfo.taxRate}
                shipping={quoteInfo.shipping}
                overallMargin={quoteInfo.overallMargin ?? 0}
              />
            </div>
          </div>
        )}
      </main>

      {/* Sticky bar — outside <main> to bleed full-width cleanly */}
      {step === 3 && (
        <StickySummaryBar
          lineItems={lineItems}
          currency={quoteInfo.currency ?? "USD"}
          taxRate={quoteInfo.taxRate ?? 0}
          shipping={quoteInfo.shipping ?? 0}
          overallMargin={quoteInfo.overallMargin ?? 0}
        />
      )}
    </div>
  );
}