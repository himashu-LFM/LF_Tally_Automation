"""
Google Drive Integration Test

1. Reads Excel files from Pending folder
2. Downloads them locally
3. Moves them to Processed folder
"""

from io import BytesIO
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
from google.oauth2.service_account import Credentials


SCOPES = ["https://www.googleapis.com/auth/drive"]


# ------------------------------------------------
# AUTHENTICATION
# ------------------------------------------------

def get_drive_service(service_account_file):

    creds = Credentials.from_service_account_file(
        service_account_file,
        scopes=SCOPES
    )

    service = build("drive", "v3", credentials=creds)

    return service


# ------------------------------------------------
# FETCH FILES FROM PENDING FOLDER
# ------------------------------------------------

def get_excel_files(service, pending_folder_id):

    query = (
        f"'{pending_folder_id}' in parents "
        "and mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' "
        "and trashed=false"
    )

    results = service.files().list(
        q=query,
        fields="files(id,name)"
    ).execute()

    files = results.get("files", [])

    print(f"\nFound {len(files)} Excel files in Pending folder\n")

    return files


# ------------------------------------------------
# DOWNLOAD FILE
# ------------------------------------------------

def download_file(service, file_id, file_name):

    print(f"Downloading: {file_name}")

    request = service.files().get_media(fileId=file_id)

    fh = BytesIO()

    downloader = MediaIoBaseDownload(fh, request)

    done = False

    while not done:

        status, done = downloader.next_chunk()

        if status:
            print(f"Download {int(status.progress()*100)}%", end="\r")

    with open(file_name, "wb") as f:
        f.write(fh.getvalue())

    print(f"Saved locally: {file_name}")


# ------------------------------------------------
# MOVE FILE TO PROCESSED
# ------------------------------------------------

def move_file(service, file_id, processed_folder_id):

    file = service.files().get(
        fileId=file_id,
        fields="parents"
    ).execute()

    previous_parents = ",".join(file.get("parents"))

    service.files().update(
        fileId=file_id,
        addParents=processed_folder_id,
        removeParents=previous_parents,
        fields="id, parents"
    ).execute()

    print("Moved file to Processed folder\n")


# ------------------------------------------------
# TEST RUNNER
# ------------------------------------------------

def test_drive_integration():

    SERVICE_ACCOUNT_FILE = "service_account.json"

    PENDING_FOLDER_ID = "1jhA9mvXU5hmF71nDlZTtr6C7QB-W5tWP"

    PROCESSED_FOLDER_ID = "1s-uteBa3nXaHaHyMHjr8TuUMbx0f7m4l"


    print("\nConnecting to Google Drive...\n")

    service = get_drive_service(SERVICE_ACCOUNT_FILE)

    files = get_excel_files(service, PENDING_FOLDER_ID)

    if not files:
        print("No files found in Pending folder")
        return

    for file in files:

        file_id = file["id"]
        file_name = file["name"]

        download_file(service, file_id, file_name)

        move_file(service, file_id, PROCESSED_FOLDER_ID)


    print("\nTEST COMPLETE")
    print("Check your Processed folder in Google Drive.")


# ------------------------------------------------

if __name__ == "__main__":

    test_drive_integration()