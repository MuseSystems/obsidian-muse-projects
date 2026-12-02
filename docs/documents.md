# Documents

A document is a folder whose root note has `msprj_archetype: document`. The file name is not used to detect it.

The title is `msprj_title`. The code is `msprj_doc_code`. The file name starts as `_doc-<code slug>-<title slug>.md`. Example: `_doc-pca-product-design.md`.

## Create

**New Document** is on the command palette, on a folder right-click, and on a note right-click. The templates folder does not offer it.

The form asks for a title, a code, a folder name, a note file name, and a layout when `scaffolds/document/` has a named layout besides `default`. Vault default is `scaffolds/document/default`, then an empty folder and the built-in note.

The code is required. It is stored in uppercase. Allowed characters are letters, digits, hyphens, and underscores. It must start with a letter or digit. It must be unique among document notes. Notes under the templates path are ignored for that check. A duplicate names the other note, clears the code, and returns to the form.

The new folder is created inside the destination. A right-click uses the clicked folder, or the clicked note's folder. The palette uses the active note's folder when there is one.

`msprj_owner` is the managed note the command started from. An ordinary note is owned by the organization, project, or document that contains it. Empty means unowned.

`msprj_doc_todo_dir` is this document's to-do folder. An inner document uses its own value. See [To-dos](todos.md).

`msprj_doc_layout` is the layout folder name. Vault default, including the empty layout, stores `default`. The property type is text. The built-in note stores it and does not embed a base.

`msprj_doc_seq` is absent until the first subordinate note is created in this document. It is a list of `{ type, next }` pairs. `next` is the number the following note of that type takes. A missing pair assigns `0001` and stores `2`. A failed create after the number is taken leaves a gap. An inner document has its own list.

`msprj_id` is a UUID assigned by the plugin.

Shipped layouts are `default`, `design`, `requirements`, `test-plan`, `guide`, `msa`, and `statement-of-work`. See [Templates](templates.md).

## Subordinate notes

These notes can be created under a document or under another subordinate. The document layout does not limit which of them it may contain. None of them has its own commands beyond create.

| Command | Archetype | Prefix |
|---|---|---|
| **New Feature** | `feature` | `FEAT` |
| **New Module** | `module` | `MOD` |
| **New Requirement** | `requirement` | `REQ` |
| **New Test Case** | `test-case` | `TC` |
| **New Question** | `question` | `QST` |
| **New Contract Term** | `contract-term` | `TERM` |
| **New Glossary Entry** | `glossary-entry` | `GLOSS` |
| **New Decision** | `decision` | `DEC` |

The prefix is the shipped default. Settings can change it. See [Settings](settings.md).

The code is `msprj_code`. It is `<document code>-<prefix>-<sequence>`. The sequence is four digits. Example: `PCA-REQ-0001`. The heading is `<code> - <title>`. The file name is `<code lowercased>-<title slug>.md`. Example: `pca-req-0001-sign-off.md`. The slug is taken from the title at create and is not part of `msprj_code`.

The sequence is read from the innermost document that contains the new note. The immediate owner can still be another subordinate. Create refuses when that document has no `msprj_doc_code`, or when the code is not a valid identifier. A document created before codes existed needs a code filled in before a subordinate can be created.

Each note also stores `msprj_archetype`, `msprj_id`, `msprj_title`, and `msprj_owner`. `default.md` in `scaffolds/<archetype>/` is the vault default. Another markdown file there is a named template on the form. A missing `default.md` uses the built-in note. A template that already has a level-1 heading keeps that heading. The shipped template uses the code heading.

The context menu offers the whole set when a document is in scope: the clicked note is a document or a subordinate, or the nearest containing entity is a document. The clicked managed note is the owner. An ordinary note inside the document is owned by the document. A clicked folder inside the document is owned by the document, and the new file defaults to that folder.

The command palette uses the active note and refuses when no document is in scope.

## Landing views

Each shipped layout embeds views from `<templates path>/bases/document.base`. One base serves every layout.

| Layout | Views |
|---|---|
| `default` | Decisions, Open to-dos |
| `design` | Modules, Features, Glossary, Decisions, Open to-dos |
| `requirements` | Requirements, Questions, Glossary, Decisions, Open to-dos |
| `test-plan` | Test cases, Decisions, Open to-dos |
| `guide` | Glossary, Decisions, Open to-dos |
| `msa` | Contract terms, Decisions, Open to-dos |
| `statement-of-work` | Contract terms, Decisions, Open to-dos |

A view lists notes in this note's folder and its subfolders. A feature owned by a module in that folder is included. The note itself is left out. The templates path is left out. A document at the vault root lists the whole vault.

Contents groups by archetype and is not embedded. Subordinate tables show `msprj_code` and sort by it. Open to-dos is task cards for notes with `msprj_todo` whose status is not `done` or `cancelled`.

Notes already created do not gain these embeds. The built-in note does not embed them.
