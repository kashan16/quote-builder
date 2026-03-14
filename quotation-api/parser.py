from __future__ import annotations

import re
from io import BytesIO
from typing import Any

import pandas as pd
import openpyxl

from models import ColumnMapping, LineItem, ParsedSheet, ParseErrorDetail

# ── Constants ────────────────────────────────────────────────────────────────

SUPPORTED_EXTENSIONS = {".xlsx", ".xls", ".xlsm", ".xlsb", ".csv"}

# ── Line-number / row-counter column patterns ─────────────────────────────────
# Columns matching these are sequential item numbers ("01", "02" …), not data.
# They are identified first and excluded from all field mapping.
LINE_NUMBER_PATTERNS: list[re.Pattern] = [
    re.compile(p, re.IGNORECASE) for p in [
        r"^#$",
        r"^no\.?$",
        r"^sno\.?$",
        r"^s\.?\s*no\.?$",
        r"^sl\.?\s*no\.?$",
        r"^sr\.?\s*no\.?$",
        r"^item\s*#$",
        r"^item\s*no\.?$",
        r"^line\s*#$",
        r"^line\s*no\.?$",
        r"^seq\.?$",
        r"^sequence$",
        r"^row\s*#$",
        r"^pos\.?$",          # "Pos" / "Position" used in German/EU quotes
        r"^position$",
    ]
]

# ── Header keyword patterns (used for header-row scoring) ─────────────────────
# A row whose cells match many of these is likely the real header.
_HEADER_KEYWORDS: list[re.Pattern] = [
    re.compile(p, re.IGNORECASE) for p in [
        r"desc", r"item", r"qty", r"quant", r"price", r"rate",
        r"amount", r"total", r"unit", r"sku", r"code", r"part",
        r"particular", r"product", r"service", r"value", r"cost",
        r"discount", r"tax", r"hsn", r"sac", r"uom", r"remarks",
    ]
]

# ── Column field patterns ─────────────────────────────────────────────────────
# Rules:
#   • Earlier entries in each list score HIGHER (more specific → preferred).
#   • Bare generic words like "item" or "product" are intentionally absent from
#     "description" — they're too broad and steal columns like "Item #".
#   • "ext price" must rank above "ext msrp" in total (MSRP is list price, not
#     the billed amount).

COLUMN_PATTERNS: dict[str, list[re.Pattern]] = {
    # ── Part / manufacturer part number ───────────────────────────────────────
    # "mfr_part" captures the manufacturer's own part number (OEM reference).
    # "sku" captures internal/reseller part codes.
    # Both are retained; mfr_part takes priority so it appears in C_SKU.
    "mfr_part": [
        re.compile(p, re.IGNORECASE) for p in [
            r"^mfr\.?\s*part[\s_#]*(?:no\.?|number|#)?$",   # "Mfr. Part #", "Mfr Part No"
            r"^manufacturer[\s_\-]*part[\s_#]*(?:no\.?|number|#)?$",
            r"^mfg\.?\s*part[\s_#]*(?:no\.?|number|#)?$",   # "Mfg. Part #"
            r"^oem[\s_\-]*part[\s_#]*(?:no\.?|number|#)?$", # "OEM Part Number"
            r"^vendor[\s_\-]*part[\s_#]*(?:no\.?|number|#)?$",
            r"^mfr\.?\s*(?:no\.?|number|#)$",               # "Mfr. No."
            r"^manufacturer[\s_\-]*(?:no\.?|number|#)$",
            r"mfr[\s_\.]part",                               # broad fallback
            r"manufacturer[\s_\-]part",
        ]
    ],
    "sku": [
        re.compile(p, re.IGNORECASE) for p in [
            r"^part[\s_\-]*(?:no\.?|number|#)$",            # "Part No", "Part Number", "Part #"
            r"^part#$",
            r"^p/?n$",                                       # "P/N", "PN"
            r"^sku$",
            r"^item[\s_\-]*(?:no\.?|number|#|code)$",       # "Item No", "Item Code"
            r"^product[\s_\-]*(?:no\.?|number|#|code)$",    # "Product Code"
            r"^model[\s_\-]*(?:no\.?|number|#)$",           # "Model No"
            r"^catalog[\s_\-]*(?:no\.?|number|#)?$",        # "Catalog #"
            r"^code$",
            r"^ref\.?\s*(?:no\.?|number|#)?$",              # "Ref #", "Ref No"
            r"^hsn$",
            r"^sac$",
            r"^barcode$",
            r"^upc$",
            r"^mpn$",                                        # "MPN" (manufacturer part number abbreviation)
            r"part[\s_]?no",                                 # broad fallback
            r"^id$",
        ]
    ],
    "description": [
        re.compile(p, re.IGNORECASE) for p in [
            r"^desc(?:ription)?$",                       # exact "Description"
            r"desc(?:ription)?[\s_\-]*(?:and|&)?[\s_\-]*(?:product|item|info)?",
            r"item[\s_\-]*desc(?:ription)?",             # "Item Description"
            r"product[\s_\-]*desc(?:ription)?",          # "Product Description"
            r"service[\s_\-]*desc(?:ription)?",          # "Service Description"
            r"goods[\s_\-]*desc(?:ription)?",
            r"work[\s_\-]*desc(?:ription)?",
            r"^particular",
            r"^narration$",
            r"^material$",
            r"^detail$",
            r"^name$",
            # broad fallbacks — only reached if nothing above matched
            r"desc",
            r"particular",
            r"narration",
            r"detail",
            r"material",
        ]
    ],
    "qty": [
        re.compile(p, re.IGNORECASE) for p in [
            r"^qty$",
            r"^quantity$",
            r"^nos?\.?$",
            r"^pcs$",
            r"^units?$",
            r"^count$",
            r"qty",
            r"quant",
        ]
    ],
    "unit": [
        re.compile(p, re.IGNORECASE) for p in [
            r"^unit$",
            r"^uom$",
            r"^u\.?o\.?m",
            r"^measure$",
            r"^metric$",
        ]
    ],
    "unit_price": [
        re.compile(p, re.IGNORECASE) for p in [
            r"unit[\s_\-]*price",
            r"unit[\s_\-]*rate",
            r"unit[\s_\-]*cost",
            r"^rate$",
            r"^price$",               # plain "Price" — but NOT "Ext Price" (caught by total)
            r"^cost$",
            r"^u\.?p\.?$",
            r"per[\s_\-]*unit",
            r"^mrp$",
        ]
    ],
    "total": [
        re.compile(p, re.IGNORECASE) for p in [
            r"^total$",
            r"^amount$",
            r"line[\s_\-]*total",
            r"^value$",
            r"ext(?:ended)?[\s_\-]*(?:price|amount|value)",  # "Ext Price" / "Extended Price"
            r"net[\s_\-]*amount",
            r"taxable[\s_\-]*value",
            r"^gross$",
            r"extended",
            r"ext(?:ended)?[\s_\-]*msrp",    # "Ext MSRP" — last resort, real price preferred
        ]
    ],
    "service_months": [
        re.compile(p, re.IGNORECASE) for p in [
            r"service[\s_\-]*months?",
            r"subscription[\s_\-]*term",
            r"^term$",
            r"^months?$",
            r"^duration$",
            r"^period$",
        ]
    ],
}


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_extension(filename: str) -> str:
    parts = filename.rsplit(".", 1)
    return f".{parts[-1].lower()}" if len(parts) > 1 else ""


def _parse_numeric(value: Any) -> float | None:
    """Convert messy cell values to float.

    Handles: currency symbols, EU thousands (1.234,56), accounting negatives (1,234.56).
    Returns None if unparseable.
    """
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return None if pd.isna(value) else float(value)
    if isinstance(value, bool):
        return None

    s = str(value).strip()
    if not s:
        return None

    # Accounting negative: (1,234.56) → -1234.56
    if s.startswith("(") and s.endswith(")"):
        s = "-" + s[1:-1]

    # Strip currency symbols and whitespace
    s = re.sub(r"[$€£¥₹₩₽\s]", "", s)

    # Strip trailing %
    is_percent = s.endswith("%")
    if is_percent:
        s = s[:-1]

    # EU style: 1.234,56
    if re.match(r"^-?\d{1,3}(\.\d{3})+(,\d+)?$", s):
        s = s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(",", "")

    try:
        result = float(s)
        return result / 100 if is_percent else result
    except ValueError:
        return None


def _clean_description(text: str) -> str:
    """Return the first meaningful line of a (possibly multiline) description.

    Supplier cells often pack extra boilerplate after a newline, e.g.:
        "MULTI GIG WIFI 6 AP\nProduct stocked by manufacturer. Delivery times vary."
    We keep only the first non-empty line so the quotation stays concise.
    """
    if not text:
        return text
    # Handle both real newlines and the escaped literal \n
    lines = re.split(r"\n|\\n", text)
    for line in lines:
        cleaned = line.strip()
        if cleaned:
            return cleaned
    return text.strip()


def _score_header_row(row: list[Any]) -> int:
    """Score a candidate header row by how many cells look like column labels."""
    score = 0
    for cell in row:
        if cell is None:
            continue
        s = str(cell).strip().lower()
        if not s:
            continue
        # Reward cells that match known header keywords
        if any(p.search(s) for p in _HEADER_KEYWORDS):
            score += 2
        # Extra reward for short cells (headers are rarely sentences)
        if len(s) <= 30:
            score += 1
    return score


def _detect_header_row(rows: list[list[Any]], scan_limit: int = 30, min_cells: int = 2) -> int:
    """Return the index of the most likely header row within the first *scan_limit* rows.

    Strategy (two-pass):
    1. Collect all candidate rows that have ≥ min_cells non-empty values.
    2. Among candidates, pick the one with the highest header-keyword score.
       Ties are broken by whichever appears first (prefer earlier rows).
    """
    best_idx   = 0
    best_score = -1

    for i, row in enumerate(rows[:scan_limit]):
        non_empty = sum(1 for c in row if c is not None and str(c).strip() != "")
        if non_empty < min_cells:
            continue
        score = _score_header_row(row)
        if score > best_score:
            best_score = score
            best_idx   = i

    return best_idx


def _deduplicate_headers(headers: list[str]) -> list[str]:
    seen: dict[str, int] = {}
    result = []
    for h in headers:
        count = seen.get(h, 0) + 1
        seen[h] = count
        result.append(h if count == 1 else f"{h}_{count}")
    return result


def _detect_mapping(headers: list[str]) -> ColumnMapping:
    """Map logical fields to column indices using a scored, conflict-free assignment.

    Improvements over the old approach
    ────────────────────────────────────
    1. Line-number columns ("Item #", "Sr. No", "#", …) are identified first and
       excluded entirely — they are never confused with the description field.
    2. Every (field, column) pair gets a score: earlier patterns (more specific)
       score higher; an exact full-string match earns an extra bonus.
    3. Assignments are made globally in descending score order, so the highest-
       confidence match always wins regardless of field iteration order.
    4. Positional fallbacks are applied last and only to unassigned fields.
    """
    lower = [h.lower().strip() for h in headers]

    # ── Step 1: identify and quarantine line-number columns ──────────────────
    line_num_cols: set[int] = set()
    for i, h in enumerate(lower):
        if any(p.search(h) for p in LINE_NUMBER_PATTERNS):
            line_num_cols.add(i)

    # ── Step 2: score every (field, col) pair ────────────────────────────────
    # score = (patterns_in_field - pattern_index) * 10 + exact_bonus
    # This keeps scores comparable across fields of different sizes.
    scored: list[tuple[float, str, int]] = []

    for field, patterns in COLUMN_PATTERNS.items():
        n = len(patterns)
        for i, h in enumerate(lower):
            if i in line_num_cols:
                continue
            for j, pat in enumerate(patterns):
                if pat.search(h):
                    base         = (n - j) * 10
                    exact_bonus  = 15 if re.fullmatch(pat.pattern, h) else 0
                    scored.append((base + exact_bonus, field, i))
                    break  # one pattern match per (field, col)

    # ── Step 3: greedy assignment — best score first, no conflicts ───────────
    scored.sort(key=lambda x: -x[0])
    mapping: dict[str, int] = {k: -1 for k in COLUMN_PATTERNS}
    used:    set[int]        = set()

    for _score, field, col in scored:
        if mapping[field] == -1 and col not in used:
            mapping[field] = col
            used.add(col)

    # ── Step 4: positional fallbacks for still-unassigned critical fields ────
    free = [
        i for i in range(len(headers))
        if i not in used and i not in line_num_cols
    ]

    if mapping["description"] == -1 and free:
        mapping["description"] = free.pop(0)
    if mapping["qty"] == -1 and free:
        mapping["qty"] = free.pop(0)
    if mapping["unit_price"] == -1 and free:
        mapping["unit_price"] = free.pop(0) if free else -1
    if mapping["total"] == -1 and free:
        mapping["total"] = free[-1] if free else -1  # prefer last free col

    return ColumnMapping(**mapping)


def _extract_line_items(
    data_rows: list[list[Any]],
    mapping: ColumnMapping,
    source_name: str = "",
) -> list[LineItem]:
    items: list[LineItem] = []

    def get(row: list[Any], idx: int) -> Any:
        return row[idx] if 0 <= idx < len(row) else None

    for row in data_rows:
        raw_desc = get(row, mapping.description)
        raw_text = str(raw_desc).strip() if raw_desc is not None else ""
        # ── FIX: clean multiline descriptions, keep only first meaningful line ──
        description = _clean_description(raw_text)
        if not description:
            continue

        qty        = _parse_numeric(get(row, mapping.qty))
        unit_price = _parse_numeric(get(row, mapping.unit_price))
        total      = _parse_numeric(get(row, mapping.total))

        # Derive total if missing
        if total is None and qty is not None and unit_price is not None:
            total = round(qty * unit_price, 2)

        raw_months = get(row, mapping.service_months)
        svc_months: int | str = ""
        if raw_months is not None:
            parsed_m = _parse_numeric(raw_months)
            svc_months = int(parsed_m) if parsed_m is not None else str(raw_months).strip()

        items.append(LineItem(
            mfr_part       = str(get(row, mapping.mfr_part) or "").strip(),
            sku            = str(get(row, mapping.sku) or "").strip(),
            description    = description,
            qty            = qty if qty is not None else "",
            unit           = str(get(row, mapping.unit) or "").strip(),
            unit_price     = unit_price if unit_price is not None else "",
            total          = total if total is not None else "",
            service_months = svc_months,
            source         = source_name,
        ))

    return items


# ── Public API ────────────────────────────────────────────────────────────────

def parse_xlsx(
    content: bytes,
    filename: str,
    sheet: str | int = 0,
    header_scan_limit: int = 30,
    min_header_cells: int = 2,
) -> ParsedSheet:
    """Parse an uploaded XLSX/XLS/CSV file.

    Args:
        content:           Raw file bytes.
        filename:          Original filename (used for extension detection).
        sheet:             Sheet name or 0-based index. Default: first sheet.
        header_scan_limit: How many rows to scan for the header. Default: 30.
        min_header_cells:  Min non-empty cells required for a header row. Default: 2.

    Returns:
        ParsedSheet with headers, raw data_rows, detected mapping, and line_items.

    Raises:
        ValueError with a ParseErrorDetail-serialisable message on failure.
    """
    ext = _get_extension(filename)
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(ParseErrorDetail(
            code="INVALID_FILE_TYPE",
            message=f'Unsupported file type "{ext}". Expected: {", ".join(SUPPORTED_EXTENSIONS)}.',
        ).model_dump_json())

    buf = BytesIO(content)

    # ── Load workbook to enumerate sheets & raw rows ──────────────────────────
    try:
        wb = openpyxl.load_workbook(buf, read_only=True, data_only=True)
    except Exception as e:
        raise ValueError(ParseErrorDetail(
            code="PARSE_FAILED",
            message=f"Could not open workbook: {e}",
        ).model_dump_json())

    sheet_names = wb.sheetnames
    if not sheet_names:
        raise ValueError(ParseErrorDetail(
            code="EMPTY_FILE", message="Workbook contains no sheets.",
        ).model_dump_json())

    if isinstance(sheet, int):
        if sheet < 0 or sheet >= len(sheet_names):
            raise ValueError(ParseErrorDetail(
                code="SHEET_NOT_FOUND",
                message=f"Sheet index {sheet} out of range. Available: {sheet_names}.",
            ).model_dump_json())
        sheet_name = sheet_names[sheet]
    else:
        if sheet not in sheet_names:
            raise ValueError(ParseErrorDetail(
                code="SHEET_NOT_FOUND",
                message=f'Sheet "{sheet}" not found. Available: {sheet_names}.',
            ).model_dump_json())
        sheet_name = sheet

    ws = wb[sheet_name]

    # ── Read all rows (including empty-ish ones for header scan) ──────────────
    all_rows: list[list[Any]] = []
    for row in ws.iter_rows(values_only=True):
        all_rows.append(list(row))

    wb.close()

    if not all_rows:
        raise ValueError(ParseErrorDetail(
            code="EMPTY_FILE",
            message=f'Sheet "{sheet_name}" is empty.',
        ).model_dump_json())

    # ── Detect header row ─────────────────────────────────────────────────────
    header_idx = _detect_header_row(all_rows, header_scan_limit, min_header_cells)
    raw_headers = all_rows[header_idx]

    headers = _deduplicate_headers([
        str(h).strip() if h is not None else f"Col {i + 1}"
        for i, h in enumerate(raw_headers)
    ])

    # ── Build data rows — skip blank rows ─────────────────────────────────────
    data_rows: list[list[Any]] = []
    for row in all_rows[header_idx + 1:]:
        cleaned = [
            None if (c is None or str(c).strip() == "") else c
            for c in row
        ]
        # Pad/trim to match header length
        cleaned = (cleaned + [None] * len(headers))[: len(headers)]
        if any(c is not None for c in cleaned):
            data_rows.append(cleaned)

    # ── Detect column mapping & extract line items ────────────────────────────
    mapping    = _detect_mapping(headers)
    line_items = _extract_line_items(data_rows, mapping, source_name=filename)

    # Serialise data_rows to JSON-safe types
    safe_rows = [
        [
            (
                c.isoformat() if hasattr(c, "isoformat")
                else bool(c) if isinstance(c, bool)
                else float(c) if isinstance(c, (int, float)) and not isinstance(c, bool)
                else str(c) if c is not None
                else None
            )
            for c in row
        ]
        for row in data_rows
    ]

    return ParsedSheet(
        sheet_name=sheet_name,
        headers=headers,
        data_rows=safe_rows,
        mapping=mapping,
        line_items=line_items,
    )


def list_sheets(content: bytes) -> list[str]:
    """Return sheet names without fully parsing the workbook."""
    buf = BytesIO(content)
    wb  = openpyxl.load_workbook(buf, read_only=True)
    names = wb.sheetnames
    wb.close()
    return names


def merge_line_items(
    sources: list[tuple[list[LineItem], str]],
    dedup: bool = False,
) -> list[LineItem]:
    """Merge line items from multiple sources, optionally deduplicating."""
    merged: list[LineItem] = []
    for items, source_name in sources:
        for item in items:
            merged.append(item.model_copy(update={"source": source_name}))

    if not dedup:
        return merged

    seen: dict[str, int] = {}  # key → index in deduped
    deduped: list[LineItem] = []

    for item in merged:
        # Prefer mfr_part as the canonical identifier; fall back to sku,
        # then description+price so truly different items never collapse.
        if item.mfr_part:
            key = f"mfr:{item.mfr_part.upper()}"
        elif item.sku:
            key = f"sku:{item.sku.upper()}"
        else:
            key = f"desc:{item.description.lower()}|price:{item.unit_price}"

        if key in seen:
            existing = deduped[seen[key]]
            if item.source not in existing.source:
                deduped[seen[key]] = existing.model_copy(
                    update={"source": f"{existing.source} | {item.source}"}
                )
        else:
            seen[key] = len(deduped)
            deduped.append(item)

    return deduped