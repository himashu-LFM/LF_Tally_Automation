"""
Test script for Tally XML automation.
Demonstrates using `validate_records()` and creating vouchers ONLY for valid records.

Input record shape matches your current extractor + validator:
- customer
- amount
- invoice_date  (currently holds CREDIT PERIOD days)
Ensure Tally Prime is running with XML over HTTP enabled (port 9000).
"""

from tally_xml_automation import create_vouchers_from_records
from data_validation import validate_records

# Example extracted records (invoice_date is actually credit period days here)
records = [
    {"customer": "Customer 1", "amount": 1000, "invoice_date": 30},
    {"customer": "Customer 2", "amount": 2000, "invoice_date": "45 days"},
    {"customer": "   ", "amount": 1500, "invoice_date": 15},  # invalid (missing customer)
]


def main():
    print("=" * 60)
    print("Tally XML – Create vouchers from valid_records")
    print("=" * 60)

    validation = validate_records(records)
    valid_records = validation["valid"]
    invalid_records = validation["invalid"]

    print(f"\nValid: {len(valid_records)} | Invalid: {len(invalid_records)}")
    if invalid_records:
        print("\nInvalid records:")
        for r in invalid_records:
            print(" -", r)

    if not valid_records:
        print("\nNo valid records to process.")
        return

    # This will compute credit_date = today + credit_period_days (from invoice_date field)
    results = create_vouchers_from_records(valid_records, ensure_sales_ledger=True, create_ledgers=True)

    for i, res in enumerate(results, 1):
        r = res["record"]
        status = "OK" if res["success"] else "FAILED"
        print(f"\n[{i}] {r['customer']} | ₹{r['amount']} -> {status}")
        if not res["success"]:
            print("    Response:", res["response"][:200])

    print("\nDone. Check Tally Prime for the new vouchers.")


if __name__ == "__main__":
    main()
