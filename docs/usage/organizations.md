# Organizations

Mental model: [Primary Archetypes](../foundational-ideas/primary-archetypes.md).

## Organization note

### Creating

**New Organization** — command palette, folder right-click, or note right-click. Multi-selection and the templates folder do not offer it.

1. Choose the destination folder. A right-click on one folder uses that folder and skips the picker.
2. The form asks for name, folder name, code, note file name, billable, week start, duration format, and clock format. When `scaffolds/organization/` has a named layout besides `default`, the form offers it.
3. Create copies the layout to `destination/<folder name>/` and renames `_org.md` to the note file name. An empty layout writes the built-in note.

Folder name starts as a slug of the name: lowercase, `[a-z0-9]` kept, other runs become one hyphen, hyphens trimmed.

Code is stored uppercase. Allowed: letters, digits, hyphens, underscores; must start with a letter or digit; unique among organization notes. A duplicate names the other note, clears the code, and returns to the form.

Note file name starts as `_org-<code slug>-<name slug>.md`. The name slug is omitted when the name produces none. A missing `.md` is added. A path is rejected.

Week start, duration format, and clock format start at the plugin standards and are stored on the note even when they match. Billable has no default. A child does not copy these from its parent.

Owner is the organization note the command started from, when it started from one. Otherwise it is the nearest organization at or above the destination. A folder whose root holds more than one organization note does not count; the search continues upward. None leaves `msprj_owner` empty. A clicked organization note is the parent and still asks for a destination.

The destination picker omits the templates folder. Create refuses a destination inside it. If writing the organization note fails after the layout is copied, the new folder is deleted. The command opens the new note.

An organization can also be created from outside the app. The URI action is `muse-projects`. Pass `do=new-organization`, `title`, `code`, and `billable` (`true` or `false`). `name` is accepted in place of `title`. The two must match when both are set. `owner` is a parent organization note path or a unique organization code. `folder` is the destination. When `folder` is omitted and `owner` is set, the new folder is created in that note's folder. When `owner` is omitted, the parent is the nearest organization at or above `folder`, and none leaves a root. `folder` is required when there is no parent. `folderName` and `filename` are optional and follow the form when omitted. `skeleton` is a layout folder name. Omitted, or `default`, uses the vault default. `projectSkeleton` and `taskTemplate` are optional child overrides. Omitted stores neither. `weekStart`, `durationFormat`, and `clockFormat` are optional and start at the plugin standards. The CLI command is `muse-projects:new-organization`. The CLI result includes the created path and code. The URI opens the created note.

### Frontmatter

| Field | Role |
|---|---|
| `msprj_archetype` | `organization` |
| `msprj_id` | UUID. Assigned once. Missing or invalid ids are filled on load. Duplicate ids are left unchanged and named in a notice. |
| `msprj_owner` | Wikilink to the parent organization. Empty on a root. |
| `msprj_org_name` | Display name. Required. |
| `msprj_org_code` | Code. Required. Unique. |
| `msprj_org_billable` | Billable. Required on create. |
| `msprj_org_week_start` | `monday`, `sunday`, or `saturday`. This organization's reports use it. Missing or unrecognized uses the plugin standard until the note stores one. |
| `msprj_org_duration_format` | `hours-minutes` or `decimal-hours`. Same fallback. |
| `msprj_org_clock_format` | `24-hour` or `12-hour`. Same fallback. |
| `msprj_org_skel_project` | Project layout folder name. Empty means `scaffolds/project/default`, or an empty layout when that folder is missing. A stored `default` stays on `scaffolds/project/default`. |
| `msprj_org_tpl_task` | Task note template stem (for example `meeting` → `scaffolds/task/meeting.md`). Empty means `scaffolds/task/default.md`, then the built-in note. |
| `msprj_org_todo_dir` | Vault path of the to-do folder for this organization. |
| `msprj_org_status` | Text. Absent until the file menu or the editor menu writes a value from Organization statuses, in list order. A stored value that is not in the list stays on the note, checked and disabled, with the list under it. No mark, no click cycle, and no completed date. Starting values: `prospect` inactive, `active` active, `dormant` waiting, `closed` completed, `cancelled` cancelled. |

A project under a child organization stores the child's code. That child's report counts the child's code. A parent report does not include a descendant organization's code.

### Nesting

- Child organizations: set `msprj_owner` to the parent (create from a parent organization note, or set the link later).
- Projects under an organization: [Projects](projects.md).
- Documents under an organization: [Documents](documents.md).
- Contacts and resources: below.
- To-dos: below.

Landing views for shipped layouts are in [Reporting and Bases](reporting-and-bases.md).

## Subordinate archetypes

Contacts and resources are thin notes on an organization or a project. They are not document subordinates. Neither has behavior beyond create and ownership. Detection is `msprj_archetype`.

| Command | Archetype | File name |
|---|---|---|
| **New Contact** | `contact` | `contact-<title slug>.md` |
| **New Resource** | `resource` | `resource-<title slug>.md` |

Each note stores `msprj_archetype`, `msprj_id`, `msprj_title`, and `msprj_owner`. There is no code. `default.md` in `scaffolds/contact/` or `scaffolds/resource/` is the vault default. Another markdown file there is a named template on the form. A missing `default.md` uses the built-in note.

The shipped contact template has Role and Reach sections. The shipped resource template has Where and Notes sections. Those headings are template text.

The context menu offers both when an organization or a project is in scope: the nearest entity is an organization or a project, or the clicked note is a contact or a resource. The clicked managed note is the owner. An ordinary note inside the entity is owned by that entity. A clicked folder inside one is owned by that entity, and the new file defaults to that folder. Either note may own another contact or resource.

The command palette uses the active note and refuses when no organization or project is in scope. The templates folder does not offer them.

A contact or a resource can also be created from outside the app. The URI action is `muse-projects`. Pass `do=new-contact` or `do=new-resource`, and `title`. `owner` is a note path. A unique organization or project code is also accepted. `folder` is a vault folder path. When `owner` is omitted, the owner is inferred from `folder`. When `folder` is omitted, the folder is inferred from `owner`. The note must resolve inside an organization or a project. `template` is an optional stem. The CLI commands are `muse-projects:new-contact` and `muse-projects:new-resource`. The CLI result includes the created path. The URI opens the created note.

A to-do started from a contact or a resource is owned by that note.

## To-dos

Conceptual distinction: [To-Dos](../foundational-ideas/todos.md). Daily lists: [Reporting and Bases](reporting-and-bases.md).

**New To-Do** — command palette, folder right-click, note right-click, and the right-click on a task or to-do card or its wikilink control. A note or folder under the templates tree does not offer it. The card and the wikilink use the file they draw.

The form asks for a title and a scheduled date (default today; empty allowed; relative day offsets such as `5`, `+5`, `-5`, `0` are accepted and stored as `YYYY-MM-DD`). When `scaffolds/todo/` has a named template besides `default.md`, the form offers it.

Numbering is global: **Next to-do number** in settings. Create rereads that value from plugin data first. The number is stored in `msprj_tdo_code` as `todo-00042`, plus the owning note's own code when it has one. Examples: `todo-00042-muse`, `todo-00042-eng-012`, `todo-00042-eng-012-001`. A copied field such as `msprj_tsk_project_code` is not used. No owner leaves the extra segment off. A document contributes `msprj_doc_code`. A subordinate contributes `msprj_code`. File name is `<code>-<title slug>.md`. A failed create after the number is taken leaves a gap.

`msprj_owner` is one wikilink, or empty. A to-do cannot own a to-do. Starting from a to-do uses that to-do's owner, or leaves the new to-do unowned when that owner is missing. A blocked-by entry can still name another to-do.

The folder starts as the containing entity's to-do directory when that folder exists. Otherwise it starts as the entity folder, or the clicked folder when there is no entity. The form can change the folder.

A to-do can also be created from outside the app. The URI action is `muse-projects`. Pass `do=new-todo` and `title`. `owner` is a note path; the owner and starting folder are inferred the same way as a create started from that note. `folder` is a vault folder path. When `owner` is omitted, the owner is inferred from `folder`. When neither `owner` nor `folder` is given, `folder` is required. `scheduled` and `template` are optional and follow the form rules. Omitted scheduled means today. The CLI command is `muse-projects:new-todo`. The CLI result includes the created path and code. The URI opens the created note.

The containing entity is the innermost document, project, or organization. A folder is a document when its root holds exactly one document note. Otherwise it is a project when its root holds exactly one project note. Otherwise it is an organization when its root holds exactly one organization note. More than one of the same kind skips that folder.

| Start | Owner | Starting folder |
|---|---|---|
| Document, project, or organization note | That note | That note's to-do directory, otherwise that note's folder |
| Task, subordinate, contact, resource, or other managed note inside one of those | That note | The entity's to-do directory, otherwise the entity folder |
| To-do | That to-do's owner, or empty | The entity's to-do directory when one contains it, otherwise the to-do's folder |
| Ordinary note inside one of those | That entity | The entity's to-do directory, otherwise the entity folder |
| Ordinary note outside all three | Empty | The note's folder |
| Folder inside one of those | That entity | The entity's to-do directory, otherwise the entity folder |
| Any other folder | Empty | That folder |
| No note and no folder | Empty | The form asks |

| Field | Role |
|---|---|
| `msprj_id` | UUID. Assigned once. |
| `msprj_tdo_title` | Display title. |
| `msprj_tdo_code` | `todo-00042` plus the owner code segment when there is one. |
| `msprj_owner` | Wikilink, or empty. |
| `msprj_tdo_status` | Empty on create becomes the first cycling value in Task and to-do statuses. If none cycle, the empty status stays empty. On the starting list that value is `backlog`. Same list as a task. |
| `msprj_todo` | On by default. |
| `msprj_tdo_scheduled` | From the form. Empty allowed. |
| `msprj_tdo_due` | Empty on create. |
| `msprj_tdo_completed` | Local today when status enters a completed or cancelled value and the completed date is empty or unchanged from before that edit. A date written with the status stays. Cleared on exit from those types. Moving between them stamps today unless that same edit set a date. |
| `msprj_tdo_blocked_by` | List of references. Empty on create. May name a task or a to-do. |

The card shows the status mark, the code and title, and scheduled and due when set. It has no billable pill. Status clicks follow the task control ([Projects → Status control](projects.md#status-control)). Right-click follows that control's menu for this to-do.
