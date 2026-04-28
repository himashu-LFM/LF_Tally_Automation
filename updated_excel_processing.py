# # https://docs.google.com/spreadsheets/d/1fgSuvqSJ-F-bGa5FEKERmTF4iFLZKvTl/edit?usp=sharing&ouid=106900785487698837121&rtpof=true&sd=true
import pandas as pd
import requests
from io import BytesIO
from typing import List, Dict, Optional

from google_drive_chatgpt import get_drive_service, get_excel_files, download_file


def _find_column(df: pd.DataFrame, names: List[str]) -> Optional[str]:
    """Return first column name that exists in df (case-insensitive strip match)."""
    cols = {c.strip().lower(): c for c in df.columns}
    for n in names:
        key = n.strip().lower()
        if key in cols:
            return cols[key]
    return None


def _find_email_column(df: pd.DataFrame):
    """Find email column: try explicit names first, then any column containing 'mail'."""
    explicit = _find_column(
        df,
        [
            "email address",
            "email",
            "Email",
            "Email Address",
            "E-mail",
            "Customer Email",
            "Email Id",
            "Email ID",
            "email id",
            "emailaddress",
            "e-mail",
        ],
    )
    if explicit:
        return explicit
    # Fallback: any column whose name contains "mail" (case-insensitive)
    for c in df.columns:
        if c and "mail" in str(c).strip().lower():
            return c
    return None


def _first_nonempty(series: pd.Series):
    """First non-null, non-empty string from a series."""
    for v in series.dropna():
        s = str(v).strip()
        if s and s.lower() != "nan":
            return s
    return None


def _records_from_excel_bytes(excel_bytes: bytes) -> List[Dict]:
    """Parse a single Excel file (bytes) into customer records."""
    excel_file = BytesIO(excel_bytes)

    # Read sheets
    data_df = pd.read_excel(excel_file, sheet_name="Data", header=0)
    credit_df = pd.read_excel(excel_file, sheet_name="Credit Period")

    # Clean column names
    data_df.columns = data_df.columns.astype(str).str.strip()
    credit_df.columns = credit_df.columns.astype(str).str.strip()

    # Clean customer names
    data_df["Customer Name"] = data_df["Customer Name"].astype(str).str.strip()
    credit_df["Customer Name"] = credit_df["Customer Name"].astype(str).str.strip()

    # Remove empty rows
    data_df = data_df.dropna(how="all")

    # Convert amount column (clean + numeric)
    data_df["Billable Amount"] = (
        data_df["Billable Amount"]
        .astype(str)
        .str.replace(",", "")
        .str.replace("₹", "")
        .str.strip()
    )

    data_df["Billable Amount"] = pd.to_numeric(
        data_df["Billable Amount"], errors="coerce"
    ).fillna(0)

    print("\nPreview of Data Sheet:")
    print(data_df.head())
    # Credit lookup
    credit_lookup = dict(
        zip(credit_df["Customer Name"], credit_df["Credit period"])
    )

    records: List[Dict] = []

    # Optional columns: State, Email (any case/spacing – from Excel for sending invoice)
    state_col = _find_column(data_df, ["State", "state", "STATE"])
    email_col = _find_email_column(data_df)
    if email_col:
        print(f"  [Email] Using column: '{email_col}'")
    else:
        print("  [Email] No email column found. Data sheet columns:", list(data_df.columns))

    # Group but keep per-line breakdown for each customer.
    # `amount` uses ALL rows (including negatives/zeros) for validation.
    # `lines` (used for voucher entries/PDF) include ONLY positive amounts.
    for customer, grp in data_df.groupby("Customer Name"):
        all_amounts = grp["Billable Amount"].tolist()
        total_amount = round(sum(all_amounts), 2)
        positive_amounts = [a for a in all_amounts if a > 0]
        invoice_date = credit_lookup.get(customer)
        state = _first_nonempty(grp[state_col]) if state_col else None
        raw_email = _first_nonempty(grp[email_col]) if email_col else None
        email = str(raw_email).strip() if raw_email else None
        if not email or "@" not in email:
            email = None

        record = {
            "customer": customer,
            "amount": total_amount,
            "invoice_date": invoice_date,
            "lines": [{"amount": float(a)} for a in positive_amounts],
            "state": state,
            "email": email,
        }

        records.append(record)

    if records:
        print("  [Email] Sample emails from Excel:", [r.get("email") for r in records[:5]])

    return records

# def _records_from_excel_bytes(excel_bytes: bytes) -> List[Dict]:
#     """Parse a single Excel file (bytes) into customer records."""
#     excel_file = BytesIO(excel_bytes)

#     # Read sheets
#     data_df = pd.read_excel(excel_file, sheet_name="Data", header=0)
#     credit_df = pd.read_excel(excel_file, sheet_name="Credit Period")

#     # Clean column names
#     data_df.columns = data_df.columns.astype(str).str.strip()
#     credit_df.columns = credit_df.columns.astype(str).str.strip()

#     # Clean customer names
#     data_df["Customer Name"] = data_df["Customer Name"].astype(str).str.strip()
#     credit_df["Customer Name"] = credit_df["Customer Name"].astype(str).str.strip()

#     # Remove empty rows
#     data_df = data_df.dropna(how="all")

#     # --- FIXED AMOUNT PROCESSING ---
#     # First, ensure the column exists
#     if "Billable Amount" not in data_df.columns:
#         print("Warning: 'Billable Amount' column not found")
#         return []
    
#     # Convert to string, clean, then convert to numeric
#     data_df["Billable Amount"] = (
#         data_df["Billable Amount"]
#         .astype(str)                           # Convert to string
#         .str.replace(",", "", regex=False)     # Remove commas
#         .str.replace("₹", "", regex=False)     # Remove rupee symbol
#         .str.replace("$", "", regex=False)     # Remove dollar symbol (just in case)
#         .str.strip()                            # Remove extra spaces
#     )
    
#     # Handle empty strings by replacing with '0'
#     data_df["Billable Amount"] = data_df["Billable Amount"].replace('', '0')
#     data_df["Billable Amount"] = data_df["Billable Amount"].replace('nan', '0')
    
#     # Convert to numeric, coerce errors to NaN, then fill NaN with 0
#     data_df["Billable Amount"] = pd.to_numeric(
#         data_df["Billable Amount"], 
#         errors='coerce'
#     ).fillna(0)
#     # --- END OF FIX ---

#     # Debug: Print first few rows to verify amounts
#     print("\nPreview of Data Sheet with amounts:")
#     print(data_df[["Customer Name", "Billable Amount"]].head(10))
    
#     # Group by customer
#     grouped_df = data_df.groupby("Customer Name", as_index=False)["Billable Amount"].sum()

#     # Credit lookup
#     credit_lookup = dict(
#         zip(credit_df["Customer Name"], credit_df["Credit period"])
#     )

#     records: List[Dict] = []

#     for _, row in grouped_df.iterrows():
#         customer = row["Customer Name"]
#         amount = round(row["Billable Amount"], 2)
#         invoice_date = credit_lookup.get(customer)

#         record = {
#             "customer": customer,
#             "amount": amount,
#             "invoice_date": invoice_date,
#         }

#         records.append(record)

#     return records


def get_records() -> List[Dict]:
    """
    Backwards-compatible function: fetch from the single, fixed Google Sheet.
    """
    url = "https://docs.google.com/spreadsheets/d/1fgSuvqSJ-F-bGa5FEKERmTF4iFLZKvTl/export?format=xlsx"

    print("Downloading Excel from Google Drive (single sheet URL)...")

    response = requests.get(url)
    response.raise_for_status()

    return _records_from_excel_bytes(response.content)


def get_records_from_drive_folder(
    folder_id: str,
    service_account_file: str,
) -> List[Dict]:
    """
    Read ALL Excel (.xlsx) files from a Google Drive folder and
    merge them into a single list of customer records.

    - `folder_id`: Google Drive folder ID where the Excel files are uploaded.
    - `service_account_file`: path to the service account JSON key.
    """
    excel_files = download_excel_files_from_folder(
        folder_id=folder_id,
        service_account_file=service_account_file,
    )

    all_records: List[Dict] = []

    for file_info in excel_files:
        name = file_info.get("name", "Unknown.xlsx")
        content = file_info["content"]

        print(f"\nProcessing Excel file: {name}")
        records = _records_from_excel_bytes(content)
        print(f"  -> {len(records)} customer records found in this file")

        all_records.extend(records)

    print(f"\nTotal records from all Excel files: {len(all_records)}")
    return all_records


def get_records_from_local_excel(file_path: str) -> List[Dict]:
    """
    Read a local Excel file and extract records.
    """

    print(f"\nProcessing Excel file: {file_path}")

    data_df = pd.read_excel(file_path, sheet_name="Data", header=0)
    credit_df = pd.read_excel(file_path, sheet_name="Credit Period")

    data_df.columns = data_df.columns.astype(str).str.strip()
    credit_df.columns = credit_df.columns.astype(str).str.strip()

    data_df["Customer Name"] = data_df["Customer Name"].astype(str).str.strip()
    credit_df["Customer Name"] = credit_df["Customer Name"].astype(str).str.strip()

    data_df = data_df.dropna(how="all")

    # Convert and clean amounts
    data_df["Billable Amount"] = (
        data_df["Billable Amount"]
        .astype(str)
        .str.replace(",", "")
        .str.replace("₹", "")
        .str.strip()
    )

    data_df["Billable Amount"] = pd.to_numeric(
        data_df["Billable Amount"], errors="coerce"
    ).fillna(0)

    credit_lookup = dict(
        zip(credit_df["Customer Name"], credit_df["Credit period"])
    )

    state_col = _find_column(data_df, ["State", "state", "STATE"])
    email_col = _find_email_column(data_df)
    if email_col:
        print(f"  [Email] Using column: '{email_col}'")
    else:
        print("  [Email] No email column found. Data sheet columns:", list(data_df.columns))

    records: List[Dict] = []

    for customer, grp in data_df.groupby("Customer Name"):
        all_amounts = grp["Billable Amount"].tolist()
        total_amount = round(sum(all_amounts), 2)
        positive_amounts = [a for a in all_amounts if a > 0]
        invoice_date = credit_lookup.get(customer)
        state = _first_nonempty(grp[state_col]) if state_col else None
        raw_email = _first_nonempty(grp[email_col]) if email_col else None
        email = str(raw_email).strip() if raw_email else None
        if not email or "@" not in email:
            email = None

        record = {
            "customer": customer,
            "amount": total_amount,
            "invoice_date": invoice_date,
            "lines": [{"amount": float(a)} for a in positive_amounts],
            "state": state,
            "email": email,
        }

        records.append(record)

    print(f"Records found: {len(records)}")
    if records:
        print("  Sample emails from Excel:", [r.get("email") for r in records[:5]])

    return records



