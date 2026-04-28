# # tally_automation.py
# import pyautogui
# import time
# import pygetwindow as gw
# import subprocess
# import sys
# import os

# # Configure pyautogui for RDP
# pyautogui.FAILSAFE = True
# pyautogui.PAUSE = 0.3  # Small pause between actions

# class TallyAutomator:
#     def __init__(self):
#         self.tally_window = None
#         self.last_error = None
        
#     def find_tally_window(self):
#         """Find Tally Prime window with multiple attempts"""
#         try:
#             # Try different window title patterns for Tally Prime
#             window_patterns = ['TallyPrime', 'Tally Prime', 'Tally ERP 9', 'Tally']
            
#             for pattern in window_patterns:
#                 windows = gw.getWindowsWithTitle(pattern)
#                 if windows:
#                     self.tally_window = windows[0]
#                     print(f"Found Tally window: {self.tally_window.title}")
#                     return True
            
#             print("Tally window not found. Please ensure Tally Prime is running.")
#             return False
            
#         except Exception as e:
#             print(f"Error finding Tally window: {e}")
#             return False
    
#     def focus_tally(self):
#         """Focus on Tally window"""
#         if not self.tally_window:
#             if not self.find_tally_window():
#                 return False
        
#         try:
#             # Check if window is minimized
#             if self.tally_window.isMinimized:
#                 self.tally_window.restore()
            
#             # Activate window
#             self.tally_window.activate()
#             time.sleep(2)  # Wait for window to focus
            
#             # Click on the window to ensure focus (for RDP)
#             x = self.tally_window.left + 100
#             y = self.tally_window.top + 100
#             pyautogui.click(x, y)
#             time.sleep(1)
            
#             return True
            
#         except Exception as e:
#             print(f"Error focusing Tally: {e}")
#             return False
    
#     def go_to_gateway(self):
#         """Navigate to Gateway of Tally"""
#         try:
#             # Press Escape multiple times to reach gateway
#             for i in range(3):
#                 pyautogui.press('esc')
#                 time.sleep(1)
            
#             # Check if we're at gateway (you might see "Gateway of Tally")
#             time.sleep(1)
#             return True
            
#         except Exception as e:
#             print(f"Error navigating to gateway: {e}")
#             return False
    
#     def is_error_popup(self):
#         """Check if there's an error popup by looking for common error indicators"""
#         # This is a simplified check - in production, you might use image recognition
#         time.sleep(1)
        
#         # Press Esc to check if popup exists (if popup exists, Esc will close it)
#         pyautogui.press('esc')
#         time.sleep(0.5)
        
#         # If there was a popup, we'll need to confirm
#         # You can press Enter to confirm "No" or whatever default
#         pyautogui.press('enter')
#         time.sleep(0.5)
        
#         return False  # Assume no error for now
    
#     def create_sales_voucher(self, customer, amount):
#         """Create a sales voucher in Tally Prime"""
#         try:
#             print(f"\n--- Processing: {customer} - ₹{amount} ---")
            
#             # Step 1: Focus Tally window
#             print("1. Focusing Tally window...")
#             if not self.focus_tally():
#                 print("Failed to focus Tally. Make sure Tally Prime is running.")
#                 return False
            
#             # Step 2: Go to Gateway of Tally (safe starting point)
#             print("2. Going to Gateway of Tally...")
#             self.go_to_gateway()
#             time.sleep(2)
            
#             # Step 3: Open Sales Voucher (F8)
#             print("3. Opening Sales Voucher (F8)...")
#             pyautogui.press('f8')
#             time.sleep(3)  # Longer wait for voucher screen
            
#             # Step 4: Enter Customer Name
#             print(f"4. Entering customer: {customer}")
            
#             # Clear any existing text
#             pyautogui.hotkey('ctrl', 'a')  # Select all
#             pyautogui.press('delete')  # Delete selected
#             time.sleep(0.5)
            
#             # Type customer name
#             pyautogui.write(customer, interval=0.1)  # Slight delay between keystrokes
#             time.sleep(1)
            
#             # Press Enter to select/confirm customer
#             pyautogui.press('enter')
#             time.sleep(2)
            
#             # Check if customer was accepted (if cursor moved to next field)
#             # If not, we might need to handle "Not Found" popup
            
#             # Step 5: Skip date field (assuming auto date is fine)
#             print("5. Skipping date field...")
#             pyautogui.press('enter')
#             time.sleep(0.5)
            
#             # Step 6: Enter Amount
#             print(f"6. Entering amount: ₹{amount}")
            
#             # Format amount to remove trailing .0 if integer
#             amount_str = str(int(amount)) if amount.is_integer() else str(amount)
            
#             # Clear any existing amount
#             pyautogui.hotkey('ctrl', 'a')
#             pyautogui.press('delete')
#             time.sleep(0.5)
            
#             # Type amount
#             pyautogui.write(amount_str, interval=0.1)
#             time.sleep(1)
            
#             # Press Enter to confirm amount
#             pyautogui.press('enter')
#             time.sleep(1)
            
#             # Step 7: Save Voucher (Ctrl+A)
#             print("7. Saving voucher (Ctrl+A)...")
#             pyautogui.hotkey('ctrl', 'a')
#             time.sleep(3)  # Wait for save
            
#             # Step 8: Verify save was successful
#             # After save, you're usually back to voucher list or gateway
#             print("8. Verifying save...")
#             time.sleep(2)
            
#             print(f"✓ Successfully created voucher for {customer}")
#             return True
            
#         except Exception as e:
#             print(f"✗ Error creating voucher for {customer}: {e}")
#             return False
    
#     def create_multiple_vouchers(self, records, delay_between=5):
#         """Create multiple vouchers with error handling"""
#         results = {
#             'success': [],
#             'failed': []
#         }
        
#         print("\n" + "="*50)
#         print("STARTING BATCH PROCESSING")
#         print("="*50)
        
#         # Countdown before starting
#         print("\nSwitch to Tally Prime window...")
#         for i in range(10, 0, -1):
#             print(f"Starting in {i} seconds...", end='\r')
#             time.sleep(1)
#         print("\nStarting now!\n")
        
#         for i, record in enumerate(records, 1):
#             print(f"\n[{i}/{len(records)}] Processing...")
            
#             success = self.create_sales_voucher(
#                 record['customer'],
#                 record['amount']
#             )
            
#             if success:
#                 results['success'].append(record)
#             else:
#                 results['failed'].append(record)
            
#             # Wait between vouchers
#             if i < len(records):  # Don't wait after last voucher
#                 print(f"Waiting {delay_between} seconds before next voucher...")
#                 time.sleep(delay_between)
        
#         return results

# # Simplified function for backward compatibility
# def create_sales_voucher(customer, amount):
#     automator = TallyAutomator()
#     return automator.create_sales_voucher(customer, amount)

# # Batch processing function
# def create_bulk_vouchers(records):
#     automator = TallyAutomator()
#     return automator.create_multiple_vouchers(records)


############################################Checking the Tally window############################################

import pyautogui
import time


class TallyAutomator:

    def reset_tally_screen(self):
        for _ in range(5):
            pyautogui.press("esc")
            time.sleep(0.5)

    def open_sales_voucher(self):
        pyautogui.press("f8")
        time.sleep(2)

    def skip_dispatch_popup(self):
        time.sleep(1)
        for _ in range(10):
            pyautogui.press("enter")
            time.sleep(0.2)

    def save_voucher(self):
        pyautogui.press("ctrl+a")
        time.sleep(1)
        pyautogui.press("enter")
        time.sleep(2)

    def create_sales_voucher(self, customer, amount):

        self.open_sales_voucher()

        pyautogui.write(customer)
        time.sleep(1)
        pyautogui.press("enter")

        time.sleep(1)

        pyautogui.write(str(amount))
        time.sleep(1)
        pyautogui.press("enter")

        time.sleep(1)

        self.skip_dispatch_popup()

        self.save_voucher()