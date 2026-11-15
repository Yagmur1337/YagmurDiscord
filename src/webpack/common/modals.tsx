/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { SYM_LAZY_GET } from "@utils/lazy";
import * as t from "@vencord/discord-types";
import { filters, findByCodeLazy, mapMangledModuleLazy } from "@webpack";

import { React } from "./react";

const DiscordModal: any = findByCodeLazy("leadingLayout:", "actions:", ".message");

const modalScrollerStyles = `
.ym-fallback-modal-root {
    user-select: text;
    pointer-events: auto !important;
}
.ym-fallback-modal-scroller {
    overflow-y: auto !important;
    overflow-x: hidden !important;
    min-height: 0 !important;
    flex: 1 1 auto !important;
    height: 100% !important;
    scrollbar-width: thin !important;
    scrollbar-color: rgba(0, 0, 0, 0.6) transparent !important;
}
.ym-fallback-modal-scroller::-webkit-scrollbar {
    width: 6px !important;
    height: 6px !important;
}
.ym-fallback-modal-scroller::-webkit-scrollbar-track {
    background: transparent !important;
}
.ym-fallback-modal-scroller::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.5) !important;
    border-radius: 9999px !important;
    transition: background 0.15s ease-in-out !important;
}
.ym-fallback-modal-scroller:hover::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.8) !important;
}
.ym-fallback-modal-scroller::-webkit-scrollbar-thumb:hover {
    background: #000000 !important;
}
.ym-fallback-modal-scroller::-webkit-scrollbar-corner {
    background: transparent !important;
}
`;

const FallbackModal: React.FC<t.ModalProps> = (props) => {
    const stopPropagation = (e: React.SyntheticEvent) => {
        e.stopPropagation();
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            className="ym-fallback-modal-root"
            onClick={stopPropagation}
            onMouseDown={stopPropagation}
            onMouseUp={stopPropagation}
            style={{
                position: "relative",
                width: props.size === "lg" ? "820px" : props.size === "sm" ? "440px" : "640px",
                maxWidth: "95vw",
                height: "75vh",
                minHeight: "480px",
                maxHeight: "85vh",
                background: "var(--modal-background, var(--background-primary, #313338))",
                borderRadius: "12px",
                boxShadow: "0 16px 40px rgba(0, 0, 0, 0.65)",
                border: "1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                color: "var(--header-primary, #ffffff)",
                fontFamily: 'var(--font-primary, "gg sans", sans-serif)',
                zIndex: 1000,
                pointerEvents: "auto"
            }}
        >
            <style>{modalScrollerStyles}</style>
            <div
                style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    padding: "16px 20px",
                    borderBottom: "1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))",
                    userSelect: "none",
                    flex: "0 0 auto",
                    zIndex: 2
                }}
            >
                <div style={{ flex: 1, minWidth: 0, paddingRight: "12px" }}>
                    <div style={{ fontSize: "20px", fontWeight: "700" }}>{props.title}</div>
                    {props.subtitle && (
                        <div style={{ fontSize: "13px", color: "var(--text-muted, #949ba4)", marginTop: "4px" }}>
                            {props.subtitle}
                        </div>
                    )}
                </div>
                {props.onClose && (
                    <button
                        type="button"
                        aria-label="Kapat"
                        onClick={(e) => {
                            e.stopPropagation();
                            props.onClose?.();
                        }}
                        style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--interactive-normal, #b5bac1)",
                            fontSize: "24px",
                            lineHeight: "24px",
                            cursor: "pointer",
                            padding: "4px 8px",
                            borderRadius: "6px",
                            flexShrink: 0
                        }}
                    >
                        ×
                    </button>
                )}
            </div>
            <div
                className="ym-fallback-modal-scroller"
                style={{
                    padding: "20px",
                    overflowY: "auto",
                    overflowX: "hidden",
                    flex: "1 1 auto",
                    minHeight: 0,
                    height: "100%",
                    boxSizing: "border-box"
                }}
            >
                {props.children}
            </div>
            {props.actions && props.actions.length > 0 && (
                <div
                    style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: "10px",
                        padding: "14px 20px",
                        background: "var(--background-secondary, #2b2d31)",
                        borderTop: "1px solid var(--border-subtle, rgba(255,255,255,0.08))"
                    }}
                >
                    {props.actions.map((act, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                act.onClick?.();
                            }}
                            disabled={act.disabled}
                            style={{
                                background: act.variant?.includes("primary") ? "#5865f2" : "var(--background-secondary-alt, #1e1f22)",
                                color: "#ffffff",
                                border: "none",
                                padding: "8px 16px",
                                borderRadius: "6px",
                                cursor: act.disabled ? "not-allowed" : "pointer",
                                fontWeight: "600"
                            }}
                        >
                            {act.text}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export const Modal: t.Modal = FallbackModal as any;
export const ConfirmModal: t.ConfirmModal = FallbackModal as any;

// Modal key: "Media Viewer Modal"
export const openMediaModal: (props: t.MediaModalProps) => void = findByCodeLazy("hasMediaOptions", "shouldHideMediaOptions");

const ModalAPI: t.ModalAPI = mapMangledModuleLazy(".modalKey?", {
    openModalLazy: filters.byCode(".modalKey?"),
    openModal: filters.byCode(",instant:"),
    closeModal: filters.byCode(".onCloseCallback()"),
    closeAllModals: filters.byCode(".getState();for", " in ")
});

export const openModal: (render: (props: any) => React.ReactNode, options?: any) => string = ((render: any, options: any) => {
    try {
        if (typeof ModalAPI?.openModal === "function") {
            return ModalAPI.openModal(render, options);
        }
    } catch (e) {
        console.error("ModalAPI.openModal error:", e);
    }
    return "";
}) as any;

export const closeModal: (modalKey: string) => void = ((modalKey: string) => {
    try {
        if (typeof ModalAPI?.closeModal === "function") {
            return ModalAPI.closeModal(modalKey);
        }
    } catch { }
}) as any;

export const closeAllModals: () => void = (() => {
    try {
        if (typeof ModalAPI?.closeAllModals === "function") {
            return ModalAPI.closeAllModals();
        }
    } catch { }
}) as any;

export const openModalLazy: any = ((factory: any, options: any) => {
    try {
        if (typeof ModalAPI?.openModalLazy === "function") {
            return ModalAPI.openModalLazy(factory, options);
        }
    } catch { }
}) as any;
