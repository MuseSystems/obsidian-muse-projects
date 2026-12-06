# To-Dos

Two kinds of work item sit on the same status vocabulary and the same daily lists. They are not the same kind of note.

| | **Task** | **To-do** |
|---|---|---|
| Archetype | `task` | `todo` |
| Role | Formal, reportable unit of project work | Informal capture: errands, follow-ups, reminders |
| Lives under | A project (always) | Almost any managed note, or unowned |
| Code | Per-project sequence (`PROJECT-nnn`) | Global vault sequence (`todo-#####`, plus owner code when present) |
| Time and billable | Yes — intervals and billable live on the task | No — clocking a to-do whose owner is a task writes time on that task |
| Copied org/project fields | Yes (for Bases and reports) | No |

Hold this distinction when choosing which to create: if the work should appear in time reports, carry a project code, and stand as a deliverable unit, it is a **task**. If it is a lightweight reminder that may hang off a document, a contact, or a task itself, it is a **to-do**.

## The `msprj_todo` flag

Daily to-do lists filter on `msprj_todo`, not on archetype alone.

- A to-do note turns the flag on by default.
- A task may also turn it on. Then the task appears in the same Active / Blocked / Backlog / Completed lists as to-dos.
- A project setting controls whether **New Task** sets that flag on new tasks.

So “things I am working through today” can mix informal to-dos and flagged tasks without a second triage system.

## Ownership and place

A to-do’s owner is the note you started from (organization, project, document, task, subordinate, contact, resource), or empty. Starting from a to-do reuses that to-do’s owner; to-dos do not form owner chains of their own.

Preferred folders come from the containing entity’s to-do directory when one exists (`msprj_org_todo_dir`, `msprj_prj_todo_dir`, or `msprj_doc_todo_dir`). That is convenience, not a second ownership model: ownership remains `msprj_owner`.

Blocked-by may still name another to-do or a task. Open blockers affect daily Blocked lists the same way for both kinds.

Create steps and fields: [Organizations → To-dos](../usage/organizations.md#to-dos). Tasks: [Projects](../usage/projects.md). Daily surfaces: [Reporting and Bases](../usage/reporting-and-bases.md).
