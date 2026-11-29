import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { devDailyNote, devFixtures, renderFixtureNote } from './dev-fixtures.mjs';
import { copyPluginBuild } from './dev-vault-copy.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const markerName = '.muse-dev-vault';
const pluginFiles = ['main.js', 'manifest.json', 'styles.css'];

const corePlugins = {
	'file-explorer': true,
	'command-palette': true,
	properties: true,
	bases: true,
	'daily-notes': true,
	backlink: true,
	outline: true,
};

/**
 * Create a throwaway Obsidian vault with dated Muse fixtures.
 * Refuses to replace an existing folder unless `--reset` is set and the marker file is present.
 */
function main() {
	const args = parseArgs(process.argv.slice(2));
	const vault = args.vault;
	assertSafeVault(vault);
	for (const name of pluginFiles) {
		if (!existsSync(path.join(repoRoot, name))) {
			fail(`Missing ${name}. Run npm run build.`);
		}
	}

	if (existsSync(vault)) {
		const stat = statSync(vault);
		if (!stat.isDirectory()) fail(`Refusing to replace ${vault}: it is not a folder.`);
		if (!args.reset) {
			fail(`Refusing to create ${vault}: the folder already exists. Pass --reset to replace a dev vault.`);
		}
		if (!hasMarker(vault)) {
			fail(`Refusing to delete ${vault}: ${markerName} is missing.`);
		}
		rmSync(vault, { recursive: true, force: true });
	}

	mkdirSync(vault, { recursive: true });
	writeFileSync(path.join(vault, markerName), '');
	mkdirSync(path.join(vault, '.obsidian'), { recursive: true });
	writeJson(path.join(vault, '.obsidian', 'core-plugins.json'), corePlugins);
	writeJson(path.join(vault, '.obsidian', 'community-plugins.json'), ['muse-projects']);
	writeJson(path.join(vault, '.obsidian', 'daily-notes.json'), {
		folder: 'Daily',
		format: 'YYYY-MM-DD',
		template: 'Templates/Muse Projects/daily/daily',
	});

	const pluginDir = copyPluginBuild(vault);
	writeJson(path.join(pluginDir, 'data.json'), {
		projectTemplatesPath: 'Templates/Muse Projects',
		nextTodoId: 6,
	});

	const runDate = new Date();
	const notes = devFixtures(runDate);
	const dirs = new Set();
	for (const fixture of notes) {
		const full = path.join(vault, fixture.path);
		dirs.add(path.dirname(full));
		for (const key of ['msprj_org_todo_dir', 'msprj_prj_todo_dir', 'msprj_doc_todo_dir']) {
			const value = fixture.frontmatter[key];
			if (typeof value === 'string' && value) dirs.add(path.join(vault, value));
		}
	}
	for (const dir of dirs) mkdirSync(dir, { recursive: true });
	for (const fixture of notes) {
		writeFileSync(
			path.join(vault, fixture.path),
			renderFixtureNote(fixture.frontmatter, fixture.body),
		);
	}

	const daily = devDailyNote(runDate);
	const dailyFile = path.join(vault, daily.path);
	mkdirSync(path.dirname(dailyFile), { recursive: true });
	writeFileSync(dailyFile, daily.content);

	const labDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dev-lab');
	mkdirSync(path.join(vault, 'Lab'), { recursive: true });
	for (const name of ['time-entries-lab.md', 'time-entries-lab.base']) {
		writeFileSync(path.join(vault, 'Lab', name), readLab(labDir, name));
	}

	console.log(`Dev vault written to ${vault}`);
}

/** @param {string[]} argv */
function parseArgs(argv) {
	let reset = false;
	let vault = path.join(repoRoot, '.dev-vault');
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--reset') {
			reset = true;
			continue;
		}
		if (arg === '--path') {
			const next = argv[++i];
			if (!next || next.startsWith('--')) fail('Usage: npm run dev-vault -- [--reset] [--path <dir>]');
			vault = path.resolve(next);
			continue;
		}
		fail(`Unknown argument: ${arg}\nUsage: npm run dev-vault -- [--reset] [--path <dir>]`);
	}
	return { reset, vault };
}

/** @param {string} vault */
function assertSafeVault(vault) {
	const target = path.resolve(vault);
	const root = path.resolve(repoRoot);
	if (target === root) fail('The dev vault cannot be the repository root.');
	if (root === target || root.startsWith(`${target}${path.sep}`)) {
		fail('The dev vault cannot contain the repository.');
	}
}

/** @param {string} vault */
function hasMarker(vault) {
	try {
		return statSync(path.join(vault, markerName)).isFile();
	} catch {
		return false;
	}
}

/** @param {string} file @param {unknown} value */
function writeJson(file, value) {
	writeFileSync(file, `${JSON.stringify(value, null, '\t')}\n`);
}

/** @param {string} labDir @param {string} name */
function readLab(labDir, name) {
	const file = path.join(labDir, name);
	if (!existsSync(file)) fail(`Missing ${path.relative(repoRoot, file)}.`);
	return readFileSync(file);
}

/** @param {string} message */
function fail(message) {
	console.error(message);
	process.exit(1);
}

main();
