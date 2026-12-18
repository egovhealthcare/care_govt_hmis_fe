import { Button } from "@/components/ui/button";

import type { PatientRead } from "@/types/emr/patient/patient";
import { Edit } from "lucide-react";
import { PLUG_ROOT_CLASS } from "@/lib/plug-root";
import { HrefLink } from "@/lib/router/HrefLink";
import { useTranslation } from "react-i18next";

interface PatientInfoCardActionsProps {
  patient: PatientRead;
  facilityId: string;
  canWritePatient?: boolean;
}

export default function PatientInfoCardActions({
  patient,
  facilityId,
  canWritePatient = true,
}: PatientInfoCardActionsProps) {
  const { t } = useTranslation();

  if (!canWritePatient) return <></>;

  return (
    <Button variant="ghost" className={PLUG_ROOT_CLASS}>
      <HrefLink
        href={`/facility/${facilityId}/patient/${patient.id}/update`}
        className="flex items-center gap-2"
      >
        <Edit size={16} />
        <span className="font-semibold text-black underline">
          {t("edit_profile")}
        </span>
      </HrefLink>
    </Button>
  );
}
