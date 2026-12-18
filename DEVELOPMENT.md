# Developing care_govt_hmis_fe

This guide is for developers and administrators. For what the plugin does in CARE, see [README.md](README.md).

## Branches

Each branch supports a line of CARE releases:

- `care-3.0`: CARE 3.0.
- `care-3.1`: CARE 3.1 and later.
- `develop`, the default branch, always matches the newest version branch, now `care-3.1`. Push changes to both: `git push origin care-3.1 care-3.1:develop`.

This is the `care-3.1` branch, for CARE 3.1 and later. Fixes for the other line go to `care-3.0`.

`care.json` at the root describes the plugin for the CARE app store. Cloudflare Pages builds every branch: `care-3.0` at `https://care-3-0.care-govt-hmis.pages.dev`, and `care-3.1` at `https://care-3-1.care-govt-hmis.pages.dev`. Each branch's `care.json` points `frontend.url` at its own build. The README is the app store's product page, so keep every link in it absolute.

## What the plugin changes in CARE

When the user confirms an appointment, the plug replaces care_fe's
`BookAppointmentDetails` component with its own `BookAppointmentDetails` component. The clone wraps the
same booking UI, then on a successful `createAppointment`:

1. Lists charge items linked to the new appointment.
2. Finds an active, billable account for the patient.
3. Creates a draft invoice and immediately moves it to `issued`.
4. Navigates to the invoice page with the payment sheet auto-opened.

If the appointment has no charge items or the patient has no open account,
the plug falls through to care_fe's default post-create navigation.

## How it works

This plug uses care_fe's **component override registry**
(`src/lib/override/` in care_fe). The bridge `window.__careOverrides` is
installed by care_fe at bootstrap; the plug calls
`addComponent("BookAppointmentDetails", { component, condition })` to
register its fork.

The fork is scoped by `condition.custom` to the two care_fe routes that mount
`BookAppointmentSheet`:

- `PatientHome` → `/facility/:facilityId/patients/home`
- `PatientProfile` → `/patient/:id[/:tab]` and
  `/facility/:facilityId/patient/:id[/:tab]`

Anywhere else (including future consumers of `BookAppointmentDetails`),
the override is skipped and the core's base component renders.

### Prints

care_fe compiles prints to PDF with Typst, and every print renders its
`TypstPrintPreview`. The plug overrides that one component
(`src/components/Print/TypstPrintPreview.tsx`). Based on the `template` prop, it
adjusts the print's `content` and then renders care_fe's component, so
the plug ships no Typst and no print layouts of its own. Templates without
a wrapper print unchanged. If content doesn't have the expected shape, the
print falls back to care_fe's content.

- `invoice`: adds each charge item's origin and category to its subtitle,
  and adds the IP number when the account's primary encounter is inpatient.

The host must allow the override: add `TypstPrintPreview` to care_fe's
`REACT_MFE_REGISTERED_COMPONENTS`.

### Admission

The plug overrides care_fe's `AdmissionForm` (patient home → Admission) with
a copy (`src/components/Encounter/AdmissionForm.tsx`) that:

- admits in one atomic `care_super_batch_be` request instead of two batches,
- lets the admission be In progress, Planned (which allows a future date) or
  On hold, where care_fe always admits as In progress,
- preselects "Create new account", and after admitting opens the account
  (with the payment sheet open when it has an issued invoice) instead of the
  encounter; with no account to open it goes to the encounter,
- shows the encounter's extension fields for the `ip_admission_form` context
  (e.g. attender details),
- lets the user pick a ward instead of a bed when the
  `encounter_kind_location_assignment` extension is installed, and requires
  a bed or ward when that extension's schema marks `location` required.

The host must allow the override: add `AdmissionForm` to
`REACT_MFE_REGISTERED_COMPONENTS`.

### Questionnaire actions

The backend's `questionnaire_actions` plug (in `care_state_hmis`) adds actions
to Questionnaire Studio's "Then" list, and its redirects also to
**Encounters** configurations on the admin Actions page. CARE runs them when a form is
submitted or an encounter is created, and the responses carry their results
in `_actions`
(`{slug, instruction_type, results}`), but its frontend only toasts
`results.message`. This plug does in the browser what the results
of those actions ask for: one **handler** per action in
`src/lib/questionnaireActions/handlers/`.

| Action                    | Slug                        | What the handler does                                                                                                                      |
| ------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Redirect to questionnaire | `redirect_to_questionnaire` | Opens the questionnaire the backend resolved on CARE's fill page, for the encounter or the patient (`handlers/redirectToQuestionnaire.ts`) |
| Redirect to path          | `redirect_to_path`          | Opens the CARE path the backend filled in, as is, and only if it is a CARE path (`handlers/redirectToPath.ts`)                             |

How it works:

1. `QuestionnaireActionsBootstrap` (`src/components/Questionnaire/`) renders
   nothing. It sits in care_fe slots only to reach care_fe's query client and
   router: `GlobalMount`, which care_fe's root route renders once on every
   page, and, for care_fe versions without that slot, `Scribe` (every
   encounter fill page). It ignores the slots' props and does not displace
   other plugins: care_fe renders each plugin's component in a slot side by
   side.
2. It subscribes once to the query client's mutation cache. For each
   successful write it groups the `_actions` results (also inside batch
   results) by slug and calls each handler once, in the order the actions ran
   (`outcomeListener.ts`). Results with no handler are left to care_fe; a
   handler that throws is logged and does not stop the others.
3. Handlers open pages with `openPage(url)` from their context. It waits until
   the submit the write belongs to has finished (the admission form, for
   example, sends a second batch after creating the encounter), and then until
   care_fe's own navigation after it has finished (leaving the submitted form,
   or opening the new encounter), so Back returns there. It opens only CARE
   paths (never web addresses), and opens one page per write: the first call
   wins.

This needs no entry in `REACT_MFE_REGISTERED_COMPONENTS`. When upgrading
care_fe, check that its root route (`src/routes/__root.tsx`) still renders the
`GlobalMount` slot, and the fill page the `Scribe` slot
(`src/components/QuestionnaireV2/fill/FillPageBody.tsx` in care_fe). If they
stop, the handlers stop running; server-side actions and toasts still work.

Once mounted, the listener stays for the life of the page.

**Adding a handler** (only for an action whose effect happens in the browser;
actions that change server data or only show a message need nothing here):

1. Write `src/lib/questionnaireActions/handlers/myAction.ts`:

   ```ts
   import type { OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";
   import { isRecord, isUuid } from "@/lib/questionnaireActions/outcomes";

   export const myActionHandler: OutcomeHandler = {
     slug: "my_action", // the backend instruction's slug
     handle(outcomes, { openPage, queryClient }) {
       for (const { results } of outcomes) {
         if (!isRecord(results)) continue;
         // e.g. refresh a view:  queryClient.invalidateQueries({ queryKey: [...] })
         // e.g. open a page:     openPage(`/some/${id}`)
       }
     },
   };
   ```

2. List it in `HANDLERS` in `src/lib/questionnaireActions/handlers/index.ts`.
3. Test it next to the handler (see `redirectToPath.test.ts`), and run `npm test`.

`results` comes from the server: check its shape, and accept only UUIDs
(`isUuid`) for anything you put in a URL.

## Configuration

Everything the plug does that a deployment can switch or tune. Host settings
are read from care_fe's config (`window.__CORE_ENV__`), so they are set on the
host, not on the plug.

### Host (care_fe) environment

| Setting                                                   | Effect in the plug                                                                                                                                                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `REACT_MFE_REGISTERED_COMPONENTS`                         | Must list every overridden component: `TypstPrintPreview`, `AdmissionForm`, `BookAppointmentDetails`, `PaymentReconciliationSheet` and `DispenseOrderViewFooter`. A missing name silently shows care_fe's version. |
| `REACT_ALLOWED_ENCOUNTER_CLASSES`                         | Admission offers only the allowed classes of inpatient (`imp`) and observation (`obsenc`).                                                                                                                         |
| `REACT_PAYMENT_LOCATION_REQUIRED` (default `true`)        | Payment sheet: the payment location is required.                                                                                                                                                                   |
| `REACT_DEFAULT_PAYMENT_METHOD`                            | Payment sheet: the preselected payment method.                                                                                                                                                                     |
| `REACT_PAGINATION_LIMIT_OFFSET_MAX_LIMIT` (default `200`) | Page size for the plug's "fetch all pages" queries.                                                                                                                                                                |

### Backend extensions (care_state_hmis)

Extension fields follow their JSON schema: fields in its `required` list,
or required by an `if`/`then` rule, are required in the form, and `x-ui.contexts` / `x-ui.render_blacklist` decide
where a field shows.

| Extension                                                                                    | Effect in the plug                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Encounter extensions with `ip_admission_form` in `x-ui.contexts` (e.g. `encounter_attender`) | Shown in the admission form's "Additional details" panel and saved on the encounter. Required fields block admitting.                                                                                                     |
| `encounter_kind_location_assignment`                                                         | Installed: admission can pick a ward (any location above the beds) instead of a bed; it is saved to this extension as the location path. `location` in its write schema's `required`: a bed or ward is required to admit. |
| Payment reconciliation extensions                                                            | Shown in the payment sheet (no context filter). Required fields block recording the payment.                                                                                                                              |

### Backend plugs and facility data

| Source                                                                | Effect in the plug                                                                                                                             |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `care_super_batch_be`                                                 | Required. Admission, booking with a token and the appointment invoice run as one atomic request each.                                          |
| Encounter identifiers service (`/api/encounter_identifiers/...`)      | Required for the encounter identifier settings page. The generated identifier is the IP number on the invoice print (inpatient accounts only). |
| Token categories (facility, per resource type)                        | Booking offers "book with token" for each; the category marked default is preselected, otherwise "without token".                              |
| Charge items linked to an appointment, and the patient's open account | "Proceed to billing" issues an invoice only when both exist; otherwise it opens the appointment.                                               |
| `questionnaire_actions` (`care_state_hmis`)                           | Required for questionnaire actions: without it Studio does not offer them, and the handlers have nothing to act on.                            |

## Layout

```
src/
├── componentOverrides.ts                    # one-line registration: which key → which component
├── manifest.tsx                             # plug manifest; imports componentOverrides as a side-effect
├── lib/
│   ├── hostOverrides.ts                     # typed wrapper around window.__careOverrides (copy-paste-ready for new plugs)
│   ├── questionnaireActions/                # browser handlers for questionnaire actions (see "Questionnaire actions")
│   └── invoiceFlow.ts                       # the business logic: list → find account → create → issue
├── pages/Appointments/BookAppointment/
│   └── BookAppointmentDetails.tsx           # fork of care_fe component; calls runInvoiceFlow on success
├── types/billing/                           # cloned care_fe types (account, chargeItem, invoice, …)
└── Utils/request/                           # cloned care_fe request layer (query, mutate, errorHandler)
```

Only two files contain plug-specific logic: `componentOverrides.ts` (the
intent) and `lib/invoiceFlow.ts` (the behaviour). Everything else is either
the forked component, the typed bridge to care_fe, or cloned care_fe
modules.

## Getting started

```bash
npm install
npm run dev          # vite preview + vite build --watch on :4173
```

Run CARE locally (see care_fe repo) with this plug cloned into care_fe's
`apps/` folder. care_fe's vite config picks it up automatically.

## Writing a new plug

Use this repo as a reference. The minimum set of files a new plug needs:

1. `src/lib/hostOverrides.ts` — copy verbatim. Plug-agnostic.
2. `src/componentOverrides.ts` — replace the map with your own
   `{ key: { component, condition? } }` entries.
3. `src/Utils/request/` — copy verbatim if your override calls care_fe APIs.
4. The forked component(s) themselves, plus any business helpers.
5. `manifest.tsx` and `vite.config.ts` federation/manifest plumbing.

### Scoping an override

Every entry accepts an optional `condition`. care_fe evaluates it on
every navigation; the override only applies when the condition passes.

```ts
defineComponentOverrides({
  MyComponent: {
    component: MyFork,
    condition: {
      // URL match — uses care_fe's OverrideContext.route (= usePath())
      custom: ({ route }) => route?.startsWith("/facility/") ?? false,

      // Other supported fields (all optional, all AND-ed):
      // page: "facility" | ["facility", "patient"],
      // userRole: "doctor",
      // facilityType: "hospital",
      // stackPath: ["ParentComponent", "MyComponent"],   // requires ancestors to be register()-wrapped in care_fe
    },
  },
});
```

Omit `condition` to override globally.

### Falling through to care_fe's base

Override components receive care_fe's original implementation as
`props.__base`. Use it when your override should only kick in for some
prop shapes:

```tsx
export function MyFork({
  __base,
  ...props
}: Props & { __base?: ComponentType }) {
  if (!shouldFork(props) && __base) return <__base {...props} />;
  return <MyImpl {...props} />;
}
```
