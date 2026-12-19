import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { transformSync } from "esbuild";

test("module searches accept Rspack entries and skip unfinished Webpack modules", () => {
    const source = readFileSync(new URL("../src/webpack/webpack.ts", import.meta.url), "utf8");
    const { code } = transformSync(source, {
        loader: "ts", format: "cjs",
        define: { IS_DEV: "false", IS_REPORTER: "false", IS_ANTI_CRASH_TEST: "false" }
    });
    const mod = {};
    const mocks = { traceFunction: (_, fn) => fn, Logger: class {}, makeLazy: fn => fn };
    new Function("module", "require", code)(mod, () => mocks);
    const api = mod.exports;
    const icon = { getChannelIconURL: () => "channel" };
    const store = { getSessions: () => ({}) };
    api._initWebpack({ c: {
        1: { loaded: false, exports: { getChannelIconURL: true } },
        2: { exports: { Ay: icon } },
        3: { loaded: true, exports: store },
        4: { exports: null }
    } });
    const icons = api.filters.byProps("getChannelIconURL");
    const sessions = api.filters.byProps("getSessions");
    assert.equal(api.find(icons), icon);
    assert.deepEqual(api.findAll(icons), [icon]);
    assert.deepEqual(api.findBulk(icons, sessions), [icon, store]);
});
