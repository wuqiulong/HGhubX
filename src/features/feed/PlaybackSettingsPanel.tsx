import { useState } from "react";
import { Button, SegmentedControl, Surface } from "../../shared/ui/ios/controls";
import { Sheet, Toggle } from "../../shared/ui/ui";
import { IBoltF, IChevR, IClock, IClose, IExpand } from "../../shared/ui/icons";
import { tr } from "../../shared/i18n";
import { PLAYBACK_RATE_OPTIONS } from "../../shared/model/store";

export function PlaybackSettingsPanel({ rate, onRate, preferHevc, onPreferHevc, portraitFit, onPortraitFit, onClose }: {
  rate: number;
  onRate: (rate: number) => void;
  preferHevc: boolean;
  onPreferHevc: (on: boolean) => void;
  portraitFit: "contain" | "cover";
  onPortraitFit: (fit: "contain" | "cover") => void;
  onClose: () => void;
}) {
  const [rateOpen, setRateOpen] = useState(false);
  return <div className="playback-settings-sheet">
    <header className="playback-settings-header">
      <h2>{tr("播放设置")}</h2>
      <Button aria-label={tr("关闭播放设置")} className="ios-icon-button" onClick={onClose}><IClose size={18} /></Button>
    </header>
    <div className="playback-settings-list">
      <Surface className="ios-setting-group playback-settings-group">
        <div className="ios-settings-row playback-setting-row">
          <span className="ios-setting-icon"><IBoltF size={16} /></span>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] text-on">{tr("优先高清")}</div>
            <div className="text-[12px] text-mut">{tr("开启后默认高清，关闭后默认标清")}</div>
          </div>
          <Toggle desktop on={preferHevc} onChange={onPreferHevc} label={tr("优先高清")} />
        </div>
        <div className="ios-settings-row playback-setting-row">
          <span className="ios-setting-icon"><IExpand size={16} /></span>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] text-on">{tr("画面尺寸")}</div>
            <div className="text-[12px] text-mut">{tr("竖屏观看横版视频时生效（全屏除外）")}</div>
          </div>
          <SegmentedControl className="playback-setting-size" aria-label={tr("画面尺寸")} activeIndex={portraitFit === "contain" ? 0 : 1}>
            <Button aria-pressed={portraitFit === "contain"} onClick={() => onPortraitFit("contain")}>{tr("适应")}</Button>
            <Button aria-pressed={portraitFit === "cover"} onClick={() => onPortraitFit("cover")}>{tr("铺满")}</Button>
          </SegmentedControl>
        </div>
        <div className="ios-settings-row playback-setting-row playback-setting-rate-row">
          <span className="ios-setting-icon"><IClock size={16} /></span>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] text-on">{tr("倍速")}</div>
            <div className="text-[12px] text-mut">{tr("立即应用到当前视频")}</div>
          </div>
          <Button className="playback-setting-rate-picker" aria-haspopup="dialog" aria-expanded={rateOpen} aria-label={tr("播放倍速")}
            onClick={() => setRateOpen(true)}>
            <span className="tabular-nums">{rate === 1 ? tr("正常") : `${rate}x`}</span><IChevR size={14} />
          </Button>
        </div>
      </Surface>
    </div>
    <Sheet open={rateOpen} onClose={() => setRateOpen(false)} label={tr("播放速度")} z="playback-speed-overlay">
      <div className="playback-speed-sheet">
        <header className="playback-settings-header">
          <h2>{tr("播放速度")}</h2>
          <Button aria-label={tr("关闭")} className="ios-icon-button" onClick={() => setRateOpen(false)}><IClose size={18} /></Button>
        </header>
        <div className="playback-speed-grid">
          {PLAYBACK_RATE_OPTIONS.map(value => (
            <Button key={value} data-autofocus={value === rate && value !== 1 ? true : undefined}
              aria-pressed={rate === value} onClick={() => { onRate(value); setRateOpen(false); }}
              className={`playback-speed-option ${rate === value ? "is-active" : ""}`}>
              {value === 1 ? tr("正常") : `${value}x`}
            </Button>
          ))}
        </div>
      </div>
    </Sheet>
  </div>;
}
