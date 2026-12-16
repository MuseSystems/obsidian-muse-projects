import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MSPRJ_DOC_STATUS, MSPRJ_ORG_STATUS, isDocumentArchetype, isOrganizationArchetype } from '../src/constants';
import { MSPRJ_PROPERTY_TYPES } from '../src/propertyTypes';
import { assignStatusField, menuStatusText } from '../src/statusFieldPlan';

test('organization and document status properties are text', () => {
	assert.equal(MSPRJ_PROPERTY_TYPES[MSPRJ_ORG_STATUS], 'text');
	assert.equal(MSPRJ_PROPERTY_TYPES[MSPRJ_DOC_STATUS], 'text');
});

test('an organization note exposes its trimmed status text', () => {
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'organization',
			matches: isOrganizationArchetype,
			raw: ' live ',
		}),
		'live',
	);
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'organization',
			matches: isDocumentArchetype,
			raw: 'live',
		}),
		null,
	);
});

test('a missing or non-string status is empty on a matching note', () => {
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'organization',
			matches: isOrganizationArchetype,
			raw: undefined,
		}),
		'',
	);
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'document',
			matches: isDocumentArchetype,
			raw: 1,
		}),
		'',
	);
});

test('status is absent for another archetype, a non-markdown file, and a template', () => {
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'project',
			matches: isOrganizationArchetype,
			raw: 'live',
		}),
		null,
	);
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'contact',
			matches: isOrganizationArchetype,
			raw: 'live',
		}),
		null,
	);
	assert.equal(
		menuStatusText({
			extension: 'txt',
			underTemplates: false,
			archetype: 'organization',
			matches: isOrganizationArchetype,
			raw: 'live',
		}),
		null,
	);
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: true,
			archetype: 'organization',
			matches: isOrganizationArchetype,
			raw: 'live',
		}),
		null,
	);
});

test('a document root exposes its status and a subordinate does not', () => {
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'document',
			matches: isDocumentArchetype,
			raw: ' draft ',
		}),
		'draft',
	);
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: false,
			archetype: 'feature',
			matches: isDocumentArchetype,
			raw: 'draft',
		}),
		null,
	);
	assert.equal(
		menuStatusText({
			extension: 'md',
			underTemplates: true,
			archetype: 'document',
			matches: isDocumentArchetype,
			raw: 'draft',
		}),
		null,
	);
});

test('a write sets the status string and leaves an equal value', () => {
	const org: Record<string, unknown> = { msprj_archetype: 'organization' };
	assignStatusField(org, MSPRJ_ORG_STATUS, 'live');
	assert.equal(org[MSPRJ_ORG_STATUS], 'live');
	assert.equal(MSPRJ_DOC_STATUS in org, false);

	let assigned = 0;
	const same: Record<string, unknown> = {};
	Object.defineProperty(same, MSPRJ_ORG_STATUS, {
		configurable: true,
		enumerable: true,
		get: () => 'live',
		set: () => {
			assigned += 1;
		},
	});
	assignStatusField(same, MSPRJ_ORG_STATUS, 'live');
	assert.equal(assigned, 0);

	const doc: Record<string, unknown> = { msprj_archetype: 'document' };
	assignStatusField(doc, MSPRJ_DOC_STATUS, 'draft');
	assert.equal(doc[MSPRJ_DOC_STATUS], 'draft');
	assert.equal(MSPRJ_ORG_STATUS in doc, false);
});
