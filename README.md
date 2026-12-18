# CARE Govt HMIS

Billing, admission and pharmacy workflows for government hospitals running CARE. CARE Govt HMIS connects the front desk, the billing counter and the wards. An appointment's charges are invoiced as soon as it is booked, and payments are collected against the patient's account. Inpatients are admitted with their account and IP number in one step, and invoices print with the details the hospital needs.

## What you can do

- **Book appointments with or without a token.** Book from the patient's page and pick one of the facility's token categories, or book without a token. The facility's default token category is preselected.
- **Bill at the time of booking.** When an appointment has charges, **Proceed to Billing** creates and issues the invoice and opens the payment sheet. Without charges or an open account, CARE simply opens the appointment.
- **Collect payments against the account.** The payment sheet shows the amount due after the patient's advance payments are adjusted, and records payments for appointments. A payment location is required by default, and a default payment method can be preselected.
- **Admit in one step.** The admission form creates the encounter and the patient's account together, with **Create new account** preselected. An admission can be In progress, Planned (for a future date) or On hold. It records extra details such as the attender, and can place the patient in a ward when a bed isn't assigned yet. After admitting, CARE opens the account, with the payment sheet ready if an invoice is issued.
- **Number encounters your way.** Encounters get an identifier in the facility's own format, for example `IP-FAC01-2026-000123`, built from the facility code, the date, a running sequence and the encounter class. Inpatient invoices print it as the IP number.
- **Print invoices with service details.** Each charge on an invoice shows where it came from and its category. Inpatient invoices also show the IP number.
- **Complete dispenses with nothing due.** The pharmacy can complete a dispense once its invoice has no amount due, not only when the invoice is balanced.

## Good to know

- Booking with a token, admitting a patient and billing an appointment are each saved as a single step. If any part fails, none of it is saved.
- Billing at booking needs both charges linked to the appointment and an open account for the patient.
- Admitting to a ward instead of a bed, and the extra admission details, appear only when the hospital has set them up in CARE.

## Getting started

CARE Govt HMIS needs CARE 3.1 or later. For CARE 3.0, use the [`care-3.0` version](https://github.com/egovhealthcare/care_govt_hmis_fe/tree/care-3.0).

1. A CARE administrator installs **CARE Govt HMIS** from the Apps page.
2. CARE must allow the plugin to replace these screens. Add `TypstPrintPreview`, `AdmissionForm`, `BookAppointmentDetails` and `DispenseOrderViewFooter` to CARE's `REACT_MFE_REGISTERED_COMPONENTS` setting. The payment sheet needs no entry: CARE allows it already, and listing it stops CARE from building.
3. The CARE server needs the `care_super_batch_be` plugin and the encounter identifiers service. Ward admission and the extra admission details come from the hospital's `care_state_hmis` extensions.
4. Set the identifier format on the facility's **Encounter Identifier Settings** page.

---

For developers and administrators: [DEVELOPMENT.md](https://github.com/egovhealthcare/care_govt_hmis_fe/blob/care-3.1/DEVELOPMENT.md) covers every setting, how the plugin works, and development. Licensed under MIT.
