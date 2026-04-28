# main.py
from updated_excel_processing import (
    get_records,
    get_records_from_drive_folder,
)

from google_drive_integration import (
    download_excel_files_from_folder,
    move_file,
)

from tally_automation import TallyAutomator

import time


def main():

    print("=" * 60)
    print("TALLY PRIME AUTOMATION - BULK VOUCHER CREATION")
    print("=" * 60)

    print("\n[STEP 1] Reading Excel data...")

    # ---------------- CONFIGURATION ----------------

    USE_DRIVE_FOLDER = True

    DRIVE_FOLDER_ID = "YOUR_PENDING_FOLDER_ID"

    PROCESSED_FOLDER_ID = "YOUR_PROCESSED_FOLDER_ID"

    SERVICE_ACCOUNT_FILE = "service_account.json"

    # ------------------------------------------------

    records = []
    drive_files = []

    if USE_DRIVE_FOLDER:

        print("Fetching Excel files from Google Drive...")

        drive_files = download_excel_files_from_folder(
            DRIVE_FOLDER_ID,
            SERVICE_ACCOUNT_FILE
        )

        if not drive_files:
            print("No Excel files found in Drive folder.")
            return

        for file in drive_files:

            file_name = file["name"]

            print(f"\nProcessing file: {file_name}")

            # Save Excel locally
            with open(file_name, "wb") as f:
                f.write(file["content"])

            # Extract records
            file_records = get_records(file_name)

            records.extend(file_records)

    else:

        print("Using single Google Sheet URL...")

        records = get_records()

    if not records:
        print("No records found in Excel!")
        return

    # Display records
    print(f"\nFound {len(records)} records to process:")
    print("-" * 50)

    for i, record in enumerate(records, 1):

        amount_display = f"₹{record['amount']:,.2f}"

        print(
            f"{i:2d}. {record['customer']:<20} {amount_display:>15}  ({record['invoice_date']})"
        )

    print("-" * 50)

    # Confirmation
    print("\n[STEP 2] Confirmation")

    response = input("Do you want to proceed with Tally entry? (yes/no): ").lower()

    if response != "yes":

        print("Operation cancelled by user.")
        return

    # Initialize automator
    print("\n[STEP 3] Initializing Tally automation...")

    automator = TallyAutomator()

    # Check Tally
    print("\n[STEP 4] Checking Tally Prime...")

    if not automator.find_tally_window():

        print("\n⚠ Tally Prime window not found!")

        print("Please ensure:")

        print("1. Tally Prime is running")

        print("2. You are at Gateway of Tally")

        retry = input("\nPress Enter after starting Tally:")

        if not automator.find_tally_window():

            print("Tally Prime still not found. Aborting.")
            return

    # Automation start
    print("\n[STEP 5] Processing vouchers...")

    print("\nIMPORTANT: Do not use mouse or keyboard during automation!")

    for i in range(5, 0, -1):

        print(f"Starting in {i} seconds...")

        time.sleep(1)

    results = automator.create_multiple_vouchers(records, delay_between=4)

    # Move processed files
    if USE_DRIVE_FOLDER:

        print("\nMoving processed files to Processed folder...")

        for file in drive_files:

            move_file(
                file["service"],
                file["id"],
                PROCESSED_FOLDER_ID
            )

    # Results
    print("\n" + "=" * 60)

    print("PROCESSING COMPLETE")

    print("=" * 60)

    print(f"Total records: {len(records)}")

    print(f"Successful: {len(results['success'])}")

    print(f"Failed: {len(results['failed'])}")

    if results["failed"]:

        print("\nFailed records:")

        for record in results["failed"]:

            print(f"• {record['customer']} - ₹{record['amount']:,.2f}")


if __name__ == "__main__":

    try:

        main()

    except KeyboardInterrupt:

        print("\nProcess interrupted by user.")

    except Exception as e:

        print(f"\nUnexpected error: {e}")