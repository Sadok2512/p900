import type { ReactNode } from 'react';
import { MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export default function ActionMenu({label,children,className=''}:{label:string;children:ReactNode;className?:string}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" className={('dashboard-actions-trigger '+className).trim()} aria-label={label} title={label}><MoreVertical/></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" sideOffset={6} collisionPadding={12} className="kpi-module dashboard-actions-list">
      {children}
    </DropdownMenuContent>
  </DropdownMenu>;
}