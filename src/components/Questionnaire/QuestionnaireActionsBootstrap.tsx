import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import { HANDLERS } from "@/lib/questionnaireActions/handlers";
import type { PluginRouter } from "@/lib/questionnaireActions/navigation";
import {
  installOutcomeListener,
  setPluginRouter,
} from "@/lib/questionnaireActions/outcomeListener";

/**
 * Mounted in plugin slots only to reach CARE's query client and router,
 * which are shared with plugins. Renders nothing, and ignores the slot's
 * props. Installing the listener again is a no-op, so it may sit in several
 * slots:
 *
 * - the questionnaire fill page (`Scribe`), for form submits. That slot
 *   belongs to the Scribe contract; each plugin's component in a slot renders
 *   on its own, so this does not displace a Scribe plugin.
 * - every page (`GlobalMount`, mounted once in care_fe's root route), in
 *   care_fe versions that have that slot. It covers every page that creates
 *   an encounter, such as the admission form, for "Encounters" action
 *   configurations on the admin Actions page.
 */
export default function QuestionnaireActionsBootstrap() {
  const queryClient = useQueryClient();
  const router = useRouter() as unknown as PluginRouter;

  useEffect(() => {
    setPluginRouter(router);
    installOutcomeListener(queryClient, HANDLERS);
  }, [queryClient, router]);

  return null;
}
