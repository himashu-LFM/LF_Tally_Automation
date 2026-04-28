"""
Tally Prime XML API – create ledgers and sales vouchers with customer, amount, and credit period.

Requires: Tally Prime running with "Tally.NET" / XML over HTTP enabled on port 9000.
Install: pip install requests
"""

import requests
import xml.sax.saxutils
from datetime import datetime, date, timedelta
from typing import Union, Optional
import re
import os
import xml.etree.ElementTree as ET
import json
from pathlib import Path

try:
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas
except ImportError:
    A4 = None
    canvas = None

TALLY_URL = "http://localhost:9000"

# Home state for GST: CGST+SGST for same state, IGST for other states
HOME_STATE = (os.getenv("GST_HOME_STATE") or "Rajasthan").strip()
GST_RATE = 18  # percent
DEFAULT_VOUCHER_DATE = os.getenv("TALLY_DEFAULT_VOUCHER_DATE")  # e.g. "01-04-2025"
TALLY_COMPANY_NAME = os.getenv("TALLY_COMPANY_NAME")  # optional, strongly recommended
INVOICE_OUTPUT_DIR = Path(
    os.getenv(
        "INVOICE_OUTPUT_DIR",
        # default to dashboard public folder so PDFs are directly web-accessible
        Path(__file__).resolve().parents[1] / "invoice-dashboard" / "public" / "invoices",
    )
)
INVOICE_INDEX_FILE = INVOICE_OUTPUT_DIR / "invoices_index.json"


def _escape_xml(text: str) -> str:
    """Escape special XML characters in user-provided strings."""
    if text is None:
        return ""
    return xml.sax.saxutils.escape(str(text).strip())


def _format_tally_date(d: Union[str, date, datetime, None]) -> str:
    """
    Convert to Tally's YYYYMMDD format.
    If d is None or invalid, returns today's date.
    """
    if d is None:
        return datetime.today().strftime("%Y%m%d")
    if isinstance(d, (date, datetime)):
        return d.strftime("%Y%m%d")
    if isinstance(d, str):
        s = d.strip()
        for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d", "%Y/%m/%d", "%Y%m%d"):
            try:
                parsed = datetime.strptime(s, fmt)
                return parsed.strftime("%Y%m%d")
            except ValueError:
                continue
    return datetime.today().strftime("%Y%m%d")


def _try_parse_date(d: Union[str, date, datetime, None]) -> Optional[date]:
    """Parse common date formats into a date object; return None if not parseable."""
    if d is None:
        return None
    if isinstance(d, datetime):
        return d.date()
    if isinstance(d, date):
        return d
    if isinstance(d, str):
        s = d.strip()
        for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d", "%Y/%m/%d", "%Y%m%d"):
            try:
                return datetime.strptime(s, fmt).date()
            except ValueError:
                continue
    return None


def _parse_credit_period_days(value) -> int:
    """
    Convert credit period value into integer days.
    Accepts: 30, 30.0, "30", "30 days", etc.
    Returns 0 if cannot parse.
    """
    if value is None:
        return 0
    if isinstance(value, bool):
        return 0
    if isinstance(value, int):
        return int(value)
    if isinstance(value, float):
        return int(value)
    s = str(value).strip()
    m = re.search(r"(\d+)", s)
    return int(m.group(1)) if m else 0


def send_xml(xml_body: str) -> str:
    """POST XML to Tally and return response text."""
    response = requests.post(
        TALLY_URL,
        data=xml_body.strip().encode("utf-8"),
        headers={"Content-Type": "text/xml; charset=utf-8"},
        timeout=30,
    )
    return response.text


def _static_variables_xml() -> str:
    if not TALLY_COMPANY_NAME:
        return ""
    return f"<STATICVARIABLES><SVCURRENTCOMPANY>{_escape_xml(TALLY_COMPANY_NAME)}</SVCURRENTCOMPANY></STATICVARIABLES>"


def parse_tally_import_response(response_text: str) -> dict:
    """
    Parse common import response counters from Tally.
    Returns: {created, altered, deleted, combined, ignored, errors, cancelled}
    """
    counters = {
        "created": 0,
        "altered": 0,
        "deleted": 0,
        "combined": 0,
        "ignored": 0,
        "errors": 0,
        "cancelled": 0,
    }
    try:
        root = ET.fromstring(response_text)
    except Exception:
        return counters

    def _get_int(tag: str) -> int:
        el = root.find(f".//{tag}")
        if el is None or el.text is None:
            return 0
        try:
            return int(float(el.text.strip()))
        except Exception:
            return 0

    # Tally commonly returns tags: CREATED, ALTERED, DELETED, COMBINED, IGNORED, ERRORS, CANCELLED
    counters["created"] = _get_int("CREATED")
    counters["altered"] = _get_int("ALTERED")
    counters["deleted"] = _get_int("DELETED")
    counters["combined"] = _get_int("COMBINED")
    counters["ignored"] = _get_int("IGNORED")
    counters["errors"] = _get_int("ERRORS")
    counters["cancelled"] = _get_int("CANCELLED")
    return counters


def _ensure_output_dir():
    try:
        INVOICE_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    except Exception:
        pass


def _load_invoice_index() -> list:
    if not INVOICE_INDEX_FILE.exists():
        return []
    try:
        with INVOICE_INDEX_FILE.open("r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def _save_invoice_index(entries: list) -> None:
    try:
        with INVOICE_INDEX_FILE.open("w", encoding="utf-8") as f:
            json.dump(entries, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


def _amount_in_words(amount: float) -> str:
    """Convert amount to Indian style words (e.g. for 'Amount chargeable (in words)')."""
    rupees = int(amount)
    paise = round((amount - rupees) * 100)
    ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
            "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
    tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

    def _up_to_99(n):
        if n < 20:
            return ones[n]
        return (tens[n // 10] + (" " + ones[n % 10] if n % 10 else "")).strip()

    def _up_to_999(n):
        if n < 100:
            return _up_to_99(n)
        return (ones[n // 100] + " Hundred" + (" " + _up_to_99(n % 100) if n % 100 else "")).strip()

    if rupees == 0 and paise == 0:
        return "INR Zero Only"
    out = []
    if rupees >= 10000000:
        out.append(_up_to_999(rupees // 10000000) + " Crore")
        rupees %= 10000000
    if rupees >= 100000:
        out.append(_up_to_999(rupees // 100000) + " Lakh")
        rupees %= 100000
    if rupees >= 1000:
        out.append(_up_to_999(rupees // 1000) + " Thousand")
        rupees %= 1000
    if rupees:
        out.append(_up_to_999(rupees))
    word = " ".join(out).strip() if out else "Zero"
    if paise:
        word += f" and {_up_to_99(paise)} paise"
    return "INR " + word + " Only"


# Fixed company and bank details (Quintype) – do not change
COMPANY_NAME = "Quintype Technologies India Limited"
COMPANY_ADDRESS = "#29, Old Airport Road, Murgeshpalya, Opp Kempfort, Bangalore"
COMPANY_MSME = "MSME No. UDYAM-KR-03-0127145"
COMPANY_CIN = "CIN: U72200KA2015FLC082998"
COMPANY_GSTIN = "GSTIN/UIN: 29AAACQ3966C1ZD"
COMPANY_STATE = "State Name: Karnataka, Code: 29"
BANK_NAME = "Kotak Mahindra Bank - 5711951405"
BANK_ACCOUNT = "A/c No.: 5711951405"
BANK_BRANCH = "Branch & IFS Code: MG Road, Bangalore & KKBK0008066"
BANK_SWIFT = "SWIFT Code: KKBKINBBCPC"
COMPANY_PAN = "Company's PAN: AAACQ3966C"
HSN_SAC = "997331"


def generate_invoice_pdf(record: dict, invoice_date: date, credit_date: Optional[date]) -> Optional[str]:
    """
    Generate Tax Invoice PDF in Quintype format.
    Fixed: Company details (top left), Bank details (bottom right).
    Dynamic: Buyer (Bill to), line items, GST (IGST or SGST+CGST by state), totals.
    """
    if canvas is None or A4 is None:
        return None

    _ensure_output_dir()

    customer = str(record.get("customer", "")).strip() or "Unknown"
    state = str(record.get("state") or "").strip() or ""
    email = str(record.get("email") or "").strip() or ""
    credit_period_raw = record.get("invoice_date")
    line_items = record.get("lines") or []
    line_amounts = [float(li.get("amount", 0) or 0) for li in line_items if isinstance(li, dict)]
    if not line_amounts:
        total_amount = float(record.get("amount", 0) or 0)
        if total_amount <= 0:
            return None
        line_amounts = [total_amount]

    taxable_value = round(sum(line_amounts), 2)
    if _is_home_state(state):
        sgst = round(taxable_value * 0.09, 2)
        cgst = round(taxable_value * 0.09, 2)
        total_tax = sgst + cgst
        igst = 0.0
    else:
        igst = round(taxable_value * 0.18, 2)
        total_tax = igst
        sgst = cgst = 0.0

    total_invoice = round(taxable_value + total_tax, 2)

    ts = datetime.now().strftime("%Y%m%d%H%M%S%f")
    safe_customer = re.sub(r"[^A-Za-z0-9_-]+", "_", customer)[:40]
    file_name = f"INV_{safe_customer}_{ts}.pdf"
    file_path = INVOICE_OUTPUT_DIR / file_name

    c = canvas.Canvas(str(file_path), pagesize=A4)
    w, h = A4
    y = h - 40

    # ---------- Top left: Company (fixed) ----------
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, COMPANY_NAME)
    y -= 14
    c.setFont("Helvetica", 9)
    c.drawString(50, y, COMPANY_ADDRESS)
    y -= 12
    c.drawString(50, y, COMPANY_MSME)
    y -= 10
    c.drawString(50, y, COMPANY_CIN)
    y -= 10
    c.drawString(50, y, COMPANY_GSTIN)
    y -= 10
    c.drawString(50, y, COMPANY_STATE)
    y -= 24

    # ---------- Top right: Invoice details ----------
    inv_no = f"QT/25-26/{ts[-8:]}"
    x_right = w - 220
    yr = h - 40
    c.setFont("Helvetica-Bold", 10)
    c.drawString(x_right, yr, "Tax Invoice")
    yr -= 14
    c.setFont("Helvetica", 9)
    c.drawString(x_right, yr, f"Invoice No.: {inv_no}")
    yr -= 10
    c.drawString(x_right, yr, f"Dated: {invoice_date.strftime('%d-%b-%y')}")
    yr -= 10
    c.drawString(x_right, yr, "Delivery Note:")
    yr -= 10
    c.drawString(x_right, yr, "Mode/Terms of Payment:")
    yr -= 28

    # ---------- Buyer (Bill to) – dynamic ----------
    c.setFont("Helvetica-Bold", 9)
    c.drawString(50, yr, "Buyer (Bill to)")
    yr -= 12
    c.setFont("Helvetica", 9)
    c.drawString(50, yr, customer)
    yr -= 10
    if state:
        c.drawString(50, yr, f"State Name: {state}")
        yr -= 10
    if email:
        c.drawString(50, yr, f"Email: {email}")
        yr -= 10
    yr -= 12

    # ---------- Table: Particulars, HSN, Amount ----------
    col_no = 50
    col_part = 120
    col_hsn = 320
    col_amt = 450
    c.setFont("Helvetica-Bold", 8)
    c.drawString(col_no, yr, "Sl No.")
    c.drawString(col_part, yr, "Particulars")
    c.drawString(col_hsn, yr, "HSN/SAC")
    c.drawString(col_amt, yr, "Amount")
    yr -= 10
    c.line(50, yr, w - 50, yr)
    yr -= 10

    for i, amt in enumerate(line_amounts, 1):
        c.setFont("Helvetica", 9)
        c.drawString(col_no, yr, str(i))
        c.drawString(col_part, yr, f"Service Fee")
        c.drawString(col_hsn, yr, HSN_SAC)
        c.drawString(col_amt, yr, f"{amt:,.2f}")
        yr -= 14

    # GST line(s)
    c.setFont("Helvetica", 9)
    if igst > 0:
        c.drawString(col_no, yr, "")
        c.drawString(col_part, yr, "IGST @18% Payable")
        c.drawString(col_hsn, yr, "")
        c.drawString(col_amt, yr, f"{igst:,.2f}")
        yr -= 14
    if sgst > 0:
        c.drawString(col_no, yr, "")
        c.drawString(col_part, yr, "SGST @9% Payable")
        c.drawString(col_hsn, yr, "")
        c.drawString(col_amt, yr, f"{sgst:,.2f}")
        yr -= 14
    if cgst > 0:
        c.drawString(col_no, yr, "")
        c.drawString(col_part, yr, "CGST @9% Payable")
        c.drawString(col_hsn, yr, "")
        c.drawString(col_amt, yr, f"{cgst:,.2f}")
        yr -= 14

    c.line(50, yr, w - 50, yr)
    yr -= 12
    c.setFont("Helvetica-Bold", 9)
    c.drawString(col_part, yr, "Total")
    c.drawString(col_amt, yr, f"₹ {total_invoice:,.2f}")
    yr -= 20

    # Amount chargeable (in words)
    c.setFont("Helvetica", 8)
    words = _amount_in_words(total_invoice)
    c.drawString(50, yr, f"Amount Chargeable (in words): {words}")
    yr -= 12
    c.drawString(50, yr, "E. & O.E")
    yr -= 20

    # Tax summary table
    c.setFont("Helvetica-Bold", 8)
    c.drawString(50, yr, "HSN/SAC")
    c.drawString(150, yr, "Taxable Value")
    c.drawString(280, yr, "IGST" if igst else "SGST")
    c.drawString(350, yr, "CGST" if cgst else "")
    c.drawString(420, yr, "Total Tax")
    yr -= 10
    c.setFont("Helvetica", 8)
    c.drawString(50, yr, HSN_SAC)
    c.drawString(150, yr, f"{taxable_value:,.2f}")
    if igst > 0:
        c.drawString(280, yr, "18%")
        c.drawString(350, yr, "")
        c.drawString(420, yr, f"{igst:,.2f}")
    else:
        c.drawString(280, yr, "9%")
        c.drawString(350, yr, "9%")
        c.drawString(420, yr, f"{total_tax:,.2f}")
    yr -= 10
    c.drawString(150, yr, f"Total: {taxable_value:,.2f}")
    c.drawString(420, yr, f"{total_tax:,.2f}")
    yr -= 16

    c.drawString(50, yr, f"Tax Amount (in words): {_amount_in_words(total_tax)}")
    yr -= 28

    # Remarks & Declaration
    c.setFont("Helvetica", 8)
    c.drawString(50, yr, "Remarks:")
    yr -= 10
    if credit_period_raw:
        c.drawString(50, yr, f"Credit Period: {credit_period_raw}")
        yr -= 10
    yr -= 6
    c.drawString(50, yr, COMPANY_PAN)
    yr -= 10
    c.drawString(50, yr, "Declaration: We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.")
    yr -= 24

    # Company Bank Details (fixed) – bottom right
    bank_y = yr + 14
    c.setFont("Helvetica-Bold", 9)
    c.drawString(w - 220, bank_y, "Company Bank Details")
    bank_y -= 12
    c.setFont("Helvetica", 8)
    c.drawString(w - 220, bank_y, f"A/c Holder's Name: {COMPANY_NAME}")
    bank_y -= 10
    c.drawString(w - 220, bank_y, f"Bank Name: {BANK_NAME}")
    bank_y -= 10
    c.drawString(w - 220, bank_y, BANK_ACCOUNT)
    bank_y -= 10
    c.drawString(w - 220, bank_y, BANK_BRANCH)
    bank_y -= 10
    c.drawString(w - 220, bank_y, BANK_SWIFT)
    bank_y -= 14
    c.drawString(w - 220, bank_y, f"for {COMPANY_NAME}")
    bank_y -= 10
    c.drawString(w - 220, bank_y, "Authorised Signatory")

    # Footer
    c.setFont("Helvetica", 8)
    c.drawCentredString(w / 2, 28, "This is a Computer Generated Invoice")

    c.showPage()
    c.save()

    index = _load_invoice_index()
    entry = {
        "customer": customer,
        "amount": total_invoice,
        "invoiceDate": invoice_date.strftime("%Y-%m-%d"),
        "dueDate": credit_date.strftime("%Y-%m-%d") if credit_date else None,
        "creditPeriodRaw": credit_period_raw,
        "pdfPath": f"/invoices/{file_name}",
        "status": "Pending",
        "email": email or None,
    }
    index.append(entry)
    _save_invoice_index(index)

    return entry["pdfPath"]


def create_customer_ledger(customer_name: str) -> str:
    """
    Create a Sundry Debtors ledger for the customer if not already present.
    """
    name_esc = _escape_xml(customer_name)
    xml_body = f"""<ENVELOPE>
<HEADER>
<TALLYREQUEST>Import Data</TALLYREQUEST>
</HEADER>
<BODY>
<IMPORTDATA>
<REQUESTDESC>
<REPORTNAME>All Masters</REPORTNAME>
{_static_variables_xml()}
</REQUESTDESC>
<REQUESTDATA>
<TALLYMESSAGE xmlns:UDF="TallyUDF">
<LEDGER NAME="{name_esc}" ACTION="Create">
<NAME>{name_esc}</NAME>
<PARENT>Sundry Debtors</PARENT>
<ISBILLWISEON>Yes</ISBILLWISEON>
</LEDGER>
</TALLYMESSAGE>
</REQUESTDATA>
</IMPORTDATA>
</BODY>
</ENVELOPE>"""
    print(f"Creating ledger: {customer_name}")
    return send_xml(xml_body)


def create_sales_ledger() -> str:
    """Ensure Sales ledger exists under Sales Accounts."""
    xml_body = """<ENVELOPE>
<HEADER>
<TALLYREQUEST>Import Data</TALLYREQUEST>
</HEADER>
<BODY>
<IMPORTDATA>
<REQUESTDESC>
<REPORTNAME>All Masters</REPORTNAME>
{_static_variables_xml()}
</REQUESTDESC>
<REQUESTDATA>
<TALLYMESSAGE xmlns:UDF="TallyUDF">
<LEDGER NAME="Sales" ACTION="Create">
<NAME>Sales</NAME>
<PARENT>Sales Accounts</PARENT>
</LEDGER>
</TALLYMESSAGE>
</REQUESTDATA>
</IMPORTDATA>
</BODY>
</ENVELOPE>"""
    print("Creating Sales ledger (if not exists)")
    return send_xml(xml_body)


def _normalize_state(s: Optional[str]) -> str:
    """Normalize state for comparison (strip, title case)."""
    if not s:
        return ""
    return str(s).strip().title()


def _is_home_state(customer_state: Optional[str]) -> bool:
    return _normalize_state(customer_state) == _normalize_state(HOME_STATE)


def create_tax_ledgers() -> None:
    """Ensure IGST, SGST, CGST Payable ledgers exist. Uses Current Liabilities (default in every Tally company)."""
    for name, parent in [
        ("IGST Payable", "Current Liabilities"),
        ("SGST Payable", "Current Liabilities"),
        ("CGST Payable", "Current Liabilities"),
    ]:
        xml_body = f"""<ENVELOPE>
<HEADER>
<TALLYREQUEST>Import Data</TALLYREQUEST>
</HEADER>
<BODY>
<IMPORTDATA>
<REQUESTDESC>
<REPORTNAME>All Masters</REPORTNAME>
{_static_variables_xml()}
</REQUESTDESC>
<REQUESTDATA>
<TALLYMESSAGE xmlns:UDF="TallyUDF">
<LEDGER NAME="{name}" ACTION="Create">
<NAME>{name}</NAME>
<PARENT>{parent}</PARENT>
</LEDGER>
</TALLYMESSAGE>
</REQUESTDATA>
</IMPORTDATA>
</BODY>
</ENVELOPE>"""
        send_xml(xml_body)
    print("Tax ledgers (IGST/SGST/CGST Payable) ensured.")


def create_sales_voucher(
    customer: str,
    amount: float,
    invoice_date: Union[str, date, datetime, None] = None,
    credit_date: Union[str, date, datetime, None] = None,
    line_amounts: Optional[list] = None,
    customer_state: Optional[str] = None,
) -> str:
    """
    Create a Sales voucher with GST: IGST 18% for other state, SGST 9% + CGST 9% for home state (Rajasthan).
    """
    # If detailed line_amounts are provided, recompute total from them
    if line_amounts:
        try:
            line_vals = [float(a) for a in line_amounts if float(a) > 0]
        except (TypeError, ValueError):
            line_vals = []
        taxable_value = sum(line_vals)
    else:
        try:
            taxable_value = float(amount)
        except (TypeError, ValueError):
            raise ValueError(f"Invalid amount for '{customer}': {amount!r}")

    if taxable_value <= 0:
        raise ValueError(f"Amount must be positive for '{customer}': {taxable_value}")

    # GST: 18% total. Home state = SGST 9% + CGST 9%; other = IGST 18%
    if _is_home_state(customer_state):
        sgst = round(taxable_value * 0.09, 2)
        cgst = round(taxable_value * 0.09, 2)
        total_tax = sgst + cgst
        igst = 0.0
    else:
        igst = round(taxable_value * 0.18, 2)
        total_tax = igst
        sgst = cgst = 0.0

    party_total = taxable_value + total_tax

    tally_date = _format_tally_date(invoice_date)
    debtor_amt = f"-{party_total:.2f}"
    name_esc = _escape_xml(customer)
    # Format credit_date (due date) for NARRATION as DD-MM-YYYY
    credit_date_str = ""
    if credit_date:
        tally_ymd = _format_tally_date(credit_date)
        if len(tally_ymd) == 8:
            credit_date_str = f"{tally_ymd[6:8]}-{tally_ymd[4:6]}-{tally_ymd[0:4]}"
    narration = _escape_xml(f"Due date: {credit_date_str}" if credit_date_str else "")

    # Bill-wise allocation is required when the party ledger is bill-wise enabled.
    bill_name = _escape_xml(f"{customer}-{tally_date}")

    # Build sales ledger entries: one per line_amount if provided, else single total
    sales_entries_xml = ""
    if line_amounts and line_vals:
        for a in line_vals:
            val = f"{a:.2f}"
            sales_entries_xml += f"""
<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>Sales</LEDGERNAME>
<ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
<ISPARTYLEDGER>No</ISPARTYLEDGER>
<AMOUNT>{val}</AMOUNT>
</ALLLEDGERENTRIES.LIST>"""
    else:
        sales_amt_str = f"{taxable_value:.2f}"
        sales_entries_xml = f"""
<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>Sales</LEDGERNAME>
<ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
<ISPARTYLEDGER>No</ISPARTYLEDGER>
<AMOUNT>{sales_amt_str}</AMOUNT>
</ALLLEDGERENTRIES.LIST>"""

    # Tax ledger entries: IGST or SGST + CGST
    tax_entries_xml = ""
    if igst > 0:
        tax_entries_xml += f"""
<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>IGST Payable</LEDGERNAME>
<ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
<ISPARTYLEDGER>No</ISPARTYLEDGER>
<AMOUNT>{igst:.2f}</AMOUNT>
</ALLLEDGERENTRIES.LIST>"""
    if sgst > 0:
        tax_entries_xml += f"""
<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>SGST Payable</LEDGERNAME>
<ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
<ISPARTYLEDGER>No</ISPARTYLEDGER>
<AMOUNT>{sgst:.2f}</AMOUNT>
</ALLLEDGERENTRIES.LIST>"""
    if cgst > 0:
        tax_entries_xml += f"""
<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>CGST Payable</LEDGERNAME>
<ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
<ISPARTYLEDGER>No</ISPARTYLEDGER>
<AMOUNT>{cgst:.2f}</AMOUNT>
</ALLLEDGERENTRIES.LIST>"""

    xml_body = f"""<ENVELOPE>
<HEADER>
<TALLYREQUEST>Import Data</TALLYREQUEST>
</HEADER>
<BODY>
<IMPORTDATA>
<REQUESTDESC>
<REPORTNAME>Vouchers</REPORTNAME>
{_static_variables_xml()}
</REQUESTDESC>
<REQUESTDATA>
<TALLYMESSAGE xmlns:UDF="TallyUDF">
<VOUCHER VCHTYPE="Sales" ACTION="Create" OBJVIEW="Accounting Voucher View">
<DATE>{tally_date}</DATE>
<VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>
<PARTYLEDGERNAME>{name_esc}</PARTYLEDGERNAME>
<NARRATION>{narration}</NARRATION>
<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>{name_esc}</LEDGERNAME>
<ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
<ISPARTYLEDGER>Yes</ISPARTYLEDGER>
<AMOUNT>{debtor_amt}</AMOUNT>
<BILLALLOCATIONS.LIST>
<NAME>{bill_name}</NAME>
<BILLTYPE>New Ref</BILLTYPE>
<AMOUNT>{debtor_amt}</AMOUNT>
</BILLALLOCATIONS.LIST>
</ALLLEDGERENTRIES.LIST>
{sales_entries_xml}
{tax_entries_xml}
</VOUCHER>
</TALLYMESSAGE>
</REQUESTDATA>
</IMPORTDATA>
</BODY>
</ENVELOPE>"""
    tax_label = "SGST+CGST" if _is_home_state(customer_state) else "IGST"
    print(f"Creating sales voucher: {customer} | Taxable: {taxable_value:.2f} | Tax: {tax_label} {total_tax:.2f} | Total: {party_total:.2f} | Date: {tally_date or '-'} | Due: {credit_date_str or '-'}")
    return send_xml(xml_body)


def create_vouchers_from_records(
    records: list,
    ensure_sales_ledger: bool = True,
    create_ledgers: bool = True,
) -> list:
    """
    Process a list of records (typically the `valid` list from `validate_records()`).

    Supported input shapes:
    - **Preferred (explicit)**:
      - customer: str
      - amount: number
      - invoice_date: optional (voucher date)
      - credit_date: optional (due date = invoice_date + credit_period; date till which customer should pay)
    - **Current extractor/validator shape** (from `updated_excel_processing.py` + `data_validation.py`):
      - customer: str
      - amount: number
      - invoice_date: CREDIT PERIOD (days)  ✅ (yes, field name is confusing)
        In this case:
          - voucher invoice_date will default to today
          - credit_date will be computed as today + credit_period_days

    Returns list of dicts: [{"record": r, "response": response_text, "success": bool}, ...]
    """
    if ensure_sales_ledger:
        create_sales_ledger()
        create_tax_ledgers()

    results = []
    for r in records:
        customer = r.get("customer", "").strip()
        amount = r.get("amount", 0)

        # If caller provided explicit invoice_date/credit_date, use them.
        explicit_invoice_date = r.get("invoice_date")
        explicit_credit_date = r.get("credit_date")
        line_items = r.get("lines") or []
        line_amounts = []
        if isinstance(line_items, list):
            for li in line_items:
                if isinstance(li, dict):
                    val = li.get("amount")
                else:
                    val = li
                try:
                    fval = float(val)
                except (TypeError, ValueError):
                    continue
                if fval > 0:
                    line_amounts.append(fval)

        # Heuristic:
        # - If r["credit_date"] is present -> use it
        # - Else if r["invoice_date"] looks like a real date -> treat it as invoice_date
        # - Else treat r["invoice_date"] as credit period days (your current valid_records shape)
        invoice_date_obj = _try_parse_date(explicit_invoice_date)
        credit_date_obj = _try_parse_date(explicit_credit_date)

        if credit_date_obj is None:
            credit_period_days = 0
            if invoice_date_obj is None:
                credit_period_days = _parse_credit_period_days(explicit_invoice_date)
            base_invoice_date = invoice_date_obj or datetime.today().date()
            if credit_period_days > 0:
                credit_date_obj = base_invoice_date + timedelta(days=credit_period_days)

        # Choose a default invoice date that matches your Tally period/EDU restrictions if provided
        default_invoice_date = _try_parse_date(DEFAULT_VOUCHER_DATE) or datetime.today().date()
        invoice_date = invoice_date_obj or default_invoice_date
        credit_date = credit_date_obj

        if not customer:
            results.append({"record": r, "response": "Error: missing customer", "success": False})
            continue

        try:
            if create_ledgers:
                ledger_resp = create_customer_ledger(customer)
                ledger_counts = parse_tally_import_response(ledger_resp)
                if ledger_counts.get("errors", 0) > 0:
                    results.append({"record": r, "response": ledger_resp, "success": False})
                    continue

            customer_state = r.get("state")

            resp = create_sales_voucher(
                customer=customer,
                amount=amount,
                invoice_date=invoice_date,
                credit_date=credit_date,
                line_amounts=line_amounts,
                customer_state=customer_state,
            )
            counts = parse_tally_import_response(resp)
            success = counts.get("errors", 0) == 0 and counts.get("created", 0) > 0

            pdf_path = None
            if success:
                # For dashboard: generate invoice PDF and index entry
                try:
                    pdf_path = generate_invoice_pdf(r, invoice_date, credit_date)
                except Exception:
                    pdf_path = None

            results.append(
                {
                    "record": r,
                    "response": resp,
                    "success": success,
                    "counts": counts,
                    "pdfPath": pdf_path,
                }
            )
        except Exception as e:
            results.append({"record": r, "response": str(e), "success": False})

    return results
