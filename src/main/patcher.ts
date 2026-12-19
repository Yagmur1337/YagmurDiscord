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

import { onceDefined } from "@shared/onceDefined";
import electron, { app, BrowserWindowConstructorOptions, Menu } from "electron";
import { dirname, join } from "path";

import { RendererSettings } from "./settings";
import { IS_VANILLA } from "./utils/constants";

const ALL_SCREENS_IPC = "DISCORD_DESKTOP_CAPTURER_GET_SOURCES";
const ALL_SCREENS_SOURCE_ID = "screen:all-screens";

function createPanoramicThumbnail(sources: any[]): string | undefined {
    try {
        const images = sources
            .filter(source => typeof source.url === "string" && source.url.startsWith("data:image/"))
            .map(source => electron.nativeImage.createFromDataURL(source.url))
            .filter(image => !image.isEmpty());

        if (images.length < 2) return undefined;

        const height = 120;
        const resized = images.map(image => {
            const size = image.getSize();
            const width = Math.max(1, Math.round(height * size.width / Math.max(1, size.height)));
            return image.resize({ width, height, quality: "good" });
        });
        const widths = resized.map(image => image.getSize().width);
        let width = widths.reduce((total, value) => total + value, 0);
        let scale = 1;
        if (width > 1000) {
            scale = 1000 / width;
            width = 1000;
        }

        const output = Buffer.alloc(width * height * 4);
        let offsetX = 0;
        resized.forEach((image, index) => {
            const size = image.getSize();
            const bitmap = image.toBitmap();
            const targetWidth = Math.max(1, Math.round(size.width * scale));
            const targetHeight = Math.max(1, Math.round(size.height * scale));
            const target = scale === 1 ? bitmap : image.resize({ width: targetWidth, height: targetHeight, quality: "good" }).toBitmap();
            const sourceStride = (scale === 1 ? size.width : targetWidth) * 4;
            const left = Math.min(width, offsetX);
            const copyWidth = Math.min(sourceStride, (width - left) * 4);
            const top = Math.floor((height - targetHeight) / 2);

            for (let y = 0; y < targetHeight; y++) {
                const destStart = ((top + y) * width + left) * 4;
                target.copy(output, destStart, y * sourceStride, y * sourceStride + copyWidth);
            }

            offsetX += targetWidth;
            if (index < resized.length - 1 && offsetX < width) {
                for (let y = 0; y < height; y++) {
                    const seam = (y * width + offsetX) * 4;
                    output[seam] = 88;
                    output[seam + 1] = 101;
                    output[seam + 2] = 242;
                    output[seam + 3] = 255;
                }
                offsetX++;
            }
        });

        return electron.nativeImage.createFromBitmap(output, { width, height, scaleFactor: 1 }).toDataURL();
    } catch (error) {
        console.warn("[YagmurMelekAllScreens] Panoramik küçük resim oluşturulamadı:", error);
        return undefined;
    }
}

function addAllScreensSource(sources: any[], options: any) {
    const plugin = RendererSettings.store.plugins?.YagmurMelekAllScreens;
    if (!plugin?.enabled || !plugin.autoHook || !Array.isArray(sources)) return sources;
    if (Array.isArray(options?.types) && !options.types.some((type: string) => type.toLowerCase() === "screen")) return sources;
    if (sources.some(source => source?.id === ALL_SCREENS_SOURCE_ID)) return sources;

    const screens = sources.filter(source => source?.id?.startsWith("screen:") && source.id !== ALL_SCREENS_SOURCE_ID);
    if (screens.length < 2) return sources;

    const thumbnail = createPanoramicThumbnail(screens);
    console.info(`[YagmurMelekAllScreens] Ekran seçicisine tek panoramik kaynak eklendi (${screens.length} ekran).`);
    return [...sources, {
        id: ALL_SCREENS_SOURCE_ID,
        name: "Tüm Ekranları Paylaş",
        url: thumbnail || screens[0].url,
        icon: screens[0].icon
    }];
}

function hookDesktopCaptureSources() {
    const ipcMain = electron.ipcMain;
    const originalHandle = ipcMain.handle.bind(ipcMain);

    Object.defineProperty(ipcMain, "handle", {
        configurable: true,
        writable: true,
        value(channel: string, listener: (...args: any[]) => any) {
            if (channel === ALL_SCREENS_IPC) {
                const wrapped = async (event: unknown, options: unknown) => {
                    const sources = await listener(event, options);
                    return addAllScreensSource(sources, options);
                };
                return originalHandle(channel, wrapped);
            }
            return originalHandle(channel, listener);
        }
    });
    console.info("[YagmurMelekAllScreens] Discord ekran kaynağı IPC köprüsü hazır.");
}

console.log("[YagmurDiscord] Starting up...");

// Our injector file at app/index.js
const injectorPath = require.main!.filename;

// Original Discord app.asar name
const asarName = require.main!.path.endsWith("app.asar") ? "_app.asar" : "app.asar";

// Original Discord app.asar
const asarPath = join(dirname(injectorPath), "..", asarName);

const discordPkg = require(join(asarPath, "package.json"));
require.main!.filename = join(asarPath, discordPkg.main);

// @ts-expect-error Untyped method? Dies from cringe
app.setAppPath(asarPath);

if (!IS_VANILLA) {
    const settings = RendererSettings.store;

    if (process.platform === "win32") {
        try {
            hookDesktopCaptureSources();
        } catch (error) {
            console.error("[YagmurMelekAllScreens] Ekran seçicisi kancası kurulamadı:", error);
        }
    }

    // Repatch after host updates on Windows and Linux
    if (process.platform === "win32" || process.platform === "linux") {
        require("./persistAfterDiscordUpdates");
    }

    if (process.platform === "win32" && settings.winCtrlQ) {
        const originalBuild = Menu.buildFromTemplate;
        Menu.buildFromTemplate = function (template) {
            if (template[0]?.label === "&File") {
                const { submenu } = template[0];
                if (Array.isArray(submenu)) {
                    submenu.push({
                        label: "Quit (Hidden)",
                        visible: false,
                        acceleratorWorksWhenHidden: true,
                        accelerator: "Control+Q",
                        click: () => app.quit()
                    });
                }
            }
            return originalBuild.call(this, template);
        };
    }

    class BrowserWindow extends electron.BrowserWindow {
        constructor(options: BrowserWindowConstructorOptions) {
            if (!options?.webPreferences?.preload || !options.title) {
                super(options);
                return;
            }

            const { frameless, winNativeTitleBar, disableMinSize, transparent, macosVibrancyStyle, windowsMaterial } = settings;

            const original = options.webPreferences.preload;
            options.webPreferences.preload = join(__dirname, "preload.js");
            options.webPreferences.sandbox = false;

            if (frameless) {
                options.frame = false;
            } else if (process.platform === "win32" && winNativeTitleBar) {
                delete options.frame;
            }

            if (disableMinSize) {
                options.minWidth = 0;
                options.minHeight = 0;
            }

            if (transparent) {
                options.transparent = true;
                options.backgroundColor = "#00000000";
            }
            if (process.platform === "darwin" && macosVibrancyStyle) {
                options.vibrancy = macosVibrancyStyle;
                options.backgroundColor = "#00000000";
            }
            if (process.platform === "win32" && windowsMaterial && windowsMaterial !== "none") {
                options.backgroundMaterial = windowsMaterial;
                options.backgroundColor = "#00000000";
            }

            process.env.DISCORD_PRELOAD = original;

            super(options);

            if (disableMinSize) {
                // Disable the Electron call entirely so that Discord can't dynamically change the size
                this.setMinimumSize = (_width: number, _height: number) => { };
            }
        }
    }
    Object.assign(BrowserWindow, electron.BrowserWindow);
    // esbuild may rename our BrowserWindow, which leads to it being excluded
    // from getFocusedWindow(), so this is necessary
    // https://github.com/discord/electron/blob/13-x-y/lib/browser/api/browser-window.ts#L60-L62
    Object.defineProperty(BrowserWindow, "name", { value: "BrowserWindow", configurable: true });

    // Replace electrons exports with our custom BrowserWindow
    const electronPath = require.resolve("electron");
    delete require.cache[electronPath]!.exports;
    require.cache[electronPath]!.exports = {
        ...electron,
        BrowserWindow
    };

    // Patch appSettings to force enable devtools
    onceDefined(global, "appSettings", s => {
        s.set("DANGEROUS_ENABLE_DEVTOOLS_ONLY_ENABLE_IF_YOU_KNOW_WHAT_YOURE_DOING", true);
    });

    process.env.DATA_DIR = join(app.getPath("userData"), "..", "YagmurDiscord");
} else {
    console.log("[YagmurDiscord] Running in vanilla mode. Not loading YagmurDiscord");
}

console.log("[YagmurDiscord] Loading original Discord app.asar");
require(require.main!.filename);
