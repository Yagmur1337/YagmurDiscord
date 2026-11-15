/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Modal, closeModal, openModal, React, Text } from "@webpack/common";

import { ScreenSource, ScreenLayout } from "./types";
import { startCompositeStream, stopCompositeStream } from "./engine";

type NativeGetDisplayMedia = (options?: DisplayMediaStreamOptions) => Promise<MediaStream>;

function CaptureMethodModal({
    modalProps,
    screens,
    onChooseSingle,
    onChooseAll
}: {
    modalProps: any;
    screens: ScreenSource[];
    onChooseSingle: () => void;
    onChooseAll: (setBusy: (busy: boolean) => void, setError: (error: string) => void) => void;
}) {
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState("");

    return (
        <Modal
            {...modalProps}
            title="Ekran paylaşımı"
            onClose={() => modalProps.onClose()}
            actions={[
                {
                    variant: "secondary",
                    text: "Tek ekran paylaş",
                    onClick: onChooseSingle
                },
                {
                    variant: "primary",
                    text: busy ? "Ekranlar hazırlanıyor…" : "Tüm Ekranları Paylaş",
                    onClick: () => !busy && onChooseAll(setBusy, setError)
                }
            ]}
        >
            <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "8px 0" }}>
                <Text variant="text-md/normal">
                    {screens.length} ekran tek panoramik görüntü olarak paylaşılır. “Tek ekran paylaş” mevcut Discord seçicisini açar.
                </Text>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {screens.map(screen => <li key={screen.id}>{screen.name}</li>)}
                </ul>
                <Text variant="text-sm/normal" color="text-muted">
                    Tüm ekranlar seçeneği sistem sesini içermez.
                </Text>
                {!!error && <Text variant="text-sm/normal" color="text-danger" role="alert">{error}</Text>}
            </div>
        </Modal>
    );
}

export function openAllScreensCapturePicker(
    screens: ScreenSource[],
    options: DisplayMediaStreamOptions | undefined,
    nativeGetDisplayMedia: NativeGetDisplayMedia,
    layout: ScreenLayout,
    defaultFps: number
) {
    return new Promise<MediaStream>((resolve, reject) => {
        let modalKey: any;
        let settled = false;
        let capturePending = false;

        const cancel = () => {
            if (!settled) {
                settled = true;
                if (capturePending) stopCompositeStream();
                reject(new DOMException("User cancelled screen sharing", "NotAllowedError"));
            }
            if (modalKey != null) closeModal(modalKey);
        };

        const chooseSingle = () => {
            if (settled) return;
            settled = true;
            closeModal(modalKey);
            void nativeGetDisplayMedia(options).then(resolve, reject);
        };

        const chooseAll = async (setBusy: (busy: boolean) => void, setError: (error: string) => void) => {
            if (settled || capturePending) return;
            capturePending = true;
            setBusy(true);
            setError("");

            try {
                const requestedFrameRate = (options?.video as MediaTrackConstraints | undefined)?.frameRate;
                const fps = typeof requestedFrameRate === "number"
                    ? requestedFrameRate
                    : typeof requestedFrameRate === "object" && requestedFrameRate !== null
                        ? requestedFrameRate.ideal ?? defaultFps
                        : defaultFps;
                const stream = await startCompositeStream({ fps, layout, includeAudio: false });
                const track = stream.getVideoTracks()[0];
                if (!track) {
                    stopCompositeStream();
                    throw new Error("Birleştirilmiş ekran akışı oluşturulamadı.");
                }

                try { track.contentHint = "detail"; } catch { }
                track.addEventListener("ended", stopCompositeStream, { once: true });
                capturePending = false;
                if (settled) {
                    stopCompositeStream();
                    return;
                }

                settled = true;
                resolve(stream);
                closeModal(modalKey);
            } catch (error) {
                capturePending = false;
                setBusy(false);
                setError(error instanceof Error ? error.message : "Tüm ekran paylaşımı başlatılamadı.");
            }
        };

        modalKey = openModal(props => (
            <CaptureMethodModal
                modalProps={{ ...props, onClose: cancel }}
                screens={screens}
                onChooseSingle={chooseSingle}
                onChooseAll={chooseAll}
            />
        ));
    });
}
