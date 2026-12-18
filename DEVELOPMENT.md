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

The plugin adds two pages, two links and five replacements of CARE
components. It declares all of them in its manifest (`src/manifest.tsx`), so
CARE lists them on the app's page under Apps.

| Kind        | Name                                                        | What it does                                                                                      |
| ----------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Page        | `/facility/:facilityId/patient/:patientId/book-appointment` | Books an appointment, with or without a token, and bills it (see [Booking](#booking)).            |
| Page        | `/facility/:facilityId/settings/encounter`                  | Encounter identifier settings.                                                                    |
| Component   | `FacilityHomeActions`                                       | Links the facility's configuration menu to the encounter identifier settings.                     |
| Component   | `PatientInfoCardActions`                                    | An "Edit profile" link on the patient card.                                                       |
| Replacement | `BookAppointmentDetails`                                    | Opens the plugin's booking page instead of CARE's booking sheet.                                  |
| Replacement | `PaymentReconciliationSheet`                                | The payment sheet: amount due after advance payments, payment location, extension fields.         |
| Replacement | `AdmissionForm`                                             | See [Admission](#admission).                                                                      |
| Replacement | `TypstPrintPreview`                                         | See [Prints](#prints).                                                                            |
| Replacement | `DispenseOrderViewFooter`                                   | Lets the pharmacy complete a dispense when its invoice has no amount due, not only when balanced. |

### Booking

CARE's patient pages open `BookAppointmentSheet`, which renders
`BookAppointmentDetails`. The replacement
(`src/pages/Appointments/BookAppointment/BookAppointmentDetails.tsx`) opens
the plugin's booking page instead
(`src/pages/Appointments/BookAppointment/BookAppointmentPage.tsx`). There, the
user picks a resource, a day and a slot, and books with or without a token.
Booking with a token creates the appointment and the token in one
`care_super_batch_be` request. Then the plugin runs `src/lib/invoiceFlow.ts`:

1. Lists charge items linked to the new appointment.
2. Finds an active, billable account for the patient.
3. Creates a draft invoice and immediately moves it to `issued`.
4. Navigates to the invoice page with the payment sheet open.

If the appointment has no charge items or the patient has no open account,
the plugin opens the appointment instead.

## How it works

CARE replaces a component through its override registry (`src/lib/override/`
in care_fe). The manifest's `overrides` (`src/componentOverrides.ts`) names
each CARE component and its replacement; CARE registers them when it loads
the plugin. A replacement receives CARE's original component as `__base`.

CARE can replace a component only when it registered it. It registers a
component when `REACT_MFE_REGISTERED_COMPONENTS` names it; empty or unset
registers none, `*` registers all, and an unknown name fails CARE's build.
`PaymentReconciliationSheet` is registered by CARE itself, so leave it out of
the setting: listing it fails CARE's build.

An override can carry a `condition`. CARE evaluates it on every navigation,
and renders its own component wherever the condition fails.
`BookAppointmentDetails` is scoped to the two routes that mount
`BookAppointmentSheet`:

- `PatientHome` → `/facility/:facilityId/patients/home`
- `PatientProfile` → `/patient/:id[/:tab]` and
  `/facility/:facilityId/patient/:id[/:tab]`

`condition.custom` receives CARE's override context. Its `route` is the
current path name, without the query string.

```ts
{
  component: "MyComponent",
  replacement: MyReplacement,
  condition: {
    custom: ({ route }) => route?.startsWith("/facility/") ?? false,
    // Also (all optional, all must match): page, userRole, facilityType,
    // stackPath (needs the ancestors registered in CARE too).
  },
}
```

A replacement that only handles some cases can render CARE's original for the
rest:

```tsx
export function MyReplacement({
  __base: Base,
  ...props
}: Props & { __base: ComponentType<Props> }) {
  if (!shouldReplace(props)) return <Base {...props} />;
  return <MyImpl {...props} />;
}
```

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

## Configuration

Everything the plug does that a deployment can switch or tune. Host settings
are read from care_fe's config (`window.__CORE_ENV__`), so they are set on the
host, not on the plug.

### Host (care_fe) environment

| Setting                                                   | Effect in the plug                                                                                                                                                                                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REACT_MFE_REGISTERED_COMPONENTS`                         | Must list `TypstPrintPreview`, `AdmissionForm`, `BookAppointmentDetails` and `DispenseOrderViewFooter`. A missing name silently shows care_fe's version. Leave out `PaymentReconciliationSheet`: CARE registers it itself, and listing it fails CARE's build. |
| `REACT_ALLOWED_ENCOUNTER_CLASSES`                         | Admission offers only the allowed classes of inpatient (`imp`) and observation (`obsenc`).                                                                                                                                                                    |
| `REACT_PAYMENT_LOCATION_REQUIRED` (default `true`)        | Payment sheet: the payment location is required.                                                                                                                                                                                                              |
| `REACT_DEFAULT_PAYMENT_METHOD`                            | Payment sheet: the preselected payment method.                                                                                                                                                                                                                |
| `REACT_PAGINATION_LIMIT_OFFSET_MAX_LIMIT` (default `200`) | Page size for the plug's "fetch all pages" queries.                                                                                                                                                                                                           |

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

## Layout

```
src/
├── manifest.tsx                 # pages, components and overrides the plugin adds to CARE
├── componentOverrides.ts        # which CARE component → which replacement
├── lib/
│   ├── invoiceFlow.ts           # appointment billing: list charge items → find account → create → issue
│   ├── plug-root.tsx            # slug, the root class the stylesheet is scoped to, PlugRoot
│   ├── router/                  # navigation helpers on CARE's shared TanStack Router
│   └── shims/                   # host i18next and use-sync-external-store shims (see vite.config.ts)
├── style/
│   ├── index.css                # the plugin's Tailwind build (utilities only)
│   └── careui.css               # CARE's theme map (a reference) and compatibility rules
├── types/host.ts                # the parts of CARE's plugin contract the plugin uses
├── components/ui/               # copies of care_fe's CareUI components
└── pages/, components/, types/  # replacements and copies of care_fe modules
scripts/                         # build-time CSS scoping and the guard checks
```

## Local development

```bash
npm ci
npm run dev          # vite build --watch, served by vite preview on :4173
```

Point a CARE at `http://localhost:4173/assets/remoteEntry.js`. On a local
care_fe, add
`REACT_ENABLED_APPS=egovhealthcare/care_govt_hmis_fe@localhost:4173/assets/remoteEntry.js`
to its `.env.local`; this overrides the backend's plug configuration for the
slug without changing the database. Build CARE with
`REACT_MFE_REGISTERED_COMPONENTS=TypstPrintPreview,AdmissionForm,BookAppointmentDetails,DispenseOrderViewFooter`.
Alternatively, mount this repository at `care_fe/apps/care_govt_hmis_fe` and
run care_fe's dev server, which loads the plugin from source.

Before pushing, run:

```bash
npm run typecheck
npm run lint
npm run build
npm run guard
```

The plugin has no unit tests yet.

## Styling

The plugin uses CARE's own UI components and design tokens, so it matches
the surrounding page and follows CARE's theme (dark mode, colour-vision and
high-contrast modes, and any deployment palette).

- `src/style/index.css` is the plugin's own Tailwind build: utilities for the
  classes in `src/`, and no preflight. CARE loads it with the manifest.
- `src/style/careui.css` maps Tailwind utilities to CARE's tokens as a
  reference only (`bg-primary` → `var(--primary)`); it declares no token of
  its own. Its last block repeats CARE's compatibility rules for its
  components (for example, select triggers fill their field), which the
  plugin's scoped utilities would otherwise outrank. Copy these blocks again
  from care_fe when CARE's styles change. Keep `tw-animate-css` at care_fe's
  version: its keyframes and `@property` rules are global.
- The production stylesheet is scoped to `.care-govt-hmis-fe`
  (`scripts/postcss-scope-plugin.ts`), so its utilities cannot restyle CARE.
  The class must be on every plugin root: plugin pages render in `PlugRoot`,
  replacements and components put it on their own root element, and the
  portalled popups in `src/components/ui/` carry it on Base UI's portal
  element (marked "Plugin adaptation"). A replacement that renders CARE's
  `__base`, such as `TypstPrintPreview`, must not carry it.
- `src/components/ui/` holds copies of care_fe's CareUI components. Keep
  them as care_fe has them, except for the marked adaptations.
- `npm run guard` checks the build: every rule is scoped, no CareUI token is
  redeclared, and no chunk calls hooks on a bundled React.
