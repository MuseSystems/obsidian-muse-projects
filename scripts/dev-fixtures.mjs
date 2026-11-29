import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV_TEMPLATES_PATH = 'Templates/Muse Projects';

/**
 * Obsidian 1.15.0 frontmatter writer. Same options as tests/yamlRoundTrip.test.ts.
 * nullStr "" stores an open interval end as `end:`.
 */
export const FRONTMATTER_WRITER = {
	nullStr: '',
	lineWidth: 0,
	aliasDuplicateObjects: false,
};

/**
 * Dates the fixtures are measured from.
 * Week boundaries use Monday, the week start stored on DEV and DEVSUB.
 * @param {Date} runDate
 */
export function fixtureDates(runDate) {
	const today = localISODate(runDate);
	const thisMonday = mondayOf(today);
	return {
		today,
		yesterday: shiftISODate(today, -1),
		thisMonday,
		lastWednesday: shiftISODate(thisMonday, -5),
		nextMonday: shiftISODate(thisMonday, 7),
	};
}

/**
 * Daily note for the day before `runDate`, built from `templates/daily/daily.md`.
 * The install token and `{{date:YYYY-MM-DD}}` are filled. Other tokens stay.
 * @param {Date} runDate
 * @returns {{ path: string, content: string }}
 */
export function devDailyNote(runDate) {
	if (!(runDate instanceof Date) || Number.isNaN(runDate.getTime())) {
		throw new Error('devDailyNote requires a real Date.');
	}
	const yesterday = fixtureDates(runDate).yesterday;
	const template = readFileSync(path.join(repoRoot, 'templates', 'daily', 'daily.md'), 'utf8');
	const content = template
		.replaceAll('{{msprj_templates_path}}', DEV_TEMPLATES_PATH)
		.replaceAll('{{date:YYYY-MM-DD}}', yesterday);
	return { path: `Daily/${yesterday}.md`, content };
}

/**
 * Fixture notes for one run. Ids are new on every call. Paths are not.
 * Frontmatter matches what create writes, including fields left null.
 * @param {Date} runDate
 * @returns {{ path: string, frontmatter: Record<string, unknown>, body: string }[]}
 */
export function devFixtures(runDate) {
	if (!(runDate instanceof Date) || Number.isNaN(runDate.getTime())) {
		throw new Error('devFixtures requires a real Date.');
	}
	const dates = fixtureDates(runDate);
	const offset = offsetString(runDate);

	const devFolder = 'dev-client';
	const devNote = `${devFolder}/_org-dev-dev-client.md`;
	const subFolder = 'dev-subsidiary';
	const subNote = `${subFolder}/_org-devsub-dev-subsidiary.md`;

	const appFolder = `${devFolder}/active-work`;
	const appNote = `${appFolder}/_prj-devapp-active-work.md`;
	const sliceFolder = `${appFolder}/active-slice`;
	const sliceNote = `${sliceFolder}/_prj-devslice-active-slice.md`;
	const gaFolder = `${devFolder}/general-admin`;
	const gaNote = `${gaFolder}/_prj-devga-general-admin.md`;
	const holdFolder = `${devFolder}/on-hold`;
	const holdNote = `${holdFolder}/_prj-devhold-on-hold.md`;

	const reqFolder = `${devFolder}/product-requirements`;
	const reqNote = `${reqFolder}/_doc-product-requirements.md`;
	const designFolder = `${devFolder}/product-design`;
	const designNote = `${designFolder}/_doc-product-design.md`;
	const moduleNote = `${designFolder}/module-billing.md`;

	const scheduledToday = taskPath(appFolder, 'DEVAPP-001', 'Scheduled today');
	const scheduledNext = taskPath(appFolder, 'DEVAPP-002', 'Scheduled next week');
	const activeTask = taskPath(appFolder, 'DEVAPP-003', 'Active task');
	const blockedTask = taskPath(appFolder, 'DEVAPP-004', 'Blocked task');
	const doneToday = taskPath(appFolder, 'DEVAPP-005', 'Done today');
	const cancelledLast = taskPath(appFolder, 'DEVAPP-006', 'Cancelled last week');
	const doneYesterday = taskPath(appFolder, 'DEVAPP-007', 'Done yesterday');
	const adminTask = taskPath(gaFolder, 'DEVGA-001', 'Admin task');
	const clockTask = taskPath(sliceFolder, 'DEVSLICE-001', 'Open clock');

	const orgTodo = todoPath(`${devFolder}/todos`, 1, 'DEV', 'Call the client');
	const projectTodo = todoPath(`${appFolder}/todos`, 2, 'DEVAPP', 'Waiting on the client');
	const taskTodo = todoPath(`${sliceFolder}/todos`, 3, 'DEVSLICE-001', 'Note the open clock');
	const docTodo = todoPath(`${reqFolder}/todos`, 4, null, 'Ask about scope');
	const looseTodo = todoPath('Loose', 5, null, 'Loose end');

	const thisWeek =
		dates.thisMonday === dates.today
			? interval(dates.today, '00:00:01', dates.today, '00:00:31', offset)
			: interval(dates.thisMonday, '09:00:00', dates.thisMonday, '10:00:00', offset);
	const openStart = stampFromDate(new Date(runDate.getTime() - 60_000));

	return [
		note(
			devNote,
			{
				msprj_archetype: 'organization',
				msprj_id: randomUUID(),
				msprj_owner: null,
				msprj_org_name: 'Dev Client',
				msprj_org_code: 'DEV',
				msprj_org_billable: true,
				msprj_org_week_start: 'monday',
				msprj_org_duration_format: 'hours-minutes',
				msprj_org_clock_format: '24-hour',
				msprj_org_todo_dir: `${devFolder}/todos`,
			},
			orgBody('DEV', 'Dev Client'),
		),
		note(
			subNote,
			{
				msprj_archetype: 'organization',
				msprj_id: randomUUID(),
				msprj_owner: link(devNote),
				msprj_org_name: 'Dev Subsidiary',
				msprj_org_code: 'DEVSUB',
				msprj_org_billable: true,
				msprj_org_week_start: 'monday',
				msprj_org_duration_format: 'hours-minutes',
				msprj_org_clock_format: '24-hour',
				msprj_org_todo_dir: `${subFolder}/todos`,
			},
			orgBody('DEVSUB', 'Dev Subsidiary'),
		),
		projectNote(appNote, {
			name: 'Active Work',
			code: 'DEVAPP',
			owner: devNote,
			status: 'active',
			nextTaskId: 8,
			dailySurface: true,
			generalAdmin: false,
			taskTodo: true,
			folder: appFolder,
			opened: dates.today,
		}),
		projectNote(sliceNote, {
			name: 'Active Slice',
			code: 'DEVSLICE',
			owner: appNote,
			status: 'active',
			nextTaskId: 2,
			dailySurface: false,
			generalAdmin: false,
			taskTodo: false,
			folder: sliceFolder,
			opened: dates.today,
		}),
		projectNote(gaNote, {
			name: 'General Admin',
			code: 'DEVGA',
			owner: devNote,
			status: 'active',
			nextTaskId: 2,
			dailySurface: true,
			generalAdmin: true,
			taskTodo: false,
			folder: gaFolder,
			opened: dates.today,
		}),
		projectNote(holdNote, {
			name: 'On Hold',
			code: 'DEVHOLD',
			owner: devNote,
			status: 'on-hold',
			nextTaskId: 1,
			dailySurface: true,
			generalAdmin: false,
			taskTodo: false,
			folder: holdFolder,
			opened: dates.today,
		}),
		taskNote(scheduledToday, {
			title: 'Scheduled today',
			code: 'DEVAPP-001',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'backlog',
			todo: true,
			scheduled: dates.today,
			completed: null,
		}),
		taskNote(scheduledNext, {
			title: 'Scheduled next week',
			code: 'DEVAPP-002',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'backlog',
			todo: true,
			scheduled: dates.nextMonday,
			completed: null,
		}),
		taskNote(activeTask, {
			title: 'Active task',
			code: 'DEVAPP-003',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'active',
			todo: true,
			scheduled: null,
			completed: null,
		}),
		taskNote(blockedTask, {
			title: 'Blocked task',
			code: 'DEVAPP-004',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'backlog',
			todo: true,
			scheduled: null,
			completed: null,
			blockedBy: [link(activeTask)],
		}),
		taskNote(doneToday, {
			title: 'Done today',
			code: 'DEVAPP-005',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'done',
			todo: true,
			scheduled: null,
			completed: dates.today,
		}),
		taskNote(cancelledLast, {
			title: 'Cancelled last week',
			code: 'DEVAPP-006',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'cancelled',
			todo: true,
			scheduled: null,
			completed: dates.lastWednesday,
		}),
		taskNote(doneYesterday, {
			title: 'Done yesterday',
			code: 'DEVAPP-007',
			project: appNote,
			projectCode: 'DEVAPP',
			generalAdmin: false,
			status: 'done',
			todo: true,
			scheduled: null,
			completed: dates.yesterday,
		}),
		taskNote(adminTask, {
			title: 'Admin task',
			code: 'DEVGA-001',
			project: gaNote,
			projectCode: 'DEVGA',
			generalAdmin: true,
			status: 'active',
			todo: false,
			scheduled: null,
			completed: null,
		}),
		taskNote(clockTask, {
			title: 'Open clock',
			code: 'DEVSLICE-001',
			project: sliceNote,
			projectCode: 'DEVSLICE',
			generalAdmin: false,
			status: 'active',
			todo: false,
			scheduled: null,
			completed: null,
			entries: [
				interval(dates.lastWednesday, '09:00:00', dates.lastWednesday, '10:00:00', offset),
				thisWeek,
				{
					id: randomUUID(),
					start: openStart,
					end: null,
					note: '',
				},
			],
		}),
		todoNote(orgTodo.path, {
			title: 'Call the client',
			code: orgTodo.code,
			owner: devNote,
			scheduled: null,
		}),
		todoNote(projectTodo.path, {
			title: 'Waiting on the client',
			code: projectTodo.code,
			owner: appNote,
			scheduled: null,
			blockedBy: [link(orgTodo.path)],
		}),
		todoNote(taskTodo.path, {
			title: 'Note the open clock',
			code: taskTodo.code,
			owner: clockTask,
			scheduled: dates.today,
		}),
		todoNote(docTodo.path, {
			title: 'Ask about scope',
			code: docTodo.code,
			owner: reqNote,
			scheduled: dates.nextMonday,
		}),
		todoNote(looseTodo.path, {
			title: 'Loose end',
			code: looseTodo.code,
			owner: null,
			scheduled: dates.today,
		}),
		documentNote(reqNote, 'Product requirements', devNote, reqFolder, 'requirements'),
		thinNote(`${reqFolder}/requirement-sign-in.md`, 'requirement', 'Sign in', reqNote),
		thinNote(`${reqFolder}/question-which-auth.md`, 'question', 'Which auth', reqNote),
		thinNote(`${reqFolder}/glossary-entry-account.md`, 'glossary-entry', 'Account', reqNote),
		documentNote(designNote, 'Product design', devNote, designFolder, 'design'),
		thinNote(moduleNote, 'module', 'Billing', designNote),
		thinNote(`${designFolder}/feature-invoices.md`, 'feature', 'Invoices', moduleNote),
		contactNote(`${devFolder}/contact-ada-client.md`, 'contact', 'Ada Client', devNote),
		contactNote(`${devFolder}/resource-dev-wiki.md`, 'resource', 'Dev wiki', devNote),
	];
}

/**
 * @param {Record<string, unknown>} frontmatter
 * @param {string} body
 */
export function renderFixtureNote(frontmatter, body) {
	const yaml = stringify(frontmatter, FRONTMATTER_WRITER);
	const text = body.endsWith('\n') ? body : `${body}\n`;
	return `---\n${yaml}---\n\n${text}`;
}

/**
 * @param {string} path
 * @param {Record<string, unknown>} frontmatter
 * @param {string} body
 */
function note(path, frontmatter, body) {
	return { path, frontmatter, body };
}

/**
 * @param {string} filePath
 * @param {{ name: string, code: string, owner: string, status: string, nextTaskId: number, dailySurface: boolean, generalAdmin: boolean, taskTodo: boolean, folder: string, opened: string }} fields
 */
function projectNote(filePath, fields) {
	return note(
		filePath,
		{
			msprj_archetype: 'project',
			msprj_id: randomUUID(),
			msprj_prj_name: fields.name,
			msprj_prj_code: fields.code,
			msprj_owner: link(fields.owner),
			msprj_prj_org: 'DEV',
			msprj_prj_status: fields.status,
			msprj_prj_next_task_id: fields.nextTaskId,
			msprj_prj_daily_surface: fields.dailySurface,
			msprj_prj_general_admin: fields.generalAdmin,
			msprj_prj_billable: true,
			msprj_prj_task_todo: fields.taskTodo,
			msprj_todo: false,
			msprj_prj_todo_dir: `${fields.folder}/todos`,
			msprj_prj_opened: fields.opened,
			msprj_prj_proposed: null,
			msprj_prj_started: null,
			msprj_prj_target_end: null,
			msprj_prj_completed: null,
			msprj_prj_sow_ref: null,
			msprj_prj_billing_model: null,
			msprj_prj_hours_estimated: null,
			msprj_prj_hours_budget: null,
			msprj_prj_amount_budget: null,
		},
		lines([
			`# ${fields.name}`,
			'',
			'## Outcome',
			'',
			'## Tasks',
			'',
			baseEmbed('project.base', 'Tasks'),
			'',
			'## Sub-projects',
			'',
			baseEmbed('project.base', 'Sub-projects'),
			'',
			'## Documents',
			'',
			baseEmbed('project.base', 'Documents'),
			'',
			'## Open to-dos',
			'',
			baseEmbed('project.base', 'Open to-dos'),
			'',
			'## Open questions',
		]),
	);
}

/**
 * @param {string} filePath
 * @param {{ title: string, code: string, project: string, projectCode: string, generalAdmin: boolean, status: string, todo: boolean, scheduled: string | null, completed: string | null, blockedBy?: string[], entries?: Record<string, unknown>[] }} fields
 */
function taskNote(filePath, fields) {
	return note(
		filePath,
		{
			msprj_archetype: 'task',
			msprj_id: randomUUID(),
			msprj_tsk_title: fields.title,
			msprj_tsk_code: fields.code,
			msprj_owner: link(fields.project),
			msprj_tsk_project_code: fields.projectCode,
			msprj_tsk_org: 'DEV',
			msprj_tsk_general_admin: fields.generalAdmin,
			msprj_tsk_status: fields.status,
			msprj_todo: fields.todo,
			msprj_tsk_scheduled: fields.scheduled,
			msprj_tsk_due: null,
			msprj_tsk_completed: fields.completed,
			msprj_tsk_billable: true,
			msprj_tsk_blocked_by: fields.blockedBy ?? [],
			msprj_tsk_time_entries: fields.entries ?? [],
		},
		`# ${fields.code} - ${fields.title}\n`,
	);
}

/**
 * @param {string} filePath
 * @param {{ title: string, code: string, owner: string | null, scheduled: string | null, blockedBy?: string[] }} fields
 */
function todoNote(filePath, fields) {
	return note(
		filePath,
		{
			msprj_archetype: 'todo',
			msprj_id: randomUUID(),
			msprj_tdo_title: fields.title,
			msprj_tdo_code: fields.code,
			msprj_owner: fields.owner ? link(fields.owner) : null,
			msprj_tdo_status: 'backlog',
			msprj_todo: true,
			msprj_tdo_scheduled: fields.scheduled,
			msprj_tdo_due: null,
			msprj_tdo_completed: null,
			msprj_tdo_blocked_by: fields.blockedBy ?? [],
		},
		`# ${fields.code} - ${fields.title}\n`,
	);
}

/**
 * @param {string} filePath
 * @param {string} title
 * @param {string} owner
 * @param {string} folder
 * @param {'requirements' | 'design'} layout
 */
function documentNote(filePath, title, owner, folder, layout) {
	const body =
		layout === 'requirements'
			? lines([
					`# ${title}`,
					'',
					'## Scope',
					'',
					'## Requirements',
					'',
					baseEmbed('document.base', 'Requirements'),
					'',
					'## Out of scope',
					'',
					'## Open questions',
					'',
					'## Questions',
					'',
					baseEmbed('document.base', 'Questions'),
					'',
					'## Glossary',
					'',
					baseEmbed('document.base', 'Glossary'),
					'',
					'## Open to-dos',
					'',
					baseEmbed('document.base', 'Open to-dos'),
				])
			: lines([
					`# ${title}`,
					'',
					'## Intent',
					'',
					'## Structure',
					'',
					'## Decisions',
					'',
					'## Open questions',
					'',
					'## Modules',
					'',
					baseEmbed('document.base', 'Modules'),
					'',
					'## Features',
					'',
					baseEmbed('document.base', 'Features'),
					'',
					'## Glossary',
					'',
					baseEmbed('document.base', 'Glossary'),
					'',
					'## Open to-dos',
					'',
					baseEmbed('document.base', 'Open to-dos'),
				]);
	return note(
		filePath,
		{
			msprj_archetype: 'document',
			msprj_id: randomUUID(),
			msprj_title: title,
			msprj_owner: link(owner),
			msprj_doc_layout: layout,
			msprj_doc_todo_dir: `${folder}/todos`,
		},
		body,
	);
}

/**
 * @param {string} filePath
 * @param {string} archetype
 * @param {string} title
 * @param {string} owner
 */
function thinNote(filePath, archetype, title, owner) {
	return note(
		filePath,
		{
			msprj_archetype: archetype,
			msprj_id: randomUUID(),
			msprj_title: title,
			msprj_owner: link(owner),
		},
		`# ${title}\n`,
	);
}

/**
 * @param {string} filePath
 * @param {'contact' | 'resource'} archetype
 * @param {string} title
 * @param {string} owner
 */
function contactNote(filePath, archetype, title, owner) {
	const body =
		archetype === 'contact'
			? lines([`# ${title}`, '', '## Role', '', '## Reach'])
			: lines([`# ${title}`, '', '## Where', '', '## Notes']);
	return note(
		filePath,
		{
			msprj_archetype: archetype,
			msprj_id: randomUUID(),
			msprj_title: title,
			msprj_owner: link(owner),
		},
		body,
	);
}

/** @param {string} code @param {string} name */
function orgBody(code, name) {
	return lines([
		`# ${code} - ${name}`,
		'',
		'## Account',
		'',
		'## Commercial',
		'',
		'## People',
		'',
		'## Projects',
		'',
		baseEmbed('organization.base', 'Projects'),
		'',
		'## Documents',
		'',
		baseEmbed('organization.base', 'Documents'),
		'',
		'## Contacts and resources',
		'',
		baseEmbed('organization.base', 'Contacts and resources'),
		'',
		'## Open to-dos',
		'',
		baseEmbed('organization.base', 'Open to-dos'),
		'',
		'## Current work',
		'',
		'```msprj-time-report',
		'active-projects',
		'```',
		'',
		'```msprj-time-report',
		'last-period',
		'```',
		'',
		'```msprj-time-report',
		'daily',
		'```',
		'',
		'```msprj-time-report',
		'weekly',
		'```',
		'',
		'```msprj-time-report',
		'projects',
		'```',
	]);
}

/** @param {string} folder @param {string} code @param {string} title */
function taskPath(folder, code, title) {
	return `${folder}/task-${code.toLowerCase()}-${slug(title)}.md`;
}

/**
 * @param {string} folder
 * @param {number} n
 * @param {string | null} ownerCode
 * @param {string} title
 */
function todoPath(folder, n, ownerCode, title) {
	const code = formatTodoCode(n, ownerCode);
	return { code, path: `${folder}/${code}-${slug(title)}.md` };
}

/** @param {number} n @param {string | null} ownerCode */
function formatTodoCode(n, ownerCode) {
	const base = `todo-${String(n).padStart(5, '0')}`;
	if (!ownerCode) return base;
	const segment = ownerCode
		.toLowerCase()
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
	return segment ? `${base}-${segment}` : base;
}

/** @param {string} text */
function slug(text) {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
}

/**
 * Embed a shipped base view at the dev vault's templates path.
 * @param {string} file
 * @param {string} view
 */
function baseEmbed(file, view) {
	return `![[${DEV_TEMPLATES_PATH}/bases/${file}#${view}]]`;
}

/** @param {string} target */
function link(target) {
	return `[[${target}]]`;
}

/**
 * @param {string} startDate
 * @param {string} startTime
 * @param {string} endDate
 * @param {string} endTime
 * @param {string} offset
 */
function interval(startDate, startTime, endDate, endTime, offset) {
	return {
		id: randomUUID(),
		start: `${startDate}T${startTime}${offset}`,
		end: `${endDate}T${endTime}${offset}`,
		note: '',
	};
}

/** @param {string[]} rows */
function lines(rows) {
	return `${rows.join('\n')}\n`;
}

/** @param {Date} date */
function localISODate(date) {
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${date.getFullYear()}-${month}-${day}`;
}

/** @param {string} iso @param {number} days */
function shiftISODate(iso, days) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	if (!match?.[1] || !match[2] || !match[3]) {
		throw new Error(`Not a calendar date: ${iso}`);
	}
	const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
	date.setDate(date.getDate() + days);
	return localISODate(date);
}

/** Monday of the week that contains `iso`. @param {string} iso */
function mondayOf(iso) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	if (!match?.[1] || !match[2] || !match[3]) {
		throw new Error(`Not a calendar date: ${iso}`);
	}
	const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
	const delta = (date.getDay() + 6) % 7;
	date.setDate(date.getDate() - delta);
	return localISODate(date);
}

/** OS offset at `date`, as ±HH:mm. @param {Date} date */
function offsetString(date) {
	const east = -date.getTimezoneOffset();
	const sign = east < 0 ? '-' : '+';
	const abs = Math.abs(east);
	const hours = String(Math.floor(abs / 60)).padStart(2, '0');
	const minutes = String(abs % 60).padStart(2, '0');
	return `${sign}${hours}:${minutes}`;
}

/** @param {Date} date */
function stampFromDate(date) {
	const floored = new Date(Math.floor(date.getTime() / 1000) * 1000);
	const hours = String(floored.getHours()).padStart(2, '0');
	const minutes = String(floored.getMinutes()).padStart(2, '0');
	const seconds = String(floored.getSeconds()).padStart(2, '0');
	return `${localISODate(floored)}T${hours}:${minutes}:${seconds}${offsetString(floored)}`;
}
