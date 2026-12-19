import { isPluginEnabled, plugins } from "@api/PluginManager";
import { wreq } from "@webpack";
import { getBuildNumber } from "@webpack/patcher";

import { canonicalizeMatch } from "./patches";

function matches(source: string, pattern: string | RegExp) {
    if (typeof pattern === "string") return source.includes(pattern);
    pattern.lastIndex = 0;
    return pattern.test(source);
}

// Inspect original factory text only. Never run plugin hooks or replacement callbacks.
export async function checkDisabledPlugins(signal: AbortSignal) {
    const build = getBuildNumber();
    const applicable = ({ fromBuild, toBuild }: { fromBuild?: number; toBuild?: number; }) =>
        build === -1 || ((fromBuild == null || build >= fromBuild) && (toBuild == null || build <= toBuild));
    const sources = Object.entries(wreq.m).map(([id, factory]) => ({ id, code: String(factory) }));
    const issues: string[] = [];
    const missing: string[] = [];
    let count = 0;
    let lastYield = performance.now();
    for (const plugin of Object.values(plugins)) {
        if (isPluginEnabled(plugin.name) || !plugin.patches?.length) continue;
        for (const [index, patch] of plugin.patches.entries()) {
            const label = plugin.name + " · Yama " + (index + 1);
            try {
                if (!applicable(patch)) continue;
                count++;
                const find = canonicalizeMatch(patch.find);
                let found = false;
                for (const { id, code } of sources) {
                    if (performance.now() - lastYield > 10) {
                        await new Promise(resolve => setTimeout(resolve, 0));
                        if (signal.aborted) return;
                        lastYield = performance.now();
                    }
                    if (!matches(code, find)) continue;
                    found = true;
                    const source = "0," + (code.startsWith("(") ? "" : "function") + code.slice(code.indexOf("("));
                    const replacements = Array.isArray(patch.replacement) ? patch.replacement : [patch.replacement];
                    for (const replacement of replacements) {
                        if (applicable(replacement) && !matches(source, canonicalizeMatch(replacement.match))) {
                            issues.push(label + " · Modül " + id + " · Eşleşmedi " + replacement.match);
                        }
                    }
                    if (!patch.all) break;
                }
                if (!found) missing.push(label + " · " + find);
            } catch (error) {
                issues.push(label + " · Denetim hatası " + String(error));
            }
        }
    }
    return { count, issues, missing };
}
