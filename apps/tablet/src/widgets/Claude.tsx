import { Icon } from '@tabdeck/ui';
import { hm, tokens } from '../lib/format';
import { useLive } from '../state/live';
import type { WidgetProps } from './types';

/** Token budget used for the 5-hour bar. Claude doesn't publish plan limits, so this is a display scale only. */
export const BLOCK_SCALE = 200_000;

export function ClaudeMark({ size = 30 }: { size?: number }) {
  return (
    <span className="claude-mark" style={{ width: size, height: size, borderRadius: size * 0.3 }}>
      <Icon name="spark" size={size * 0.6} stroke={2.2} />
    </span>
  );
}

export function ClaudeWidget({ size }: WidgetProps) {
  const c = useLive((s) => s.claude);
  const known = useLive((s) => s.claudeKnown);
  if (!c) {
    return (
      <div className={`w-claude ${size} empty`}>
        <div className="w-head"><ClaudeMark /><span className="w-title">Claude Code</span></div>
        <div className="w-sub">{known ? 'No Claude Code sessions found on the laptop yet.' : 'Waiting for the laptop…'}</div>
      </div>
    );
  }
  const used = Math.min(100, Math.round((c.blockTokens / BLOCK_SCALE) * 100));
  return (
    <div className={`w-claude ${size}`}>
      <div className="w-head">
        <ClaudeMark />
        <span className="w-title">Claude Code</span>
        <span className={`chip ${c.working ? 'live' : ''}`}>{c.working ? 'Working' : 'Idle'}</span>
      </div>
      {size !== 'S' && <div className="w-sub ellipsis">{c.project}{c.model ? ` · ${c.model}` : ''}</div>}
      <div className="claude-title">{c.title || 'No prompt yet'}</div>
      {size !== 'S' && (
        <div className="claude-block">
          <div className="w-row between w-sub"><span>5-hour block</span><span>{tokens(c.blockTokens)} tokens</span></div>
          <div className="bar"><div style={{ width: `${used}%` }} /></div>
          <div className="w-row between w-sub"><span>{tokens(c.tokensToday)} tokens today</span><span>resets {hm(c.blockResetsAt)}</span></div>
        </div>
      )}
    </div>
  );
}
