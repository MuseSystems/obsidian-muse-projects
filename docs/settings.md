# Settings

**Settings → Muse Projects.**

| Setting | Stored as | Behavior |
|---|---|---|
| Templates path | `projectTemplatesPath` | Vault-relative template root. Create templates are in `scaffolds/` under that folder. `bases/` and `daily/` are installed in the same folder. The path cannot contain `[`, `]`, `#`, `^`, `|`, `"`, `'`, or `\`. See [Templates](templates.md). **New Project** opens settings when this is empty. |
| Install starting templates | | Writes shipped template files that are missing. Files already in the folder stay. Asks for a folder when Templates path is empty. |
| Update installed templates | `updateInstalledTemplates` | Off by default. On, a file that still matches the last copy this plugin wrote is replaced, at the moment the setting is turned on and again on later loads. An edited file stays. A shipped file that has never been installed in this folder is added. A removed file stays removed until **Install starting templates** runs. |
| Hide mechanical properties | `hideMechanicalProperties` | Off when unset. On hides machinery in the properties block when a Muse note opens. Titles, codes, owner, status, and dates stay. Right-click the open note to flip that view. The flip is not saved. |
| Standard week start | `weekStart` | Monday–Sunday, Sunday–Saturday, or Saturday–Friday. Monday–Sunday when unset. Reports that span organizations use this. A report for one organization uses that note's `msprj_org_week_start`. |
| Standard duration format | `durationFormat` | Hours and minutes (`1:30`) or decimal hours (`1.50`, hundredths of an hour). Hours and minutes when unset. A report for one organization uses `msprj_org_duration_format`. |
| Standard clock format | `clockFormat` | 24-hour (`14:30:05`) or 12-hour (`2:30:05 PM`). 24-hour when unset. Durations use the duration format. A report for one organization uses `msprj_org_clock_format`. |
| New tasks are to-dos | `taskTodoDefault` | Starting value of `msprj_prj_task_todo` on a new project, including a sub-project. Off when unset. The new-project form can change it for that project. |
| Next to-do number | `nextTodoId` | Create rereads the stored number, takes it, then advances it by one. The file name pads it to five digits. A value that is not an integer of 1 or greater is ignored on create and the in-memory number stands. On plugin load, that same bad value still loads as 1. |
| Work log heading level | `workLogHeadingLevel` | Level of **Insert work log heading**. 1 through 6. 4 when unset. |
| Work log label | `workLogLabel` | Text before the stamp. `Work Notes` when unset. Blank leaves the stamp alone. |
| Work log date format | `workLogDateFormat` | Moment format of the stamp. `YYYY-MM-DD HH:mm` when unset or blank. |
| Feature code prefix | `subordinateCodePrefixes.feature` | `FEAT` when unset. |
| Module code prefix | `subordinateCodePrefixes.module` | `MOD` when unset. |
| Requirement code prefix | `subordinateCodePrefixes.requirement` | `REQ` when unset. |
| Test case code prefix | `subordinateCodePrefixes.test-case` | `TC` when unset. |
| Question code prefix | `subordinateCodePrefixes.question` | `QST` when unset. |
| Contract term code prefix | `subordinateCodePrefixes.contract-term` | `TERM` when unset. |
| Glossary entry code prefix | `subordinateCodePrefixes.glossary-entry` | `GLOSS` when unset. |
| Decision code prefix | `subordinateCodePrefixes.decision` | `DEC` when unset. |

A subordinate prefix uses letters, digits, hyphens, or underscores, and starts with a letter or digit. It is stored in uppercase. The prefixes are unique across types. A duplicate or an invalid value is refused. A stored value that is invalid loads as the shipped prefix. A stored duplicate keeps the earlier type in the list above and moves the later type back to its shipped prefix when that prefix is free. When that shipped prefix is also taken, the type id is used instead, in uppercase, with hyphens written as underscores. Changing a prefix does not rewrite notes already created and does not restart the sequence. The next note of that type uses the new prefix and the next number. See [Documents](documents.md).

Changing a standard week, duration, or clock setting does not change a value already stored on an organization note.

**Hide mechanical properties** applies when a Muse note opens, in reading view and in live preview. The hidden keys are `msprj_archetype`, `msprj_id`, the to-do directory paths, `msprj_doc_layout`, the project skeleton and task template pointers, `msprj_prj_next_task_id`, `msprj_doc_seq`, `msprj_tsk_time_entries`, `msprj_report_org`, and the obsolete `msprj_prj_parent`. Names, titles, codes, owner, status, dates, and the other fields stay. A right-click in the open note, or on its tab, offers **Hide mechanical properties** or **Show mechanical properties**. That choice applies to that view only. It is not written to the note or to plugin data. It lasts while that view stays on the file. Opening the file again follows the setting. A second pane has its own flip. A note under the templates path is left unchanged. Source mode still shows the YAML. The properties sidebar, search, and Bases still show the values.

**Insert work log heading** writes a heading at the cursor in the active editor. The default text is `#### Work Notes: 2026-12-01 14:05`. A cursor past the first column starts the heading on the next line. The cursor is left on the blank line under the heading. Bind the command under Settings → Hotkeys. The plugin does not set a chord.
