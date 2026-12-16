# Reporting and Bases

Bases and time reports are how the mental model surfaces in day-to-day use. Enable the Bases and Daily notes core plugins.

Landing embeds and vault lists live under the templates path in `bases/`. Install those files first ([Maintenance](maintenance.md)).

The view descriptions below use the starting status values. **Apply to installed bases** rewrites the task and to-do comparisons in the installed bases to the configured values of each type, and the active comparison in `active-projects.base` to the project values of type active. Open filters exclude completed and cancelled by inequality. Grouping stays on the stored status text. Until that apply, `active-projects.base` still compares `active`.

## Landing views

Organization, project, and document layouts embed bases from `<templates path>/bases/`. An embedded base resolves `this` to the embedding note. Those views list notes in that note's folder and its subfolders, excluding the embedding note and notes under the templates path. A note at the vault root lists the whole vault. A parent lists notes inside a nested child.

Notes already created do not gain embeds. The built-in note (used when a layout folder is missing) does not embed them.

### Organizations

`organization.base`. `client` and `employer` embed Projects, Documents, Contacts and resources, and Open to-dos above the time-report blocks. `default` embeds Contacts and resources and Open to-dos.

| View | Content |
|---|---|
| Projects | Name, code, status, target end; grouped by status |
| Documents | Title and folder; grouped by `msprj_doc_layout` |
| Contacts and resources | Title and archetype |
| Open to-dos | Task cards for notes with `msprj_todo` whose status is not `done` or `cancelled` |

Child organizations is on the base and is not embedded. It lists organization notes in this folder. An organization whose owner is this note but whose folder is elsewhere is not listed.

### Projects

`project.base`. Each shipped project layout embeds Tasks, then Sub-projects, Documents, and Open to-dos.

Tasks is grouped by status. Open tasks and Blocked are on the base and are not embedded. Blocked includes a task or to-do whose status is not `done` or `cancelled`, and whose status is `blocked` or which has an open blocker (below).

### Documents

`document.base`. One base serves every layout.

| Layout | Embedded views |
|---|---|
| `default` | Decisions, Open to-dos |
| `design` | Modules, Features, Glossary, Decisions, Open to-dos |
| `requirements` | Requirements, Questions, Glossary, Decisions, Open to-dos |
| `test-plan` | Test cases, Decisions, Open to-dos |
| `guide` | Glossary, Decisions, Open to-dos |
| `msa` | Contract terms, Decisions, Open to-dos |
| `statement-of-work` | Contract terms, Decisions, Open to-dos |

Contents groups by archetype and is not embedded. Subordinate tables show `msprj_code` and sort by it.

### Tasks

`owned.base`. The shipped task scaffold embeds Open to-dos under that heading. The built-in task note does not.

| View | Content |
|---|---|
| Open to-dos | Task cards for archetype `todo` whose `msprj_owner` resolves to this note. Status is not `done` or `cancelled`. Grouped by status, then by code. |

The owner link is read the same way as `stale.base`, and a heading or block on that link is dropped. The folder is not used. A to-do filed elsewhere still appears. A to-do in this folder owned by another note does not. `done` and `cancelled` stay off the list.

Opened as its own file, `this` is the base file, so the view is empty. In a sidebar, `this` is the active note.

Notes already created do not gain the embed. Add:

```markdown
## Open to-dos

![[<templates path>/bases/owned.base#Open to-dos]]
```

## Vault lists

These files are opened as their own files. Layouts do not embed them. The filter does not use the embedding note.

| File | Lists |
|---|---|
| `bases/projects.base` | Every project outside the templates path, including sub-projects and general-admin projects. Grouped by `msprj_prj_status`; within a status, ordered by `msprj_prj_org` then code. |
| `bases/tasks.base` | Every task and every to-do outside the templates path. A task with `msprj_todo` off is included. |
| `bases/stale.base` | Open to-dos whose owner task is `done` or `cancelled`; open tasks with no time-entry activity in the last 14 days and no open or recently completed owned to-do; and open tasks and to-dos whose scheduled or due date is more than 14 days ago. |

`tasks.base` views:

| View | Rule |
|---|---|
| Today | Status not `done` or `cancelled`. Scheduled or due is today. |
| Overdue | Status not `done` or `cancelled`. Scheduled or due is before today. |
| This week | Status not `done` or `cancelled`. Scheduled or due is today through seven days later. |
| Unscheduled | Status not `done` or `cancelled`. Scheduled and due are both empty. |
| Not blocked | Status not `done`, `cancelled`, or `blocked`, and no open blocker. |
| All open | Status not `done` or `cancelled`. |

A note can appear on more than one view. The card reads `msprj_tsk_*` on a task and `msprj_tdo_*` on a to-do.

`stale.base` views:

| View | Rule |
|---|---|
| Open to-dos on closed tasks | To-do status is not `done` or `cancelled`, and `msprj_owner` resolves to a task whose status is `done` or `cancelled`. |
| Stale open tasks | Task status is not `done` or `cancelled`. No open interval, and no interval `end` in the last 14 days. No owned to-do that is still open, and none whose completed date is in the last 14 days. |
| Scheduled or due over 14 days | Status is not `done` or `cancelled`. Scheduled or due is more than 14 days before today. |

The day count is the `14` written in those formulas. Edit the file to use another count. The owned-todo check reads `file.backlinks`. That list can stay unchanged until the base is reloaded.

Opened as its own file, `this` on a landing base is the base file, so the folder filter is the bases folder and the templates filter removes every row. In a sidebar, `this` is the active note.

## Daily note

The plugin does not create the daily note. Core Daily Notes does.

**Settings → Daily notes → Template file location** is `<templates path>/daily/daily`.

The template leaves `date: "{{date:YYYY-MM-DD}}"`. The quotes keep the template file valid YAML. Daily Notes fills the token when it creates the note.

| Section | Embed |
|---|---|
| Time | `bases/daily-tasks.base`, view Time |
| Active | `bases/daily-todos.base`, view Active |
| General Admin | `bases/daily-tasks.base`, view General Admin |
| Active Projects | `bases/active-projects.base`, view Active Projects |
| Blocked/Waiting | `bases/daily-todos.base`, view Blocked |
| Backlog | `bases/daily-todos.base`, view Backlog |
| Completed/Cancelled Today | `bases/daily-todos.base`, view Completed Today |

An open blocker is a `msprj_tsk_blocked_by` or `msprj_tdo_blocked_by` entry that resolves to a task or to-do whose status is not `done` or `cancelled`.

| List | Rule |
|---|---|
| Time | Status `active`, or an open interval in `msprj_tsk_time_entries`. General admin excluded. Group by `msprj_tsk_org`. |
| General Admin | `msprj_tsk_general_admin`, status not `done` or `cancelled`. Group by `msprj_tsk_project_code`. |
| Active | `msprj_todo`. Status `active`, or `backlog` with scheduled or due on or before today. No open blocker. |
| Blocked | `msprj_todo`. Status not `done` or `cancelled`, and status `blocked` or an open blocker. |
| Backlog | `msprj_todo`. Status `backlog`, no open blocker, and neither scheduled nor due on or before today. |
| Completed Today | `msprj_todo`. Status `done` or `cancelled`, and the completed date is the daily note's `date`. |
| Active Projects | Project status `active`, `msprj_prj_daily_surface` on, general admin off. Group by `msprj_prj_org`. |

A task with `msprj_todo` on and status `active` is on Time and on Active. To-do rows read `msprj_tdo_*` on a to-do and `msprj_tsk_*` on a flagged task. Tasks on a child project stay on these lists. Completed Today reads the embedding note's `date`; an empty date uses today.

The **Task cards** view type (`msprj-task-cards`) renders task and to-do rows for these queries.

## Time

Time is stored on the task in `msprj_tsk_time_entries`. Billable is `msprj_tsk_billable` on the task. Every interval on that task shares it. At most one interval in the vault has an empty end. Clock in and clock out do not change task status.

### Clock in / out

**Clock in.** The active file is used when it is a task. A to-do whose `msprj_owner` resolves to a task clocks that task and does not ask. The new interval then stores that to-do's `msprj_tdo_code` in `ref`, and the note starts as `<code> - <title>`, the same text as the to-do heading at create. Clock in from a task leaves `ref` empty and the note empty. Any other active note opens a task picker.

Clock in from a task shows a notice and writes nothing when that task already holds the open interval. Clock in from a to-do does the same when that interval's `ref` is already the to-do's code. When the task holds an interval whose `ref` is empty or a different code, clock in from the to-do closes that interval and appends a new open interval on the same task, with that to-do's `ref` and note, both at the current stamp.

If another task holds the only open interval, that interval is closed and a new open interval is appended on the chosen task, both at the current stamp. If the open start is not strictly before that stamp, nothing is written.

**Clock out** closes the open interval at the current stamp and names the task. If nothing is open, a notice is shown. If more than one interval in the vault is open, clock in and clock out notice and write nothing.

A to-do card, a wikilink to that to-do, and the file and editor menus offer clock commands when the owner is a task. The item reads **Clock out** when the open interval on that task has the to-do's code in `ref`. Otherwise it reads **Clock in**. The task's item reads **Clock out** whenever that task holds the only open clock. The card and the wikilink also offer the create items a file-explorer click on that to-do offers.

### Status bar

| Open intervals | Bar |
|---|---|
| 0 | Hidden |
| 1 | Task code and elapsed time since the start, updated each second. Click clocks out. |
| 2 or more | The count and the task codes. Click shows the same notice as a refused clock out. Nothing is closed. |

While a task holds the only open clock, its card border is heavier and the label ends with a stopwatch. A to-do owned by that task shows the same border and stopwatch.

### Edit time

**Edit time** requires the active file to be a task. Each row has a civil date, civil time, and offset for start and end (when closed), a ref, a note, and delete. A new row is a closed interval. The modal does not create an open interval.

A time field accepts `HH`, `HH:mm`, or `HH:mm:ss`. Each present segment is two digits. `14` stores `14:00:00`. `14:15` stores `14:15:00`. `09` and `14:05` are valid. `9`, `14:5`, and `14:15:5` are refused. Ref is the stored `ref` value. It can be changed or cleared. An empty ref is omitted from the stored entry.

The window lists the last stored interval first. Save writes the stored order. **Add closed interval** appends a row. Date fields accept relative day offsets. `end` must be strictly after `start`. Overlaps are allowed; a total that sums intervals counts overlapping time more than once.

Save writes only when the list on disk still matches the list the modal opened with.

### Stored entry

```yaml
msprj_tsk_time_entries:
  - id: 3f1c0a5e-7b14-4d2a-8c91-6e0b4a2d91f7
    start: 2026-11-09T09:14:03-08:00
    end: 2026-11-09T11:02:41-08:00
    note: ""
    ref: todo-00003-learn
```

| Key | Rule |
|---|---|
| `id` | UUID. Plugin assigns one. Missing, duplicate, or non-UUID values are replaced on write. |
| `start` | Required. `YYYY-MM-DDTHH:mm:ss±HH:mm`. Zero offset is `+00:00`. |
| `end` | Empty while open. Otherwise the same form, strictly after `start`. |
| `note` | String. Empty on clock in from a task. Clock in from a to-do starts it as `<code> - <title>`. Changed in **Edit time**. |
| `ref` | Optional string. Clock in from a to-do stores that to-do's code. Empty is omitted. Changed or cleared in **Edit time**. |

The stamp uses the OS offset at clock in or out. Duration is the difference of the instants. The whole interval stays on the start's civil date in reports, including the part after midnight.

A list the plugin cannot read is left unchanged. Clock skips that note, names it, and still runs against lists it can read. **Edit time** on that note can replace the list with an empty list after confirmation.

### Organization report

The report is a fenced code block. It does not write fields back to the note.

````markdown
```msprj-time-report
last-period
```
````

Optional `org:` line names an organization code:

```text
org: MUSE
weekly
```

Which organization:

1. The `org:` line, when present.
2. The note itself, when it is an organization with `msprj_org_code`.
3. `msprj_report_org` on the note, when the note is not an organization.

Week start, duration format, and clock format come from that organization note; missing values use the plugin standard.

The report counts tasks whose `msprj_tsk_org` matches the organization code. Closed intervals only. An open interval is omitted.

| Section | Window |
|---|---|
| `active-projects` | Projects for the organization whose status matches an active project value from the last **Apply to installed bases**, ignoring case. Until that apply, the value is `active`. General admin is off. Columns: Code, Name, Target Date, Status, Description. |
| `last-period` | Previous complete week for the organization's week start. Days newest first. Days with no intervals omitted. |
| `daily` | The 30 calendar days ending today. Dates newest first. |
| `weekly` | Weeks whose start is on or after today minus 364 days, at most 52 weeks. Newest first. |
| `projects` | The weekly window, split by project. A project's total includes time from projects it owns, continuing up the chain. Each interval is still one row in day and week totals on the project that owns the task. Adding every project heading together counts descendant time again. |

A week row is labeled `Week of YYYY-MM-DD`. Hours and minutes round to the nearest minute; decimal hours to the nearest hundredth. The hour count does not wrap at 24.

The `client` and `employer` organization layouts include these blocks. Notes already created do not gain them.

An empty window still shows the section heading, then a paragraph. The block redraws when metadata changes. An active-projects block also redraws when Apply stores a new comparison. A body-only edit does not redraw it.

Container class: `.msprj-time-report`, with `data-section` set to the section token. Snippet variables: `--msprj-report-title-color`, `--msprj-report-group-color`, `--msprj-report-header-rule`, `--msprj-report-row-rule`.
