import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { transformSync } from "esbuild";

function snippet(plugin, start, end) {
    const source = readFileSync(new URL(`../src/plugins/${plugin}/index.tsx`, import.meta.url), "utf8");
    const first = source.indexOf(start);
    const last = source.indexOf(end, first);
    assert.ok(first >= 0 && last > first);
    return transformSync(source.slice(first, last), { loader: "tsx", jsxFactory: "element" }).code;
}

test("selecting a device saves exactly once before reload", async () => {
    const js = snippet("yagmurMelekFakeLogin", "function SettingsComponent()", "let originalSend");
    for (const selected of ["vr", "pc", "mobile", "web", "multi"]) {
        const events = [];
        const store = {};
        const settings = { plugins: { "YağmurMelekFakeLogin": store } };
        const native = {
            async set(data) { assert.equal(data, settings); events.push("saved"); },
            get() { return settings; }
        };
        const component = new Function("element", "useState", "getEffectivePlatform", "PLATFORMS",
            "settings", "PlainSettings", "YagmurDiscordNative", "location", js + "\nreturn SettingsComponent;")(
            (tag, props, ...children) => ({ tag, props, children }),
            initial => [typeof initial === "function" ? initial() : initial, () => {}],
            () => selected, {}, { store }, settings, { settings: native }, { reload: () => events.push("reload") }
        );
        const button = component().children.find(child => child?.tag === "button");
        assert.equal(button.props.disabled, false);
        await button.props.onClick();
        assert.deepEqual(events, ["saved", "reload"]);
        assert.equal(store.primaryPlatform, selected);
        assert.equal(store.multiSession, selected === "multi");
        assert.equal([store.enableVR, store.enablePC, store.enableMobile, store.enableWeb].filter(Boolean).length, selected === "multi" ? 3 : 1);
    }
});

test("XSOverlay shares one connection and backs off after an unavailable service", async () => {
    const js = snippet("xsOverlay", "let socket:", "const Native =");
    const sockets = [];
    const errors = [];
    class Socket {
        static OPEN = 1;
        constructor() { sockets.push(this); }
        close() {}
    }
    const api = new Function("WebSocket", "settings", "logger", "IS_WEB", js + "\nreturn { start, connect, disconnect };")(
        Socket, { store: {} }, { error: message => errors.push(message) }, false
    );
    api.start();
    const first = api.connect();
    assert.equal(first, api.connect());
    sockets[0].onerror({ isTrusted: true });
    assert.equal(await first, false);
    assert.equal(await api.connect(), false);
    assert.equal(sockets.length, 1);
    assert.equal(errors.length, 1);
    api.disconnect();
});

test("FakeNitro sends links and preserves attachments when adding an animated sticker", async () => {
    const js = snippet("fakeNitro", "this.preSend = addMessagePreSendListener", "this.preEdit =");
    const plugin = {
        guildId: "home", canUseStickers: false, canUseEmote: () => false,
        getStickerLink: () => "https://cdn.discordapp.com/stickers/123.png",
        async makeAnimatedStickerFile() { return "test.gif"; }
    };
    let format = 1;
    const mocks = {
        addMessagePreSendListener: fn => fn,
        s: { enableStickerBypass: true, enableEmojiBypass: true, hyperLinkText: "{{NAME}}", useHyperLinks: true, emojiSize: 48 },
        StickersStore: { getStickerById: id => id && ({ id, name: "bird", guild_id: "other", format_type: format }) },
        StickerFormatType: { APNG: 2 }, hasAttachmentPerms: () => true, hasEmbedPerms: () => true,
        DraftType: { ChannelMessage: 0 }, UploadAttachmentStore: { getUploadCount: () => 1 },
        MAX_UPLOADS: 10, CloudUploadPlatform: { WEB: 1 },
        CloudUpload: class { constructor({ file }) { this.file = file; } },
        IconUtils: { getEmojiURL: () => "https://cdn.discordapp.com/emojis/123.webp" },
        getWordBoundary: () => ""
    };
    new Function(...Object.keys(mocks), js).call(plugin, ...Object.values(mocks));
    const message = { content: "hello <:cat:123>", validNonShortcutEmojis: [{ name: "cat", id: "123" }] };
    await plugin.preSend("channel", message, {});
    assert.ok(message.content.startsWith("hello [cat](https://cdn.discordapp.com/emojis/123.webp"));
    for (format of [1, 2]) {
        const options = { stickerIds: ["123"], attachmentsToUpload: ["existing"] };
        const msg = { content: "hello" };
        assert.equal((await plugin.preSend("channel", msg, options)).cancel, false);
        assert.deepEqual(options.stickerIds, []);
        if (format === 1) assert.ok(msg.content.includes("[bird](https://cdn.discordapp.com/stickers/123.png"));
        else {
            assert.equal(msg.content, "hello");
            assert.equal(options.attachmentsToUpload[0], "existing");
            assert.equal(options.attachmentsToUpload[1].file, "test.gif");
        }
    }
});
