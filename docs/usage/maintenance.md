# Maintenance

Templates, settings, and repair commands keep the vault aligned with the model.

## Templates path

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

A layout is a folder of files plus the note template (`_org.md`, `_prj.md`, or `_doc.md`). Create copies the folder and renames that file. Any other note in the layout with `msprj_archetype` set is a create error.

The folder `default` is the vault default layout. Any other folder name is a named layout. Files placed directly in `scaffolds/organization/`, `scaffolds/project/`, or `scaffolds/document/` are ignored.

`default.md` in a note-template folder is the vault default for that note. Any other markdown file there is a named template. A missing `default.md` uses the built-in note.

A missing `default` layout, when the choice is the vault default, is an empty folder and the built-in note. A stored `default` names that folder. Create fails when that folder is absent.

The templates folder is excluded from organization, project, and task scans, and from id repair. Create refuses a destination inside it.

The path cannot contain `[`, `]`, `#`, `^`, `|`, `"`, `'`, or `\`. Those characters break a wikilink or the quoted Bases filter. The install dialog and the setting refuse them. A stored path that contains one of them installs nothing and shows a notice on load.

Renaming the templates folder in the file explorer does not rewrite the setting or paths already written into installed bases. Pointing the setting at another folder installs the shipped files there. The previous folder is left as it is.

## Install and update

The plugin ships a copy of `templates/`.

| Action | Behavior |
|---|---|
| **Install starting templates** | Writes shipped files that are missing. Files already there stay, including files that differ from the shipped copy. Asks for a folder when Templates path is empty. A shipped file that was never installed in this folder is also written on load, including a new base file. |
| **Update installed templates** | Setting, off by default. On, replaces a file that still matches the copy this plugin last wrote, when the setting is turned on and again on later loads. An edited file stays. A shipped file never installed in this folder is added. A removed file stays removed until install writes it again. |

**Apply to installed bases**, beside the task and to-do statuses, rewrites task and to-do status comparisons in the installed bases, and the active comparison in `active-projects.base`. The active-projects report then uses the active project values. It does not change the stored seed hash. Those files then count as edited, and **Update installed templates** leaves them in place. Pressing the button again rewrites the same comparisons. Saving a status list does not write bases or the report comparison.

The first-load dialog uses the same install. **Not now** records the skip and does not ask again.

On load, when this folder contains `scaffolds/` and also still contains an old top-level archetype folder (`organization/`, `project/`, `document/`, `task/`, `todo/`, feature/module/requirement/…, `contact/`, or `resource/`), one notice names those folders. They are not read. The notice is shown once for that templates root. Move any edits into `scaffolds/` by hand.

The installed folder contains `README.md`, which lists the shipped layouts and their folders.

`{{msprj_templates_path}}` is replaced with the templates path when a shipped file is installed. No other token is replaced at install. Create-time tokens stay in the file until create runs.

A base excludes the templates folder with:

```text
- '!file.inFolder("{{msprj_templates_path}}")'
```

An embed names the base the same way: `![[{{msprj_templates_path}}/bases/daily-tasks.base#Time]]`.

## Shipped layouts

Organization:

| Layout | Contents |
|---|---|
| `default` | One-sheet. Folders: `contacts/`, `communications/`, `todos/`, `llm/`. |
| `client` | Professional services account. Adds `documents/`, `projects/`, `notes/`. The note includes time-report blocks. |
| `employer` | An organization that employs you. Same folders as `client`. The note includes time-report blocks. |

Each organization layout includes `llm/` with `brainstorming/`, `analysis/`, `planning/`, and `functional/`.

Project:

| Layout | Contents |
|---|---|
| `default` | Task notes live in the project folder. Also `todos/`, `documents/`, `llm/`. |
| `software` | `documentation/`, `designs/`, `requirements/`, `test-plans/`, `notes/`, `todos/`, `llm/`. |
| `services` | `documents/`, `communications/`, `notes/`, `todos/`, `llm/`. |
| `household` | `documents/`, `notes/`, `todos/`, `llm/`. |
| `self-improvement` | `documents/`, `notes/`, `todos/`, `llm/`. |

Each project layout's `llm/` folder has the same four mode folders.

Document:

| Layout | Contents |
|---|---|
| `default` | `decisions/`, `notes/`, `todos/`. |
| `design` | `modules/`, `features/`, `glossary/`, `decisions/`, `notes/`, `todos/`. |
| `requirements` | `requirements/`, `questions/`, `glossary/`, `decisions/`, `notes/`, `todos/`. |
| `test-plan` | `cases/`, `decisions/`, `notes/`, `todos/`. |
| `guide` | `chapters/`, `glossary/`, `decisions/`, `notes/`, `todos/`. |
| `msa` | `terms/`, `schedules/`, `decisions/`, `notes/`, `todos/`. |
| `statement-of-work` | `terms/`, `decisions/`, `notes/`, `todos/`. |

After create the plugin does not track these folder names. Rearrange freely; archetype and ownership still define the notes.

## Create tokens

Create replaces these tokens in copied markdown, once. An unknown token is left as written.

| Token | Value |
|---|---|
| `{{title}}` | On the new note, the file name without `.md`. On any other markdown file, that file's basename. |
| `{{date}}`, `{{time}}` | Core Templates date and time formats, when those settings exist. Otherwise `YYYY-MM-DD` and `HH:mm`. |
| `{{date:FORMAT}}`, `{{time:FORMAT}}` | Moment format, same as core Templates. |
| `{{msprj_*}}` | A value create already knows, such as `{{msprj_prj_name}}`, `{{msprj_org_code}}`, or `{{msprj_tsk_code}}`. |

`title`, `date`, and `time` are reserved. Quote tokens in frontmatter. `true` and `false` stay unquoted. There is no date arithmetic, conditional, or include. The core Templates plugin is not required.

After tokens, create writes identity fields even when the template omitted them. On an organization, project, or document, a template path such as `todos` in a to-do directory property is rewritten to the vault path of that folder inside the new note's folder. The folder is created when the layout omitted it. A blank value creates no folder.

## Settings

**Settings → Muse Projects.**

| Setting | Behavior |
|---|---|
| Templates path | Vault-relative template root. **New Project** opens settings when empty. |
| Install starting templates | Writes missing shipped files. |
| Update installed templates | See above. |
| Hide mechanical properties | Off when unset. On hides machinery in the properties block when a Muse note opens. Titles, codes, owner, status, and dates stay. Right-click the open note to flip that view until the view leaves the file. |
| Standard week start | Monday–Sunday, Sunday–Saturday, or Saturday–Friday. Reports that span organizations use this. A report for one organization uses that note's `msprj_org_week_start`. |
| Standard duration format | Hours and minutes or decimal hours. |
| Standard clock format | 24-hour or 12-hour. |
| New tasks are to-dos | Starting value of `msprj_prj_task_todo` on a new project, including a sub-project. |
| Task and to-do statuses | Menu order, functional type, and cycle flag for a task and a to-do. Unset uses `backlog` inactive, `active` active, `blocked` waiting, `done` completed, `cancelled` cancelled. `backlog`, `active`, and `done` cycle. A cancelled value does not cycle. A value is unique in the list, not empty, and cannot contain a double quote. Saving the list does not write base files. |
| Apply to installed bases | Writes task and to-do status comparisons in `bases/` under the templates path, and the active comparison in `active-projects.base`. The active-projects report then uses the active project values. The seed hash stays the shipped hash. |
| Project statuses | File menu and editor menu on a project note, in list order. Unset uses `proposal` and `pipeline` inactive, `active` active, `on-hold` waiting, `complete` completed, `cancelled` cancelled. No mark and no click cycle. Saving the list does not write bases or the report comparison. |
| Organization statuses | File menu and editor menu on an organization note, in list order. Writes `msprj_org_status`. Unset uses `prospect` inactive, `active` active, `dormant` waiting, `closed` completed, `cancelled` cancelled. No mark and no click cycle. |
| Document statuses | File menu and editor menu on a document root, in list order. Writes `msprj_doc_status`. Subordinates are not included. Unset uses `draft` inactive, `current` active, `in-review` waiting, `accepted` completed, `withdrawn` cancelled. No mark and no click cycle. |
| Next to-do number | Create rereads the stored number, takes it, then advances by one. Padded to five digits in the file name. |
| Work log heading level / label / date format | **Insert work log heading** at the cursor. Bind a hotkey under Settings → Hotkeys. |
| Subordinate code prefixes | Per type. Letters, digits, hyphens, underscores; unique across types; stored uppercase. Changing a prefix does not rewrite existing notes or restart sequences. |

Hidden mechanical keys when the setting is on: `msprj_archetype`, `msprj_id`, to-do directory paths, `msprj_doc_layout`, project skeleton and task template pointers, `msprj_prj_next_task_id`, `msprj_doc_seq`, `msprj_tsk_time_entries`, `msprj_report_org`, and the obsolete `msprj_prj_parent`. Source mode, the properties sidebar, search, and Bases still show the values. Notes under the templates path are left unchanged.

Changing a standard week, duration, or clock setting does not change a value already stored on an organization note.

## Repair references

**Repair references** rewrites copied fields when the owner chain still resolves.

- On a project, `msprj_prj_org` from the nearest organization above.
- On a task, `msprj_tsk_project_code`, `msprj_tsk_org`, and `msprj_tsk_general_admin` from that chain.

A dangling link, a cycle, or a chain with no organization is left unchanged. The templates folder is skipped. A notice reports how many notes were rewritten and how many were left.

## Object ids

On load, the plugin fills a missing or invalid `msprj_id`. Duplicate ids are reported, not rewritten.

## Work log

**Insert work log heading** writes a timestamped heading at the cursor (default level and label from settings). A cursor past the first column starts the heading on the next line. The cursor is left on the blank line under the heading.
