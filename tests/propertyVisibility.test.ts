import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	MSPRJ_ARCHETYPE,
	MSPRJ_CODE,
	MSPRJ_DOC_CODE,
	MSPRJ_DOC_SEQ,
	MSPRJ_ID,
	MSPRJ_DOC_STATUS,
	MSPRJ_ORG_CODE,
	MSPRJ_ORG_STATUS,
	MSPRJ_OWNER,
	MSPRJ_PRJ_CODE,
	MSPRJ_PRJ_NEXT_TASK_ID,
	MSPRJ_PRJ_TODO_DIR,
	MSPRJ_TITLE,
	MSPRJ_TSK_CODE,
	MSPRJ_TSK_DUE,
	MSPRJ_TSK_SCHEDULED,
	MSPRJ_TSK_STATUS,
	MSPRJ_TSK_TIME_ENTRIES,
	MSPRJ_TDO_SCHEDULED,
} from '../src/constants';
import {
	HIDE_MECHANICAL_CLASS,
	MECHANICAL_PROPERTY_KEYS,
	hideMechanicalPropertiesEnabled,
	mechanicalPropertiesHidden,
	mechanicalPropertyCss,
	pluginArtifactNote,
} from '../src/propertyVisibilityPlan';

test('the hide setting is off unless the stored value is true', () => {
	assert.equal(hideMechanicalPropertiesEnabled(undefined), false);
	assert.equal(hideMechanicalPropertiesEnabled(true), true);
	assert.equal(hideMechanicalPropertiesEnabled('yes'), false);
	assert.equal(hideMechanicalPropertiesEnabled(false), false);
});

test('an open-view flip wins only while that view stays on the file', () => {
	assert.equal(mechanicalPropertiesHidden(true, null, 'Projects/a.md'), true);
	assert.equal(mechanicalPropertiesHidden(false, null, 'Projects/a.md'), false);
	assert.equal(
		mechanicalPropertiesHidden(true, { path: 'Projects/a.md', hidden: false }, 'Projects/a.md'),
		false,
	);
	assert.equal(
		mechanicalPropertiesHidden(false, { path: 'Projects/a.md', hidden: true }, 'Projects/a.md'),
		true,
	);
	assert.equal(
		mechanicalPropertiesHidden(true, { path: 'Projects/a.md', hidden: false }, 'Projects/b.md'),
		true,
	);
	assert.equal(mechanicalPropertiesHidden(false, { path: 'Projects/a.md', hidden: true }, null), false);
});

test('a Muse note outside the templates path is an artifact', () => {
	assert.equal(pluginArtifactNote({ archetype: 'task', underTemplates: false }), true);
	assert.equal(pluginArtifactNote({ archetype: 'contact', underTemplates: false }), true);
	assert.equal(pluginArtifactNote({ archetype: 'task', underTemplates: true }), false);
	assert.equal(pluginArtifactNote({ archetype: 'daily', underTemplates: false }), false);
	assert.equal(pluginArtifactNote({ archetype: undefined, underTemplates: false }), false);
});

test('mechanical keys are the machinery, and codes, owner, and dates stay', () => {
	for (const key of [
		MSPRJ_ID,
		MSPRJ_ARCHETYPE,
		MSPRJ_PRJ_TODO_DIR,
		MSPRJ_PRJ_NEXT_TASK_ID,
		MSPRJ_DOC_SEQ,
		MSPRJ_TSK_TIME_ENTRIES,
	]) {
		assert.equal(MECHANICAL_PROPERTY_KEYS.includes(key), true, key);
	}
	for (const key of [
		MSPRJ_OWNER,
		MSPRJ_CODE,
		MSPRJ_TSK_CODE,
		MSPRJ_DOC_CODE,
		MSPRJ_PRJ_CODE,
		MSPRJ_ORG_CODE,
		MSPRJ_ORG_STATUS,
		MSPRJ_DOC_STATUS,
		MSPRJ_TITLE,
		MSPRJ_TSK_STATUS,
		MSPRJ_TSK_SCHEDULED,
		MSPRJ_TSK_DUE,
		MSPRJ_TDO_SCHEDULED,
	]) {
		assert.equal(MECHANICAL_PROPERTY_KEYS.includes(key), false, key);
	}
});

test('the property style hides each mechanical key in the properties block', () => {
	const css = mechanicalPropertyCss();
	assert.equal(css.includes(HIDE_MECHANICAL_CLASS), true);
	for (const key of MECHANICAL_PROPERTY_KEYS) {
		assert.equal(css.includes(`[data-property-key="${key}"]`), true, key);
	}
	assert.equal(css.includes('msprj_tsk_scheduled'), false);
	assert.equal(css.includes('msprj_owner'), false);
	assert.equal(css.includes('.metadata-properties:not(:has('), true);
});
