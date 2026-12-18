# CARE Govt HMIS

Billing, admission and pharmacy workflows for government hospitals running CARE. CARE Govt HMIS connects the front desk, the billing counter and the wards. An appointment's charges are invoiced as soon as it is booked, and payments are collected against the patient's account. Inpatients are admitted with a new account in one step, and invoices print with the details the hospital needs.

This is the version for CARE 3.0. For CARE 3.1 and later, see the [`care-3.1` version](https://github.com/egovhealthcare/care_govt_hmis_fe/tree/care-3.1).

## What you can do

- **Book appointments with or without a token.** Book from the patient's page and pick one of the facility's token categories, or book without a token. The facility's default token category is preselected.
- **Bill at the time of booking.** When an appointment has charges, **Proceed to Billing** creates and issues the invoice and opens the payment sheet. Without charges or an open account, CARE simply opens the appointment.
- **Collect payments against the account.** The payment sheet shows the amount due after the patient's advance payments are adjusted, and records payments for appointments. A payment location is required by default, and a default payment method can be preselected.
- **Admit in one step.** **Admit Patient** on the patient's home page creates the inpatient encounter with its location, departments and care team. An admission can be In progress, Planned or On hold. It closes the patient's previous open account and opens a new one for the stay, then shows that account.
- **Number encounters your way.** Encounters get an identifier in the facility's own format, for example `IP-FAC01-2026-000123`, built from the facility code, the date, a running sequence and the encounter class. Inpatient invoices print it as the IP number.
- **Print invoices with service details.** Each charge on an invoice shows where it came from and its category. Inpatient invoices also show the IP number.
- **Complete dispenses with nothing due.** The pharmacy can complete a dispense once its invoice has no amount due, not only when the invoice is balanced.

## Good to know

- Booking with a token, admitting a patient and billing an appointment are each saved as a single step. If any part fails, none of it is saved.
- Billing at booking needs both charges linked to the appointment and an open account for the patient.
- Admission needs a location and at least one department.

## Getting started

This version needs CARE 3.0.

1. A CARE superuser opens **Apps**, adds a configuration with the slug `care_govt_hmis_fe` and this meta, and reloads CARE:

   ```json
   {
     "url": "https://care-3-0.care-govt-hmis.pages.dev/assets/remoteEntry.js",
     "name": "care_govt_hmis_fe",
     "plug": "care_govt_hmis_fe"
   }
   ```

2. CARE must allow the plugin to replace these screens. Add `PrintInvoice`, `BookAppointmentDetails`, `PaymentReconciliationSheet` and `DispenseOrderViewFooter` to CARE's `REACT_MFE_REGISTERED_COMPONENTS` setting.
3. The CARE server needs the `care_super_batch_be` plugin and the encounter identifiers service.
4. Set the identifier format on the facility's **Encounter Identifier Settings** page.

---

For developers and administrators: [DEVELOPMENT.md](https://github.com/egovhealthcare/care_govt_hmis_fe/blob/care-3.0/DEVELOPMENT.md) covers how the plugin works and development. Licensed under MIT.
