from __future__ import annotations

import os
import re
from io import BytesIO

from openpyxl import Workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, Side

from models import GenerateRequest, QuoteInfo

# ── Date helper ───────────────────────────────────────────────────────────────

def _fmt_date(date_str: str) -> str:
    """Convert YYYY-MM-DD → MM-DD-YYYY. Passes through any other format unchanged."""
    if date_str and re.match(r"^\d{4}-\d{2}-\d{2}$", date_str.strip()):
        y, m, d = date_str.strip().split("-")
        return f"{m}-{d}-{y}"
    return date_str or ""

# ── Hardcoded Intuitive company constants ─────────────────────────────────────
INTUITIVE_NAME  = "Intuitive Technology Partners, Inc."
INTUITIVE_ADDR  = "33 Wood Ave South, Suite 600, Iselin, NJ 08830 USA"

# Warranty note — first line bold, rest normal (applied via rich text in builder)
_WARRANTY_HEADING = "Customer to provide the Sales Tax Exemption certificate."
_WARRANTY_BODY    = (
    "\n\nWarranty: Seller warrants to customer that each item in this proposal is new and will "
    "function substantially as described in its then-current user documentation during its "
    "respective warranty period. Additionally, the items in this proposal do not infringe upon "
    "the intellectual property rights of any third party.  Seller warrants that it is authorized "
    "to sell to customer, for resale, and that this transaction is compliant with all vendor "
    "reseller obligations."
)

# ── Column layout ─────────────────────────────────────────────────────────────
# A = empty left margin;  content is B–H
C_MARGIN  = 1   # A
C_LINE    = 2   # B  — Line No.
C_SKU     = 3   # C  — Part Number
C_DESC    = 4   # D  — Description
C_PRICE   = 5   # E  — Unit Discounted Price
C_QTY     = 6   # F  — Qty.
C_MONTHS  = 7   # G  — Service Months
C_TOTAL   = 8   # H  — Extended Discounted Price

COL_WIDTHS = {
    "A": 13.0,
    "B": 8.0,
    "C": 28.0,
    "D": 72.6,
    "E": 15.8,
    "F": 5.6,
    "G": 10.4,
    "H": 19.4,
}

# ── Fixed row positions ───────────────────────────────────────────────────────
ROW_SPACER1    = 1
ROW_SPACER2    = 2
ROW_LOGO       = 3
ROW_META1      = 4   # Reseller Partner Name        | Quotation #
ROW_META2      = 5   # Reseller Partner Address     | Intuitive Name
ROW_META3      = 6   # Customer Legal Name          | Intuitive Address
ROW_META4      = 7   # Customer Contact Name        | Email
ROW_META5      = 8   # Bill To Address              | Quote Expiration Date
ROW_META6      = 9   # Ship To Address              | Payment Term
ROW_META7      = 10  # Project Name (full width B:H)
ROW_HEADER     = 11  # Table column headers
ROW_FIRST_DATA = 12  # First line item

# ── Style primitives ──────────────────────────────────────────────────────────
_MED = Side(style="medium")
_NIL = Side()

_FONT_BLACK = "FF000000"
_FONT_BLUE  = "FF0431FF"


def _font(size: int = 12, bold: bool = False, color: str = _FONT_BLACK) -> Font:
    return Font(name="Calibri", size=size, bold=bold, color=color)


def _ifont(size: int = 12, bold: bool = False, color: str = _FONT_BLACK) -> InlineFont:
    """InlineFont for CellRichText runs."""
    # openpyxl InlineFont sz is in half-points (hundredths of a point in some builds);
    # pass plain pt value — openpyxl handles it correctly when sz is an int.
    return InlineFont(rFont="Calibri", sz=size, b=bold, color=color)


def _align(h: str = "left", v: str = "center", wrap: bool = True) -> Alignment:
    return Alignment(horizontal=h, vertical=v, wrap_text=wrap)


def _border(left=False, right=False, top=False, bottom=False) -> Border:
    return Border(
        left   = _MED if left   else _NIL,
        right  = _MED if right  else _NIL,
        top    = _MED if top    else _NIL,
        bottom = _MED if bottom else _NIL,
    )


def _rich(label: str, value: str, size: int = 12) -> CellRichText:
    """Bold label + normal value as a single rich-text cell value."""
    return CellRichText(
        TextBlock(_ifont(size, bold=True),  label),
        TextBlock(_ifont(size, bold=False), value),
    )


# ── Border helpers ────────────────────────────────────────────────────────────

def _apply_outer_border(ws, row: int, c_start: int, c_end: int,
                        top: bool = True, bottom: bool = True) -> None:
    for col in range(c_start, c_end + 1):
        ws.cell(row, col).border = _border(
            left   = (col == c_start),
            right  = (col == c_end),
            top    = top,
            bottom = bottom,
        )


def _apply_full_row_grid(ws, row: int) -> None:
    """Data-row border: B–H with standard column pattern."""
    borders = {
        C_LINE:   _border(left=True,  right=False, top=True, bottom=True),
        C_SKU:    _border(left=True,  right=True,  top=True, bottom=True),
        C_DESC:   _border(left=True,  right=True,  top=True, bottom=True),
        C_PRICE:  _border(left=True,  right=True,  top=True, bottom=True),
        C_QTY:    _border(left=True,  right=True,  top=True, bottom=True),
        C_MONTHS: _border(left=False, right=True,  top=True, bottom=True),
        C_TOTAL:  _border(left=True,  right=True,  top=True, bottom=True),
    }
    for col, b in borders.items():
        ws.cell(row, col).border = b


def _apply_header_row_grid(ws, row: int) -> None:
    ws.cell(row, C_LINE).border = _border(left=True, right=True, top=True, bottom=True)
    for col in [C_SKU, C_DESC, C_PRICE, C_QTY, C_MONTHS, C_TOTAL]:
        ws.cell(row, col).border = _border(left=True, right=True, top=True, bottom=False)


# ── Meta-row helper ───────────────────────────────────────────────────────────

def _meta_row(ws, row: int,
              left_label: str,  left_value: str,
              right_label: str = "", right_value: str = "",
              right_plain: bool = False) -> None:
    """
    Write one header-info row.
      Left  cell (B:D): rich text — left_label bold, left_value normal.
      Right cell (E:H): rich text — right_label bold, right_value normal.
                        If right_plain=True the right cell is plain non-bold text
                        (used for pure address/name strings with no label prefix).
    """
    ws.row_dimensions[row].height = 16

    ws.merge_cells(start_row=row, start_column=C_LINE,  end_row=row, end_column=C_DESC)
    ws.merge_cells(start_row=row, start_column=C_PRICE, end_row=row, end_column=C_TOTAL)

    # ── Left cell ─────────────────────────────────────────────────────────────
    lc = ws.cell(row, C_LINE)
    lc.value     = _rich(left_label, left_value)
    lc.alignment = _align("left", "center", wrap=True)
    lc.border    = _border(left=True, right=True, top=True, bottom=True)
    ws.cell(row, C_SKU).border  = _border(top=True, bottom=True)
    ws.cell(row, C_DESC).border = _border(right=True, top=True, bottom=True)

    # ── Right cell ────────────────────────────────────────────────────────────
    rc = ws.cell(row, C_PRICE)
    if right_plain:
        # Plain string — no label/value split (e.g. standalone address line)
        rc.value = right_value
        rc.font  = _font(12, bold=False)
    elif right_label:
        rc.value = _rich(right_label, right_value)
    else:
        # Bold-only string (e.g. INTUITIVE_NAME)
        rc.value = right_value
        rc.font  = _font(12, bold=True)
    rc.alignment = _align("left", "center", wrap=True)
    rc.border    = _border(left=True, right=True, top=True, bottom=True)
    ws.cell(row, C_QTY).border    = _border(top=True, bottom=True)
    ws.cell(row, C_MONTHS).border = _border(top=True, bottom=True)
    ws.cell(row, C_TOTAL).border  = _border(right=True, top=True, bottom=True)


# ── Main builder ──────────────────────────────────────────────────────────────

def build_quotation(request: GenerateRequest) -> bytes:
    info        = request.quote_info
    valid_items = [i for i in request.line_items if i.description.strip()]

    wb = Workbook()
    ws = wb.active
    ws.title = "Sheet1"

    ws.page_setup.paperSize   = 9
    ws.page_setup.orientation = "portrait"
    ws.page_setup.fitToPage   = True

    for letter, width in COL_WIDTHS.items():
        ws.column_dimensions[letter].width = width

    # ── Rows 1–2: spacers ─────────────────────────────────────────────────────
    ws.row_dimensions[ROW_SPACER1].height = 5
    ws.row_dimensions[ROW_SPACER2].height = 15

    # ── Row 3: Logo ───────────────────────────────────────────────────────────
    ws.row_dimensions[ROW_LOGO].height = 104
    ws.merge_cells(
        start_row=ROW_LOGO, start_column=C_LINE,
        end_row=ROW_LOGO,   end_column=C_TOTAL,
    )
    _apply_outer_border(ws, ROW_LOGO, C_LINE, C_TOTAL, top=True, bottom=True)

    logo_path = os.path.join(os.path.dirname(__file__), "logo.png")
    if os.path.exists(logo_path):
        img        = XLImage(logo_path)
        img.width  = 349
        img.height = 128
        ws.add_image(img, "B3")

    # ── Rows 4–9: Meta rows — label bold, value normal ────────────────────────
    _meta_row(ws, ROW_META1,
              left_label  = "Reseller Partner Name: ",
              left_value  = info.reseller_partner_name,
              right_label = "Quotation: ",
              right_value = info.quote_number)

    _meta_row(ws, ROW_META2,
              left_label  = "Reseller Partner Address:  ",
              left_value  = info.reseller_partner_address,
              right_label = "",
              right_value = INTUITIVE_NAME)       # bold, no label/value split

    _meta_row(ws, ROW_META3,
              left_label  = "Customer Legal Name: ",
              left_value  = info.customer_legal_name,
              right_label = "",
              right_value = INTUITIVE_ADDR,
              right_plain = True)                 # plain non-bold address

    _meta_row(ws, ROW_META4,
              left_label  = "Customer Contact Name:  ",
              left_value  = info.customer_contact_name,
              right_label = "Email: ",
              right_value = "accounting@intuitive.ai")

    _meta_row(ws, ROW_META5,
              left_label  = "Bill To Address:  ",
              left_value  = info.bill_to_address,
              right_label = "Quote Expiration Date: ",
              right_value = _fmt_date(info.valid_until))

    _meta_row(ws, ROW_META6,
              left_label  = "Ship To Address:   ",
              left_value  = info.ship_to_address,
              right_label = "Payment Term: ",
              right_value = info.payment_term or "Due on Shipment/Delivery")

    # ── Row 10: Project Name — full width B:H, label bold / value normal ──────
    ws.row_dimensions[ROW_META7].height = 15
    ws.merge_cells(
        start_row=ROW_META7, start_column=C_LINE,
        end_row=ROW_META7,   end_column=C_TOTAL,
    )
    pc = ws.cell(ROW_META7, C_LINE)
    pc.value     = _rich("Project Name :   ", info.project_name, size=11)
    pc.alignment = _align("left", "center", wrap=True)
    for col in range(C_LINE, C_TOTAL + 1):
        ws.cell(ROW_META7, col).border = _border(
            left   = (col == C_LINE),
            right  = (col == C_TOTAL),
            top    = True,
            bottom = True,
        )

    # ── Row 11: Table header ──────────────────────────────────────────────────
    ws.row_dimensions[ROW_HEADER].height = 47
    header_labels = {
        C_LINE:   "Line No.",
        C_SKU:    "Part Number",
        C_DESC:   "Description",
        C_PRICE:  "Unit Discounted Price",
        C_QTY:    "Qty.",
        C_MONTHS: "Service Months",
        C_TOTAL:  "Extended Discounted Price",
    }
    for col, label in header_labels.items():
        c = ws.cell(ROW_HEADER, col, label)
        c.font      = _font(12, bold=True)
        c.alignment = _align("center", "center", wrap=True)
    _apply_header_row_grid(ws, ROW_HEADER)

    # ── Rows 12+: Line items ──────────────────────────────────────────────────
    for idx, item in enumerate(valid_items):
        r = ROW_FIRST_DATA + idx
        ws.row_dimensions[r].height = 15

        qty        = float(item.qty)        if item.qty        != "" else 0.0
        unit_price = float(item.unit_price) if item.unit_price != "" else 0.0
        svc_months = item.service_months    if item.service_months != "" else None

        part_number = item.mfr_part or item.sku

        for col, val in {
            C_LINE:   idx + 1,
            C_SKU:    part_number,
            C_DESC:   item.description,
            C_PRICE:  unit_price,
            C_QTY:    qty,
            C_MONTHS: svc_months,
            C_TOTAL:  f"=E{r}*F{r}",
        }.items():
            c = ws.cell(r, col, val)
            c.font      = _font(11)
            c.alignment = _align("center", "center", wrap=(col == C_DESC))

        ws.cell(r, C_PRICE).number_format  = '[$-10409]"$"#,##0.00;("$"#,##0.00)'
        ws.cell(r, C_QTY).number_format    = "[$-10409]0;(0)"
        ws.cell(r, C_MONTHS).number_format = "[$-10409]0;(0)"
        ws.cell(r, C_TOTAL).number_format  = "[$$-409]#,##0.00"
        _apply_full_row_grid(ws, r)

    # ── Totals block ──────────────────────────────────────────────────────────
    #
    #   Row  │ B:E (merged)              │ F:G (merged)         │ H
    #   ─────┼───────────────────────────┼──────────────────────┼──────────────
    #   +1   │ warranty + tax note       │ (spacer, bot border) │ (spacer)
    #   +2   │   ↕ merged B:E           │ Total Cost:          │ value
    #   +3   │   ↕ spans all 5 rows      │ Shipping:            │ value
    #   +4   │                           │ Sales Tax:           │ value
    #   +5   │                           │ Quote Total          │ value
    #
    n_items      = len(valid_items)
    last_data    = ROW_FIRST_DATA + n_items - 1
    ROW_NOTE     = last_data + 1
    ROW_SUBTOTAL = last_data + 2
    ROW_SHIPPING = last_data + 3
    ROW_TAX      = last_data + 4
    ROW_TOTAL    = last_data + 5

    # ── Left merged cell B:E spanning all 5 rows ──────────────────────────────
    # First line bold (heading), warranty body normal
    ws.merge_cells(
        start_row=ROW_NOTE, start_column=C_LINE,
        end_row=ROW_TOTAL,  end_column=C_PRICE,
    )
    nc = ws.cell(ROW_NOTE, C_LINE)
    nc.value = CellRichText(
        TextBlock(_ifont(10, bold=True),  _WARRANTY_HEADING),
        TextBlock(_ifont(10, bold=False), _WARRANTY_BODY),
    )
    nc.alignment = _align("center", "top", wrap=True)

    # Borders on the merged block
    ws.cell(ROW_NOTE,  C_LINE).border  = _border(left=True,  top=True)
    ws.cell(ROW_NOTE,  C_PRICE).border = _border(right=True, top=True)
    ws.cell(ROW_TOTAL, C_LINE).border  = _border(left=True,  bottom=True)
    ws.cell(ROW_TOTAL, C_PRICE).border = _border(right=True, bottom=True)
    for r in range(ROW_NOTE + 1, ROW_TOTAL):
        ws.cell(r, C_LINE).border = _border(left=True)

    # ── ROW_NOTE right side (F:G:H) — spacer with bottom border only ──────────
    ws.row_dimensions[ROW_NOTE].height = 16
    ws.merge_cells(
        start_row=ROW_NOTE, start_column=C_QTY,
        end_row=ROW_NOTE,   end_column=C_MONTHS,
    )
    ws.cell(ROW_NOTE, C_QTY).border    = _border(left=True, right=True, bottom=True)
    ws.cell(ROW_NOTE, C_MONTHS).border = _border(right=True, bottom=True)
    ws.cell(ROW_NOTE, C_TOTAL).border  = _border(left=True, right=True, bottom=True)

    # ── Totals-row helper ─────────────────────────────────────────────────────
    def _totals_row(row: int, label: str, value,
                    bold: bool = True, blue: bool = False,
                    fmt: str = "[$$-409]#,##0.00") -> None:
        ws.row_dimensions[row].height = 16
        ws.merge_cells(
            start_row=row, start_column=C_QTY,
            end_row=row,   end_column=C_MONTHS,
        )
        lbl = ws.cell(row, C_QTY, label)
        lbl.font      = _font(12, bold=True)
        lbl.alignment = _align("left", "center", wrap=True)
        lbl.border    = _border(left=True, right=True, top=True, bottom=True)
        ws.cell(row, C_MONTHS).border = _border(right=True, top=True, bottom=True)

        vc = ws.cell(row, C_TOTAL, value)
        vc.font          = _font(12, bold=bold, color=_FONT_BLUE if blue else _FONT_BLACK)
        vc.alignment     = _align("right", "center", wrap=True)
        vc.border        = _border(left=True, right=True, top=True, bottom=True)
        vc.number_format = fmt

    _totals_row(
        ROW_SUBTOTAL,
        "Total Cost:",
        f"=SUM(H{ROW_FIRST_DATA}:H{last_data})",
    )

    _totals_row(
        ROW_SHIPPING,
        "Shipping: ",
        float(info.shipping) if info.shipping else 0.0,
        bold=True,
        fmt='"$"#,##0.00_);[Red]("$"#,##0.00)',
    )

    if info.tax_rate and info.tax_rate > 0:
        tax_value: str | float = f"=H{ROW_SUBTOTAL}*{info.tax_rate}"
    else:
        tax_value = 0.0

    _totals_row(
        ROW_TAX,
        "Sales Tax:",
        tax_value,
        bold=False,
        blue=True,
        fmt='"$"#,##0.00_);[Red]("$"#,##0.00)',
    )

    _totals_row(
        ROW_TOTAL,
        "Quote Total",
        f"=H{ROW_SUBTOTAL}+H{ROW_SHIPPING}+H{ROW_TAX}",
        bold=True,
        blue=True,
    )

    # ── Serialise ─────────────────────────────────────────────────────────────
    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()