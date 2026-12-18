/**
 * CARE components this plug replaces, declared in the manifest's
 * `overrides`. Each `component` is the key CARE registered the component
 * under (care_fe `src/lib/override/`); `replacement` renders in its place
 * and receives CARE's original as `__base`. CARE lists these on the app's
 * page under Apps.
 */
import { AdmissionForm } from "@/components/Encounter/AdmissionForm";
import { PlugTypstPrintPreview } from "@/components/Print/TypstPrintPreview";
import { BookAppointmentDetails } from "@/pages/Appointments/BookAppointment/BookAppointmentDetails";
import { PaymentReconciliationSheet } from "@/pages/Facility/billing/PaymentReconciliationSheet";
import { DispenseOrderViewFooter } from "@/pages/Facility/services/pharmacy/components/DispenseOrderViewFooter";
import type { PluginOverride } from "@/types/host";

export const overrides: PluginOverride[] = [
  {
    component: "AdmissionForm",
    replacement: AdmissionForm,
    description:
      "Admits in one atomic super batch, adds the encounter's extension fields " +
      "(e.g. attender) and allows a ward instead of a bed.",
  },
  {
    component: "TypstPrintPreview",
    replacement: PlugTypstPrintPreview,
    description:
      "Adjusts print content for HMIS. " +
      "Invoice: charge item origin and category, and IP number for inpatient accounts.",
  },
  {
    component: "BookAppointmentDetails",
    replacement: BookAppointmentDetails,
    description:
      "Opens the plug's booking page, which invoices the appointment when it has charge items.",
    // Scope to the two routes that mount `BookAppointmentSheet` today:
    //   - PatientHome:    /facility/:facilityId/patients/home
    //   - PatientProfile: /patient/:id[/:tab]
    //                     /facility/:facilityId/patient/:id[/:tab]
    // Anywhere else, the override is skipped and the host's base
    // component renders.
    condition: {
      custom: ({ route }) =>
        typeof route === "string" &&
        /^(\/facility\/[^/]+)?\/patient(s\/home|\/[^/]+)/.test(route),
    },
  },
  {
    // CARE registers this component itself, so it needs no entry in
    // REACT_MFE_REGISTERED_COMPONENTS.
    component: "PaymentReconciliationSheet",
    replacement: PaymentReconciliationSheet,
    description:
      "Overrides the host's PaymentReconciliationSheet with a version that supports reconciling payments for appointments.",
  },
  {
    component: "DispenseOrderViewFooter",
    replacement: DispenseOrderViewFooter,
    description:
      "Also allows completing a dispense when the invoice has no amount due, not just when it is balanced.",
  },
];
