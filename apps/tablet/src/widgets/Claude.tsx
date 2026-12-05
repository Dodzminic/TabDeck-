import { Icon } from '@tabdeck/ui';
import { blockProgress, hm, modelName, tokens } from '../lib/format';
import { useNow } from '../lib/useNow';
import { useLive } from '../state/live';
import type { WidgetProps } from './types';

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
  const now = useNow('minute');
  if (!c) {
    return (
      <div className={`w-claude ${size} empty`}>
        <div className="w-head"><ClaudeMark /><span className="w-title">Claude Code</span></div>
        <div className="w-sub">{known ? 'No Claude Code sessions found on the laptop yet.' : 'Waiting for the laptop…'}</div>
      </div>
    );
  }
  // Plan limits aren't published, so the bar shows how far through the 5-hour window you are.
  const elapsed = blockProgress(c.blockResetsAt, now);
  const model = modelName(c.model);
  return (
    <div className={`w-claude ${size}`}>
      <div className="w-head">
        <ClaudeMark />
        <span className="w-title">Claude Code</span>
        <span className={`chip ${c.working ? 'live' : ''}`}>{c.working ? 'Working' : 'Idle'}</span>
      </div>
      {size !== 'S' && <div className="w-sub ellipsis">{c.project}{model ? ` · ${model}` : ''}</div>}
      <div className="claude-title">{c.title || (c.working ? `Working in ${c.project}` : `Last session in ${c.project}`)}</div>
      {size !== 'S' && (
        <div className="claude-block">
          <div className="w-row between w-sub"><span>5-hour window · {tokens(c.blockTokens)} tokens</span><span>{c.blockResetsAt ? `resets ${hm(c.blockResetsAt)}` : 'not started'}</span></div>
          <div className="bar" role="meter" aria-label="5-hour window passed" aria-valuenow={elapsed} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${elapsed}%` }} /></div>
          <div className="w-row between w-sub"><span>{tokens(c.tokensToday)} tokens today</span><span>{c.working ? 'Active now' : 'Idle'}</span></div>
        </div>
      )}
    </div>
  );
}
