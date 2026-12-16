# Muse templates

This folder is a Muse Projects template root. Set **Templates path** to this folder.

```text
scaffolds/
  organization/<layout>/       organization layouts (`default` is the vault default)
  project/<layout>/            project layouts (`default` is the vault default)
  document/<layout>/           document layouts (`default` is the vault default)
  task/                        task note templates
  todo/                        to-do note templates
  feature/                     feature note templates
  module/                      module note templates
  requirement/                 requirement note templates
  test-case/                   test case note templates
  question/                    question note templates
  contract-term/               contract term note templates
  glossary-entry/              glossary entry note templates
  decision/                    decision note templates
  contact/                     contact note templates
  resource/                    resource note templates
bases/                         daily bases, landing bases, and vault lists
daily/                         daily note template
```

Create reads `scaffolds/` only. An archetype folder next to `scaffolds/` is left in place and is not read.

A layout is a folder of stock files plus the note template. The organization note template is `_org.md` at the layout root. The project note template is `_prj.md`. The document note template is `_doc.md`. Create copies the folder and renames that file to the new note's file name. Any other note with `msprj_archetype` set is a create error. The folder `default` is the vault default layout. Any other folder is a named layout.

Subordinate notes, contacts, and resources are single files, the same shape as `scaffolds/task/` and `scaffolds/todo/`. `default.md` is the vault default. Another file in that folder is a named template.

`msprj_org_todo_dir`, `msprj_prj_todo_dir`, and `msprj_doc_todo_dir` on the note name a folder inside the layout (`todos` in the shipped layouts). Create stores the vault path of that folder on the new note.

`default` is the organization one-sheet: a prospect, a company under research, or one you might apply to. The note has Relationship, What they do, Why they matter, and Open questions. Its folders are `contacts/`, `communications/`, `todos/`, and `llm/`. `client` is a professional services account. `employer` is an organization that employs you. Those two add `documents/`, `projects/`, and `notes/`, and their notes include the time-report blocks.

`default` is the project layout. Task notes are created in the project folder. `todos/` and `documents/` are the other catches, and `llm/` holds model collaboration notes. `software` splits that document catch into `documentation/`, `designs/`, `requirements/`, and `test-plans/`, and adds `notes/`. `services` is a professional services engagement, with `documents/`, `communications/`, and `notes/`. `household` is work on a place. `self-improvement` is a practice. Those two have `documents/` and `notes/`. Each of these five includes `llm/` with `brainstorming`, `analysis`, `planning`, and `functional`.

`default` is the simple document. Its folders are `decisions/`, `notes/`, and `todos/`. `design` is a product structure. The note has Intent, Structure, Decisions, and Open questions. Its folders are `modules/`, `features/`, `glossary/`, `decisions/`, `notes/`, and `todos/`. `requirements` is what the product must do. The note has Scope, Requirements, Out of scope, and Open questions. Its folders are `requirements/`, `questions/`, `glossary/`, `decisions/`, `notes/`, and `todos/`. `test-plan` is what will be shown. The note has Coverage, Environment, Cases, and Open questions. Its folders are `cases/`, `decisions/`, `notes/`, and `todos/`. `guide` is reader-facing documentation. The note has Audience and How to read this. Its folders are `chapters/`, `glossary/`, `decisions/`, `notes/`, and `todos/`. `msa` is a framework agreement. The note has Parties, Framework, Order process, Term, and Open terms. Its folders are `terms/`, `schedules/`, `decisions/`, `notes/`, and `todos/`. `statement-of-work` is the scope of one engagement. The note has Scope, Deliverables, Assumptions, Acceptance, and Open terms. Its folders are `terms/`, `decisions/`, `notes/`, and `todos/`.

Markdown in a layout receives the same tokens as the new note. `{{title}}` on the new note is the chosen file name without `.md`. On any other markdown file it is that file's basename.

`{{msprj_templates_path}}` in a shipped file is replaced with this folder's path when the plugin installs the file. `{{date}}`, `{{title}}`, and other `{{msprj_*}}` tokens are left as written. The templates path cannot contain `[`, `]`, `#`, `^`, `|`, `"`, `'`, or `\`. Renaming this folder in the file explorer does not change the path stored in the setting or the paths already written into the bases. Point the setting at the new folder to install there.

`bases/organization.base`, `bases/project.base`, and `bases/document.base` are embedded from the layout notes. A view lists files in the embedding note's folder and its subfolders. It leaves out that note and files under this templates folder. A note at the vault root lists the whole vault. Notes already in the vault do not gain these embeds. The built-in note, used when the layout folder is missing, does not embed them.

`scaffolds/task/default.md` embeds Open to-dos from `bases/owned.base`. That view lists to-dos whose `msprj_owner` is the embedding note, with status other than `done` or `cancelled`, grouped by status. It does not use the folder. The built-in task note does not embed it. An existing task note does not gain it. Add a heading Open to-dos and `![[<this folder>/bases/owned.base#Open to-dos]]`.

`client` and `employer` embed Projects, Documents, Contacts and resources, and Open to-dos above the time-report blocks. `default` embeds Contacts and resources and Open to-dos. Each project layout embeds Tasks under the Tasks heading, then Sub-projects, Documents, and Open to-dos. Document layouts embed Decisions and Open to-dos. `design` also embeds Modules, Features, and Glossary. `requirements` also embeds Requirements, Questions, and Glossary. `test-plan` also embeds Test cases. `guide` also embeds Glossary. `msa` and `statement-of-work` also embed Contract terms. New Document stores the layout folder name on `msprj_doc_layout`, or `default`.

`bases/tasks.base`, `bases/projects.base`, and `bases/stale.base` are not embedded. Open the file. `tasks.base` lists every task and every to-do outside this folder. The views are Today, Overdue, This week, Unscheduled, Not blocked, and All open. Today is a scheduled or due date of today. Overdue is before today. This week is today through seven days later. Unscheduled means both dates are empty. Not blocked leaves out status `blocked` and an open blocker. All open leaves out `done` and `cancelled`. A task is included with `msprj_todo` off. A note can be on more than one view. `projects.base` lists every project, grouped by status. Within a status the rows run by organization code, then project code. A sub-project is included. `stale.base` lists open to-dos whose owner task is `done` or `cancelled`; open tasks with no time-entry end in the last 14 days and no open or recently completed owned to-do; and open tasks and to-dos scheduled or due more than 14 days ago. Change `14` in those formulas to use another day count. The owned-todo check on a task uses backlinks, which may stay stale until the base is reloaded.
