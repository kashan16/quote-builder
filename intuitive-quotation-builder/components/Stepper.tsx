import { IconCheck } from "./Icons";

type Step = { n: number; label: string };

interface StepperProps {
  step: number;
}

const steps: Step[] = [
  { n: 1, label: "Upload Files" },
  { n: 2, label: "Map Columns" },
  { n: 3, label: "Review & Info" },
  { n: 4, label: "Generate" },
];

export default function Stepper({ step }: StepperProps) {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      {steps.map((s, i) => {
        const state = step === s.n ? "active" : step > s.n ? "done" : "idle";

        return (
          <div key={s.n} style={{ display: "flex", alignItems: "center" }}>
            {/* Step */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className={`step-dot ${state}`}>
                {step > s.n ? <IconCheck /> : s.n}
              </div>

              <span
                style={{
                  fontSize: 12,
                  fontWeight: state === "active" ? 600 : 500,
                  whiteSpace: "nowrap",
                  letterSpacing: "0.01em",
                  transition: "color 0.2s",
                  color:
                    state === "active"
                      ? "var(--gold-light)"
                      : state === "done"
                      ? "var(--text-muted)"
                      : "var(--text-dim)",
                }}
              >
                {s.label}
              </span>
            </div>

            {/* Connector */}
            {i < steps.length - 1 && (
              <div
                className={`step-line${step > s.n ? " done" : ""}`}
                style={{ width: 32, margin: "0 10px" }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}