# Muse Systems Projects for Obsidian

## Summary

A lightweight, notes based system for managing organizations, projects, and documents using only Obsidian and core plugins.



### Inspiration

This entire project comes from tools I've used in the past for project management and various process, systems architecture, and development management as well as from Obsidian community plugins.  Specific inspiration has come from a number of Obsidian plugins which have shown me what Obsidian can do:

- [TaskNotes](https://tasknotes.dev/)
- [Tasks](https://publish.obsidian.md/tasks/Introduction)
- [Templater](https://silentvoid13.github.io/Templater/)
- [Day Planner](https://github.com/ivan-lednev/obsidian-day-planner)

Outside of Obsidian:

- [Sparx Enterprise Architect](https://sparxsystems.com/products/ea/)

### Rationale

I've used a number of different tools for managing projects and the various documentation and tracking requirements around them.  I've always appreciated what tools like Microsoft Project or modelling tools like Sparx Enterprise Architect offered, but rarely did I need the complex array of features and options that came with them.  This plugin aims to take ideas from the best of these large, comprehensive tools, along with ideas from Obsidian and the plugins available in that ecosystem, and bring them together into a "just right" tool for managing most of the projects that I work. 

Along with those broad strokes, I saw a need for a directed framework of standards and practices in working with generative AI tools in projects.  As LLM context windows shift, drift, and session starts create a brand new perspective which can be disjoint from the previous one, I've found that the directedness of a project and its deliverables can suffer.  By establishing a specific framework for recording discussions, decisions, and the kinds of artifacts that a typical project uses to organize across team members, we establish the means by which to keep LLM results more consistent.  This combination of knowledge base and process management is something that Obsidian is particularly well suited for, even if the deeper AI integration is really quite lacking today. 

Finally, with the advent of such powerful AI tools for design and development, relying on third party tools seems less necessary than it once did.  While I think replacing Obsidian itself, on a quality basis, is still quite a challenge and not worth the effort, replacing most plugins is feasible and desirable.  By reducing the number of community plugin dependencies, I hope to provide myself a tool which won't suffer the issues that community plugins suffer from: possible abandonment, undesired changes in direction or features, and the attack vector issues resulting from supply chain mismanagement, poor project management, or unfortunate changes in plugin maintainership.  This isn't to say that self-developed, LLM assisted development, or vibe coding doesn't bring its own challenges, but those are more under my control than that of some unknown third party.

Offering this as a publicly available plugin is simply to give another example of how Obsidian might be used.  Over the years I've benefited from the open sharing of projects like this and wanted to contribute this project in a similar spirit.  If it's useful or informative to you: enjoy!  If not... don't sweat it... it's not very expensive.  

## Expectations

### Management & Support

This project aims to create the simple project management system I intend to use to track my time and run my day across both professional and personal endeavours.  In short: it's made by me, for me.

There will not be regular support for this plugin and I'm not really looking for contributions.  If you're looking for a real usable set of tools that are aiming to gain a following and build a community, I recommend starting with the other Obsidian community plugins in the inspiration section of this readme.

Having said that.  I will leave a path to have discussions and even take PRs.  Please note, however, that there should be no expectations.  PRs will only be accepted if limited in scope to specific issues and only then with prior discussion via an issue, discussion, etc.

### Development Process

To be clear: this project is vibe coded for some definition of vibe coding.  While I do work professionally as a developer and I have many years of software development experience, I'm not at all interested in learning how to program or work with Obsidian at a low, technical level.  Mostly, the code is from Grok 4.7 Extra High (500K context), with intermittent reviews by Claude Opus 5.5 High (1M context).  While the code is generatively produced, the requirements, review, and usability testing is done by me working interactively with the AI tools.  I'm not doing large code reviews on this project as the stakes are too low and I feel that the adversarial use of different LLMs in coding and reviewing are sufficient for what I expect to get out of this project.

### Status

This project is active in the sense that I'm using the result and fixing or enhancing the plugin as I feel fit, but not on any particular schedule.  It is not a goal to develop this project beyond my needs or to build a community around it.

## Installing

Obsidian 1.15.0 or newer.

Install with [BRAT](https://github.com/TfTHacker/obsidian42-brat).

1. Install **BRAT** from Community plugins and enable it.
2. Command palette → **BRAT: Add a beta plugin for testing**. BRAT settings has the same action, **Add beta plugin**.
3. Enter [MuseSystems/obsidian-muse-projects](https://github.com/MuseSystems/obsidian-muse-projects).
4. Choose the latest release, or one release tag to stay on that tag. **Add Plugin**.
5. In Community plugins, refresh the list if **Muse Projects** is not listed, then enable it.

BRAT copies `manifest.json`, `main.js`, and `styles.css` from that GitHub release into the vault. The manifest `version` is the release number, such as `0.1.1`. The GitHub tag is that number with a `v` prefix, such as `v0.1.1`. BRAT settings can change the tracked release later.

On first load, if **Templates path** is empty and install was not skipped earlier, the plugin asks for a folder. **Install** writes the starting templates into that folder and saves the path. **Not now** leaves the built-in notes. Install later with **Settings → Muse Projects → Install starting templates**, or the command **Install starting templates**.

**New Project** requires **Templates path**. An empty path shows a notice and opens settings. When the path is set, create refuses a destination inside that folder.

## Using

Commands are in the command palette. The same creates are on a file-explorer folder menu and on a note right-click when that click supplies a destination or an owner. A task or to-do card, and a wikilink replaced by the status control, offer the creates a right-click on that note would offer. A multi-selection does not add them. The templates folder does not offer them.

| Command | Use |
|---|---|
| **New Organization** | Create an organization folder and note. A folder click sets the destination. An organization click sets the parent. |
| **New Project** | Create a project folder and note. Requires an organization code. A folder click sets the destination. An organization click fills the code. A project click creates a sub-project inside that project. |
| **New Task** | Create a task in a project folder. The palette uses the active project, or asks for one. |
| **New To-Do** | Create a to-do. The owner and folder come from the note or folder the command started from. |
| **New Document** | Create a document folder and note. The form asks for a code. |
| **New Contact**, **New Resource** | Create a contact or resource when an organization or a project is in scope. |
| **New Feature**, **New Module**, **New Requirement**, **New Test Case**, **New Question**, **New Contract Term**, **New Glossary Entry**, **New Decision** | Create a subordinate note when a document is in scope. The note’s code is the document code, the type prefix, and a four-digit sequence. |
| **Insert work log heading** | Insert a timestamped heading at the cursor. Bind a hotkey under Settings → Hotkeys. |
| **Clock in** | Open a time interval on a task. One open interval is allowed in the vault. |
| **Clock out** | Close the open interval. |
| **Edit time** | Edit intervals on the active task. The list opens on the newest stored row. Save keeps the stored order. Time may be `HH`, `HH:mm`, or `HH:mm:ss`. |
| **Install starting templates** | Write shipped template files that are missing from the templates folder. |
| **Repair references** | Rewrite copied organization and project fields from owner links that still resolve. |

**Settings → Muse Projects** holds the templates path, report formats, the to-do counter, the work log heading, subordinate code prefixes, the default for new tasks that are also to-dos, and whether mechanical properties are hidden when a Muse note opens. A right-click in that note flips the open view until the view leaves the file.

The daily note is a core Daily Notes template at `<templates path>/daily/daily`. Enable Bases and Daily notes. See [Reporting and Bases](docs/usage/reporting-and-bases.md).

Organization, project, and document layouts embed bases from `<templates path>/bases/`. Those views list that note's folder. The task scaffold embeds `bases/owned.base`, view Open to-dos: the non-terminal to-dos whose `msprj_owner` is that note. Notes already created do not gain the embeds. On an existing task note, add:

```markdown
## Open to-dos

![[<templates path>/bases/owned.base#Open to-dos]]
```

`tasks.base`, `projects.base`, and `stale.base` are opened as files and list the vault. See [Maintenance](docs/usage/maintenance.md) and [Reporting and Bases](docs/usage/reporting-and-bases.md).

Organizations, projects, tasks, to-dos, documents, contacts, resources, and document subordinates can be created from outside Obsidian. The URI action is `muse-projects`, with `do` set to the action. The CLI command is `muse-projects:` plus that action: `new-organization`, `new-project`, `new-task`, `new-todo`, `new-document`, `new-contact`, `new-resource`, `new-feature`, `new-module`, `new-requirement`, `new-test-case`, `new-question`, `new-contract-term`, `new-glossary-entry`, `new-decision`. See [Organizations](docs/usage/organizations.md), [Projects](docs/usage/projects.md), and [Documents](docs/usage/documents.md).

Notes are recognized by the frontmatter field `msprj_archetype`, not by the file name.

Start with the mental model in [Foundational Ideas](docs/README.md), then [Usage](docs/README.md#usage).

## Developing

This directory is the version-control root (jj, with colocated git).

```bash
npm install
npm run dev-vault
npm run build
npm run dev
npm test
```

`npm run dev-vault` creates `.dev-vault` and refuses when that folder already exists. `npm run dev-vault -- --reset` deletes it and creates it again. Reset refuses to delete a folder that has no `.muse-dev-vault` file. `npm run dev-vault -- --path <dir>` uses another folder under the same rule.

Open `.dev-vault` as an Obsidian vault. On first open, Obsidian asks to trust the vault. Trust it. Community plugins stay off until the vault is trusted. The plugin then installs the shipped templates into `Templates/Muse Projects` and does not ask for a folder.

`npm run dev` rebuilds `main.js` on change and regenerates `src/bundledTemplates.gen.ts` when `templates/` changes. `npm run build` and `npm test` regenerate that file first, then typecheck. The production build minifies `main.js` and omits the inline sourcemap. That `main.js` is committed. The GitHub release BRAT installs also attaches `manifest.json`, `main.js`, and `styles.css`.

When `.dev-vault/.muse-dev-vault` exists, or `MUSE_DEV_VAULT` names an existing vault directory, `npm run dev` and `npm run build` copy `main.js`, `manifest.json`, and `styles.css` into that vault's plugin folder. The repo `main.js` stays the build output. Reload with **Reload app without saving**.

The Daily notes template in the dev vault is `Templates/Muse Projects/daily/daily`. The plugin installs that file. The vault also contains a daily note for yesterday under `Daily/`.

User documentation is [`docs/`](docs/README.md).

Working design notes are in `dev-notes/`. That directory is gitignored. It is not part of a release. Earlier jj commits still contain copies of those notes from before they were removed from the tree.
