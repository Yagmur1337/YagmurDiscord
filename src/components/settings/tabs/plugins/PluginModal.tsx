/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import "./PluginModal.css";

import { generateId } from "@api/Commands";
import { hasAnyVisibleSettings, isSettingHidden } from "@api/PluginManager";
import { Settings, useSettings } from "@api/Settings";
import { BaseText } from "@components/BaseText";
import ErrorBoundary from "@components/ErrorBoundary";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { debounce } from "@shared/debounce";
import { gitRemote } from "@shared/yagmurdiscordUserAgent";
import { classNameFactory } from "@utils/css";
import { yagmurMelekTranslate } from "@utils/yagmurMelekLanguage";
import { proxyLazy } from "@utils/lazy";
import { Margins } from "@utils/margins";
import { classes } from "@utils/misc";
import { OptionType, Plugin, PluginTag } from "@utils/types";
import { RenderModalProps, User } from "@vencord/discord-types";
import { findCssClassesLazy } from "@webpack";
import { Clickable, FluxDispatcher, Modal, openModal, React, Tooltip, useEffect, useMemo, UserStore, UserSummaryItem, UserUtils, useState } from "@webpack/common";
import { Constructor } from "type-fest";

import { PluginMeta } from "~plugins";

import { OptionComponentMap } from "./components";
import { openContributorModal } from "./ContributorModal";
import { FavoriteButton, GithubButton, WebsiteButton } from "./PluginModalButtons";

const cl = classNameFactory("vc-plugin-modal-");

const AvatarStyles = findCssClassesLazy("moreUsers", "avatar", "clickableAvatar");
const UserRecord: Constructor<Partial<User>> = proxyLazy(() => (UserStore?.getCurrentUser?.()?.constructor ?? Object) as any);

interface PluginModalProps extends RenderModalProps {
    plugin: Plugin;
    onRestartNeeded(key: string): void;
}

function makeDummyUser(user: { username: string; id?: string; avatar?: string; }) {
    const dummy = {
        username: user.username,
        id: user.id ?? generateId(),
        avatar: user.avatar,
        /** To stop discord making unwanted requests... */
        bot: true,
        getAvatarURL: () => "https://cdn.discordapp.com/embed/avatars/0.png"
    };

    let newUser: any;
    try {
        const RecordClass = (UserStore?.getCurrentUser?.()?.constructor ?? Object) as any;
        newUser = new RecordClass(dummy);
    } catch {
        newUser = dummy;
    }

    return newUser;
}

function PluginTags({ tags }: { tags: PluginTag[]; }) {
    return (
        <div className={cl("tags")}>
            {tags.map(tag => (
                <div key={tag} className={cl("tag")}>{tag}</div>
            ))}
        </div>
    );
}

export default function PluginModal({ plugin, onRestartNeeded, onClose, transitionState }: PluginModalProps) {
    const settingsRoot = useSettings([`plugins.${plugin.name}.*`]);
    const pluginSettings = settingsRoot?.plugins?.[plugin.name] ?? (Settings.plugins[plugin.name] ??= {} as any);
    const hasSettings = hasAnyVisibleSettings(plugin);

    // avoid layout shift by showing dummy users while loading users
    const fallbackAuthors = useMemo(() => [makeDummyUser({ username: "Loading...", id: "-1465912127305809920" })], []);
    const [authors, setAuthors] = useState<Partial<User>[]>([]);

    useEffect(() => {
        (async () => {
            const authorsList = plugin.authors ?? [];
            for (const user of authorsList.slice(0, 6)) {
                try {
                    const author = user.id
                        ? await UserUtils.getUser(String(user.id))
                            .catch(() => makeDummyUser({ username: user.name }))
                        : makeDummyUser({ username: user.name });

                    setAuthors(a => [...a, author]);
                } catch (e) {
                    continue;
                }
            }
        })();
    }, [plugin.authors]);

    function renderSettings() {
        const { settings } = plugin;
        if (!hasSettings || !settings)
            return <Paragraph>{yagmurMelekTranslate("There are no settings for this plugin.")}</Paragraph>;

        const options = Object.entries(settings.def).map(([key, setting]) => {
            if (setting.type === OptionType.CUSTOM) return null;

            if (isSettingHidden(settings, setting)) return null;

            function onChange(newValue: any) {
                const option = plugin.settings!.def[key];
                if (!option || option.type === OptionType.CUSTOM) return;

                pluginSettings[key] = newValue;

                if (option.restartNeeded) onRestartNeeded(key);
            }

            const Component = OptionComponentMap[setting.type];
            if (!Component) return null;
            const changeHandler = setting.type === OptionType.STRING ? debounce(onChange) : onChange;
            return (
                <ErrorBoundary noop key={key}>
                    <Component
                        id={key}
                        setting={setting}
                        onChange={changeHandler}
                        pluginSettings={pluginSettings}
                        definedSettings={settings}
                        closePluginSettings={onClose}
                    />
                </ErrorBoundary>
            );
        });

        return (
            <div className="vc-plugins-settings">
                {options}
            </div>
        );
    }

    function renderMoreUsers(_label: string, count: number) {
        const authorsList = plugin.authors ?? [];
        const sliceCount = authorsList.length - count;
        const sliceStart = Math.max(0, authorsList.length - sliceCount);
        const sliceEnd = sliceStart + sliceCount;

        return (
            <Tooltip text={authorsList.slice(sliceStart, sliceEnd).map(u => u.name).join(", ")}>
                {({ onMouseEnter, onMouseLeave }) => (
                    <div
                        className={AvatarStyles?.moreUsers}
                        onMouseEnter={onMouseEnter}
                        onMouseLeave={onMouseLeave}
                    >
                        +{sliceCount}
                    </div>
                )}
            </Tooltip>
        );
    }

    const pluginMeta = PluginMeta[plugin.name] ?? {};
    const authorsList = plugin.authors ?? [];

    return (
        <Modal
            transitionState={transitionState}
            onClose={onClose}
            size="lg"
            title={
                <div className={cl("header")}>
                    <BaseText tag="h1" weight="semibold" size="lg">{plugin.name}</BaseText>
                    {!pluginMeta.userPlugin && (
                        <div className="vc-settings-modal-links">
                            <FavoriteButton
                                isFavorite={pluginSettings?.isFavorite ?? false}
                                onClick={() => { if (pluginSettings) pluginSettings.isFavorite = !pluginSettings.isFavorite; }}
                            />
                            <WebsiteButton
                                text="View more info"
                                href={`https://vencord.dev/plugins/${plugin.name}`}
                            />
                            {pluginMeta.folderName && (
                                <GithubButton
                                    text="View source code"
                                    href={`https://github.com/${gitRemote}/tree/main/src/plugins/${pluginMeta.folderName}`}
                                />
                            )}
                        </div>
                    )}
                </div>
            }
            subtitle={
                <div className={cl("info")}>
                    <div>
                        <Paragraph>{plugin.description}</Paragraph>
                        {!!plugin.tags?.length && <PluginTags tags={plugin.tags} />}
                    </div>
                </div>
            }
        >
            <ErrorBoundary message="Ayar penceresi içeriği yüklenirken bir hata oluştu">
                <div className={"vc-settings-modal-content"}>
                <section>
                    <Heading tag="h3" className={classes(Margins.top8, Margins.bottom8)}>{yagmurMelekTranslate("Authors")}</Heading>
                    <div style={{ width: "fit-content" }}>
                        <ErrorBoundary noop>
                            <UserSummaryItem
                                users={authors.length ? authors : fallbackAuthors}
                                guildId={undefined}
                                renderIcon={false}
                                max={6}
                                showDefaultAvatarsForNullUsers
                                renderMoreUsers={renderMoreUsers}
                                renderUser={(user: User) => (
                                    <Clickable
                                        className={AvatarStyles?.clickableAvatar}
                                        onClick={() => openContributorModal(user)}
                                    >
                                        <img
                                            className={AvatarStyles?.avatar}
                                            src={typeof user?.getAvatarURL === "function" ? user.getAvatarURL(void 0, 80, true) : "https://cdn.discordapp.com/embed/avatars/0.png"}
                                            alt={user?.username ?? ""}
                                            title={user?.username ?? ""}
                                            style={{
                                                width: "40px",
                                                height: "40px",
                                                minWidth: "40px",
                                                maxWidth: "40px",
                                                minHeight: "40px",
                                                maxHeight: "40px",
                                                borderRadius: "50%",
                                                objectFit: "cover",
                                                display: "block",
                                                flex: "0 0 40px"
                                            }}
                                        />
                                    </Clickable>
                                )}
                            />
                        </ErrorBoundary>
                    </div>
                </section>

                {!!plugin.settingsAboutComponent && (
                    <div className={Margins.top16}>
                        <section>
                            <ErrorBoundary message="An error occurred while rendering this plugin's custom Info Component">
                                <plugin.settingsAboutComponent />
                            </ErrorBoundary>
                        </section>
                    </div>
                )}

                {(hasSettings || !plugin.settingsAboutComponent) && (
                    <section>
                        <Heading tag="h3" className={classes(Margins.top16, Margins.bottom8)}>{yagmurMelekTranslate("Settings")}</Heading>
                        {renderSettings()}
                    </section>
                )}
                </div>
            </ErrorBoundary>
        </Modal>
    );
}

export function openPluginModal(plugin: Plugin, onRestartNeeded?: (pluginName: string, key: string) => void) {
    try {
        openModal(modalProps => (
            <ErrorBoundary message={`Eklenti ayarları açılırken bir hata oluştu: ${plugin.name}`}>
                <PluginModal
                    {...modalProps}
                    plugin={plugin}
                    onRestartNeeded={(key: string) => onRestartNeeded?.(plugin.name, key)}
                />
            </ErrorBoundary>
        ));
    } catch (e) {
        console.error("openPluginModal error:", e);
    }
}
