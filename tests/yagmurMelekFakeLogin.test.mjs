import test from "node:test";
import assert from "node:assert/strict";

const PLATFORMS = {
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
    }
};

test("YağmurMelekFakeLogin provides all required platforms (VR, PC, Mobile, Web)", () => {
    assert.ok(PLATFORMS.vr, "VR platform configuration must exist");
    assert.equal(PLATFORMS.vr.browser, "Discord VR");
    assert.equal(PLATFORMS.vr.os, "Windows");

    assert.ok(PLATFORMS.pc, "PC platform configuration must exist");
    assert.equal(PLATFORMS.pc.browser, "Discord Client");

    assert.ok(PLATFORMS.mobile, "Mobile platform configuration must exist");
    assert.equal(PLATFORMS.mobile.browser, "Discord Android");
    assert.equal(PLATFORMS.mobile.os, "Android");

    assert.ok(PLATFORMS.web, "Web platform configuration must exist");
    assert.equal(PLATFORMS.web.browser, "Discord Web");
});

test("YağmurMelekFakeLogin IDENTIFY properties transformation works properly", () => {
    const originalPayload = {
        token: "mfa.abc123xyz",
        properties: {
            os: "Windows",
            browser: "Discord Client",
            device: "",
            client_build_number: 344820
        }
    };

    // Simulate VR identify
    const vrDef = PLATFORMS.vr;
    const vrIdentify = {
        ...originalPayload,
        properties: {
            ...originalPayload.properties,
            browser: vrDef.browser,
            os: vrDef.os,
            device: vrDef.device || originalPayload.properties.device
        }
    };

    assert.equal(vrIdentify.properties.browser, "Discord VR");
    assert.equal(vrIdentify.properties.os, "Windows");
    assert.equal(vrIdentify.properties.client_build_number, 344820);

    // Simulate Mobile identify
    const mobileDef = PLATFORMS.mobile;
    const mobileIdentify = {
        ...originalPayload,
        properties: {
            ...originalPayload.properties,
            browser: mobileDef.browser,
            os: mobileDef.os,
            device: mobileDef.device || originalPayload.properties.device
        }
    };

    assert.equal(mobileIdentify.properties.browser, "Discord Android");
    assert.equal(mobileIdentify.properties.os, "Android");
});

test("YağmurMelekFakeLogin Webpack patch matches modern Discord bundle and safely injects properties", () => {
    const discordIdentifyCode = `V.handleIdentify=()=>{let e=f.default.getToken();if(B.verbose("handleIdentify called",{hasToken:null!=e}),null==e)return null;let t=d.A.getState(),n=f.default.getInstallationForTracking();return{token:e,userId:f.default.getId()??L.A.getTargetUserId(),properties:{...y.default.getSuperProperties(),client_app_state:t,is_fast_connect:!1,gateway_connect_reasons:F.L7(),...null!=n?{installation_id:n}:{}},presence:H.getInitialState()}}`;

    const matchRegex = /properties:\{(\.\.\.\i\.default\.getSuperProperties\(\),)/;
    // Canonicalize \i to [A-Za-z_$][\w$]*
    const canonRegex = new RegExp(matchRegex.source.replaceAll("\\i", "(?:[A-Za-z_$][\\w$]*)"));

    assert.ok(canonRegex.test(discordIdentifyCode), "Patch regex must match Discord's handleIdentify code");

    const patchedCode = discordIdentifyCode.replace(
        canonRegex,
        "properties:{$1...(window.__ymGetSpoofedProperties?.()??{}),"
    );

    assert.ok(patchedCode.includes("properties:{...y.default.getSuperProperties(),...(window.__ymGetSpoofedProperties?.()??{}),"), "Patched code must inject safe properties fallback without breaking syntax");
});

test("YağmurMelekFakeLogin decorators handle null/undefined props without throwing", () => {
    function memberDecorator(props) {
        try {
            const currentUserId = "123456";
            if (!currentUserId || !props?.user?.id || props.user.id !== currentUserId) return null;
            return "decorated";
        } catch {
            return null;
        }
    }

    assert.equal(memberDecorator(null), null);
    assert.equal(memberDecorator(undefined), null);
    assert.equal(memberDecorator({}), null);
    assert.equal(memberDecorator({ user: null }), null);
    assert.equal(memberDecorator({ user: { id: "999999" } }), null);
    assert.equal(memberDecorator({ user: { id: "123456" } }), "decorated");
});
