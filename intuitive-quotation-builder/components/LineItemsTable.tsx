import { LineItem } from "@/types";
import { IconX } from "./Icons";

interface LineItemsTableProps {
  items: LineItem[];
  overallMargin?: number | string;
  onChange: (index: number, field: keyof LineItem, value: string) => void;
  onDelete: (index: number) => void;
  onAdd: () => void;
}

export default function LineItemsTable({
  items,
  overallMargin = 0,
  onChange,
  onDelete,
  onAdd,
}: LineItemsTableProps) {
  const overallMarginPct = Number(overallMargin) || 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
      {/* Scrollable table wrapper */}
      <div style={{ overflowX: "auto", overflowY: "visible", width: "100%" }}>
        <table
          className="data-table"
          style={{
            width: "100%",
            minWidth: 900,
            tableLayout: "fixed",
            borderCollapse: "collapse",
          }}
        >
          <colgroup>
            <col style={{ width: 36 }} />   {/* # */}
            <col style={{ width: 80 }} />   {/* Source */}
            <col style={{ width: 110 }} />  {/* Mfr Part No. */}
            <col />                          {/* Description — flex */}
            <col style={{ width: 52 }} />   {/* Qty */}
            <col style={{ width: 52 }} />   {/* Unit */}
            <col style={{ width: 96 }} />   {/* Base Unit Price */}
            <col style={{ width: 72 }} />   {/* Margin % */}
            <col style={{ width: 108 }} />  {/* Effective Unit Price */}
            <col style={{ width: 100 }} />  {/* Line Total */}
            <col style={{ width: 72 }} />   {/* Svc Term */}
            <col style={{ width: 36 }} />   {/* Delete */}
          </colgroup>

          <thead>
            <tr>
              <th style={{ textAlign: "center", padding: "8px 4px" }}>#</th>
              <th style={{ padding: "8px 6px" }}>Source</th>
              <th style={{ padding: "8px 6px" }}>Mfr Part No.</th>
              <th style={{ padding: "8px 6px" }}>Description</th>
              <th style={{ textAlign: "center", padding: "8px 4px" }}>Qty</th>
              <th style={{ textAlign: "center", padding: "8px 4px" }}>Unit</th>
              <th style={{ textAlign: "right", padding: "8px 8px 8px 4px" }}>
                <span>Unit Price</span>
                <span style={{
                  display: "block", fontSize: 9, fontFamily: "var(--mono)",
                  color: "var(--text-dim)", fontWeight: 400, letterSpacing: "0.04em",
                  marginTop: 1,
                }}>base</span>
              </th>
              <th style={{ textAlign: "center", padding: "8px 4px" }}>
                <span>Margin</span>
                <span style={{
                  display: "block", fontSize: 9, fontFamily: "var(--mono)",
                  color: "var(--text-dim)", fontWeight: 400, letterSpacing: "0.04em",
                  marginTop: 1,
                }}>% / item</span>
              </th>
              <th style={{ textAlign: "right", padding: "8px 8px 8px 4px" }}>
                <span style={{ color: "var(--gold-light)" }}>Eff. Unit Price</span>
                <span style={{
                  display: "block", fontSize: 9, fontFamily: "var(--mono)",
                  color: "var(--text-dim)", fontWeight: 400, letterSpacing: "0.04em",
                  marginTop: 1,
                }}>w/ all margins</span>
              </th>
              <th style={{ textAlign: "right", padding: "8px 8px 8px 4px" }}>
                <span>Line Total</span>
                <span style={{
                  display: "block", fontSize: 9, fontFamily: "var(--mono)",
                  color: "var(--text-dim)", fontWeight: 400, letterSpacing: "0.04em",
                  marginTop: 1,
                }}>w/ all margins</span>
              </th>
              <th style={{ textAlign: "center", padding: "8px 4px" }}>
                <span>Svc.</span>
                <span style={{
                  display: "block", fontSize: 9, fontFamily: "var(--mono)",
                  color: "var(--text-dim)", fontWeight: 400, letterSpacing: "0.04em",
                  marginTop: 1,
                }}>mo.</span>
              </th>
              <th style={{ padding: "8px 4px" }} />
            </tr>
          </thead>

          <tbody>
            {items.map((item, i) => {
              const qty             = Number(item.qty)       || 0;
              const baseUnitPrice   = Number(item.unitPrice)  || 0;
              const itemMarginPct   = Number(item.margin)     || 0;

              // Effective unit price = base × (1 + itemMargin%) × (1 + overallMargin%)
              const effectiveUnitPrice = baseUnitPrice
                * (1 + itemMarginPct    / 100)
                * (1 + overallMarginPct / 100);
              const lineTotal = effectiveUnitPrice * qty;

              const hasAnyMargin = itemMarginPct > 0 || overallMarginPct > 0;

              const fmtNum = (n: number) =>
                n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

              const cellInp: React.CSSProperties = {
                width: "100%",
                boxSizing: "border-box",
                padding: "5px 6px",
                fontSize: 12,
              };

              return (
                <tr key={i}>

                  {/* # */}
                  <td style={{ textAlign: "center", padding: "0 4px" }}>
                    <span style={{
                      fontSize: 11, fontFamily: "var(--mono)",
                      color: "var(--text-dim)", fontVariantNumeric: "tabular-nums",
                    }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </td>

                  {/* Source */}
                  <td style={{ padding: "0 4px" }}>
                    <span
                      className="tag tag-gray"
                      style={{
                        fontSize: 10, maxWidth: "100%",
                        overflow: "hidden", textOverflow: "ellipsis",
                        whiteSpace: "nowrap", display: "block",
                      }}
                      title={item._source || undefined}
                    >
                      {item._source || "—"}
                    </span>
                  </td>

                  {/* Mfr Part No. */}
                  <td style={{ padding: "0 4px" }}>
                    <input
                      className="cell-inp"
                      style={cellInp}
                      placeholder="—"
                      value={item.mfrPart ?? ""}
                      onChange={(e) => onChange(i, "mfrPart", e.target.value)}
                    />
                  </td>

                  {/* Description */}
                  <td style={{ padding: "0 4px" }}>
                    <input
                      className="cell-inp"
                      style={cellInp}
                      placeholder="Enter description…"
                      value={item.description ?? ""}
                      onChange={(e) => onChange(i, "description", e.target.value)}
                    />
                  </td>

                  {/* Qty */}
                  <td style={{ padding: "0 4px" }}>
                    <input
                      className="cell-inp"
                      style={{ ...cellInp, textAlign: "center" }}
                      placeholder="0"
                      value={String(item.qty ?? "")}
                      onChange={(e) => onChange(i, "qty", e.target.value)}
                    />
                  </td>

                  {/* Unit */}
                  <td style={{ padding: "0 4px" }}>
                    <input
                      className="cell-inp"
                      style={{ ...cellInp, textAlign: "center" }}
                      placeholder="pcs"
                      value={item.unit ?? ""}
                      onChange={(e) => onChange(i, "unit", e.target.value)}
                    />
                  </td>

                  {/* Base Unit Price — editable */}
                  <td style={{ padding: "0 4px" }}>
                    <input
                      className="cell-inp mono"
                      style={{ ...cellInp, textAlign: "right" }}
                      placeholder="0.00"
                      value={String(item.unitPrice ?? "")}
                      onChange={(e) => onChange(i, "unitPrice", e.target.value)}
                    />
                  </td>

                  {/* Per-item margin % */}
                  <td style={{ padding: "0 4px" }}>
                    <div style={{ position: "relative" }}>
                      <input
                        className="cell-inp mono"
                        style={{ ...cellInp, textAlign: "center", paddingRight: 16 }}
                        placeholder="0"
                        type="number"
                        min={0}
                        step={0.1}
                        value={String(item.margin ?? "")}
                        onChange={(e) => onChange(i, "margin", e.target.value)}
                        title="Per-item margin % (stacks with overall margin)"
                      />
                      <span style={{
                        position: "absolute", right: 5, top: "50%",
                        transform: "translateY(-50%)",
                        fontSize: 9, color: "var(--text-dim)",
                        fontFamily: "var(--mono)", pointerEvents: "none",
                      }}>%</span>
                    </div>
                  </td>

                  {/* Effective Unit Price — read-only, shows final price sent to quote */}
                  <td style={{ padding: "0 8px 0 4px" }}>
                    <div
                      title={
                        hasAnyMargin
                          ? `${fmtNum(baseUnitPrice)} × (1 + ${itemMarginPct}%) × (1 + ${overallMarginPct}%) = ${fmtNum(effectiveUnitPrice)}`
                          : undefined
                      }
                      style={{
                        textAlign: "right",
                        fontFamily: "var(--mono)",
                        fontSize: 12,
                        color: hasAnyMargin ? "var(--gold-light)" : "var(--text-soft)",
                        fontVariantNumeric: "tabular-nums",
                        whiteSpace: "nowrap",
                        userSelect: "all",
                        padding: "5px 0",
                      }}
                    >
                      {fmtNum(effectiveUnitPrice)}
                    </div>
                  </td>

                  {/* Line Total — read-only */}
                  <td style={{ padding: "0 8px 0 4px" }}>
                    <div
                      style={{
                        textAlign: "right",
                        fontFamily: "var(--mono)",
                        fontSize: 12,
                        color: hasAnyMargin ? "var(--gold-light)" : "var(--text-soft)",
                        fontVariantNumeric: "tabular-nums",
                        whiteSpace: "nowrap",
                        userSelect: "all",
                        padding: "5px 0",
                      }}
                    >
                      {fmtNum(lineTotal)}
                    </div>
                  </td>

                  {/* Service Term (months) */}
                  <td style={{ padding: "0 4px" }}>
                    <input
                      className="cell-inp mono"
                      style={{ ...cellInp, textAlign: "center" }}
                      placeholder="—"
                      type="number"
                      min={0}
                      step={1}
                      value={String(item.serviceMonths ?? "")}
                      onChange={(e) => onChange(i, "serviceMonths", e.target.value)}
                      title="Service term in months (e.g. 12 = 1 year)"
                    />
                  </td>

                  {/* Delete */}
                  <td style={{ textAlign: "center", padding: "0 4px" }}>
                    <button
                      onClick={() => onDelete(i)}
                      title="Delete row"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 24,
                        height: 24,
                        borderRadius: 5,
                        border: "none",
                        background: "transparent",
                        color: "var(--text-dim)",
                        cursor: "pointer",
                        transition: "color 0.15s, background 0.15s",
                        padding: 0,
                        flexShrink: 0,
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.color = "var(--red)";
                        (e.currentTarget as HTMLButtonElement).style.background = "var(--red-glow)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.color = "var(--text-dim)";
                        (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                      }}
                    >
                      <IconX />
                    </button>
                  </td>
                </tr>
              );
            })}

            {/* Empty state */}
            {items.length === 0 && (
              <tr>
                <td
                  colSpan={12}
                  style={{
                    textAlign: "center",
                    padding: "40px 20px",
                    color: "var(--text-dim)",
                    fontFamily: "var(--mono)",
                    fontSize: 12,
                    letterSpacing: "0.04em",
                  }}
                >
                  No line items yet — add a row below
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div style={{
        padding: "10px 14px",
        borderTop: "1px solid var(--border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: "rgba(255,255,255,0.01)",
        flexShrink: 0,
      }}>
        <button
          className="btn btn-ghost"
          onClick={onAdd}
          style={{ padding: "6px 14px", fontSize: 12, gap: 6 }}
        >
          <span style={{ fontSize: 16, lineHeight: 1, marginTop: -1 }}>+</span>
          Add Row
        </button>

        {items.length > 0 && (
          <span style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text-dim)" }}>
            {items.length} item{items.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>
    </div>
  );
}