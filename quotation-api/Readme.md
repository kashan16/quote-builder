# Quotation Builder API

A FastAPI service that parses supplier XLSX quote files and generates styled quotation spreadsheets. Designed to replace browser-side SheetJS parsing with a robust, server-side Python pipeline.

---

## Table of Contents

- [Quotation Builder API](#quotation-builder-api)
  - [Table of Contents](#table-of-contents)
  - [Requirements](#requirements)
  - [Installation](#installation)
  - [Running the Server](#running-the-server)
  - [Project Structure](#project-structure)
  - [API Reference](#api-reference)
    - [POST /parse](#post-parse)
    - [POST /parse/sheets](#post-parsesheets)
    - [POST /parse/multi](#post-parsemulti)
    - [POST /generate-quote](#post-generate-quote)
    - [GET /health](#get-health)
  - [Data Models](#data-models)
    - [`ColumnMapping`](#columnmapping)
    - [`LineItem`](#lineitem)
    - [`QuoteInfo`](#quoteinfo)
  - [Error Handling](#error-handling)
  - [Frontend Integration](#frontend-integration)
  - [Column Detection Logic](#column-detection-logic)

---

## Requirements

- Python 3.11+
- pip

---

## Installation

```bash
# Clone and enter the project directory
cd quote-api

# Create a virtual environment
python -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

**requirements.txt**
```
fastapi>=0.111.0
uvicorn[standard]>=0.29.0
python-multipart>=0.0.9
openpyxl>=3.1.2
pandas>=2.2.0
pydantic>=2.7.0
```

---

## Running the Server

```bash
# Development (auto-reloads on file changes)
uvicorn main:app --reload --port 8000

# Production
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

Interactive API docs are available at **http://localhost:8000/docs** once the server is running. You can test every endpoint directly in the browser there without any extra tooling.

---

## Project Structure

```
quote-api/
├── main.py          # FastAPI app, route definitions, CORS config
├── parser.py        # XLSX/CSV parsing, header detection, column mapping
├── builder.py       # Quotation XLSX generation with openpyxl
├── models.py        # Pydantic schemas shared across all modules
└── requirements.txt
```

| File | Responsibility |
|---|---|
| `models.py` | Single source of truth for all request/response shapes. `tax_rate` normalisation lives here. |
| `parser.py` | Handles preamble rows, merged cells, EU number formats, deduplication, multi-source merging. |
| `builder.py` | Builds the styled output XLSX. All totals use live Excel formulas, not hardcoded values. |
| `main.py` | Thin route layer — validates inputs, calls parser/builder, returns responses. |

---

## API Reference

### POST /parse

Parse a single XLSX, XLS, XLSM, XLSB, or CSV file. Automatically detects the header row (skipping preamble content like boilerplate text and metadata), maps columns to semantic fields, and returns extracted line items.

**Request** — `multipart/form-data`

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `file` | File | ✅ | — | The spreadsheet file to parse |
| `sheet` | string | — | `"0"` | Sheet name or 0-based index |
| `header_scan_limit` | integer | — | `30` | Max rows to scan when searching for the header |
| `min_header_cells` | integer | — | `2` | Min non-empty cells required to identify a row as a header |

**Response** — `200 OK`

```json
{
  "sheet_name": "{55717b28-9a2d-e811-810a-c4346b}",
  "headers": ["Item #", "SKU", "Manufacturer", "Mfr. Part #", "Qty", "Description and Product Info", "Price", "Ext Price"],
  "data_rows": [["01", "Z51921", "JUNIPER MIST APS", "AP32-US", 3, "MULTI GIG WIFI 6 AP", 344.01, 1032.03]],
  "mapping": {
    "description": 5,
    "qty": 4,
    "unit": -1,
    "unit_price": 6,
    "total": 7,
    "sku": 1
  },
  "line_items": [
    {
      "sku": "Z51921",
      "description": "MULTI GIG WIFI 6 AP",
      "qty": 3.0,
      "unit": "",
      "unit_price": 344.01,
      "total": 1032.03,
      "source": "Juniper.xlsx"
    }
  ]
}
```

A column index of `-1` in `mapping` means that field was not detected in the file. The frontend can use this to show a manual column-picker UI.

---

### POST /parse/sheets

Returns all sheet names in a workbook without fully parsing it. Use this to show a sheet picker before committing to a full parse.

**Request** — `multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | File | ✅ | The spreadsheet file |

**Response** — `200 OK`

```json
["Sheet1", "Price List", "Terms"]
```

---

### POST /parse/multi

Upload up to 5 files at once. Each is parsed independently then all line items are merged into a single list. Optionally deduplicates identical rows across sources, collapsing them and joining their `source` labels.

**Request** — `multipart/form-data`

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `files` | File[] | ✅ | — | Up to 5 spreadsheet files |
| `dedup` | boolean | — | `false` | Collapse identical rows across sources |

**Response** — `200 OK`

```json
[
  {
    "sku": "AP32-US",
    "description": "MULTI GIG WIFI 6 AP",
    "qty": 3.0,
    "unit": "",
    "unit_price": 344.01,
    "total": 1032.03,
    "source": "Juniper.xlsx"
  }
]
```

If some files fail to parse but others succeed, the endpoint returns the successfully parsed items along with a partial error list. If **all** files fail, it returns `422`.

---

### POST /generate-quote

Accepts quote metadata and line items. Returns a fully styled `.xlsx` file as a binary download. All subtotal, tax, and grand total cells use live Excel formulas so the file stays editable after download.

**Request** — `application/json`

```json
{
  "quote_info": {
    "quote_number": "QT-123456",
    "quote_date": "2026-03-06",
    "valid_until": "2026-04-06",
    "company_name": "Acme Corp",
    "company_address": "123 Main St, New York, NY 10001",
    "company_email": "sales@acme.com",
    "client_name": "Globex Inc",
    "client_email": "procurement@globex.com",
    "prepared_by": "Jane Smith",
    "currency": "USD",
    "tax_rate": 15,
    "notes": "All prices are exclusive of applicable taxes."
  },
  "line_items": [
    {
      "sku": "AP32-US",
      "description": "MULTI GIG WIFI 6 AP",
      "qty": 3,
      "unit": "pcs",
      "unit_price": 344.01,
      "total": 1032.03,
      "source": "Juniper.xlsx"
    }
  ]
}
```

> **Note on `tax_rate`:** The API accepts either `15` (meaning 15%) or `0.15` (decimal). Both produce the same result. The normalisation happens in `models.py` so neither the route nor the builder needs to handle it.

**Response** — `200 OK`

Binary `.xlsx` file with headers:

```
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="quotation-QT-123456.xlsx"
```

---

### GET /health

```json
{ "status": "ok" }
```

---

## Data Models

### `ColumnMapping`

Maps semantic field names to their 0-based column index in the parsed sheet. `-1` means the column was not found.

```python
class ColumnMapping(BaseModel):
    description: int = -1   # e.g. 5
    qty:         int = -1   # e.g. 4
    unit:        int = -1   # e.g. -1 (not present)
    unit_price:  int = -1   # e.g. 6
    total:       int = -1   # e.g. 7
    sku:         int = -1   # e.g. 1
```

### `LineItem`

```python
class LineItem(BaseModel):
    sku:         str = ""
    description: str          # required — rows without this are dropped
    qty:         float | str = ""
    unit:        str = ""
    unit_price:  float | str = ""
    total:       float | str = ""
    source:      str = ""     # original filename or "manual"
```

`qty`, `unit_price`, and `total` are `float | str` because they may be empty strings when a column wasn't detected or the cell was blank. Downstream code should use `float(item.qty) if item.qty != "" else 0.0`.

### `QuoteInfo`

All fields are optional except the request itself being valid JSON. Sensible defaults are applied for missing fields.

```python
class QuoteInfo(BaseModel):
    quote_number:    str   = "QT-000000"
    quote_date:      str   = ""
    valid_until:     str   = ""
    company_name:    str   = ""
    company_address: str   = ""
    company_email:   str   = ""
    client_name:     str   = ""
    client_email:    str   = ""
    prepared_by:     str   = ""
    currency:        str   = "USD"
    tax_rate:        float = 0.0   # normalised to decimal on ingest
    notes:           str   = ""
```

---

## Error Handling

All errors return JSON with a consistent shape:

```json
{
  "detail": {
    "code": "SHEET_NOT_FOUND",
    "message": "Sheet \"Pricing\" not found. Available: Sheet1, Terms."
  }
}
```

| Code | HTTP Status | Cause |
|---|---|---|
| `INVALID_FILE_TYPE` | 422 | Extension not in `.xlsx .xls .xlsm .xlsb .csv` |
| `EMPTY_FILE` | 422 | File is 0 bytes, or the target sheet has no data |
| `SHEET_NOT_FOUND` | 422 | The requested sheet name or index doesn't exist |
| `PARSE_FAILED` | 422 | Corrupt file, password-protected workbook, or unexpected openpyxl error |
| *(validation)* | 422 | Pydantic rejected the request body (e.g. `line_items` is empty) |
| *(server)* | 500 | Unexpected error during XLSX generation |

---

## Frontend Integration

Set the API base URL in your Next.js environment:

```bash
# .env.local
NEXT_PUBLIC_QUOTE_API_URL=http://localhost:8000
```

The `useQuotationBuilder` hook handles all communication. The key mapping between Python (snake_case) and the React frontend (camelCase) happens in the hook:

```typescript
// Python response → React state
unitPrice: data.mapping.unit_price
_source:   item.source

// React state → Python request body
unit_price: i.unitPrice
tax_rate:   quoteInfo.taxRate
```

For production, replace the `allow_origins` list in `main.py` with your actual frontend domain:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://your-app.com"],
    ...
)
```

---

## Column Detection Logic

The parser scans header cells against a priority-ordered list of regex patterns. More specific fields (`sku`) are matched before broader ones (`description`) to prevent a column named `"Item Code"` from being claimed by both.

| Field | Example headers matched |
|---|---|
| `sku` | `SKU`, `Code`, `Mfr. Part #`, `HSN`, `Barcode`, `Item No` |
| `description` | `Description`, `Particulars`, `Item`, `Product`, `Narration`, `Goods` |
| `qty` | `Qty`, `Quantity`, `Units`, `Nos`, `Pcs`, `Count` |
| `unit` | `Unit`, `UOM`, `U.O.M`, `Measure`, `Metric` |
| `unit_price` | `Unit Price`, `Rate`, `Price`, `Cost`, `MRP`, `Per Unit` |
| `total` | `Total`, `Amount`, `Ext Price`, `Ext MSRP`, `Taxable Value`, `Gross` |

If a column can't be matched by pattern, the parser falls back to position — assigning description → first free column, qty → second, unit price → third, total → last. Each fallback only claims columns not already taken by pattern matching.

The numeric parser handles:
- Currency symbols: `$`, `€`, `£`, `¥`, `₹`, `₩`, `₽`
- EU-style thousands: `1.234,56` → `1234.56`
- Accounting negatives: `(1,234.56)` → `-1234.56`
- Percentage strings: `"12.5%"` → `0.125`