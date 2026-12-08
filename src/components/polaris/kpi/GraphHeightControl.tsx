import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GRAPH_HEIGHT, stepGraphHeight } from './catalogue-workspace';

/** Minus | current height | plus: sets the height of every graph of the workspace. */
export function GraphHeightControl({value,onChange,english}:{value:number;onChange:(value:number)=>void;english:boolean}) {
  const less=english?'Reduce graph height':'Réduire la hauteur des graphiques';
  const more=english?'Increase graph height':'Augmenter la hauteur des graphiques';
  return <div className="kpi-height" role="group" aria-label={english?'Graph height':'Hauteur des graphiques'}>
    <Button type="button" variant="ghost" size="icon" title={less} aria-label={less} disabled={value<=GRAPH_HEIGHT.min}
      onClick={()=>onChange(stepGraphHeight(value,-1))}><Minus aria-hidden="true" size={14}/></Button>
    <output aria-live="polite">{value} px</output>
    <Button type="button" variant="ghost" size="icon" title={more} aria-label={more} disabled={value>=GRAPH_HEIGHT.max}
      onClick={()=>onChange(stepGraphHeight(value,1))}><Plus aria-hidden="true" size={14}/></Button>
  </div>;
}
