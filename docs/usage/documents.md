# Documents

Mental model: [Primary Archetypes](../foundational-ideas/primary-archetypes.md).

A document is a folder whose root note has `msprj_archetype: document`. The file name is not used to detect it.

Title is `msprj_title`. Code is `msprj_doc_code`. File name starts as `_doc-<code slug>-<title slug>.md`. Example: `_doc-pca-product-design.md`.

## Document note

### Creating

**New Document** — command palette, folder right-click, note right-click, and the right-click on a task or to-do card or its wikilink control. The templates folder does not offer it. The card and the wikilink use the file they draw.

The form asks for title, code, folder name, note file name, and a layout when `scaffolds/document/` has a named layout besides `default`. Vault default is `scaffolds/document/default`, then an empty folder and the built-in note.

Code is required, stored uppercase, same character rules as organization and project codes, unique among document notes. Notes under the templates path are ignored for that check. A duplicate names the other note, clears the code, and returns to the form.

The new folder is created inside the destination. A right-click uses the clicked folder, or the clicked note's folder. The palette uses the active note's folder when there is one.

`msprj_owner` is the managed note the command started from. An ordinary note is owned by the organization, project, or document that contains it. Empty means unowned.

A document can also be created from outside the app. The URI action is `muse-projects`. Pass `do=new-document`, `title`, and `code`. `owner` is a note path. A unique organization, project, or document code is also accepted. The owner and the starting folder follow a create started from that note. `folder` overrides the destination. When `owner` is omitted, `folder` is required, and the owner is the organization, project, or document that contains that folder, or empty when there is none. `folderName` and `filename` omitted follow the form. `skeleton` omitted uses the vault default. The CLI command is `muse-projects:new-document`. The CLI result includes the created path and code. The URI opens the created note.

`msprj_doc_todo_dir` is this document's to-do folder. An inner document uses its own value.

`msprj_doc_layout` is the layout folder name. Vault default, including the empty layout, stores `default`.

`msprj_doc_seq` is absent until the first subordinate note is created in this document. It is a list of `{ type, next }` pairs. `next` is the number the following note of that type takes. A missing pair assigns `0001` and stores `2`. A failed create after the number is taken leaves a gap. An inner document has its own list.

`msprj_id` is a UUID assigned by the plugin.

Shipped layouts: `default`, `design`, `requirements`, `test-plan`, `guide`, `msa`, `statement-of-work`. Folder contents and landing views: [Maintenance](maintenance.md#shipped-layouts) and [Reporting and Bases](reporting-and-bases.md).

### Frontmatter

| Field | Role |
|---|---|
| `msprj_archetype` | `document` |
| `msprj_id` | UUID. |
| `msprj_title` | Display title. |
| `msprj_doc_code` | Code. Required. Unique. |
| `msprj_owner` | Wikilink to owner, or empty. |
| `msprj_doc_layout` | Layout folder name, or `default`. |
| `msprj_doc_todo_dir` | Vault path of the to-do folder. |
| `msprj_doc_seq` | Per-type subordinate sequence counters. Written on subordinate create. |
| `msprj_doc_status` | Text on the document root. Absent until the file menu or the editor menu writes a value from Document statuses, in list order. A stored value that is not in the list stays on the note, checked and disabled, with the list under it. Subordinates have no status field. No mark, no click cycle, and no completed date. Starting values: `draft` inactive, `current` active, `in-review` waiting, `accepted` completed, `withdrawn` cancelled. |

### Nesting

- Inner documents: **New Document** from inside a document; each has its own code, sequence, and to-do directory.
- Subordinates: below. Any subordinate type may nest under the document or under another subordinate. The layout does not limit which types it may contain.
- To-dos: **New To-Do** from the document; folder prefers `msprj_doc_todo_dir`.

## Subordinate archetypes

These notes can be created under a document or under another subordinate. None of them has its own commands beyond create. None has special runtime behavior of its own.

| Command | Archetype | Default prefix |
|---|---|---|
| **New Feature** | `feature` | `FEAT` |
| **New Module** | `module` | `MOD` |
| **New Requirement** | `requirement` | `REQ` |
| **New Test Case** | `test-case` | `TC` |
| **New Question** | `question` | `QST` |
| **New Contract Term** | `contract-term` | `TERM` |
| **New Glossary Entry** | `glossary-entry` | `GLOSS` |
| **New Decision** | `decision` | `DEC` |

Prefixes are the shipped defaults. Settings can change them; see [Maintenance](maintenance.md#settings).

Code is `msprj_code`: `<document code>-<prefix>-<sequence>` with a four-digit sequence. Example: `PCA-REQ-0001`. Heading is `<code> - <title>`. File name is `<code lowercased>-<title slug>.md`. The slug is taken from the title at create and is not part of `msprj_code`.

The sequence is read from the innermost document that contains the new note. The immediate owner can still be another subordinate. Create refuses when that document has no `msprj_doc_code`, or when the code is not a valid identifier. A document created before codes existed needs a code filled in before a subordinate can be created.

Each note also stores `msprj_archetype`, `msprj_id`, `msprj_title`, and `msprj_owner`. `default.md` in `scaffolds/<archetype>/` is the vault default. Another markdown file there is a named template on the form. A missing `default.md` uses the built-in note. A template that already has a level-1 heading keeps that heading. The shipped template uses the code heading.

The context menu offers the whole set when a document is in scope: the clicked note is a document or a subordinate, or the nearest containing entity is a document. The clicked managed note is the owner. An ordinary note inside the document is owned by the document. A clicked folder inside the document is owned by the document, and the new file defaults to that folder.

The command palette uses the active note and refuses when no document is in scope.

A subordinate can also be created from outside the app. The URI action is `muse-projects`. Pass `do` as `new-feature`, `new-module`, `new-requirement`, `new-test-case`, `new-question`, `new-contract-term`, `new-glossary-entry`, or `new-decision`, and `title`. `owner` is a note path. A unique document code is also accepted. `folder` follows the to-do rules. The note must resolve inside a document. The code is assigned the same way as the form. `template` is an optional stem. The CLI command is `muse-projects:` plus the same action. The CLI result includes the created path and code. The URI opens the created note.

## To-dos from a document

Create rules, numbering, and fields: [Organizations → To-dos](organizations.md#to-dos). Owner may be the document or a subordinate. A document contributes `msprj_doc_code` to the to-do code segment; a subordinate contributes `msprj_code`. Starting folder prefers `msprj_doc_todo_dir`.
