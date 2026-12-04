'use client'

import { useState } from 'react'
import ParamEditor from '@/components/model-lab/ParamEditor'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { ParamValue } from '@/lib/model-lab/contract'
import type { ParamDef } from '@/lib/model-lab/params'
import {
  formatSetting,
  isCustom,
  modelSpec,
  presetSpec,
  settingApplies,
  settingKey,
  settingTrackSpec,
  valuesInForce,
  type HyperState,
  type Setting,
  type SettingsCatalogue,
} from '@/lib/model-lab/settings'

const CUSTOM = 'custom'

type ModelSettingsProps = {
  catalogue: SettingsCatalogue
  state: HyperState
  /** The models the draft runs, in its order. */
  models: readonly ParamValue[]
  onChange: (next: HyperState) => void
}

/**
 * B4.8: the preset and every hyperparameter of the models the draft runs, drawn from
 * the platform's catalogue (`lib/model-lab/settings.ts`); no setting is named here.
 * A changed value turns the preset into "Custom"; picking a preset clears the changes.
 * Layout is functional only: the UI pass (ENG-347) owns how it sits in "The model".
 */
export default function ModelSettings({ catalogue, state, models, onChange }: ModelSettingsProps) {
  const [several, setSeveral] = useState<ReadonlySet<string>>(new Set())
  const custom = isCustom(state)
  const preset = presetSpec(catalogue, state.preset)
  const specs = models.map((m) => modelSpec(catalogue, String(m))).filter((m) => m !== null)
  const options = [...catalogue.presets.map((p) => p.id), ...(custom ? [CUSTOM] : [])]
  const details = Object.fromEntries([...catalogue.presets.map((p) => [p.id, { label: p.label }]), [CUSTOM, { label: 'Custom' }]])

  function setValues(key: string, next: ParamValue[]) {
    onChange({ preset: state.preset, values: { ...state.values, [key]: next } })
  }

  return (
    <div className="space-y-3 border-t border-[var(--line)] py-4" data-model-settings="">
      <div>
        <h3 className="text-card-title text-content-primary">Preset</h3>
        {preset?.reason ? <p className="text-body-sm text-content-muted" data-preset-reason="">{preset.reason}</p> : null}
      </div>
      {options.length > 1 ? (
        <SegmentedControl
          options={options}
          optionDetails={details}
          value={custom ? CUSTOM : state.preset}
          onChange={(next) => {
            // "Custom" is where changes land, not something to pick.
            if (next !== CUSTOM) onChange({ preset: next, values: {} })
          }}
          ariaLabel="Preset"
          analyticsId="model-lab-preset"
        />
      ) : null}
      {custom && preset ? <p className="text-caption text-content-muted">From {preset.label}.</p> : null}

      {specs.map((spec) => {
        const reason = preset?.models[spec.id]?.reason
        const shown = spec.settings.filter((s) => settingApplies(catalogue, state, spec.id, s))
        return (
          <details key={spec.id} className="rounded-md border border-[var(--line)] bg-[var(--surface)]" data-model-advanced={spec.id}>
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-card-title text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
              Advanced · {spec.label}
            </summary>
            <div className="px-4 pb-2">
              {reason ? <p className="text-body-sm text-content-muted" data-model-reason="">{reason}</p> : null}
              {shown.map((setting) => {
                const key = settingKey(spec.id, setting.id)
                return (
                  <ParamEditor
                    key={key}
                    param={asParam(catalogue, spec.id, setting)}
                    values={valuesInForce(catalogue, state, spec.id, setting)}
                    several={several.has(key)}
                    onChange={(next) => setValues(key, next)}
                    onSeveral={(on) =>
                      setSeveral((current) => {
                        const out = new Set(current)
                        if (on) out.add(key)
                        else out.delete(key)
                        return out
                      })
                    }
                    format={(v) => formatSetting(setting, v)}
                  />
                )
              })}
            </div>
          </details>
        )
      })}
    </div>
  )
}

/** A catalogue setting in the composer's own editor: a value line for numbers, option chips for choices. */
function asParam(catalogue: SettingsCatalogue, model: string, setting: Setting): ParamDef {
  const base = { id: settingKey(model, setting.id), layer: 'model' as const, label: setting.label, hint: setting.hint, depth: 'advanced' as const, sweep: catalogue.maxValues > 1 }
  if (setting.kind === 'choice') {
    return { ...base, kind: 'choice', options: setting.options.map((o) => [o.id, o.label] as const), def: [String(setting.default)] }
  }
  const track = settingTrackSpec(catalogue, model, setting)
  return { ...base, kind: 'num', unit: '', presets: track.presets, min: track.min, max: track.max, step: track.step, scale: track.scale ?? 'linear', typical: null, def: [Number(setting.default)] }
}
