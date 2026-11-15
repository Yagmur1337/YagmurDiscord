/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { closeModal, Modal, openModal, React, showToast, Toasts } from "@webpack/common";

export interface ErrorLogItem {
    id: string;
    timestamp: string;
    type: "CRASH" | "ERROR" | "REJECTION" | "NATIVE";
    context: string;
    message: string;
    stack?: string;
    details?: string;
}

const STORAGE_KEY = "yagmurmelek_error_logs";
const MAX_LOGS = 50;

export const ERROR_MODAL_KEY = "yagmurmelek-error-report-modal";

export function getErrorLogs(): ErrorLogItem[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const logs: ErrorLogItem[] = JSON.parse(raw);
        // Older builds produced a fake crash entry from an unreliable
        // beforeunload marker. It was not evidence of a Chromium crash.
        return Array.isArray(logs)
            ? logs.filter(log => log.details !== "Session marker was not cleanly unmounted.")
            : [];
    } catch {
        return [];
    }
}

export function saveErrorLog(item: ErrorLogItem) {
    try {
        const logs = getErrorLogs();
        logs.unshift(item);
        if (logs.length > MAX_LOGS) logs.length = MAX_LOGS;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
        try {
            // In case quota is exceeded or storage issue, store just recent item
            localStorage.setItem(STORAGE_KEY, JSON.stringify([item]));
        } catch { }
    }
}

export function clearErrorLogs() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch { }
}

export function reportError(error: any, context = "Genel Hata", forcePopup = true) {
    const message = getErrorMessage(error);
    const stack = typeof error?.stack === "string" ? error.stack : "";
    const now = new Date();
    const timestamp = now.toLocaleDateString("tr-TR") + " " + now.toLocaleTimeString("tr-TR");

    const item: ErrorLogItem = {
        id: "err_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        timestamp,
        type: "ERROR",
        context,
        message,
        stack,
        details: safeSerialize({
            userAgent: navigator.userAgent,
            url: location.href,
            time: timestamp,
            reason: error
        })
    };

    saveErrorLog(item);

    if (forcePopup) {
        openErrorReportModal(item);
    }
}

async function copyTextToClipboard(text: string) {
    const nativeClipboard = window.DiscordNative?.clipboard;
    if (typeof nativeClipboard?.copy === "function") {
        try {
            await nativeClipboard.copy.call(nativeClipboard, text);
            return;
        } catch { }
    }

    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return;
        } catch { }
    }

    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("Panoya kopyalama izni kullanılamadı.");
}

function getErrorMessage(error: any): string {
    if (typeof error === "string") return error;
    if (typeof error?.message === "string" && error.message) return error.message;
    if (typeof error?.name === "string" && error.name) {
        const detail = safeSerialize(error);
        return detail && detail !== "{}" ? `${error.name}: ${detail}` : error.name;
    }
    if (error == null) return String(error);
    const detail = safeSerialize(error);
    return detail && detail !== "{}" ? detail : String(error);
}

function safeSerialize(value: unknown): string {
    try {
        const seen = new WeakSet<object>();
        return JSON.stringify(value, (_key, item) => {
            if (typeof item === "bigint") return item.toString();
            if (item && typeof item === "object") {
                if (seen.has(item)) return "[Circular]";
                seen.add(item);
                if (item instanceof Error) {
                    return { name: item.name, message: item.message, stack: item.stack };
                }
            }
            return item;
        }, 2) ?? String(value);
    } catch {
        try { return String(value); } catch { return "[Unserializable error]"; }
    }
}

export function openErrorReportModal(item: ErrorLogItem) {
    closeModal(ERROR_MODAL_KEY);
    openModal(props => (
        <Modal {...props} title="⚠️ Yağmur Discord · Hata & Çökme Raporu">
            <div style={{ padding: "16px", color: "var(--header-primary, #ffffff)", fontFamily: "var(--font-primary, sans-serif)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px", borderBottom: "1px solid rgba(255, 255, 255, 0.08)", paddingBottom: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "16px", fontWeight: "700", color: "#f23f43" }}>Hata Tespit Edildi</span>
                        <span style={{ background: "rgba(242, 63, 67, 0.2)", color: "#f23f43", fontSize: "11px", padding: "2px 8px", borderRadius: "10px", fontWeight: "700" }}>
                            {item.type}
                        </span>
                    </div>
                    <span style={{ fontSize: "12px", color: "var(--text-muted, #949ba4)" }}>{item.timestamp}</span>
                </div>

                <div style={{ marginBottom: "12px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted, #949ba4)", display: "block", marginBottom: "4px" }}>
                        Hatanın Kaynağı:
                    </label>
                    <div style={{ background: "var(--background-secondary, #2b2d31)", padding: "8px 12px", borderRadius: "6px", fontSize: "13px", fontWeight: "600", color: "#5865f2" }}>
                        {item.context}
                    </div>
                </div>

                <div style={{ marginBottom: "12px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted, #949ba4)", display: "block", marginBottom: "4px" }}>
                        Hata Açıklaması:
                    </label>
                    <div style={{ background: "rgba(242, 63, 67, 0.1)", border: "1px solid rgba(242, 63, 67, 0.3)", padding: "10px 12px", borderRadius: "6px", fontSize: "13px", color: "#f23f43", wordBreak: "break-word" }}>
                        {item.message}
                    </div>
                </div>

                {item.stack && (
                    <div style={{ marginBottom: "16px" }}>
                        <label style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted, #949ba4)", display: "block", marginBottom: "4px" }}>
                            Teknik Detay & Stack Trace:
                        </label>
                        <pre style={{
                            background: "#090a0d",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            padding: "10px",
                            borderRadius: "6px",
                            fontSize: "11px",
                            fontFamily: "monospace",
                            color: "#dbdee1",
                            maxHeight: "160px",
                            overflowY: "auto",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-all"
                        }}>
                            {item.stack}
                        </pre>
                    </div>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: "12px" }}>
                    <button
                        type="button"
                        style={{
                            background: "var(--background-secondary-alt, #1e1f22)",
                            color: "var(--text-normal, #dbdee1)",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            padding: "8px 16px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "13px",
                            fontWeight: "600"
                        }}
                        onClick={async () => {
                            const fullReport = `=== Yağmur Discord Hata Raporu ===\nZaman: ${item.timestamp}\nTür: ${item.type}\nKaynak: ${item.context}\nHata: ${item.message}\n\nStack:\n${item.stack || "N/A"}`;
                            try {
                                await copyTextToClipboard(fullReport);
                                showToast("Hata raporu panoya kopyalandı!", Toasts.Type.SUCCESS);
                            } catch (error) {
                                console.error("Hata raporu panoya kopyalanamadı:", error);
                                showToast("Rapor kopyalanamadı. Pano iznini kontrol et.", Toasts.Type.FAILURE);
                            }
                        }}
                    >
                        📋 Raporu Kopyala
                    </button>

                    <button
                        type="button"
                        style={{
                            background: "#5865f2",
                            color: "#ffffff",
                            border: "none",
                            padding: "8px 20px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "13px",
                            fontWeight: "600"
                        }}
                        onClick={() => closeModal(ERROR_MODAL_KEY)}
                    >
                        Tamam
                    </button>
                </div>
            </div>
        </Modal>
    ), { modalKey: ERROR_MODAL_KEY });
}

export function openErrorLogsModal() {
    try {
        openModal(props => (
            <Modal
                {...props}
                size="lg"
                title="Yağmur Discord · Hata & Çökme Günlükleri"
            >
                <ErrorLogsViewer />
            </Modal>
        ));
    } catch (e) {
        console.error("Failed to open error logs modal:", e);
    }
}

export function ErrorLogsViewer() {
    const [logs, setLogs] = React.useState<ErrorLogItem[]>([]);

    const refresh = React.useCallback(() => {
        setLogs(getErrorLogs());
    }, []);

    React.useEffect(() => {
        refresh();
    }, [refresh]);

    const handleClear = () => {
        clearErrorLogs();
        setLogs([]);
        showToast("Hata günlükleri temizlendi.", Toasts.Type.MESSAGE);
    };

    const handleCopyAll = async () => {
        const text = logs.map(l => `[${l.timestamp}] [${l.type}] [${l.context}] ${l.message}\n${l.stack || ""}`).join("\n---\n");
        try {
            await copyTextToClipboard(text || "Günlük boş.");
            showToast("Tüm hata günlükleri kopyalandı!", Toasts.Type.SUCCESS);
        } catch (error) {
            console.error("Hata günlükleri panoya kopyalanamadı:", error);
            showToast("Günlükler kopyalanamadı. Pano iznini kontrol et.", Toasts.Type.FAILURE);
        }
    };

    const handleTestError = () => {
        try {
            throw new Error("Bu bir test hata penceresidir. Sistem hata yakalama mekanizmasını doğrulamak için üretilmiştir.");
        } catch (e: any) {
            reportError(e, "Test Hata Raporlayıcı", true);
            refresh();
        }
    };

    return (
        <section className="vc-settings-tab" style={{ padding: "16px", color: "var(--header-primary, #ffffff)", fontFamily: "var(--font-primary, sans-serif)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <div>
                    <h2 style={{ fontSize: "20px", fontWeight: "700", margin: 0, color: "#5865f2" }}>Hata Günlükleri (Error Logs)</h2>
                    <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted, #949ba4)" }}>
                        Discord ve eklentilerde oluşan tüm hatalar ve çökme kayıtları burada listelenir.
                    </p>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                    <button
                        type="button"
                        style={{
                            background: "rgba(88, 101, 242, 0.15)",
                            color: "#5865f2",
                            border: "1px solid rgba(88, 101, 242, 0.3)",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: "600"
                        }}
                        onClick={handleTestError}
                    >
                        🧪 Test Hatası Oluştur
                    </button>
                    <button
                        type="button"
                        style={{
                            background: "var(--background-secondary-alt, #1e1f22)",
                            color: "var(--text-normal, #dbdee1)",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: "600"
                        }}
                        onClick={handleCopyAll}
                    >
                        📋 Hepsini Kopyala
                    </button>
                    <button
                        type="button"
                        style={{
                            background: "rgba(242, 63, 67, 0.15)",
                            color: "#f23f43",
                            border: "1px solid rgba(242, 63, 67, 0.3)",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: "600"
                        }}
                        onClick={handleClear}
                    >
                        🗑️ Temizle
                    </button>
                </div>
            </div>

            {logs.length === 0 ? (
                <div style={{
                    background: "var(--background-secondary, #2b2d31)",
                    borderRadius: "8px",
                    padding: "32px 16px",
                    textAlign: "center",
                    color: "var(--text-muted, #949ba4)"
                }}>
                    <div style={{ fontSize: "32px", marginBottom: "8px" }}>✅</div>
                    <div style={{ fontSize: "14px", fontWeight: "600" }}>Kayıtlı herhangi bir hata bulunmuyor.</div>
                    <div style={{ fontSize: "12px", marginTop: "4px" }}>Sistem sorunsuz ve kararlı çalışıyor.</div>
                </div>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {logs.map(log => (
                        <div
                            key={log.id}
                            style={{
                                background: "var(--background-secondary, #2b2d31)",
                                border: "1px solid rgba(255, 255, 255, 0.08)",
                                borderRadius: "8px",
                                padding: "12px 16px",
                                cursor: "pointer",
                                transition: "border-color 0.15s ease"
                            }}
                            onClick={() => openErrorReportModal(log)}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                    <span style={{
                                        background: log.type === "CRASH" ? "#f23f43" : "rgba(242, 63, 67, 0.2)",
                                        color: log.type === "CRASH" ? "#ffffff" : "#f23f43",
                                        padding: "1px 6px",
                                        borderRadius: "6px",
                                        fontSize: "11px",
                                        fontWeight: "700"
                                    }}>
                                        {log.type}
                                    </span>
                                    <span style={{ fontWeight: "600", fontSize: "13px", color: "var(--text-normal, #dbdee1)" }}>
                                        {log.context}
                                    </span>
                                </div>
                                <span style={{ fontSize: "11px", color: "var(--text-muted, #949ba4)" }}>
                                    {log.timestamp}
                                </span>
                            </div>
                            <div style={{ fontSize: "12px", color: "#f23f43", wordBreak: "break-word" }}>
                                {log.message}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export function logCaughtError(error: any, context = "Bileşen Hatası") {
    try {
        const message = getErrorMessage(error);
        const stack = typeof error?.stack === "string" ? error.stack : "";
        const now = new Date();
        const timestamp = now.toLocaleDateString("tr-TR") + " " + now.toLocaleTimeString("tr-TR");

        const item: ErrorLogItem = {
            id: "err_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            timestamp,
            type: "ERROR",
            context,
            message,
            stack,
            details: safeSerialize({
                reason: error
            })
        };

        saveErrorLog(item);
    } catch { }
}

let isInitialized = false;

/**
 * Initializes global error listeners. Session shutdown markers are not a
 * reliable crash signal: Discord reloads and app updates may skip beforeunload.
 */
export function initCrashReporter() {
    if (typeof window === "undefined" || isInitialized) return;
    isInitialized = true;

    // Catch global unhandled promise rejections
    window.addEventListener("unhandledrejection", event => {
        const err = event.reason;
        reportError(err, "İşlenmeyen Promise Hatası (UnhandledRejection)", false);
    });

    // Catch global window errors
    window.addEventListener("error", event => {
        const err = event.error || new Error(event.message || "Bilinmeyen Pencere Hatası");
        const context = event.filename ? `Pencere Hatası (${event.filename}:${event.lineno})` : "Genel Pencere Hatası";
        reportError(err, context, false);
    });

    // Capture console.error calls safely into the error logs
    try {
        const originalConsoleError = console.error;
        console.error = function (...args: any[]) {
            try {
                originalConsoleError.apply(console, args);
            } catch { }

            try {
                const errObj = args.find(a => a instanceof Error);
                let msg = "";
                let stack = "";

                if (errObj) {
                    msg = errObj.message;
                    stack = errObj.stack || "";
                }

                if (!msg) {
                    const textArgs = args.filter(a => typeof a === "string" && !a.startsWith("background:") && !a.startsWith("color:"));
                    msg = textArgs.join(" ").replace(/%c/g, "").trim();
                }

                if (!msg || msg.includes("Download the React DevTools") || msg.includes("[Fast Refresh]") || msg.includes("WebSocket connection to 'ws://localhost")) {
                    return;
                }

                const now = new Date();
                const item: ErrorLogItem = {
                    id: "err_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
                    timestamp: now.toLocaleDateString("tr-TR") + " " + now.toLocaleTimeString("tr-TR"),
                    type: "ERROR",
                    context: "Konsol Hatası (console.error)",
                    message: msg.slice(0, 1000),
                    stack
                };
                saveErrorLog(item);
            } catch { }
        };
    } catch { }
}
