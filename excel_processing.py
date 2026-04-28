# def get_records():
#     import pandas as pd

#     file = "Dummy data.xlsx"

#     data_df = pd.read_excel(file, sheet_name="Data", header=0)
#     credit_df = pd.read_excel(file, sheet_name="Credit Period")

#     data_df.columns = data_df.columns.astype(str).str.strip()
#     credit_df.columns = credit_df.columns.astype(str).str.strip()

#     data_df["Customer Name"] = data_df["Customer Name"].astype(str).str.strip()
#     credit_df["Customer Name"] = credit_df["Customer Name"].astype(str).str.strip()

#     data_df = data_df.dropna(how="all")

#     data_df["Billable Amount"] = pd.to_numeric(data_df["Billable Amount"], errors="coerce")

#     grouped_df = data_df.groupby("Customer Name", as_index=False)["Billable Amount"].sum()

#     credit_lookup = dict(zip(credit_df["Customer Name"], credit_df["Credit period"]))

#     all_records = []

#     for index, row in grouped_df.iterrows():

#         record = {
#             "customer": row["Customer Name"],
#             "amount": row["Billable Amount"],
#             "invoice_date": credit_lookup.get(row["Customer Name"])
#         }

#         all_records.append(record)

#     return all_records

# Deepseek

# excel_processing_fixed.py
# import pandas as pd
# import os
# import numpy as np

# def get_records():
#     """
#     Fixed version - properly reads Excel data
#     """
#     file = "Dummy data.xlsx"
    
#     print("\nReading Excel file...")
    
#     # Check if file exists
#     if not os.path.exists(file):
#         print(f"ERROR: File '{file}' not found!")
#         print(f"Current directory: {os.getcwd()}")
#         return []
    
#     try:
#         # Read sheets with explicit settings
#         data_df = pd.read_excel(file, sheet_name="Data", header=0)
#         credit_df = pd.read_excel(file, sheet_name="Credit Period", header=0)
        
#         print(f"Data sheet shape: {data_df.shape}")
#         print(f"Credit sheet shape: {credit_df.shape}")
        
#         # Clean column names - remove extra spaces
#         data_df.columns = data_df.columns.astype(str).str.strip()
#         credit_df.columns = credit_df.columns.astype(str).str.strip()
        
#         print(f"Data columns: {list(data_df.columns)}")
#         print(f"Credit columns: {list(credit_df.columns)}")
        
#         # Check if required columns exist
#         required_data_cols = ['Customer Name', 'Billable Amount']
#         required_credit_cols = ['Customer Name', 'Credit period']
        
#         missing_data = [col for col in required_data_cols if col not in data_df.columns]
#         missing_credit = [col for col in required_credit_cols if col not in credit_df.columns]
        
#         if missing_data:
#             print(f"ERROR: Missing columns in Data sheet: {missing_data}")
#             print(f"Available columns: {list(data_df.columns)}")
#             return []
        
#         if missing_credit:
#             print(f"ERROR: Missing columns in Credit Period sheet: {missing_credit}")
#             print(f"Available columns: {list(credit_df.columns)}")
#             return []
        
#         # Clean customer names
#         data_df["Customer Name"] = data_df["Customer Name"].astype(str).str.strip()
#         credit_df["Customer Name"] = credit_df["Customer Name"].astype(str).str.strip()
        
#         # Remove rows where customer name is empty or 'nan'
#         data_df = data_df[data_df["Customer Name"].notna()]
#         data_df = data_df[data_df["Customer Name"] != 'nan']
#         data_df = data_df[data_df["Customer Name"] != '']
        
#         # Convert amount to numeric, handling different formats
#         print("\nConverting Billable Amount to numeric...")
        
#         # First, try direct conversion
#         data_df["Billable Amount"] = pd.to_numeric(data_df["Billable Amount"], errors='coerce')
        
#         # Check if conversion created many NaN values
#         nan_count = data_df["Billable Amount"].isna().sum()
#         if nan_count > 0:
#             print(f"Warning: {nan_count} rows have non-numeric Billable Amount")
#             print("Sample problematic values:")
#             problematic = data_df[pd.to_numeric(data_df["Billable Amount"], errors='coerce').isna()]["Billable Amount"].head()
#             print(problematic)
            
#             # Try to clean the values
#             data_df["Billable Amount"] = data_df["Billable Amount"].astype(str)
#             data_df["Billable Amount"] = data_df["Billable Amount"].str.replace(',', '')  # Remove commas
#             data_df["Billable Amount"] = data_df["Billable Amount"].str.replace(' ', '')  # Remove spaces
#             data_df["Billable Amount"] = data_df["Billable Amount"].str.replace('₹', '')  # Remove currency symbol
#             data_df["Billable Amount"] = data_df["Billable Amount"].str.replace('$', '')   # Remove dollar sign
#             data_df["Billable Amount"] = pd.to_numeric(data_df["Billable Amount"], errors='coerce')
        
#         # Remove rows with zero or null amount? (Optional - comment if you want to keep zero amounts)
#         # data_df = data_df[data_df["Billable Amount"] > 0]
        
#         # Group by customer and sum amounts
#         print("\nGrouping by customer...")
#         grouped_df = data_df.groupby("Customer Name", as_index=False)["Billable Amount"].sum()
        
#         print("Grouped results:")
#         print(grouped_df)
        
#         # Create credit lookup dictionary
#         credit_lookup = dict(zip(credit_df["Customer Name"], credit_df["Credit period"]))
        
#         print(f"\nCredit lookup has {len(credit_lookup)} customers")
        
#         # Build records
#         all_records = []
#         for _, row in grouped_df.iterrows():
#             customer = row["Customer Name"]
#             amount = row["Billable Amount"]
#             invoice_date = credit_lookup.get(customer, "Not Found")
            
#             record = {
#                 "customer": customer,
#                 "amount": amount,
#                 "invoice_date": invoice_date
#             }
#             all_records.append(record)
        
#         print(f"\nCreated {len(all_records)} records")
        
#         # Sort by amount descending for better display
#         all_records.sort(key=lambda x: x['amount'], reverse=True)
        
#         return all_records
        
#     except Exception as e:
#         print(f"ERROR reading Excel: {e}")
#         import traceback
#         traceback.print_exc()
#         return []

# def test_get_records():
#     """Test function to verify the fix"""
#     records = get_records()
    
#     print("\n" + "="*60)
#     print("FINAL RECORDS:")
#     print("="*60)
    
#     if not records:
#         print("No records returned")
#         return
    
#     total_amount = 0
#     for i, record in enumerate(records, 1):
#         amount = record['amount']
#         total_amount += amount
#         print(f"{i:2d}. {record['customer']:<20} ₹{amount:>15,.2f}  ({record['invoice_date']})")
    
#     print("-"*60)
#     print(f"    TOTAL:{' ' * 20} ₹{total_amount:>15,.2f}")
#     print(f"    Total Records: {len(records)}")

# if __name__ == "__main__":
#     test_get_records()