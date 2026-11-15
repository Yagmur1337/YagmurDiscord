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

import ErrorBoundary from "@components/ErrorBoundary";
import { isSettingDisabled } from "@api/PluginManager";
import { PluginSettingSelectDef } from "@utils/types";
import { React, Select, useState } from "@webpack/common";

import { resolveError, SettingProps, SettingsSection } from "./Common";

function NativeFallbackSelect({ options, value, onChange, disabled }: any) {
    return (
        <select
            value={value ?? ""}
            disabled={disabled}
            onChange={e => onChange(e.target.value)}
            style={{
                width: "100%",
                padding: "8px 12px",
                background: "var(--input-background, #1e1f22)",
                color: "var(--text-normal, #dbdee1)",
                border: "1px solid var(--input-border, rgba(255,255,255,0.1))",
                borderRadius: "4px",
                fontSize: "14px",
                outline: "none",
                cursor: "pointer"
            }}
        >
            {options?.map((opt: any, i: number) => (
                <option key={opt.value ?? i} value={opt.value}>
                    {opt.label}
                </option>
            ))}
        </select>
    );
}

export function SelectSetting({ setting, pluginSettings, definedSettings, onChange, id }: SettingProps<PluginSettingSelectDef>) {
    const def = pluginSettings[id] ?? setting.options?.find(o => o.default)?.value;

    const [state, setState] = useState<any>(def ?? null);
    const [error, setError] = useState<string | null>(null);

    function handleChange(newValue: any) {
        const isValid = setting.isValid?.call(definedSettings, newValue) ?? true;

        setState(newValue);
        setError(resolveError(isValid));

        if (isValid === true) {
            onChange(newValue);
        }
    }

    return (
        <SettingsSection name={setting.displayName} id={id} description={setting.description} error={error}>
            <ErrorBoundary fallback={() => (
                <NativeFallbackSelect
                    options={setting.options}
                    value={state}
                    onChange={handleChange}
                    disabled={isSettingDisabled(definedSettings, setting)}
                />
            )}>
                <Select
                    placeholder={setting.placeholder ?? "Select an option"}
                    options={setting.options}
                    maxVisibleItems={5}
                    closeOnSelect={true}
                    select={handleChange}
                    isSelected={v => v === state}
                    serialize={v => String(v)}
                    isDisabled={isSettingDisabled(definedSettings, setting)}
                    {...setting.componentProps}
                />
            </ErrorBoundary>
        </SettingsSection>
    );
}
