"use client";

import { useCallback, useRef, useState } from "react";
import { IconFile, IconUpload, IconX } from "./Icons";

interface DropZoneProps {
  index: number;
  file: File | null;
  onFile: (index: number, file: File) => void;
  onRemove: (index: number) => void;
}

export default function DropZone({ index, file, onFile, onRemove }: DropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const f = e.dataTransfer.files?.[0];
      if (f && f.name.endsWith(".xlsx")) onFile(index, f);
    },
    [index, onFile]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFile(index, f);
  };

  return (
    <div
      className={`drop-zone${dragging ? " dragging" : ""}${file ? " has-file" : ""}`}
      style={{
        minHeight: 148,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "28px 20px",
        position: "relative",
      }}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !file && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        style={{ display: "none" }}
        onChange={handleFileSelect}
      />

      {/* Slot number badge — top-right */}
      <div
        style={{
          position: "absolute",
          top: 10,
          right: 12,
          fontSize: 10,
          fontFamily: "var(--mono)",
          fontWeight: 700,
          color: file ? "var(--gold-light)" : "var(--text-dim)",
          letterSpacing: "0.06em",
          transition: "color 0.2s",
        }}
      >
        {String(index + 1).padStart(2, "0")}
      </div>

      {file ? (
        /* ── Has file ─────────────────────────────────────────── */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            textAlign: "center",
            width: "100%",
          }}
        >
          {/* File icon with glow */}
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "var(--gold-glow)",
              border: "1px solid rgba(212,148,58,0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--gold-light)",
              boxShadow: "0 0 16px rgba(212,148,58,0.12)",
            }}
          >
            <IconFile />
          </div>

          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "var(--text)",
                lineHeight: 1.4,
                wordBreak: "break-all",
                maxWidth: 180,
              }}
            >
              {file.name}
            </div>
            <div
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                fontFamily: "var(--mono)",
                marginTop: 3,
              }}
            >
              {(file.size / 1024).toFixed(1)} KB
            </div>
          </div>

          <button
            className="btn btn-danger"
            style={{ padding: "5px 12px", fontSize: 11, gap: 5, marginTop: 2 }}
            onClick={(e) => { e.stopPropagation(); onRemove(index); }}
          >
            <IconX />
            Remove
          </button>
        </div>
      ) : (
        /* ── Empty slot ───────────────────────────────────────── */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          {/* Upload icon container */}
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "var(--surface3)",
              border: "1px solid var(--border-mid)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--text-dim)",
              transition: "all 0.2s",
            }}
          >
            <IconUpload />
          </div>

          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "var(--text-muted)",
                marginBottom: 4,
              }}
            >
              Source {index + 1}
            </div>
            <div
              style={{
                fontSize: 11,
                color: "var(--text-dim)",
                fontFamily: "var(--mono)",
              }}
            >
              Drop .xlsx or click to browse
            </div>
          </div>

          {index === 0 ? (
            <span className="tag tag-amber" style={{ marginTop: 2 }}>Required</span>
          ) : (
            <span className="tag tag-gray" style={{ marginTop: 2 }}>Optional</span>
          )}
        </div>
      )}
    </div>
  );
}