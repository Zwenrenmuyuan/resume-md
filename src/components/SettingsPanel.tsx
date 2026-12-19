import type { HeaderItem, Profile } from '../types/schema';
import {
  DEFAULT_SETTINGS,
  SETTINGS_RANGE,
  type ResumeSettings,
} from '../types/settings';
import {
  buildDefaultHeaderRows,
  canMoveHeaderItem,
  MAX_HEADER_ROWS,
  moveHeaderItem,
  type HeaderMoveDirection,
  type HeaderPosition,
} from '../utils/headerLayout';

interface SettingsPanelProps {
  settings: ResumeSettings;
  onChange: (next: ResumeSettings) => void;
  profile: Profile | null;
  onProfileChange: (next: Profile) => void;
}

const KEYS = Object.keys(SETTINGS_RANGE) as (keyof ResumeSettings)[];
const MOVES = [
  ['left', '前移', '←'],
  ['right', '后移', '→'],
  ['up', '移到上一行', '↑'],
  ['down', '移到下一行', '↓'],
] as const;

export function SettingsPanel({
  settings,
  onChange,
  profile,
  onProfileChange,
}: SettingsPanelProps) {
  return (
    <div className="settings-panel" role="dialog" aria-label="设置">
      <div className="settings-panel-header">
        <span className="settings-panel-title">设置</span>
      </div>
      <div className="settings-panel-body">
        <section className="settings-group">
          <div className="settings-group-head">
            <span className="settings-group-title">排版</span>
            <button type="button" className="settings-reset" onClick={() => onChange(DEFAULT_SETTINGS)}>
              重置默认
            </button>
          </div>
          {KEYS.map((key) => {
            const range = SETTINGS_RANGE[key];
            const value = settings[key];
            const display =
              range.step < 1 ? value.toFixed(2).replace(/\.?0+$/, '') : value.toString();
            return (
              <div key={key} className="settings-row">
                <div className="settings-row-head">
                  <label htmlFor={`setting-${key}`}>{range.label}</label>
                  <span className="settings-value">
                    {display}
                    {range.unit && <small> {range.unit}</small>}
                  </span>
                </div>
                <input
                  id={`setting-${key}`}
                  type="range"
                  min={range.min}
                  max={range.max}
                  step={range.step}
                  value={value}
                  onChange={(e) => onChange({ ...settings, [key]: e.target.valueAsNumber })}
                />
              </div>
            );
          })}
        </section>

        {profile && (
          <HeaderLayoutEditor profile={profile} onChange={onProfileChange} />
        )}
      </div>
    </div>
  );
}

function HeaderLayoutEditor({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (next: Profile) => void;
}) {
  function updateRows(headerRows: string[][]) {
    onChange({ ...profile, headerRows });
  }

  function moveItem(position: HeaderPosition, direction: HeaderMoveDirection) {
    updateRows(moveHeaderItem(profile.headerRows, position, direction));
  }

  function resetLayout() {
    updateRows(buildDefaultHeaderRows(profile.headerItems));
  }

  const displayRows = Array.from(
    { length: MAX_HEADER_ROWS },
    (_, index) => profile.headerRows[index] ?? []
  );

  return (
    <section className="settings-group">
      <div className="settings-group-head">
        <span className="settings-group-title">头部信息布局</span>
        <button type="button" className="settings-reset" onClick={resetLayout}>
          恢复默认
        </button>
      </div>
      <p className="settings-group-hint">最多三行。用按钮调整每项的顺序和所在行。</p>
      <div className="header-layout">
        {displayRows.map((row, rowIndex) => (
          <div key={rowIndex} className="header-layout-row">
            <span className="header-layout-label">第 {rowIndex + 1} 行</span>
            {row.length === 0 ? (
              <span className="header-layout-empty">空</span>
            ) : (
              <div className="header-layout-items">
                {row.map((id, itemIndex) => (
                  <HeaderLayoutItem
                    key={id}
                    position={{ rowIndex, itemIndex }}
                    label={getHeaderItemLabel(profile.headerItems, id)}
                    rows={profile.headerRows}
                    onMove={moveItem}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function HeaderLayoutItem({
  position,
  label,
  rows,
  onMove,
}: {
  position: HeaderPosition;
  label: string;
  rows: string[][];
  onMove: (position: HeaderPosition, direction: HeaderMoveDirection) => void;
}) {
  return (
    <div className="header-layout-item">
      <span className="header-layout-name" title={label}>
        {label}
      </span>
      <div className="header-layout-actions">
        {MOVES.map(([direction, action, arrow]) => (
          <button
            key={direction}
            className="btn-icon"
            disabled={!canMoveHeaderItem(rows, position, direction)}
            onClick={() => onMove(position, direction)}
            title={`${action} ${label}`}
            aria-label={`${action} ${label}`}
          >
            {arrow}
          </button>
        ))}
      </div>
    </div>
  );
}

function getHeaderItemLabel(items: HeaderItem[], id: string): string {
  const itemIndex = items.findIndex((item) => item.id === id);
  const item = items[itemIndex];
  if (!item) return '信息项';

  return item.label.trim() || item.value.trim() || `信息项 ${itemIndex + 1}`;
}
