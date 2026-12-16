import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MSPRJ_ORG_RESOURCE_ARCHETYPES, MSPRJ_SUBORDINATE_ARCHETYPES } from '../src/constants';
import {
	isOutsideCreateAction,
	outsideCode,
	outsideContainerNames,
	outsideCreateAction,
	outsideTitle,
	parseBillableFlag,
	parseTrueFalse,
	unknownOutsideActionMessage,
} from '../src/outsideParams';

test('every create archetype has an outside action', () => {
	assert.equal(isOutsideCreateAction('new-organization'), true);
	assert.equal(isOutsideCreateAction('new-project'), true);
	assert.equal(isOutsideCreateAction('new-task'), true);
	assert.equal(isOutsideCreateAction('new-todo'), true);
	assert.equal(isOutsideCreateAction('new-document'), true);
	for (const id of MSPRJ_ORG_RESOURCE_ARCHETYPES) {
		assert.equal(isOutsideCreateAction(`new-${id}`), true);
	}
	for (const id of MSPRJ_SUBORDINATE_ARCHETYPES) {
		assert.equal(isOutsideCreateAction(`new-${id}`), true);
	}
	assert.equal(isOutsideCreateAction('muse-projects'), false);
	assert.equal(isOutsideCreateAction('new-note'), false);
});

test('the protocol action is not a create unless it names one', () => {
	assert.equal(outsideCreateAction({ action: 'muse-projects', do: 'new-feature' }), 'new-feature');
	assert.equal(outsideCreateAction({ command: 'new-document' }), 'new-document');
	assert.equal(outsideCreateAction({ action: 'new-task' }), 'new-task');
	assert.equal(outsideCreateAction({ action: 'muse-projects' }), '');
	assert.equal(outsideCreateAction({ do: 'new-note' }), 'new-note');
	assert.match(unknownOutsideActionMessage(), /new-organization/);
	assert.match(unknownOutsideActionMessage(), /new-decision/);
});

test('title accepts name, and the two must match', () => {
	assert.deepEqual(outsideTitle({ title: 'Acme' }, 'Organization name is required.'), {
		ok: true,
		title: 'Acme',
	});
	assert.deepEqual(outsideTitle({ name: 'Acme' }, 'Organization name is required.'), {
		ok: true,
		title: 'Acme',
	});
	assert.deepEqual(outsideTitle({}, 'Organization name is required.'), {
		ok: false,
		message: 'Organization name is required.',
	});
	assert.deepEqual(outsideTitle({ title: 'Acme', name: 'Other' }, 'Organization name is required.'), {
		ok: false,
		message: 'Title and name must match.',
	});
});

test('codes are normalized and rejected when they are not identifiers', () => {
	assert.deepEqual(outsideCode({ code: ' eng-12 ' }, 'Project code is required.', 'Project code'), {
		ok: true,
		code: 'ENG-12',
	});
	assert.deepEqual(outsideCode({}, 'Document code is required.', ''), {
		ok: false,
		message: 'Document code is required.',
	});
	const invalid = outsideCode({ code: '-nope' }, 'Document code is required.', '');
	assert.equal(invalid.ok, false);
	if (!invalid.ok) {
		assert.match(invalid.message, /letter or digit/);
	}
});

test('container names follow the form unless a name is passed', () => {
	assert.deepEqual(outsideContainerNames('organization', 'Muse Systems', 'MUSE', undefined, undefined), {
		ok: true,
		folderName: 'muse-systems',
		filename: '_org-muse-muse-systems.md',
	});
	assert.deepEqual(outsideContainerNames('project', 'Client Engagement', 'ENG-012', 'custom', undefined), {
		ok: true,
		folderName: 'custom',
		filename: '_prj-eng-012-client-engagement.md',
	});
	assert.deepEqual(outsideContainerNames('document', 'Product Design', 'PCA', undefined, 'note.md'), {
		ok: true,
		folderName: 'product-design',
		filename: 'note.md',
	});
	assert.deepEqual(outsideContainerNames('project', '!!!', 'ENG', undefined, undefined), {
		ok: false,
		message: 'Folder name is required.',
	});
	assert.deepEqual(outsideContainerNames('organization', 'Muse', 'MUSE', 'a/b', undefined), {
		ok: false,
		message: 'Organization folder name must not contain path separators.',
	});
	assert.deepEqual(outsideContainerNames('document', 'Guide', 'PCA', undefined, 'nested/note.md'), {
		ok: false,
		message: 'Document note file name must not contain a path.',
	});
});

test('billable and true/false flags', () => {
	assert.deepEqual(parseBillableFlag(undefined), { ok: true, value: null });
	assert.deepEqual(parseBillableFlag('non-billable'), { ok: true, value: false });
	assert.deepEqual(parseBillableFlag('yes'), { ok: false, message: 'Billable must be true or false.' });
	assert.deepEqual(parseTrueFalse('true', 'taskTodo'), { ok: true, value: true });
	assert.deepEqual(parseTrueFalse('', 'taskTodo'), { ok: true, value: null });
	assert.deepEqual(parseTrueFalse('yes', 'taskTodo'), {
		ok: false,
		message: 'taskTodo must be true or false.',
	});
});
