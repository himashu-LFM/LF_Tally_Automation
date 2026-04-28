from google_drive_chatgpt import (
    get_drive_service,
    get_excel_files,
    download_file,
    move_file
)

from updated_excel_processing import get_records_from_local_excel
from data_validation import validate_records

from Tally.tally_xml_automation import create_vouchers_from_records


SERVICE_ACCOUNT_FILE = "service_account.json"

PENDING_FOLDER_ID = "1jhA9mvXU5hmF71nDlZTtr6C7QB-W5tWP"

PROCESSED_FOLDER_ID = "1s-uteBa3nXaHaHyMHjr8TuUMbx0f7m4l"


def main():

    print("\nConnecting to Google Drive...\n")

    service = get_drive_service(SERVICE_ACCOUNT_FILE)

    files = get_excel_files(service, PENDING_FOLDER_ID)

    if not files:
        print("No files found.")
        return

    for file in files:

        file_id = file["id"]
        file_name = file["name"]

        # Download file
        download_file(service, file_id, file_name)

        # Process Excel
        records = get_records_from_local_excel(file_name)

        validation = validate_records(records)

        valid_records = validation["valid"]
        invalid_records = validation["invalid"]

        print("\nValid Records:", len(valid_records))
        for r in valid_records:
            print(r)

        print("\nInvalid Records:", len(invalid_records))
        for r in invalid_records:
            print(r)

        # Create vouchers ONLY for valid records
        if valid_records:
            print("\nCreating vouchers in Tally for valid records only...\n")
            # Pass raw valid_records directly.
            # `create_vouchers_from_records()` will:
            # - treat record["invoice_date"] as CREDIT PERIOD (days) (current extractor shape)
            # - compute invoice_date from env TALLY_DEFAULT_VOUCHER_DATE (or today)
            # - compute credit_date = invoice_date + credit_period_days
            results = create_vouchers_from_records(valid_records, ensure_sales_ledger=True, create_ledgers=True)

            ok = sum(1 for x in results if x.get("success"))
            failed = len(results) - ok
            print("\n" + "-" * 60)
            print(f"Voucher creation finished. OK: {ok} | FAILED: {failed}")
            print("-" * 60)

            if failed:
                print("\nFailed voucher details (first 500 chars of response):")
                for x in results:
                    if x.get("success"):
                        continue
                    rec = x.get("record", {})
                    counts = x.get("counts", {})
                    print(f"\n- {rec.get('customer')} | amount={rec.get('amount')} | credit_period={rec.get('invoice_date')}")
                    if counts:
                        print("  counts:", counts)
                    resp = x.get("response", "")
                    print("  response:", resp[:500])

        print("\nRecords extracted:\n")

        for r in records:
            print(r)

        # Move file after processing
        move_file(service, file_id, PROCESSED_FOLDER_ID)

    print("\nDrive + Excel processing complete.")


if __name__ == "__main__":
    main()