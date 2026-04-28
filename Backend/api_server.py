from fastapi import FastAPI
import os

app = FastAPI()

@app.get("/")
def home():
    return {"message": "Invoice API running"}

@app.get("/invoices")
def get_invoices():

    folder = "invoices/pending"

    if not os.path.exists(folder):
        return []

    files = os.listdir(folder)

    return files