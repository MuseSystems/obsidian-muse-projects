# Note Principles

Muse Projects treats the vault as a set of **managed notes**: ordinary Obsidian notes whose front matter declares what role each note plays. Prose, folders, and embeds stay normal Obsidian. The plugin adds recognition, ownership, create flows, and views that depend on that declaration.

## Front Matter

A managed note is recognized by properties, not by its file name or folder.

- The discriminator is `msprj_archetype`. Its value names the role (organization, project, document, task, and so on).
- Related properties share the `msprj_` prefix. Segments such as `org`, `prj`, `doc`, `tsk`, and `tdo` group fields by area.
- Properties are flat. Bases and the Properties core plugin read them directly; the plugin does not nest YAML objects for those fields.
- Identity is `msprj_id`, a stable UUID. Codes and titles are what you read; the id is what survives renames.

The privileged link between notes is `msprj_owner`: one wikilink to the immediate owner. Other references (blocked-by, report codes, copied organization fields) carry information but do not redefine ownership.

Ownership forms a chain. Hard rules keep that chain usable:

- No cycles.
- A project always has an organization above it.
- A task always has a project above it.
- A to-do never owns a to-do.

Consequence: every task traces to an organization.

Some fields are **copies** of facts that Bases cannot walk to through links (for example a task’s project code and organization code). Create writes them. **Repair references** rewrites them when the owner chain still resolves. Treat them as derived, not as a second source of truth.

## Archetypes

An **archetype** is the role a note plays in the system. It is the value of `msprj_archetype`.

| Kind | Role in the model |
|---|---|
| Primary | Organization, project, document — the three areas that structure the vault |
| Work items | Task (formal, reportable) and to-do (informal) |
| Document subordinates | Feature, module, requirement, test case, question, contract term, glossary entry, decision — knowledge pieces under a document |
| Org/project resources | Contact and resource — thin notes scoped to an organization or project |

Three ideas follow from using archetypes this way:

1. **Detection is front matter.** Renaming a file or moving a folder does not change what the note is. Changing `msprj_archetype` does.
2. **An entity directory** is a folder whose root holds that archetype’s note (organization, project, or document). Subfolders without their own root note belong to the nearest ancestor that has one. The root note is the constant; interior folders may change after create.
3. **Layouts are starting positions.** Create copies a scaffold into the new folder. After that, the plugin does not track the layout’s folder names. You may rearrange the interior; ownership and archetype still define the note.

File-name conventions (root notes prefixed `_org-`, `_prj-`, `_doc-`; thin notes prefixed by archetype) are for sorting and recognition by people. The plugin does not use them for detection.
