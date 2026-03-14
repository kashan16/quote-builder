from __future__ import annotations

import json
import re

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from builder import build_quotation
from models import GenerateRequest, ParsedSheet
from parser import list_sheets, merge_line_items, parse_xlsx

# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Quotation Builder API",
    description="Parse supplier XLSX files and generate styled quotations.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://intuitive-quotation-builder.vercel.app",
        "https://quotation-api.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Parse endpoints ───────────────────────────────────────────────────────────

@app.post(
    "/parse",
    response_model=ParsedSheet,
    summary="Parse an XLSX/CSV file",
    description=(
        "Upload a supplier quote or price list. "
        "Returns detected headers, raw rows, column mapping, and extracted line items."
    ),
)
async def parse_file(
    file: UploadFile = File(..., description="XLSX, XLS, XLSM, XLSB, or CSV file"),
    sheet: str | None = Form(default=None, description="Sheet name or 0-based index (default: first sheet)"),
    header_scan_limit: int = Form(default=30, ge=1, le=200, description="Max rows to scan for the header"),
    min_header_cells: int  = Form(default=2,  ge=1, le=50,  description="Min non-empty cells for a header row"),
) -> ParsedSheet:
    content = await file.read()

    # Resolve sheet param: None → 0, digit string → int, else keep as sheet name
    sheet_arg: str | int = 0
    if sheet is not None:
        sheet_arg = int(sheet) if sheet.lstrip("-").isdigit() else sheet

    try:
        return parse_xlsx(
            content=content,
            filename=file.filename or "upload.xlsx",
            sheet=sheet_arg,
            header_scan_limit=header_scan_limit,
            min_header_cells=min_header_cells,
        )
    except ValueError as exc:
        # parser raises ValueError with a JSON-serialised ParseErrorDetail body
        try:
            detail = json.loads(str(exc))
        except Exception:
            detail = {"code": "PARSE_FAILED", "message": str(exc)}
        raise HTTPException(status_code=422, detail=detail)


@app.post(
    "/parse/sheets",
    response_model=list[str],
    summary="List sheet names",
    description="Return all sheet names in a workbook without fully parsing it.",
)
async def get_sheet_names(
    file: UploadFile = File(...),
) -> list[str]:
    content = await file.read()
    try:
        return list_sheets(content)
    except Exception as exc:
        raise HTTPException(status_code=422, detail={"code": "PARSE_FAILED", "message": str(exc)})


@app.post(
    "/parse/multi",
    response_model=list[dict],
    summary="Parse multiple files and merge",
    description=(
        "Upload up to 5 XLSX files at once. "
        "Returns merged (and optionally deduplicated) line items across all sources."
    ),
)
async def parse_multi(
    files: list[UploadFile] = File(..., description="Up to 5 XLSX/CSV files"),
    dedup: bool = Form(default=False, description="Deduplicate identical rows across sources"),
) -> list[dict]:
    if len(files) > 5:
        raise HTTPException(status_code=400, detail="Maximum 5 files per request.")

    sources = []
    errors  = []

    for f in files:
        content = await f.read()
        try:
            parsed = parse_xlsx(content=content, filename=f.filename or "upload.xlsx")
            sources.append((parsed.line_items, f.filename or "upload"))
        except ValueError as exc:
            errors.append({"file": f.filename, "error": str(exc)})

    if errors and not sources:
        raise HTTPException(status_code=422, detail=errors)

    merged = merge_line_items(sources, dedup=dedup)
    return [item.model_dump() for item in merged]


# ── Generate endpoint ─────────────────────────────────────────────────────────

@app.post(
    "/generate-quote",
    summary="Generate a quotation XLSX",
    description="Accepts quote metadata and line items; returns a styled .xlsx file.",
    responses={
        200: {
            "content": {
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {}
            },
            "description": "Quotation XLSX file",
        }
    },
)
async def generate_quote(request: GenerateRequest) -> Response:
    valid_items = [i for i in request.line_items if i.description.strip()]
    if not valid_items:
        raise HTTPException(status_code=400, detail="No valid line items provided.")

    try:
        xlsx_bytes = build_quotation(request)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate quotation: {exc}",
        )

    def _slugify(s: str) -> str:
        """Convert a string to a lowercase hyphen-separated slug."""
        s = s.strip().lower()
        s = re.sub(r"[^\w\s-]", "", s)
        s = re.sub(r"[\s_]+", "-", s)
        return s or "unknown"

    customer_slug = _slugify(request.quote_info.customer_legal_name)
    project_slug  = _slugify(request.quote_info.project_name)
    quote_slug    = _slugify(request.quote_info.quote_number)
    filename = f"Intuitive-{customer_slug}-{project_slug}-quote-{quote_slug}.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ── Health check ──────────────────────────────────────────────────────────────

@app.get("/health", include_in_schema=False)
async def health() -> dict:
    return {"status": "ok"}