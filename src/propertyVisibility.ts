import { MarkdownView, Menu, TFile, WorkspaceLeaf } from 'obsidian';
import { MSPRJ_ARCHETYPE } from './constants';
import type MuseProjectsPlugin from './main';
import { placeMenuSections, PROPERTY_MENU_SECTION } from './menuSections';
import { isUnderTemplatesPath } from './projectIndex';
import {
	HIDE_MECHANICAL_CLASS,
	mechanicalPropertiesHidden,
	mechanicalPropertyCss,
	pluginArtifactNote,
	type PropertyVisibilityOverride,
} from './propertyVisibilityPlan';

const STYLE_ID = 'msprj-mechanical-properties';

/** One entry per open markdown view. Dropped when that view leaves the file. */
const overrides = new Map<WorkspaceLeaf, PropertyVisibilityOverride>();

/** The editor menu and the tab menu can both see the same click. Add the item once. */
const menusWithItem = new WeakSet<Menu>();

/** Install the style and keep open markdown views in step with the setting. */
export function startMechanicalPropertyVisibility(plugin: MuseProjectsPlugin): void {
	document.getElementById(STYLE_ID)?.remove();
	const style = document.createElement('style');
	style.id = STYLE_ID;
	style.textContent = mechanicalPropertyCss();
	document.head.append(style);
	plugin.register(() => style.remove());

	const apply = () => applyOpenMechanicalProperties(plugin);
	plugin.registerEvent(plugin.app.workspace.on('layout-change', apply));
	plugin.registerEvent(plugin.app.workspace.on('active-leaf-change', apply));
	plugin.registerEvent(plugin.app.workspace.on('file-open', apply));
	plugin.registerEvent(
		plugin.app.workspace.on('editor-menu', (menu, _editor, info) => {
			if (info instanceof MarkdownView) addVisibilityItem(plugin, menu, info.leaf);
		}),
	);
	plugin.registerEvent(
		plugin.app.workspace.on('file-menu', (menu, file, _source, leaf) => {
			if (!leaf || !(file instanceof TFile)) return;
			const view = leaf.view;
			if (!(view instanceof MarkdownView) || view.file?.path !== file.path) return;
			addVisibilityItem(plugin, menu, leaf);
		}),
	);
	plugin.register(() => {
		plugin.app.workspace.iterateAllLeaves((leaf) => {
			const view = leaf.view;
			if (view instanceof MarkdownView) view.containerEl.removeClass(HIDE_MECHANICAL_CLASS);
		});
		overrides.clear();
	});
	apply();
}

/** Re-read the setting onto every open markdown view. A matching flip still wins. */
export function applyOpenMechanicalProperties(plugin: MuseProjectsPlugin): void {
	const seen = new Set<WorkspaceLeaf>();
	plugin.app.workspace.iterateAllLeaves((leaf) => {
		seen.add(leaf);
		applyLeaf(plugin, leaf);
	});
	for (const leaf of [...overrides.keys()]) {
		if (!seen.has(leaf)) overrides.delete(leaf);
	}
}

function applyLeaf(plugin: MuseProjectsPlugin, leaf: WorkspaceLeaf): void {
	const view = leaf.view;
	if (!(view instanceof MarkdownView)) {
		overrides.delete(leaf);
		return;
	}
	const file = view.file;
	const stored = overrides.get(leaf);
	if (!(file instanceof TFile)) {
		view.containerEl.removeClass(HIDE_MECHANICAL_CLASS);
		overrides.delete(leaf);
		return;
	}
	if (stored && stored.path !== file.path) overrides.delete(leaf);
	if (!isArtifactFile(plugin, file)) {
		view.containerEl.removeClass(HIDE_MECHANICAL_CLASS);
		overrides.delete(leaf);
		return;
	}
	const hidden = mechanicalPropertiesHidden(
		plugin.settings.hideMechanicalProperties,
		overrideFor(leaf, file.path),
		file.path,
	);
	view.containerEl.toggleClass(HIDE_MECHANICAL_CLASS, hidden);
}

function addVisibilityItem(plugin: MuseProjectsPlugin, menu: Menu, leaf: WorkspaceLeaf): void {
	if (menusWithItem.has(menu)) return;
	const view = leaf.view;
	if (!(view instanceof MarkdownView)) return;
	const file = view.file;
	if (!(file instanceof TFile) || !isArtifactFile(plugin, file)) return;
	menusWithItem.add(menu);
	const hidden = mechanicalPropertiesHidden(
		plugin.settings.hideMechanicalProperties,
		overrideFor(leaf, file.path),
		file.path,
	);
	placeMenuSections(menu);
	menu.addItem((item) =>
		item
			.setSection(PROPERTY_MENU_SECTION)
			.setTitle(hidden ? 'Show mechanical properties' : 'Hide mechanical properties')
			.setIcon(hidden ? 'lucide-eye' : 'lucide-eye-off')
			.onClick(() => {
				overrides.set(leaf, { path: file.path, hidden: !hidden });
				applyLeaf(plugin, leaf);
			}),
	);
}

function overrideFor(leaf: WorkspaceLeaf, path: string): PropertyVisibilityOverride | null {
	const stored = overrides.get(leaf);
	if (!stored || stored.path !== path) return null;
	return stored;
}

function isArtifactFile(plugin: MuseProjectsPlugin, file: TFile): boolean {
	return pluginArtifactNote({
		archetype: plugin.app.metadataCache.getFileCache(file)?.frontmatter?.[MSPRJ_ARCHETYPE],
		underTemplates: isUnderTemplatesPath(file.path, plugin.settings.projectTemplatesPath),
	});
}
