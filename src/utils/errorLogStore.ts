/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { localStorage } from "./localStorage";

export interface ErrorLogItem {
    id: string;
    timestamp: string;
    type: "CRASH" | "ERROR" | "REJECTION" | "NATIVE" | "INFO" | "WARN";
    context: string;
    message: string;
    stack?: string;
    details?: string;
    occurrences?: number;
}

const STORAGE_KEY = "yagmurmelek_error_logs";
const MAX_LOGS = 200;

function displayLog(item: ErrorLogItem): ErrorLogItem {
    const rename = (text: string) => text.replace(/vencord/gi, "YagmurDiscord");
    return {
        ...item,
        context: rename(item.context),
        message: rename(item.message),
        stack: item.stack && rename(item.stack),
        details: item.details && rename(item.details)
    };
}

export function readLogs(): ErrorLogItem[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const logs: ErrorLogItem[] = JSON.parse(raw);
        // Older builds produced a fake crash entry from an unreliable
        // beforeunload marker. It was not evidence of a Chromium crash.
        return Array.isArray(logs)
            ? logs.filter(log => log.details !== "Session marker was not cleanly unmounted.").map(displayLog)
            : [];
    } catch {
        return [];
    }
}

let logs = readLogs();
const listeners = new Set<() => void>();

export function getErrorLogs() {
    return logs;
}

export function subscribeToLogs(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

function updateLogs(next: ErrorLogItem[]) {
    logs = next;
    try {
        if (logs.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
        else localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Keep this session available even when the storage quota is exhausted.
    }
    listeners.forEach(listener => queueMicrotask(listener));
}

export function saveErrorLog(item: ErrorLogItem) {
    const next = displayLog(item);
    const previous = logs[0];
    if (next.message.startsWith("ResizeObserver loop") && previous?.message === next.message
        && previous.context === next.context && previous.stack === next.stack) {
        next.occurrences = (previous.occurrences ?? 1) + 1;
        updateLogs([next, ...logs.slice(1)]);
        return;
    }
    updateLogs([next, ...logs.slice(0, MAX_LOGS - 1)]);
}

export function clearErrorLogs() {
    updateLogs([]);
}

export function recordError(error: any, context = "Genel Hata", type: ErrorLogItem["type"] = "ERROR") {
    const message = getErrorMessage(error);
    const stack = typeof error?.stack === "string" ? error.stack : "";
    const now = new Date();
    const timestamp = now.toLocaleDateString("tr-TR") + " " + now.toLocaleTimeString("tr-TR");

    const item: ErrorLogItem = {
        id: "err_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        timestamp,
        type,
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

    return logs[0];
}

function getErrorMessage(error: any): string {
    if (typeof error === "string") return error;
    if (typeof error?.status === "number" && typeof error.body?.message === "string")
        return `HTTP ${error.status} · ${error.body.message} (${error.body.code ?? "—"})`;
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
            if (/^(headers|authorization|cookie|token)$/i.test(_key)) return "[redacted]";
            if (typeof item === "bigint" || typeof item === "function" || item instanceof RegExp) return item.toString();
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

export function logCaughtError(error: unknown, context = "Bileşen Hatası") {
    try {
        recordError(error, context);
    } catch { }
}

window.addEventListener("unhandledrejection", event => {
    recordError(event.reason, "İşlenmeyen Promise Hatası", "REJECTION");
});

export class SentryInitializationCancelled extends Error {}

window.addEventListener("error", event => {
    if (event.error instanceof SentryInitializationCancelled) {
        event.preventDefault();
        recordError(event.error, "NoTrack", "INFO");
        return;
    }
    if (!event.error && event.message === "ResizeObserver loop completed with undelivered notifications.") {
        recordError(event.message, "ResizeObserver", "WARN");
        return;
    }
    const source = event.filename ? " (" + event.filename + ":" + event.lineno + ")" : "";
    logCaughtError(event.error ?? event.message, "Pencere Hatası" + source);
});

for (const level of ["error", "warn"] as const) {
    const original = console[level];
    console[level] = function (...args: unknown[]) {
        try {
            const error = args.find(arg => arg instanceof Error);
            if (level === "warn" && !error && !args.some(arg => typeof arg === "string" && /^(Patch by |Undoing patch group )/.test(arg))) return;
            const text = args.filter(arg => arg !== error && !(typeof arg === "string" && /^(background|color):/.test(arg)))
                .map(getErrorMessage).join(" ").replace(/%c/g, "").trim();
            logCaughtError(error ?? text, "console." + level + (error && text ? " · " + text : ""));
        } catch { }
        finally {
            original.apply(console, args);
        }
    };
}
