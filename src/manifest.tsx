import { lazy } from "react";

import "@/style/index.css";

import { overrides } from "@/componentOverrides";
import { PLUGIN_SLUG, PlugRoot } from "@/lib/plug-root";
import { BookAppointmentDetails as BookAppointmentPage } from "@/pages/Appointments/BookAppointment/BookAppointmentPage";
import EncounterExternalIdentifierSettings from "@/pages/Facility/settings/EncounterExternalIdentifierSettings";
import type { PluginManifest } from "@/types/host";

const manifest: PluginManifest = {
  plugin: PLUGIN_SLUG,
  routes: {
    "/facility/:facilityId/patient/:patientId/book-appointment": ({
      patientId,
    }) => (
      <PlugRoot>
        <BookAppointmentPage patientId={patientId} />
      </PlugRoot>
    ),
    "/facility/:facilityId/settings/encounter": ({ facilityId }) => (
      <PlugRoot>
        <EncounterExternalIdentifierSettings facilityId={facilityId} />
      </PlugRoot>
    ),
  },
  components: {
    PatientInfoCardActions: lazy(
      () => import("@/components/Patient/PatientInfoCardActions"),
    ),
    FacilityHomeActions: lazy(
      () => import("@/components/Facility/FacilityHomeActions"),
    ),
  },
  overrides,
};

export default manifest;
