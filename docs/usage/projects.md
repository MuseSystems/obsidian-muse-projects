# Projects

Mental model: [Primary Archetypes](../foundational-ideas/primary-archetypes.md).

A project has one owner. A root project's owner is an organization note. A sub-project's owner is a project note. `msprj_prj_org` stores the code of the nearest organization above the project.

## Project note

### Creating

**New Project.** An organization note is required. An unknown code asks whether to create an organization. Yes opens **New Organization** with that code filled in. No clears the field and leaves the project form open. An empty templates path opens settings.

1. Choose the destination folder. A right-click on one folder uses that folder.
2. The form asks for project name, folder name, project code, note file name, organization code, and billable. It also asks whether new tasks are to-dos. That checkbox starts from the plugin setting **New tasks are to-dos**. A sub-project starts from that setting, not from the parent project.
3. When `scaffolds/project/` has a named layout besides `default`, the form offers it. Prefill is the organization's `msprj_org_skel_project` when that name is one of those layouts. Vault default uses `scaffolds/project/default`. Choosing vault default does not follow a stored organization layout, and vault default is not written onto the project.
4. Create copies the layout to `destination/<folder name>/` and renames `_prj.md` to the note file name.

Folder slug, code rules, and uniqueness follow the organization rules. The project note file name starts as `_prj-<code slug>-<name slug>.md`. Notes under the templates path are ignored for uniqueness checks.

Billable uses the form choice when one is selected. Otherwise it uses the organization's `msprj_org_billable`, or non-billable when that value is missing.

A right-click on a folder whose root holds exactly one organization note and no project note fills the organization code. A folder whose root holds exactly one project note creates the new project inside it, owned by that project. A right-click inside an organization note, or on that note in the file tree, fills the organization code and still asks for a destination. Billable, the task template, and the project layout follow that code and stay editable.

When the task-template choice differs from the organization's, the stem is stored on `msprj_prj_tpl_task`. An empty property inherits. A stored `default` stays on the vault default.

Create refuses a destination inside the templates folder. If writing the project note fails after the layout is copied, the new folder is deleted. The command opens the new note.

### Frontmatter

| Field | Role |
|---|---|
| `msprj_archetype` | `project` |
| `msprj_id` | UUID. Same rules as an organization. |
| `msprj_prj_name` | Display name. Required. |
| `msprj_prj_code` | Code. Required. Unique. |
| `msprj_owner` | Wikilink to the organization or parent project. |
| `msprj_prj_org` | Organization code copied from the nearest organization above. |
| `msprj_prj_status` | `active` on create when the template does not set it. Suggested values, not enforced: `proposal`, `pipeline`, `active`, `on-hold`, `complete`, `cancelled`. |
| `msprj_prj_next_task_id` | Next task number. Starts at 1. **New Task** takes it, then adds one. |
| `msprj_prj_billable` | Default billable value for a new task on this project. |
| `msprj_prj_task_todo` | While on, **New Task** sets `msprj_todo` on the new task. While off, sets it off. A later edit affects tasks created after the edit. Absent means off. |
| `msprj_prj_daily_surface` | On for a root. Off for a sub-project. A sub-project can be turned on later. |
| `msprj_prj_general_admin` | Off on create when the template does not set a boolean. Tasks on a general-admin project stay on the General Admin list. The project is omitted from Active Projects. |
| `msprj_todo` | Off on create. Daily to-do lists read this flag. |
| `msprj_prj_tpl_task` | Task note template stem. Empty inherits the organization, then `scaffolds/task/default.md`. |
| `msprj_prj_todo_dir` | Vault path of the to-do folder. A sub-project uses its own value. |
| `msprj_prj_opened` | Local date of create, when the template does not set it. |
| `msprj_prj_proposed` | Proposal or bid date. |
| `msprj_prj_started` | Work start. |
| `msprj_prj_target_end` | Target completion. Shown in the organization report's active-projects section. |
| `msprj_prj_completed` | Actual completion. |
| `msprj_prj_sow_ref` | Statement-of-work or engagement reference. |
| `msprj_prj_billing_model` | Suggested values, not enforced: `tm`, `fixed`, `retainer`. |
| `msprj_prj_hours_estimated` | Internal hours forecast. |
| `msprj_prj_hours_budget` | Contractual hours budget. |
| `msprj_prj_amount_budget` | Budget amount. USD. |

### Nesting

- Sub-projects: **New Project** from a project note or from a folder whose root is exactly one project.
- Tasks: flat in the project folder (below). Breakdown is a sub-project, not nested tasks.
- Documents: [Documents](documents.md).
- Contacts and resources: [Organizations → Subordinate archetypes](organizations.md#subordinate-archetypes).
- To-dos: **New To-Do** from the project; folder prefers `msprj_prj_todo_dir`.

Landing views and the vault project list: [Reporting and Bases](reporting-and-bases.md).

## Tasks

A task is a note with `msprj_archetype: task`. Tasks are flat. A task belongs to one project. Task notes are created in the project folder, next to the project note.

File name: `task-<code-lower>-<title slug>.md`. Example: `task-eng-012-001-draft-sow.md`. Code is `<project code>-<id>` with the id padded to three digits (`ENG-012-001`). The id comes from `msprj_prj_next_task_id`.

### Creating

**New Task.**

The palette uses the active note when it resolves to a project. Otherwise it asks for a project. A right-click on a folder shows the command when that folder's root contains exactly one project note. A right-click in a project note, or on that note in the file tree, uses that project. The task file is still written in the project folder.

The form asks for a title, a scheduled date, and billable. Scheduled date defaults to today; empty allowed; relative day offsets accepted. Billable starts from `msprj_prj_billable`. When the project has no boolean `msprj_prj_billable`, billable must be chosen.

A task can also be created from outside the app. The URI action is `muse-projects`. Pass `do=new-task`, `title`, and `project` (project note path, or project code when that code is unique). `scheduled`, `billable`, and `template` are optional and follow the form rules. Omitted scheduled means today. Omitted billable uses the project value, and is required when the project has none. The CLI commands are `muse-projects:new-task` and `muse-projects:new-todo`, with the same fields. The CLI result includes the created path and code. The URI opens the created note.

`msprj_todo` is not on the form. It is copied from `msprj_prj_task_todo`. Absent on the project means off.

When `scaffolds/task/` has a named template besides `default.md`, the form offers it. Prefill is `msprj_prj_tpl_task`, otherwise `msprj_org_tpl_task`, otherwise `scaffolds/task/default.md`. The choice applies to that task only.

The built-in note and `scaffolds/task/default.md` use a heading `<code> - <title>`. Create inserts that heading when the rendered note has none.

### Frontmatter

| Field | Role |
|---|---|
| `msprj_id` | UUID. Assigned once. |
| `msprj_tsk_title` | Display title. |
| `msprj_tsk_code` | Allocated code. |
| `msprj_owner` | Wikilink to the project. |
| `msprj_tsk_project_code` | Project code copied from the project. |
| `msprj_tsk_org` | Organization code copied from the organization above that project. |
| `msprj_tsk_general_admin` | Copied from `msprj_prj_general_admin`. |
| `msprj_tsk_status` | `backlog` on create. Also `active`, `blocked`, `done`, `cancelled`. |
| `msprj_tsk_completed` | Local today when status enters `done` or `cancelled` and the completed date is empty or unchanged from before that edit. A date written with the status stays. Cleared when status leaves those two. Moving between them stamps today unless that same edit set a date. |
| `msprj_tsk_scheduled` | Date from the form. Empty allowed. |
| `msprj_tsk_due` | Empty on create. |
| `msprj_tsk_billable` | From the form. |
| `msprj_todo` | From the project's `msprj_prj_task_todo`. |
| `msprj_tsk_blocked_by` | List of task references. Empty on create. |
| `msprj_tsk_time_entries` | Empty list on create. See [Reporting and Bases](reporting-and-bases.md#time). |

**Repair references** rewrites the copied project code, organization code, and general-admin flag. See [Maintenance](maintenance.md).

### Status control

On the task note, a card under Properties shows a status mark, `<code> - <title>`, and pills for code, project name (or code), scheduled, due, and billable when set.

Click on the mark:

| From | To |
|---|---|
| `backlog` | `active` |
| `active` | `done` |
| `done` | `backlog` |
| `blocked`, `cancelled`, empty, or any other value | `backlog` |

Right-click the card for the full status list, **Clock in** / **Clock out**, and **Edit time**. Clock does not change status.

When a status change through this control reaches `done` or `cancelled` and the task owns to-dos that are not `done` or `cancelled`, a modal lists them. **Leave open** is the default. **Mark all done** and **Cancel all** write that status on each open owned to-do. Dismissing the modal leaves them open. The task status change is not blocked. A status change outside the control shows a notice with the open count instead of the modal. Todos set to `done` or `cancelled` receive the completed date that status already stamps.

Marks: empty circle `backlog`, dot `active`, dash `blocked`, filled circle `done`, x `cancelled`. Other values use a dashed circle and show the text. `done` / `cancelled` strike the title.

A wikilink to a task note (no heading or block) is replaced by the mark and `<code> - <title>`. Heading links and embeds stay ordinary.

In a Bases view of type **Task cards** (`msprj-task-cards`), each row is the same card. Click opens the task; modifier-click and middle-click open a new tab. While that task holds the only open clock, the card border is heavier and the label ends with a stopwatch.

File explorer and editor menus on a task offer the same clock, edit time, and status items.

A snippet can restyle the control: `data-status` on the control; `data-pill` values `code`, `project`, `scheduled`, `due`, `billable`, or `status`; classes `.msprj-task-control.is-card`, `.msprj-task-control.is-link`, `.msprj-task-mark`, `.msprj-task-title`, `.msprj-task-pill`; mark color `--msprj-status-color`.

## To-dos from a project

Create rules, numbering, and fields: [Organizations → To-dos](organizations.md#to-dos). Owner is the project or the managed note you started from (including a task). Starting folder prefers `msprj_prj_todo_dir`.

Clock on a to-do whose owner is a task writes the interval on that task. See [Reporting and Bases → Time](reporting-and-bases.md#time).
