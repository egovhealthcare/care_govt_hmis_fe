import { Hash } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PLUG_ROOT_CLASS } from "@/lib/plug-root";
import { HrefLink } from "@/lib/router/HrefLink";
import type { FacilityRead } from "@/types/facility/facility";

export default function FacilityHomeActions({
  facility,
}: {
  facility: FacilityRead;
}) {
  const { t } = useTranslation();

  return (
    <div className={`${PLUG_ROOT_CLASS} flex items-center gap-2`}>
      <HrefLink
        href={`/facility/${facility.id}/settings/encounter`}
        className="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none hover:bg-gray-100 hover:text-gray-900 focus:bg-gray-100 focus:text-gray-900 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
      >
        <Hash className="text-muted-foreground" aria-hidden="true" />
        {t("encounter_identifier_settings", { ns: "care_govt_hmis_fe" })}
      </HrefLink>
    </div>
  );
}
