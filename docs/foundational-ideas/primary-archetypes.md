# Primary Archetypes

The vault is organized into three areas. Each area answers a different question.

| Area | Question | Carries |
|---|---|---|
| **Organization** | Who is this work for? | Party or account context; reporting defaults; contacts and resources |
| **Project** | What work is underway? | Tasks, time, commercial and lifecycle fields |
| **Document** | What knowledge structure holds decisions and requirements? | Subordinate notes (requirements, decisions, terms, and so on) |

An organization is the party the work is for — a client, an employer, a household, or another account. It is not only a billing client.

A project is where formal work and clocked time live. Breakdown of work is by **sub-project**, not by nesting tasks. Tasks are flat under one project.

A document is a folder whose root note is a document. It holds structured knowledge: the pieces you need to keep consistent across people and sessions. Inner documents are allowed; each keeps its own sequence and to-do folder.

## How they nest

```text
Organization
├── child Organization (optional)
├── Project
│   ├── Sub-project
│   ├── Task (flat under the project folder)
│   ├── Document
│   └── Contact / Resource
└── Document
    ├── inner Document (optional)
    └── Subordinates (feature, requirement, decision, …)
```

Ownership is the spine:

- A root project’s owner is an organization.
- A sub-project’s owner is a project.
- A document’s owner may be an organization, a project, another document, or empty.
- A task’s owner is its project.
- Subordinates nest under a document or under another subordinate.
- Contacts and resources nest under an organization or a project.

Reporting follows ownership with one deliberate asymmetry: a sub-project’s time rolls up through ancestor projects; an organization report does not include descendant organizations’ codes. A multi-party arrangement still has one governing owner; other parties are ordinary references.

## What each area is for

**Organizations** set the account frame: name and code, whether new work is billable by default, week start and clock formats for reports, and optional defaults for project layouts and task templates. Child organizations are separate parties for reporting even when nested in folders.

**Projects** are the unit of delivery. Status, dates, budget and SOW fields, and the next task number live here. Tasks inherit project and organization facts needed for daily lists and time reports. A project marked general-admin stays off the active-projects surface and keeps its tasks on a separate daily list.

**Documents** are the unit of authored structure. Layouts (design, requirements, MSA, and so on) suggest folders and landing views; they do not restrict which subordinate types you may create. Subordinates take codes from the innermost document’s sequence. None of those subordinate types has behavior beyond create and ownership — they are typed notes in a knowledge tree.

For create steps, fields, and menus, see [Usage: Organizations](../usage/organizations.md), [Projects](../usage/projects.md), and [Documents](../usage/documents.md).
