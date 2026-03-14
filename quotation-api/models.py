from __future__ import annotations
from typing import Literal
from pydantic import BaseModel, Field, field_validator


# ── Parse API ────────────────────────────────────────────────────────────────

class ColumnMapping(BaseModel):
    description:    int = -1
    qty:            int = -1
    unit:           int = -1
    unit_price:     int = -1
    total:          int = -1
    mfr_part:       int = -1
    sku:            int = -1
    service_months: int = -1


class LineItem(BaseModel):
    mfr_part:       str = ""
    sku:            str = ""
    description:    str
    qty:            float | str = ""
    unit:           str = ""
    unit_price:     float | str = ""
    total:          float | str = ""
    service_months: int | str = ""
    source:         str = ""


class ParsedSheet(BaseModel):
    sheet_name: str
    headers:    list[str]
    data_rows:  list[list[str | float | bool | None]]
    mapping:    ColumnMapping
    line_items: list[LineItem]


class ParseErrorDetail(BaseModel):
    code:    Literal["INVALID_FILE_TYPE", "EMPTY_FILE", "SHEET_NOT_FOUND", "PARSE_FAILED"]
    message: str


# ── Generate API ─────────────────────────────────────────────────────────────

class QuoteInfo(BaseModel):
    # ── Quote identity ────────────────────────────────────────────────────────
    quote_number:             str   = Field(default="QT-000000")
    valid_until:              str   = ""
    payment_term:             str   = "Due on Shipment/Delivery"

    # ── Reseller / partner (hardcoded — not sent from frontend) ──────────────
    reseller_partner_name:    str   = "Intuitive Technology Partners Inc."
    reseller_partner_address: str   = "33 Wood Ave South, Suite 600, Iselin, NJ 08830 USA"

    # ── Customer ──────────────────────────────────────────────────────────────
    customer_legal_name:      str   = ""
    customer_contact_name:    str   = ""
    bill_to_address:          str   = ""
    ship_to_address:          str   = ""
    project_name:             str   = ""

    # ── Financial ─────────────────────────────────────────────────────────────
    currency:                 str   = "USD"
    tax_rate:                 float = 0.0
    shipping:                 float = 0.0

    @field_validator("tax_rate", mode="before")
    @classmethod
    def normalise_tax_rate(cls, v: float) -> float:
        v = float(v or 0)
        return v / 100 if v > 1 else v


class GenerateRequest(BaseModel):
    quote_info: QuoteInfo
    line_items: list[LineItem] = Field(min_length=1)