from reportlab.pdfgen import canvas
import os

def generate_invoice(customer, amount):
    # Create the directory if it doesn't exist
    os.makedirs("invoices/pending", exist_ok=True)
    
    filename = f"invoices/pending/{customer}.pdf"
    c = canvas.Canvas(filename)
    c.drawString(100, 750, "Invoice")
    c.drawString(100, 700, f"Customer: {customer}")
    c.drawString(100, 650, f"Amount: {amount}")
    c.save()
    
    # Also verify the file was created
    if os.path.exists(filename):
        print(f"File created successfully at: {os.path.abspath(filename)}")
    else:
        print("File was not created")
    
    return filename

# Test it
generate_invoice("John Doe", "100 INR")