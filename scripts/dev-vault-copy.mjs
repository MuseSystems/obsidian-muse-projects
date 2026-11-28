import { cpSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pluginFiles = ['main.js', 'manifest.json', 'styles.css'];

/**
 * Vault that should receive the plugin build.
 * `MUSE_DEV_VAULT` wins when it names an existing directory.
 * Otherwise `.dev-vault` when that directory contains the marker file.
 * @returns {string | null}
 */
export function devVaultRoot() {
	const fromEnv = process.env.MUSE_DEV_VAULT;
	if (typeof fromEnv === 'string' && fromEnv.trim()) {
		const vault = path.resolve(fromEnv.trim());
		if (!existsSync(vault)) {
			console.warn(`MUSE_DEV_VAULT=${vault} does not exist; plugin files were not copied.`);
			return null;
		}
		return vault;
	}
	const standard = path.join(repoRoot, '.dev-vault');
	if (existsSync(path.join(standard, '.muse-dev-vault'))) return standard;
	return null;
}

/**
 * Copy the repo build into `<vault>/.obsidian/plugins/muse-projects`.
 * The repo `main.js` stays the esbuild outfile.
 * @param {string} vault
 */
export function copyPluginBuild(vault) {
	const destDir = path.join(vault, '.obsidian', 'plugins', 'muse-projects');
	if (path.resolve(destDir) === repoRoot) return destDir;
	mkdirSync(destDir, { recursive: true });
	for (const name of pluginFiles) {
		const src = path.join(repoRoot, name);
		if (!existsSync(src)) {
			throw new Error(`Missing ${name}. Run npm run build.`);
		}
		cpSync(src, path.join(destDir, name));
	}
	return destDir;
}

/** Copy into `devVaultRoot()` when one is selected. @returns {string | null} destination directory */
export function copyPluginBuildToDevVault() {
	const vault = devVaultRoot();
	if (!vault) return null;
	const dest = copyPluginBuild(vault);
	console.log(`Copied main.js, manifest.json, and styles.css to ${dest}`);
	return dest;
}
