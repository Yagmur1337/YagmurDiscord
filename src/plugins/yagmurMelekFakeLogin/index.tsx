/*
 * Yağmur Discord - YağmurMelekFakeLogin Eklentisi
 * Discord Durumunuzu VR (Discord VR), PC (Discord Client) ve Mobil (Discord Android) olarak gösterir.
 * Herkesin gördüğü gerçek Gateway seviyesi platform değiştirici.
 * (c) 2026 Yagmur1337 & Cahit & Yagmures Holding
 */

import { addProfileBadge, BadgePosition, BadgeUserArgs, ProfileBadge, removeProfileBadge } from "@api/Badges";
import { addMemberListDecorator, removeMemberListDecorator } from "@api/MemberListDecorators";
import { addMessageDecoration, removeMessageDecoration } from "@api/MessageDecorations";
import { definePluginSettings } from "@api/Settings";
import { FormSwitch } from "@components/FormSwitch";
import definePlugin, { OptionType } from "@utils/types";
import { findByProps, findStore, findStoreLazy } from "@webpack";
import { AuthenticationStore, Button, FluxDispatcher, PresenceStore, React, showToast, Toasts, Tooltip, UserStore, useState } from "@webpack/common";

export interface PlatformConfig {
    id: string;
    label: string;
    description: string;
    browser: string;
    os: string;
    device?: string;
}

export const PLATFORMS: Record<string, PlatformConfig> = {
    vr: {
        id: "vr",
        label: "VR (Discord VR)",
        description: "Discord Sanal Gerçeklik Başlığı (SteamVR / Meta Quest)",
        browser: "Discord VR",
        os: "Windows",
        device: "Oculus Quest"
    },
    pc: {
        id: "pc",
        label: "PC (Masaüstü / Desktop)",
        description: "Standart Discord Masaüstü Uygulaması (Windows)",
        browser: "Discord Client",
        os: "Windows",
        device: "Windows PC"
    },
    mobile: {
        id: "mobile",
        label: "Mobile (Discord Android / iOS)",
        description: "Yeşil telefon simgesi gösteren Discord Mobil Oturumu",
        browser: "Discord Android",
        os: "Android",
        device: "Samsung Galaxy"
    },
    web: {
        id: "web",
        label: "Web (Discord Web)",
        description: "Discord Tarayıcı Sürümü (Chrome / Edge)",
        browser: "Discord Web",
        os: "Windows",
        device: "Web Browser"
    },
    multi: {
        id: "multi",
        label: "Tüm Platformlar (VR + PC + Mobil)",
        description: "VR Başlığı, Masaüstü ve Mobil hibrit oturum",
        browser: "Discord VR",
        os: "Android",
        device: "Discord VR Multi-Platform"
    }
};

export const settings = definePluginSettings({
    enableVR: {
        type: OptionType.BOOLEAN,
        description: "VR (Discord VR) Durumu",
        default: true,
        restartNeeded: false
    },
    enablePC: {
        type: OptionType.BOOLEAN,
        description: "PC (Masaüstü) Durumu",
        default: false,
        restartNeeded: false
    },
    enableMobile: {
        type: OptionType.BOOLEAN,
        description: "Mobil (Android - Yeşil Telefon Simgesi) Durumu",
        default: false,
        restartNeeded: false
    },
    enableWeb: {
        type: OptionType.BOOLEAN,
        description: "Web Tarayıcısı Durumu",
        default: false,
        restartNeeded: false
    },
    multiSession: {
        type: OptionType.BOOLEAN,
        description: "Hepsini Aç / Aynı Anda Hepsinde Aktif Ol (Çoklu Platform)",
        default: false,
        restartNeeded: false
    },
    primaryPlatform: {
        type: OptionType.STRING,
        description: "Tekli modda geçerli platform",
        default: "vr",
        restartNeeded: false
    }
});

export function getEffectivePlatform(): string {
    if (settings.store.multiSession) return "multi";
    if (settings.store.enableVR) return "vr";
    if (settings.store.enableMobile) return "mobile";
    if (settings.store.enablePC) return "pc";
    if (settings.store.enableWeb) return "web";
    return settings.store.primaryPlatform || "vr";
}

export function getEffectiveStatusMap(): Record<string, string> {
    if (settings.store.multiSession) {
        return { vr: "online", mobile: "online", desktop: "online" };
    }
    if (settings.store.enableVR) return { vr: "online" };
    if (settings.store.enableMobile) return { mobile: "online" };
    if (settings.store.enablePC) return { desktop: "online" };
    if (settings.store.enableWeb) return { web: "online" };
    return { vr: "online" };
}

export function getSpoofedProperties(): Record<string, string> {
    try {
        const platformKey = getEffectivePlatform();
        const def = PLATFORMS[platformKey] || PLATFORMS.vr;
        return {
            browser: def.browser,
            os: def.os,
            device: def.device || def.browser
        };
    } catch {
        return {
            browser: "Discord VR",
            os: "Windows",
            device: "Oculus Quest"
        };
    }
}

// Global safe accessor for Webpack patch
if (typeof window !== "undefined") {
    (window as any).__ymGetSpoofedProperties = () => {
        try {
            return getSpoofedProperties();
        } catch {
            return {};
        }
    };
}

let capturedSocket: any = null;

export function getGatewaySocket(): any {
    if (capturedSocket?.webSocket || capturedSocket?.send) return capturedSocket;

    try {
        const g = findByProps("getSocket") as any;
        if (g?.getSocket) {
            const s = g.getSocket();
            if (s) {
                capturedSocket = s;
                return s;
            }
        }
    } catch { }

    try {
        const store = findStoreLazy("GatewayConnectionStore") as any;
        if (store?.getSocket) {
            const s = store.getSocket();
            if (s) {
                capturedSocket = s;
                return s;
            }
        }
    } catch { }

    try {
        const store = findStore("GatewayConnectionStore") as any;
        if (store?.getSocket) {
            const s = store.getSocket();
            if (s) {
                capturedSocket = s;
                return s;
            }
        }
    } catch { }

    try {
        const win = window as any;
        const mods = win.webpackChunkdiscord_app?.push?.([[Symbol()], {}, (r: any) => r.c]);
        win.webpackChunkdiscord_app?.pop?.();
        if (mods) {
            for (const mod of Object.values(mods) as any[]) {
                if (typeof mod?.exports?.getSocket === "function") {
                    const s = mod.exports.getSocket();
                    if (s) {
                        capturedSocket = s;
                        return s;
                    }
                }
                if (typeof mod?.exports?.default?.getSocket === "function") {
                    const s = mod.exports.default.getSocket();
                    if (s) {
                        capturedSocket = s;
                        return s;
                    }
                }
            }
        }
    } catch { }

    return capturedSocket;
}

export function reconnectGateway(): boolean {
    let ok = false;
    try {
        const socket = getGatewaySocket();
        if (socket) {
            socket.sessionId = null;
            socket.seq = 0;
            const ws = socket.webSocket;
            if (ws && ws.readyState < WebSocket.CLOSING) {
                ws.close(1000);
                ok = true;
            } else if (typeof socket.close === "function") {
                socket.close();
                if (typeof socket.connect === "function") socket.connect();
                ok = true;
            }
        }
    } catch { }

    return ok;
}

// Secondary Gateway connection for multiSession ("Hepsini Aç")
let secondaryWs: WebSocket | null = null;
let heartbeatTimer: any = null;

function stopSecondaryGateway() {
    if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
    }
    if (secondaryWs) {
        try {
            secondaryWs.close(1000);
        } catch { }
        secondaryWs = null;
    }
}

function startSecondaryGateway() {
    stopSecondaryGateway();
    try {
        const token = (AuthenticationStore as any)?.getToken?.();
        if (!token) return;

        const ws = new WebSocket("wss://gateway.discord.gg/?v=9&encoding=json");
        secondaryWs = ws;

        ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                if (msg.op === 10) { // HELLO
                    const interval = msg.d.heartbeat_interval;
                    heartbeatTimer = setInterval(() => {
                        if (ws.readyState === WebSocket.OPEN) {
                            ws.send(JSON.stringify({ op: 1, d: null }));
                        }
                    }, interval);

                    // Send IDENTIFY as Mobile
                    if (ws.readyState === WebSocket.OPEN) {
                        ws.send(JSON.stringify({
                            op: 2,
                            d: {
                                token,
                                capabilities: 16381,
                                properties: {
                                    os: "Android",
                                    browser: "Discord Android",
                                    device: "Samsung Galaxy S24"
                                },
                                presence: {
                                    status: "online",
                                    since: 0,
                                    activities: [],
                                    afk: false
                                }
                            }
                        }));
                    }
                }
            } catch { }
        };

        ws.onerror = () => {
            stopSecondaryGateway();
        };

        ws.onclose = () => {
            stopSecondaryGateway();
        };
    } catch { }
}

function syncPlatformState(shouldReconnect = false) {
    (window as any).__yagmurMelekFakeLoginStatus = () => getEffectiveStatusMap();

    if (settings.store.multiSession) {
        startSecondaryGateway();
    } else {
        stopSecondaryGateway();
    }

    try {
        const currentUser = UserStore?.getCurrentUser?.();
        if (currentUser) {
            FluxDispatcher.dispatch({
                type: "PRESENCE_UPDATE",
                user: currentUser,
                status: "online",
                client_status: getEffectiveStatusMap()
            });
        }
    } catch { }

    if (shouldReconnect) {
        reconnectGateway();
    }
}

// Icons for client visibility
function VRHeadsetIcon({ color = "var(--status-positive, #23a55a)", size = 18 }: { color?: string; size?: number; }) {
    return (
        <Tooltip text="VR Başlığı (Discord VR) - Çevrimiçi">
            {(tooltipProps: any) => (
                <svg
                    {...tooltipProps}
                    height={size}
                    width={size}
                    viewBox="0 4 24 16"
                    fill={color}
                    style={{ verticalAlign: "middle", display: "inline-block" }}
                >
                    <path d="M8.46 8.64a1 1 0 0 1 1 1c0 .44-.3.8-.72.92l-.11.07c-.08.06-.2.19-.2.41a.99.99 0 0 1-.98.86h-.06a1 1 0 0 1-.94-1.05l.02-.32c.05-1.06.92-1.9 1.99-1.9ZM15.55 5a5.5 5.5 0 0 1 5.15 3.67h.3a2 2 0 0 1 2 2v3.18a2 2 0 0 1-2 1.99h-.2A4.54 4.54 0 0 1 16.55 19a4.45 4.45 0 0 1-3.6-1.83 1.2 1.2 0 0 0-1.9 0 4.44 4.44 0 0 1-3.9 1.82 4.54 4.54 0 0 1-3.94-3.15H3a2 2 0 0 1-2-2v-3.18c0-1.1.9-1.99 2-1.99h.3A5.5 5.5 0 0 1 8.46 5h7.09Zm-7.1 2C6.6 7 5.06 8.5 4.97 10.41l-.02.66v3.18c0 1.43 1.05 2.66 2.34 2.74.85.06 1.63-.32 2.14-1.01a3.2 3.2 0 0 1 2.57-1.3c1 0 1.97.48 2.57 1.3.5.69 1.3 1.08 2.14 1.01 1.3-.08 2.34-1.31 2.34-2.74l-.02-3.84a3.54 3.54 0 0 0-3.49-3.43H8.45Z" />
                </svg>
            )}
        </Tooltip>
    );
}

function MobilePhoneIcon({ color = "var(--status-positive, #23a55a)", size = 16 }: { color?: string; size?: number; }) {
    return (
        <Tooltip text="Mobil (Discord Android) - Çevrimiçi">
            {(tooltipProps: any) => (
                <svg
                    {...tooltipProps}
                    height={size}
                    width={size}
                    viewBox="0 0 1000 1500"
                    fill={color}
                    style={{ verticalAlign: "middle", display: "inline-block" }}
                >
                    <path d="M 187 0 L 813 0 C 916.277 0 1000 83.723 1000 187 L 1000 1313 C 1000 1416.277 916.277 1500 813 1500 L 187 1500 C 83.723 1500 0 1416.277 0 1313 L 0 187 C 0 83.723 83.723 0 187 0 Z M 125 1000 L 875 1000 L 875 250 L 125 250 Z M 500 1125 C 430.964 1125 375 1180.964 375 1250 C 375 1319.036 430.964 1375 500 1375 C 569.036 1375 625 1319.036 625 1250 C 625 1180.964 569.036 1125 500 1125 Z" />
                </svg>
            )}
        </Tooltip>
    );
}

function DesktopPcIcon({ color = "var(--status-positive, #23a55a)", size = 16 }: { color?: string; size?: number; }) {
    return (
        <Tooltip text="Masaüstü (Discord Client) - Çevrimiçi">
            {(tooltipProps: any) => (
                <svg
                    {...tooltipProps}
                    height={size}
                    width={size}
                    viewBox="0 0 24 24"
                    fill={color}
                    style={{ verticalAlign: "middle", display: "inline-block" }}
                >
                    <path d="M4 2.5c-1.103 0-2 .897-2 2v11c0 1.104.897 2 2 2h7v2H7v2h10v-2h-4v-2h7c1.103 0 2-.896 2-2v-11c0-1.103-.897-2-2-2H4Zm16 2v9H4v-9h16Z" />
                </svg>
            )}
        </Tooltip>
    );
}

function PlatformIcon({ platform, size = 16 }: { platform: string; size?: number; }) {
    if (platform === "vr") return <VRHeadsetIcon size={size} />;
    if (platform === "mobile") return <MobilePhoneIcon size={size} />;
    if (platform === "desktop" || platform === "pc") return <DesktopPcIcon size={size} />;
    return <VRHeadsetIcon size={size} />;
}

const vrBadge: ProfileBadge = {
    id: "ym_fake_login_badge",
    position: BadgePosition.START,
    getBadges({ userId }: BadgeUserArgs) {
        try {
            const currentUserId = AuthenticationStore?.getId?.();
            if (!currentUserId || userId !== currentUserId) return [];
            const statusMap = getEffectiveStatusMap();
            return Object.entries(statusMap).map(([p]) => ({
                key: `ym-fake-login-${p}`,
                id: `ym-fake-login-${p}`,
                component: () => (
                    <span key={p} className="vc-platform-indicator" style={{ display: "inline-flex", alignItems: "center" }}>
                        <PlatformIcon platform={p} size={18} />
                    </span>
                )
            }));
        } catch {
            return [];
        }
    }
};

function SettingsComponent() {
    const [, forceUpdate] = useState({});
    const [vr, setVR] = useState(settings.store.enableVR);
    const [pc, setPC] = useState(settings.store.enablePC);
    const [mobile, setMobile] = useState(settings.store.enableMobile);
    const [multi, setMulti] = useState(settings.store.multiSession);

    const toggleVR = (val: boolean) => {
        setVR(val);
        settings.store.enableVR = val;
        if (!multi && val) {
            setPC(false);
            setMobile(false);
            settings.store.enablePC = false;
            settings.store.enableMobile = false;
        }
        syncPlatformState(true);
        forceUpdate({});
    };

    const togglePC = (val: boolean) => {
        setPC(val);
        settings.store.enablePC = val;
        if (!multi && val) {
            setVR(false);
            setMobile(false);
            settings.store.enableVR = false;
            settings.store.enableMobile = false;
        }
        syncPlatformState(true);
        forceUpdate({});
    };

    const toggleMobile = (val: boolean) => {
        setMobile(val);
        settings.store.enableMobile = val;
        if (!multi && val) {
            setVR(false);
            setPC(false);
            settings.store.enableVR = false;
            settings.store.enablePC = false;
        }
        syncPlatformState(true);
        forceUpdate({});
    };

    const toggleMulti = (val: boolean) => {
        setMulti(val);
        settings.store.multiSession = val;
        if (val) {
            setVR(true);
            setPC(true);
            setMobile(true);
            settings.store.enableVR = true;
            settings.store.enablePC = true;
            settings.store.enableMobile = true;
        } else {
            setVR(true);
            setPC(false);
            setMobile(false);
            settings.store.enableVR = true;
            settings.store.enablePC = false;
            settings.store.enableMobile = false;
        }
        syncPlatformState(true);
        forceUpdate({});
    };

    const handleReconnect = (e?: React.SyntheticEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        syncPlatformState(true);
        showToast("Discord Gateway yeniden bağlandı! Platform durumu güncellendi.", Toasts.Type.SUCCESS);
        forceUpdate({});
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "10px 0" }}>
            <div style={{ background: "rgba(88, 101, 242, 0.1)", border: "1px solid rgba(88, 101, 242, 0.3)", borderRadius: "8px", padding: "12px 16px" }}>
                <div style={{ fontSize: "14px", fontWeight: "700", color: "#5865f2", marginBottom: "4px" }}>
                    🌐 Herkeste Görünen Gerçek Platform Durumu (Gateway Seviyesi)
                </div>
                <div style={{ fontSize: "12px", color: "var(--text-muted, #949ba4)", lineHeight: "18px" }}>
                    Bu ayarlar Discord sunucularına doğrudan iletilir. Diğer kullanıcılar (telefon, tarayıcı veya masaüstü Discord kullananlar dahil) profilinizi seçtiğiniz platformda görür. Ses ve görüntülü aramalarınızla %100 uyumludur.
                </div>
            </div>

            <div style={{ background: "var(--background-secondary, #2b2d31)", borderRadius: "8px", padding: "12px 16px" }}>
                <FormSwitch
                    title="VR > (Discord VR)"
                    description="Profilinizi Sanal Gerçeklik Başlığında (VR) online gösterir."
                    value={vr}
                    onChange={toggleVR}
                />
            </div>

            <div style={{ background: "var(--background-secondary, #2b2d31)", borderRadius: "8px", padding: "12px 16px" }}>
                <FormSwitch
                    title="PC > (Masaüstü / Windows)"
                    description="Profilinizi Bilgisayarda / Masaüstü Discord uygulamasında gösterir."
                    value={pc}
                    onChange={togglePC}
                />
            </div>

            <div style={{ background: "var(--background-secondary, #2b2d31)", borderRadius: "8px", padding: "12px 16px" }}>
                <FormSwitch
                    title="Mobile > (Discord Mobil / Android)"
                    description="Avatarınızın yanında yeşil telefon simgesi çıkar ve mobil oturumda gösterir."
                    value={mobile}
                    onChange={toggleMobile}
                />
            </div>

            <div style={{ background: "rgba(35, 165, 90, 0.1)", border: "1px solid rgba(35, 165, 90, 0.3)", borderRadius: "8px", padding: "12px 16px" }}>
                <FormSwitch
                    title="Hepsini Aç / Aynı Anda Hepsinde Aktif Ol (Çoklu Platform)"
                    description="VR ve Mobil özelliklerini tek birleşik profilde birleştirir; arkadaş listenizde tüm platformlarda aktif görünürsünüz."
                    value={multi}
                    onChange={toggleMulti}
                />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
                <Button
                    color={Button.Colors.BRAND}
                    onClick={handleReconnect}
                    style={{ fontWeight: "700", cursor: "pointer", pointerEvents: "auto" }}
                >
                    🔄 Bağlantıyı Yenile & Platformu Güncelle
                </Button>
            </div>
        </div>
    );
}

let originalSend: any = null;
let originalGetClientStatus: any = null;
let keyListener: ((e: KeyboardEvent) => void) | null = null;

export default definePlugin({
    name: "YağmurMelekFakeLogin",
    description: "Discord Durumunuzu VR (Discord VR), PC veya Mobil platformunda gösterir (Gateway seviyesi gerçek platform değiştirici).",
    authors: [
        {
            name: "Cahit & Yagmur1337",
            id: 0n
        }
    ],
    settings,
    settingsAboutComponent: SettingsComponent,

    patches: [
        {
            find: "handleIdentify called",
            replacement: [
                {
                    match: /properties:\{(\.\.\.\i\.default\.getSuperProperties\(\),)/,
                    replace: "properties:{$1...(window.__ymGetSpoofedProperties?.()??{}),"
                }
            ]
        }
    ],

    start() {
        (window as any).__ymGetSpoofedProperties = () => {
            try {
                return getSpoofedProperties();
            } catch {
                return {};
            }
        };
        (window as any).__yagmurMelekFakeLoginStatus = () => getEffectiveStatusMap();

        // Hook PresenceStore.getClientStatus so user sees their own platform status locally
        try {
            if (PresenceStore && typeof PresenceStore.getClientStatus === "function" && PresenceStore.getClientStatus !== this.patchedGetClientStatus) {
                originalGetClientStatus = PresenceStore.getClientStatus;
                const self = this;
                PresenceStore.getClientStatus = function (userId: string) {
                    return self.patchedGetClientStatus.call(this, userId);
                };
            }
        } catch { }

        // Register profile badge, member list decorator and message decoration
        try {
            addProfileBadge(vrBadge);

            addMemberListDecorator("ym-fake-login", (props: any) => {
                try {
                    const currentUserId = AuthenticationStore?.getId?.();
                    if (!currentUserId || !props?.user?.id || props.user.id !== currentUserId) return null;
                    const statusMap = getEffectiveStatusMap();
                    return (
                        <span className="vc-platform-indicator" style={{ display: "inline-flex", gap: "2px", marginLeft: "4px" }}>
                            {Object.entries(statusMap).map(([p]) => (
                                <PlatformIcon key={p} platform={p} size={15} />
                            ))}
                        </span>
                    );
                } catch {
                    return null;
                }
            });

            addMessageDecoration("ym-fake-login", (props: any) => {
                try {
                    const currentUserId = AuthenticationStore?.getId?.();
                    if (!currentUserId || !props?.message?.author?.id || props.message.author.id !== currentUserId) return null;
                    const statusMap = getEffectiveStatusMap();
                    return (
                        <span className="vc-platform-indicator" style={{ display: "inline-flex", gap: "2px", marginLeft: "4px" }}>
                            {Object.entries(statusMap).map(([p]) => (
                                <PlatformIcon key={p} platform={p} size={15} />
                            ))}
                        </span>
                    );
                } catch {
                    return null;
                }
            });
        } catch { }

        // Gateway socket fallback send hook
        try {
            const socket = getGatewaySocket();
            if (socket && typeof socket.send === "function" && socket.send !== this.patchedSend) {
                originalSend = socket.send;
                const self = this;
                socket.send = function (op: number, data: any, ...args: any[]) {
                    return self.patchedSend.call(this, op, data, ...args);
                };
            }
        } catch { }

        // Shortcut listener: Alt + Shift + P
        keyListener = (event: KeyboardEvent) => {
            if (!event.repeat && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === "KeyP") {
                event.preventDefault();
                event.stopPropagation();
                syncPlatformState(true);
                showToast("Platform durumu yenilendi (YağmurMelekFakeLogin)!", Toasts.Type.SUCCESS);
            }
        };
        document.addEventListener("keydown", keyListener, true);

        // Synchronize state locally on start without forcing Gateway reconnection!
        syncPlatformState(false);
    },

    stop() {
        delete (window as any).__ymGetSpoofedProperties;
        delete (window as any).__yagmurMelekFakeLoginStatus;

        try {
            removeProfileBadge(vrBadge);
            removeMemberListDecorator("ym-fake-login");
            removeMessageDecoration("ym-fake-login");
        } catch { }

        if (PresenceStore && originalGetClientStatus) {
            PresenceStore.getClientStatus = originalGetClientStatus;
            originalGetClientStatus = null;
        }

        const socket = getGatewaySocket();
        if (socket && originalSend) {
            socket.send = originalSend;
            originalSend = null;
        }

        if (keyListener) {
            document.removeEventListener("keydown", keyListener, true);
            keyListener = null;
        }

        stopSecondaryGateway();
        reconnectGateway();
    },

    patchedGetClientStatus(this: any, userId: string) {
        try {
            const currentUserId = AuthenticationStore?.getId?.();
            if (currentUserId && userId === currentUserId) {
                return getEffectiveStatusMap();
            }
            if (typeof originalGetClientStatus === "function") {
                return originalGetClientStatus.call(this, userId);
            }
        } catch { }
        return null;
    },

    patchedSend(this: any, op: number, data: any, ...args: any[]) {
        if (op === 2 && data?.properties) {
            try {
                const spoofed = getSpoofedProperties();
                data = {
                    ...data,
                    properties: {
                        ...data.properties,
                        ...spoofed
                    }
                };
            } catch { }
        }

        if (typeof originalSend === "function") {
            return Reflect.apply(originalSend, this, [op, data, ...args]);
        }
    }
});
