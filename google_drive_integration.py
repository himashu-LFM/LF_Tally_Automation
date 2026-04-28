"""
Utilities for reading Excel files from a Google Drive folder
and moving processed files.

Required packages:
pip install google-api-python-client google-auth
"""

from __future__ import annotations

from io import BytesIO
from typing import List, Dict

from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
from google.oauth2.service_account import Credentials


SCOPES = ["https://www.googleapis.com/auth/drive"]


def get_drive_service(service_account_file: str):
    """Create authenticated Google Drive service."""
    creds = Credentials.from_service_account_file(
        service_account_file,
        scopes=SCOPES
    )
    return build("drive", "v3", credentials=creds)


def download_excel_files_from_folder(
    folder_id: str, service_account_file: str
) -> List[Dict]:
    """
    Download all Excel files from a Drive folder.

    Returns:
    [
        {
            "id": file_id,
            "name": file_name,
            "content": bytes
        }
    ]
    """

    service = get_drive_service(service_account_file)

    query = (
        f"'{folder_id}' in parents and "
        "mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' "
        "and trashed=false"
    )

    results = service.files().list(
        q=query,
        fields="files(id,name)"
    ).execute()

    files = results.get("files", [])

    excel_files: List[Dict] = []

    for file in files:

        file_id = file["id"]
        file_name = file["name"]

        print(f"Downloading: {file_name}")

        request = service.files().get_media(fileId=file_id)

        fh = BytesIO()
        downloader = MediaIoBaseDownload(fh, request)

        done = False

        while not done:
            status, done = downloader.next_chunk()

            if status:
                print(
                    f"Download progress: {int(status.progress() * 100)}%",
                    end="\r"
                )

        excel_files.append(
            {
                "id": file_id,
                "name": file_name,
                "content": fh.getvalue(),
                "service": service
            }
        )

    print(f"Total Excel files downloaded: {len(excel_files)}")

    return excel_files


def move_file(service, file_id, processed_folder_id):
    """
    Move processed file to another folder.
    """

    # Get current parents
    file = service.files().get(
        fileId=file_id,
        fields='parents'
    ).execute()

    previous_parents = ",".join(file.get("parents"))

    service.files().update(
        fileId=file_id,
        addParents=processed_folder_id,
        removeParents=previous_parents,
        fields='id, parents'
    ).execute()

    print("File moved to Processed folder")