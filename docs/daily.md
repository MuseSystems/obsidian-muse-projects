# Daily note

The plugin does not create the daily note. Core Daily Notes does. Enable Bases and Daily notes.

**Settings → Daily notes → Template file location** is `<templates path>/daily/daily`.

The template leaves `date: "{{date:YYYY-MM-DD}}"`. The quotes keep the template file valid YAML. Daily Notes fills the token when it creates the note. The plugin does not register a type for `date`.

The note embeds views from `<templates path>/bases/`. An embedded base resolves `this` to the daily note. Notes under the templates path are excluded.

| Section | Embed |
|---|---|
| Time | `bases/daily-tasks.base`, view Time |
| Active | `bases/daily-todos.base`, view Active |
| General Admin | `bases/daily-tasks.base`, view General Admin |
| Active Projects | `bases/active-projects.base`, view Active Projects |
| Blocked/Waiting | `bases/daily-todos.base`, view Blocked |
| Backlog | `bases/daily-todos.base`, view Backlog |
| Completed/Cancelled Today | `bases/daily-todos.base`, view Completed Today |

## List rules

A base selects the rows. Grouping in the table is the grouping for that base. The **Task cards** view renders task and to-do rows.

An open blocker is a `msprj_tsk_blocked_by` or `msprj_tdo_blocked_by` entry that resolves to a task or a to-do whose status is not `done` or `cancelled`.

| List | Rule |
|---|---|
| Time | Status `active`, or an open interval in `msprj_tsk_time_entries`. General admin excluded. Group by `msprj_tsk_org`. |
| General Admin | `msprj_tsk_general_admin`, status not `done` or `cancelled`. Group by `msprj_tsk_project_code`. |
| Active | `msprj_todo`. Status `active`, or `backlog` with scheduled or due on or before today. No open blocker. |
| Blocked | `msprj_todo`. Status not `done` or `cancelled`, and status `blocked` or an open blocker. |
| Backlog | `msprj_todo`. Status `backlog`, no open blocker, and neither scheduled nor due on or before today. |
| Completed Today | `msprj_todo`. Status `done` or `cancelled`, and the completed date is the daily note's `date`. |
| Active Projects | Project status `active`, `msprj_prj_daily_surface` on, general admin off. Group by `msprj_prj_org`. |

A task with `msprj_todo` on and status `active` is on Time and on Active. To-do rows read `msprj_tdo_*` on a to-do and `msprj_tsk_*` on a flagged task. Tasks on a child project stay on these lists.

Completed Today reads the embedding note's `date`. An empty date uses today.

`bases/tasks.base` is a separate vault-wide list. Its Today view matches the calendar day. See [Tasks](tasks.md).
