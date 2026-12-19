/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2023 Vendicated and contributors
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

export const enum IpcEvents {
    INIT_FILE_WATCHERS = "YagmurDiscordInitFileWatchers",

    OPEN_QUICKCSS = "YagmurDiscordOpenQuickCss",
    GET_QUICK_CSS = "YagmurDiscordGetQuickCss",
    SET_QUICK_CSS = "YagmurDiscordSetQuickCss",
    QUICK_CSS_UPDATE = "YagmurDiscordQuickCssUpdate",

    GET_SETTINGS = "YagmurDiscordGetSettings",
    SET_SETTINGS = "YagmurDiscordSetSettings",

    GET_THEMES_LIST = "YagmurDiscordGetThemesList",
    GET_THEME_DATA = "YagmurDiscordGetThemeData",
    GET_THEME_SYSTEM_VALUES = "YagmurDiscordGetThemeSystemValues",
    THEME_UPDATE = "YagmurDiscordThemeUpdate",

    OPEN_EXTERNAL = "YagmurDiscordOpenExternal",
    OPEN_THEMES_FOLDER = "YagmurDiscordOpenThemesFolder",
    OPEN_SETTINGS_FOLDER = "YagmurDiscordOpenSettingsFolder",

    GET_UPDATES = "YagmurDiscordGetUpdates",
    GET_REPO = "YagmurDiscordGetRepo",
    UPDATE = "YagmurDiscordUpdate",
    BUILD = "YagmurDiscordBuild",

    OPEN_MONACO_EDITOR = "YagmurDiscordOpenMonacoEditor",
    GET_MONACO_THEME = "YagmurDiscordGetMonacoTheme",

    GET_PLUGIN_IPC_METHOD_MAP = "YagmurDiscordGetPluginIpcMethodMap",

    CSP_IS_DOMAIN_ALLOWED = "YagmurDiscordCspIsDomainAllowed",
    CSP_REMOVE_OVERRIDE = "YagmurDiscordCspRemoveOverride",
    CSP_REQUEST_ADD_OVERRIDE = "YagmurDiscordCspRequestAddOverride",

    GET_RENDERER_CSS = "YagmurDiscordGetRendererCss",
    RENDERER_CSS_UPDATE = "YagmurDiscordRendererCssUpdate",
    PRELOAD_GET_RENDERER_JS = "YagmurDiscordPreloadGetRendererJs",

    SUPPORTS_WINDOWS_MATERIAL = "YagmurDiscordSupportsWindowsMaterial",
}
