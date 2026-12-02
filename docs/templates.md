# Templates

**Templates path** is one vault folder. Create reads this layout inside it:

```text
scaffolds/
  organization/<layout>/
  project/<layout>/
  document/<layout>/
  task/
  todo/
  feature/
  module/
  requirement/
  test-case/
  question/
  contract-term/
  glossary-entry/
  decision/
  contact/
  resource/
bases/
daily/
```

A layout is a folder of files plus the note template. The organization note template is `_org.md`. The project note template is `_prj.md`. The document note template is `_doc.md`. Create copies the folder and renames that file to the new note's file name. Any other note in the layout with `msprj_archetype` set is a create error.

The folder `default` is the vault default layout. Any other folder name is a named layout. Files placed directly in `scaffolds/organization/`, `scaffolds/project/`, or `scaffolds/document/` are ignored.

`default.md` in a note-template folder is the vault default for that note. Any other markdown file in that folder is a named template. The create form offers named templates when one exists besides `default.md`. A missing `default.md` uses the built-in note.

A missing `default` layout, when the choice is the vault default, is an empty folder and the built-in note. A stored `default` names that folder. Create fails when that folder is absent.

The templates folder is excluded from organization, project, and task scans, and from id repair. Create refuses a destination inside it.

## Install and update

The plugin ships a copy of `templates/`. **Install starting templates** writes files that are missing from the templates folder. Files already there stay, including files that differ from the shipped copy.

**Update installed templates** replaces a file that still matches the copy this plugin last wrote. An edited file stays. A file you removed stays removed until install writes it again. A file added in a newer plugin is written when that file has never been installed in this folder.

The first-load dialog uses the same install. **Not now** records the skip and does not ask again. Settings can install later.

On load, when this folder contains `scaffolds/` and also still contains an old top-level archetype folder (`organization/`, `project/`, `document/`, `task/`, `todo/`, `feature/`, `module/`, `requirement/`, `test-case/`, `question/`, `contract-term/`, `glossary-entry/`, `contact/`, or `resource/`), one notice names those folders. They are not read. The notice is shown once for that templates root. The folders stay on disk. Move any edits into `scaffolds/` by hand.

The installed folder contains `README.md`, which lists the shipped layouts and their folders.

## Bases and the daily note

`bases/` holds the bases. Notes embed the daily bases and the landing bases. `tasks.base` and `projects.base` are opened as their own files. `daily/daily.md` is the daily note template. See [Daily note](daily.md), [Tasks](tasks.md), and [Projects](projects.md).

`organization.base`, `project.base`, and `document.base` are the landing views. An embedded base resolves `this` to the embedding note. Each view lists notes in that note's folder and its subfolders. The note itself is left out. Notes under the templates path are left out. A note at the vault root lists the whole vault. A parent lists notes inside a nested child. Opened as its own file, `this` is the base, so the folder filter is the bases folder and the templates filter removes every row. In a sidebar, `this` is the active note.

`client` and `employer` embed Projects, Documents, Contacts and resources, and Open to-dos above the time-report blocks. `default` embeds Contacts and resources and Open to-dos. Each project layout embeds Tasks under the Tasks heading, then Sub-projects, Documents, and Open to-dos. Document layouts embed the views in the table below. Notes already created do not gain these embeds. The built-in note, used when the layout folder is missing, does not embed them.

| Layout | Embedded views |
|---|---|
| `default` | Decisions, Open to-dos |
| `design` | Modules, Features, Glossary, Decisions, Open to-dos |
| `requirements` | Requirements, Questions, Glossary, Decisions, Open to-dos |
| `test-plan` | Test cases, Decisions, Open to-dos |
| `guide` | Glossary, Decisions, Open to-dos |
| `msa` | Contract terms, Decisions, Open to-dos |
| `statement-of-work` | Contract terms, Decisions, Open to-dos |

The other views on those bases are not embedded: Child organizations, Contents, Open tasks, and Blocked. `msprj_doc_layout` is the document layout folder name. The Documents view groups by it. See [Documents](documents.md).

`tasks.base` lists every task and every to-do outside the templates path. The views are Today, Overdue, This week, Unscheduled, Not blocked, and All open. `projects.base` lists every project in one table, grouped by status and ordered by organization within a status. Neither file is embedded by a layout. The rules are in [Tasks](tasks.md) and [Projects](projects.md).

`{{msprj_templates_path}}` is replaced with the templates path when a shipped file is installed. No other token is replaced at install. `{{date:...}}`, `{{title}}`, and create-time `{{msprj_*}}` tokens stay in the file.

A base excludes the templates folder with this filter, quoted so the file stays valid YAML:

```text
- '!file.inFolder("{{msprj_templates_path}}")'
```

An embed names the base the same way: `![[{{msprj_templates_path}}/bases/daily-tasks.base#Time]]`.

The templates path cannot contain `[`, `]`, `#`, `^`, `|`, `"`, `'`, or `\`. Those characters break a wikilink or the quoted filter. The install dialog and the templates path setting refuse them. A stored path that contains one of them installs nothing and shows a notice on load.

Renaming the templates folder in the file explorer does not rewrite the setting or the paths already written into installed bases. Pointing the setting at another folder installs the shipped files there. The previous folder is left as it is.

## Shipped layouts

Organization:

| Layout | Contents |
|---|---|
| `default` | One-sheet. Folders: `contacts/`, `communications/`, `todos/`, `llm/`. |
| `client` | Professional services account. Adds `documents/`, `projects/`, `notes/`. The note includes the time-report blocks. |
| `employer` | An organization that employs you. Same folders as `client`. The note includes the time-report blocks. |

Each organization layout includes `llm/` with `brainstorming/`, `analysis/`, `planning/`, and `functional/`.

Project:

| Layout | Contents |
|---|---|
| `default` | Task notes live in the project folder. Also `todos/`, `documents/`, `llm/`. |
| `software` | `documentation/`, `designs/`, `requirements/`, `test-plans/`, `notes/`, `todos/`, `llm/`. |
| `services` | `documents/`, `communications/`, `notes/`, `todos/`, `llm/`. |
| `household` | `documents/`, `notes/`, `todos/`, `llm/`. |
| `self-improvement` | `documents/`, `notes/`, `todos/`, `llm/`. |

Each project layout's `llm/` folder has `brainstorming/`, `analysis/`, `planning/`, and `functional/`.

Document:

| Layout | Contents |
|---|---|
| `default` | `notes/`, `todos/`. |
| `design` | `modules/`, `features/`, `glossary/`, `notes/`, `todos/`. |
| `requirements` | `requirements/`, `questions/`, `glossary/`, `notes/`, `todos/`. |
| `test-plan` | `cases/`, `notes/`, `todos/`. |
| `guide` | `chapters/`, `glossary/`, `notes/`, `todos/`. |
| `msa` | `terms/`, `schedules/`, `notes/`, `todos/`. |
| `statement-of-work` | `terms/`, `notes/`, `todos/`. |

## Tokens

Create replaces these tokens in copied markdown, once. An unknown token is left as written.

| Token | Value |
|---|---|
| `{{title}}` | On the new note, the file name without `.md`. On any other markdown file, that file's basename. |
| `{{date}}`, `{{time}}` | Core Templates date and time formats, when those settings exist. Otherwise `YYYY-MM-DD` and `HH:mm`. |
| `{{date:FORMAT}}`, `{{time:FORMAT}}` | Moment format, same as core Templates. |
| `{{msprj_*}}` | A value create already knows, such as `{{msprj_prj_name}}`, `{{msprj_org_code}}`, or `{{msprj_tsk_code}}`. |

`title`, `date`, and `time` are reserved. Quote tokens in frontmatter. `true` and `false` stay unquoted. There is no date arithmetic, conditional, or include.

The core Templates plugin is not required.

After tokens, create writes identity fields even when the template omitted them. On an organization or a project, a template path such as `todos` in `msprj_org_todo_dir` or `msprj_prj_todo_dir` is rewritten to the vault path of that folder inside the new note's folder. The folder is created when the layout omitted it. A blank value creates no folder. The same rule applies to `msprj_doc_todo_dir` on a document.
