# Documents

Mental model: [Primary Archetypes](../foundational-ideas/primary-archetypes.md).

A document is a folder whose root note has `msprj_archetype: document`. The file name is not used to detect it.

Title is `msprj_title`. Code is `msprj_doc_code`. File name starts as `_doc-<code slug>-<title slug>.md`. Example: `_doc-pca-product-design.md`.

## Document note

### Creating

**New Document** — command palette, folder right-click, and note right-click. The templates folder does not offer it.

The form asks for title, code, folder name, note file name, and a layout when `scaffolds/document/` has a named layout besides `default`. Vault default is `scaffolds/document/default`, then an empty folder and the built-in note.

Code is required, stored uppercase, same character rules as organization and project codes, unique among document notes. Notes under the templates path are ignored for that check. A duplicate names the other note, clears the code, and returns to the form.

The new folder is created inside the destination. A right-click uses the clicked folder, or the clicked note's folder. The palette uses the active note's folder when there is one.

`msprj_owner` is the managed note the command started from. An ordinary note is owned by the organization, project, or document that contains it. Empty means unowned.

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

## To-dos from a document

Create rules, numbering, and fields: [Organizations → To-dos](organizations.md#to-dos). Owner may be the document or a subordinate. A document contributes `msprj_doc_code` to the to-do code segment; a subordinate contributes `msprj_code`. Starting folder prefers `msprj_doc_todo_dir`.
