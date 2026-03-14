import { ColumnMapping } from "@/types";

type FieldKey = keyof ColumnMapping;

interface ColumnMapperProps {
  index: number;
  fileName: string;
  headers: string[];
  mapping: ColumnMapping;
  onChange: (fileIndex: number, field: FieldKey, columnIndex: number) => void;
}

// All seven mappable fields — serviceMonths matches LineItem.serviceMonths
// and ColumnMapping.serviceMonths in types.ts.
const fields: { key: FieldKey; label: string; required?: boolean }[] = [
  { key: "description",   label: "Description / Item Name", required: true },
  { key: "qty",           label: "Quantity" },
  { key: "unit",          label: "Unit (pcs / kg / etc.)" },
  { key: "unitPrice",     label: "Unit Price" },
  { key: "total",         label: "Total / Amount" },
  { key: "mfrPart",       label: "Mfr Part Number" },
  { key: "serviceMonths", label: "Service Term (months)" },  // ← added
];

export default function ColumnMapper({
  index,
  fileName,
  headers,
  mapping,
  onChange,
}: ColumnMapperProps) {
  return (
    <div
      className="card fade-up"
      style={{
        padding: "24px 28px 28px",
        animationDelay: `${index * 0.07}s`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Ambient glow */}
      <div
        aria-hidden
        style={{
          position: "absolute", top: -40, left: -20,
          width: 180, height: 180, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(212,148,58,0.06) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 22 }}>

        {/* Index badge */}
        <div style={{
          width: 28, height: 28, borderRadius: "50%",
          background: "linear-gradient(145deg, var(--gold-light), var(--gold))",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 11, fontWeight: 800, color: "#080b12",
          fontFamily: "var(--mono)", flexShrink: 0,
          boxShadow: "0 2px 8px rgba(212,148,58,0.35)",
        }}>
          {index + 1}
        </div>

        {/* File name */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 13.5, fontWeight: 700, color: "var(--text)",
            lineHeight: 1.3, overflow: "hidden",
            textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {fileName}
          </div>
          <div style={{
            fontSize: 11, color: "var(--text-muted)",
            fontFamily: "var(--mono)", marginTop: 1,
          }}>
            {headers.length} columns detected
          </div>
        </div>

        <span className="tag tag-amber" style={{ flexShrink: 0 }}>
          Source {index + 1}
        </span>
      </div>

      {/* ── Separator ──────────────────────────────────────────── */}
      <div className="divider divider-tight" style={{ margin: "0 0 22px" }} />

      {/* ── Mapping grid ───────────────────────────────────────── */}
      {/* 3-col for 6 common fields; Service Term spans to end naturally */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: "16px 20px",
      }}>
        {fields.map((field) => {
          const isMapped =
            mapping[field.key] !== undefined && mapping[field.key] !== -1;

          return (
            <div key={field.key} style={{ display: "flex", flexDirection: "column" }}>
              <label className="label" style={{ marginBottom: 7 }}>
                {field.label}
                {field.required && (
                  <span style={{ marginLeft: 4, color: "var(--gold-light)", fontSize: 12 }}>
                    ✦
                  </span>
                )}
              </label>

              <div style={{ position: "relative" }}>
                <select
                  className="inp"
                  value={mapping[field.key] === -1 ? "" : mapping[field.key]}
                  onChange={(e) =>
                    onChange(
                      index,
                      field.key,
                      e.target.value === "" ? -1 : parseInt(e.target.value),
                    )
                  }
                  style={isMapped ? {
                    borderColor: "rgba(212,148,58,0.35)",
                    background:  "rgba(212,148,58,0.04)",
                  } : {}}
                >
                  <option value="">— Not mapped —</option>
                  {headers.map((header, i) => (
                    <option key={i} value={i}>
                      {header || `Column ${i + 1}`}
                    </option>
                  ))}
                </select>

                {/* Mapped indicator dot */}
                {isMapped && (
                  <span style={{
                    position: "absolute", top: "50%", right: 38,
                    transform: "translateY(-50%)",
                    width: 6, height: 6, borderRadius: "50%",
                    background: "var(--gold-light)",
                    boxShadow: "0 0 6px rgba(212,148,58,0.6)",
                    pointerEvents: "none",
                  }} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Footer hint ────────────────────────────────────────── */}
      <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          width: 6, height: 6, borderRadius: "50%",
          background: "var(--gold-light)", boxShadow: "0 0 6px rgba(212,148,58,0.6)",
          display: "inline-block", flexShrink: 0,
        }} />
        <span style={{
          fontSize: 11, color: "var(--text-dim)", fontFamily: "var(--mono)",
        }}>
          Fields marked{" "}
          <span style={{ color: "var(--gold-light)" }}>✦</span> are required
        </span>
      </div>
    </div>
  );
}