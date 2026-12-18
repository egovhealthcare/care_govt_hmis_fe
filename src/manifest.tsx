import { lazy } from "react";

import "./componentOverrides";

import { PatientRead } from "@/types/emr/patient/patient";
import { FacilityRead } from "@/types/facility/facility";
import { BookAppointmentDetails as BookAppointmentPage } from "@/pages/Appointments/BookAppointment/BookAppointmentPage";
import EncounterExternalIdentifierSettings from "@/pages/Facility/settings/EncounterExternalIdentifierSettings";

interface NavigationLink {
  url: string;
  name: string;
  icon?: React.ReactNode;
  children?: NavigationLink[];
}

interface Manifest {
  plugin: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  routes: Record<string, (...args: any) => React.ReactNode>;
  extends: string[];
  components: {
    PatientInfoCardActions: React.LazyExoticComponent<
      React.FC<{
        patient: PatientRead;
        facilityId: string;
        canWritePatient?: boolean;
      }>
    >;
    FacilityHomeActions: React.LazyExoticComponent<
      React.FC<{ facility: FacilityRead }>
    >;
    // Care's Scribe slot on the questionnaire fill page. Used only to start
    // the questionnaire action handlers; the props it passes are ignored.
    Scribe: React.LazyExoticComponent<React.FC>;
    // Care's app-wide slot, mounted once on every page inside the router.
    GlobalMount: React.LazyExoticComponent<React.FC>;
  };
  navItems?: NavigationLink[];
  userNavItems?: NavigationLink[];
  adminNavItems?: NavigationLink[];
}

const manifest: Manifest = {
  plugin: "care_govt_hmis",
  routes: {
    "/facility/:facilityId/patient/:patientId/book-appointment": ({
      patientId,
    }) => <BookAppointmentPage patientId={patientId} />,
    "/facility/:facilityId/settings/encounter": ({ facilityId }) => (
      <EncounterExternalIdentifierSettings facilityId={facilityId} />
    ),
  },
  extends: [],
  components: {
    PatientInfoCardActions: lazy(
      () => import("./components/Patient/PatientInfoCardActions"),
    ),
    FacilityHomeActions: lazy(
      () => import("@/components/Facility/FacilityHomeActions"),
    ),
    Scribe: lazy(
      () => import("@/components/Questionnaire/QuestionnaireActionsBootstrap"),
    ),
    // On every page, in care_fe versions that have this slot: covers every
    // page that creates an encounter, such as the admission form.
    GlobalMount: lazy(
      () => import("@/components/Questionnaire/QuestionnaireActionsBootstrap"),
    ),
  },
  userNavItems: [],
  adminNavItems: [],
};

export default manifest;
