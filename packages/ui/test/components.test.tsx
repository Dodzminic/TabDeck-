import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Button, Glass, Icon, ICONS, Slider, Toggle } from '../src/index';

describe('components', () => {
  it('glassRendersAccessibleButton', () => {
    const onClick = vi.fn();
    render(<Button label="Connect" icon="usb" onClick={onClick} />);
    const b = screen.getByRole('button', { name: 'Connect' });
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('iconOnlyButtonStillHasAName', () => {
    render(<Button label="Add widget" icon="plus" iconOnly />);
    expect(screen.getByRole('button', { name: 'Add widget' })).toBeTruthy();
  });
  it('glassIsAPlainContainer', () => {
    render(<Glass data-testid="g">hi</Glass>);
    expect(screen.getByTestId('g').className).toContain('td-glass');
  });
  it('toggleIsASwitch', () => {
    const on = vi.fn();
    render(<Toggle label="Night tint" checked={false} onChange={on} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Night tint' }));
    expect(on).toHaveBeenCalledWith(true);
  });
  it('sliderReportsNumbers', () => {
    const on = vi.fn();
    render(<Slider label="Dim" min={0} max={90} value={35} onChange={on} />);
    fireEvent.change(screen.getByRole('slider', { name: 'Dim' }), { target: { value: '50' } });
    expect(on).toHaveBeenCalledWith(50);
  });
  it('everyIconIsAStrokePath', () => {
    for (const [name, d] of Object.entries(ICONS)) expect(d.length, name).toBeGreaterThan(4);
    const { container } = render(<Icon name="cpu" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
