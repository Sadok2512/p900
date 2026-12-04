import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

type Item = { key: string; label: string };
export default function OverflowNavigation({ items, page, onSelect }: { items: Item[]; page: string; onSelect: (key: string) => void }) {
  const container = useRef<HTMLElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(items.length);
  const signature = items.map(item => `${item.key}:${item.label}`).join('|');
  useLayoutEffect(() => {
    const nav = container.current;
    const ruler = measure.current;
    if (!nav || !ruler) return;
    const update = () => {
      const widths = Array.from(ruler.children).map(child => child.getBoundingClientRect().width);
      const available = nav.clientWidth;
      if (available === 0) { setCount(items.length); return; }
      const total = widths.slice(0, items.length).reduce((sum, width) => sum + width, 0);
      if (total <= available) { setCount(items.length); return; }
      const more = widths.at(-1) ?? 70;
      let used = more, visible = 0;
      for (const width of widths.slice(0, items.length)) {
        if (used + width > available) break;
        used += width; visible++;
      }
      setCount(visible);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    observer.observe(ruler);
    return () => observer.disconnect();
  }, [signature, items.length]);
  const overflow = items.slice(count);
  return <nav ref={container} aria-label="Navigation principale" className="polaris-main-nav">
    <div ref={measure} aria-hidden="true" className="polaris-nav-measure">
      {items.map(item => <span key={item.key}>{item.label}</span>)}<span>Plus <ChevronDown size={14}/></span>
    </div>
    {items.slice(0,count).map(item => <Button key={item.key} variant="ghost" onClick={() => onSelect(item.key)} aria-current={item.key===page?'page':undefined} className="polaris-nav-tab">{item.label}</Button>)}
    {overflow.length>0 && <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" className="polaris-nav-tab" aria-label="Plus" aria-current={overflow.some(item=>item.key===page)?'page':undefined}>Plus <ChevronDown size={14}/></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="start">{overflow.map(item => <DropdownMenuItem key={item.key} onSelect={() => onSelect(item.key)} aria-current={item.key===page?'page':undefined}>{item.label}</DropdownMenuItem>)}</DropdownMenuContent>
    </DropdownMenu>}
  </nav>;
}