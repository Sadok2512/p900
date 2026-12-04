import { request, type RequestOptions } from '@/lib/polaris-api/client';

export type Layout = {x:number;y:number;w:number;h:number};
export type Widget = {kpi:string;title:string;window_s:number;step_s:number;layout:Layout;kpi_available?:boolean};
export type Metadata = {name:string;description:string;visibility:'private'|'shared'};
export type Summary = Metadata & {id:string;owner_role:string;revision:number;archived:boolean;updated_at_ns:string;widget_count:number};
export type Dashboard = Omit<Summary,'widget_count'> & {created_at_ns:string;widgets:Widget[]};
const endpoint = (id?:string) => id ? '/dashboards/'+encodeURIComponent(id) : '/dashboards';
export const dashboardList = (signal:AbortSignal) => request<Summary[]>(endpoint(),{signal}).then(result=>result.data);
export const dashboardGet = (id:string,signal?:AbortSignal) => request<Dashboard>(endpoint(id),signal ? {signal} : {}).then(result=>result.data);
export function dashboardWrite(input:Metadata & {widgets?:Widget[]}, target?:Dashboard, archived = false) {
  const {name,description,visibility,widgets=[]}=input;
  const body={name,description,visibility,widgets:widgets.map(({kpi,title,step_s,window_s,layout})=>({kpi,title,step_s,window_s,layout})),...(target?{revision:target.revision,archived}:{})};
  const options:RequestOptions={method:target?'PUT':'POST',body};
  return request<Dashboard>(endpoint(target?.id),options).then(result=>result.data);
}
export function fits(layout:Layout,widgets:Widget[]) {
  const {x,y,w,h}=layout;
  return x>=0 && y>=0 && y<=1000 && w>=1 && h>=1 && h<=100 && x+w<=12 &&
    widgets.every(({layout:b})=>x+w<=b.x||b.x+b.w<=x||y+h<=b.y||b.y+b.h<=y);
}
export function nextLayout(widgets:Widget[]):Layout {
  for(let y=0;y<=1000;y++) for(const x of [0,6]){
    const layout={x,y,w:6,h:4};
    if(fits(layout,widgets)) return layout;
  }
  throw new Error('Grille pleine');
}
