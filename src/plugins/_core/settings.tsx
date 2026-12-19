/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { BackupRestoreIcon, CloudIcon, LogIcon, MainSettingsIcon, PaintbrushIcon, PatchHelperIcon, PlaceholderIcon, PluginsIcon, UpdaterIcon, VesktopSettingsIcon } from "@components/Icons";
import { BackupAndRestoreTab, CloudTab, ErrorLogsTab, PatchHelperTab, PluginsTab, ThemesTab, UpdaterTab, YagmurDiscordTab } from "@components/settings/tabs";
import { Devs } from "@utils/constants";
import { isTruthy } from "@utils/guards";
import { yagmurMelekTranslate } from "@utils/yagmurMelekLanguage";
import definePlugin, { IconProps, OptionType } from "@utils/types";
import { waitFor } from "@webpack";
import { React } from "@webpack/common";
import type { ComponentType, PropsWithChildren, ReactNode } from "react";
import gitHash from "~git-hash";

let LayoutTypes = {
    SECTION: 1,
    SIDEBAR_ITEM: 2,
    PANEL: 3,
    CATEGORY: 5,
    CUSTOM: 19,
};
waitFor(["SECTION", "SIDEBAR_ITEM", "PANEL", "CUSTOM"], v => LayoutTypes = v);

const FallbackSectionTypes = {
    HEADER: "HEADER",
    DIVIDER: "DIVIDER",
    CUSTOM: "CUSTOM"
};
type SectionTypes = typeof FallbackSectionTypes;

type SettingsLocation =
    | "top"
    | "aboveNitro"
    | "belowNitro"
    | "aboveActivity"
    | "belowActivity"
    | "bottom";

interface SettingsLayoutNode {
    type: number;
    key?: string;
    legacySearchKey?: string;
    getLegacySearchKey?(): string;
    useLabel?(): string;
    useTitle?(): string;
    buildLayout?(): SettingsLayoutNode[];
    icon?(): ReactNode;
    render?(): ReactNode;
    StronglyDiscouragedCustomComponent?(): ReactNode;
}

interface EntryOptions {
    key: string,
    title: string,
    panelTitle?: string,
    Component: ComponentType<{}>,
    Icon: ComponentType<IconProps>;
}
interface SettingsLayoutBuilder {
    key?: string;
    buildLayout(): SettingsLayoutNode[];
}

const settings = definePluginSettings({
    settingsLocation: {
        type: OptionType.SELECT,
        description: yagmurMelekTranslate("Yağmur Discord ayarları bölümünün konumu"),
        options: [
            { label: yagmurMelekTranslate("At the very top"), value: "top" },
            { label: yagmurMelekTranslate("Above the Nitro section"), value: "aboveNitro", default: true },
            { label: yagmurMelekTranslate("Below the Nitro section"), value: "belowNitro" },
            { label: yagmurMelekTranslate("Above Activity Settings"), value: "aboveActivity" },
            { label: yagmurMelekTranslate("Below Activity Settings"), value: "belowActivity" },
            { label: yagmurMelekTranslate("At the very bottom"), value: "bottom" },
        ] as { label: string; value: SettingsLocation; default?: boolean; }[]
    },
    includeYagmurDiscordInfoWhenCopying: {
        type: OptionType.BOOLEAN,
        description: yagmurMelekTranslate("Ayarlar sayfasının sol altındaki sürüm bilgisine tıklandığında Yağmur Discord bilgilerini de kopyala"),
        default: true
    }
});

export default definePlugin({
    name: "Settings",
    description: yagmurMelekTranslate("Adds Settings UI and debug info"),
    authors: [Devs.Ven, Devs.Megu],
    required: true,

    settings,

    patches: [
        {
            find: "#{intl::COPY_VERSION}",
            replacement: [
                {
                    match: /"(?:footnote|text-xxs)\/normal".{0,300}?(?=null!=(\i)&&(.{0,20}\i\.\i.{0,200}?,children:).{0,15}?("span"),{className:(\i\.\i),children:\["Build Override: ",\1\.id,\i\]\}\)\}\))/,
                    replace: (m, _buildOverride, makeRow, component, className) => {
                        return `${m},$self.makeInfoElements(${component},${className}).map(e=>${makeRow}e})),`;
                    }
                },
                {
                    match: /copyValue:\i\.join\(" "\)/g,
                    replace: "$& + $self.getInfoString()"
                }
            ]
        },
        {
            find: ".buildLayout().map",
            replacement: {
                match: /(\i)\.buildLayout\(\)(?=\.map)/,
                replace: "$self.buildLayout($1)"
            }
        }
    ],

    buildEntry(options: EntryOptions): SettingsLayoutNode {
        const { key, title, panelTitle = title, Component, Icon } = options;

        const panel: SettingsLayoutNode = {
            key: key + "_panel",
            type: LayoutTypes.PANEL,
            useTitle: () => panelTitle,
            buildLayout: () => [{
                type: LayoutTypes.CATEGORY,
                key: key + "_category",
                buildLayout: () => [{
                    type: LayoutTypes.CUSTOM,
                    key: key + "_custom",
                    Component: Component,
                    useSearchTerms: () => [title]
                }]
            }]
        };

        return ({
            key,
            type: LayoutTypes.SIDEBAR_ITEM,
            useTitle: () => title,
            icon: () => <Icon width={20} height={20} />,
            buildLayout: () => [panel]
        });
    },

    buildLayout(originalLayoutBuilder: SettingsLayoutBuilder) {
        const layout = originalLayoutBuilder.buildLayout();
        if (originalLayoutBuilder.key !== "$Root") return layout;
        if (!Array.isArray(layout)) return layout;

        if (layout.some(s => s?.key === "yagmurdiscord_section")) return layout;

        const { buildEntry } = this;

        const yagmurdiscordEntries: SettingsLayoutNode[] = [
            buildEntry({
                key: "yagmurdiscord_main",
                title: "YagmurMelekDc",
                panelTitle: "YagmurMelekDc",
                Component: YagmurDiscordTab,
                Icon: MainSettingsIcon
            }),
            buildEntry({
                key: "yagmurdiscord_plugins",
                title: yagmurMelekTranslate("Plugins"),
                Component: PluginsTab,
                Icon: PluginsIcon
            }),
            buildEntry({
                key: "yagmurdiscord_themes",
                title: yagmurMelekTranslate("Themes"),
                Component: ThemesTab,
                Icon: PaintbrushIcon
            }),
            !IS_UPDATER_DISABLED && UpdaterTab && buildEntry({
                key: "yagmurdiscord_updater",
                title: yagmurMelekTranslate("Updater"),
                panelTitle: "YagmurMelekDc Güncelleyici",
                Component: UpdaterTab,
                Icon: UpdaterIcon
            }),
            buildEntry({
                key: "yagmurdiscord_cloud",
                title: yagmurMelekTranslate("Cloud"),
                panelTitle: "YagmurMelekDc Cloud",
                Component: CloudTab,
                Icon: CloudIcon
            }),
            buildEntry({
                key: "yagmurdiscord_backup_restore",
                title: yagmurMelekTranslate("Backup & Restore"),
                Component: BackupAndRestoreTab,
                Icon: BackupRestoreIcon
            }),
            buildEntry({
                key: "yagmurmelek_error_logs",
                title: "Hata Günlükleri (Error Logs)",
                panelTitle: "Yağmur Discord · Hata & Çökme Günlükleri",
                Component: ErrorLogsTab,
                Icon: LogIcon
            }),
            !IS_STANDALONE && PatchHelperTab && buildEntry({
                key: "yagmurdiscord_patch_helper",
                title: yagmurMelekTranslate("Patch Helper"),
                Component: PatchHelperTab,
                Icon: PatchHelperIcon
            }),
            ...this.customEntries.map(buildEntry),
            // TODO: Remove deprecated customSections in a future update
            ...this.customSections.map((func, i) => {
                const { section, element, label } = func(FallbackSectionTypes);
                if (Object.values(FallbackSectionTypes).includes(section)) return null;

                return buildEntry({
                    key: `yagmurdiscord_deprecated_custom_${section}`,
                    title: label,
                    Component: element,
                    Icon: section === "Vesktop" ? VesktopSettingsIcon : PlaceholderIcon
                });
            })
        ].filter(isTruthy);

        const yagmurdiscordSection: SettingsLayoutNode = {
            key: "yagmurdiscord_section",
            type: LayoutTypes.SECTION,
            useTitle: () => "YagmurMelekDc",
            buildLayout: () => yagmurdiscordEntries
        };

        const { settingsLocation } = settings.store;

        const places: Record<SettingsLocation, string> = {
            top: "user_section",
            aboveNitro: "billing_section",
            belowNitro: "billing_section",
            aboveActivity: "games_and_apps_section",
            belowActivity: "games_and_apps_section",
            bottom: "utility_section"
        };

        const key = places[settingsLocation] ?? places.top;
        let idx = layout.findIndex(s => typeof s?.key === "string" && s.key === key);

        if (idx === -1) {
            idx = 2;
        } else if (settingsLocation.startsWith("below")) {
            idx += 1;
        }

        layout.splice(idx, 0, yagmurdiscordSection);

        return layout;
    },

    /** @deprecated Use customEntries */
    customSections: [] as ((SectionTypes: SectionTypes) => any)[],
    customEntries: [] as EntryOptions[],

    get electronVersion() {
        return YagmurDiscordNative.native.getVersions().electron || window.legcord?.electron || null;
    },

    get chromiumVersion() {
        try {
            return YagmurDiscordNative.native.getVersions().chrome
                // @ts-expect-error Typescript will add userAgentData IMMEDIATELY
                || navigator.userAgentData?.brands?.find(b => b.brand === "Chromium" || b.brand === "Google Chrome")?.version
                || null;
        } catch { // inb4 some stupid browser throws unsupported error for navigator.userAgentData, it's only in chromium
            return null;
        }
    },

    get additionalInfo() {
        if (IS_DEV) return " (Dev)";
        if (IS_WEB) return " (Web)";
        if (IS_VESKTOP) return ` (Vesktop v${VesktopNative.app.getVersion()})`;
        if (IS_STANDALONE) return " (Standalone)";
        return "";
    },

    getInfoRows() {
        const { electronVersion, chromiumVersion, additionalInfo } = this;

        const rows = [`YagmurDiscord ${gitHash}${additionalInfo}`];

        if (electronVersion) rows.push(`Electron ${electronVersion}`);
        if (chromiumVersion) rows.push(`Chromium ${chromiumVersion}`);

        return rows;
    },

    getInfoString() {
        if (!settings.store.includeYagmurDiscordInfoWhenCopying) return "";
        return "\n" + this.getInfoRows().join("\n");
    },

    makeInfoElements(Component: ComponentType<PropsWithChildren<{ className?: string; }>>, className: string) {
        return this.getInfoRows().map((text, i) =>
            <Component key={i} className={className}>{text}</Component>
        );
    }
});

