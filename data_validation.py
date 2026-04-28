import math

def validate_records(records):

    valid_records = []
    invalid_records = []

    for record in records:

        customer = record.get("customer")
        amount = record.get("amount")
        # NOTE: in extracted records, `invoice_date` currently holds the CREDIT PERIOD value
        credit_period = record.get("invoice_date")

        errors = []

        # Customer validation
        if not customer or str(customer).strip() == "":
            errors.append("Missing customer")

        # Amount validation (total across all lines, can be negative/zero)
        if amount is None:
            errors.append("Missing amount")
        else:
            try:
                amt = float(amount)
                if amt <= 0:
                    errors.append("Invalid total billable amount (sum <= 0)")
            except (TypeError, ValueError):
                errors.append("Invalid amount (not a number)")

        # Credit validation
        if credit_period is None or (isinstance(credit_period, float) and math.isnan(credit_period)):
            errors.append("Missing credit period")

        if errors:
            record["errors"] = errors
            invalid_records.append(record)
        else:
            valid_records.append(record)

    return {
        "valid": valid_records,
        "invalid": invalid_records
    }