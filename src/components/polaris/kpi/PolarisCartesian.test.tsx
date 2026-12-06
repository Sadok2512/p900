import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import PolarisCartesian, { nearestStamp, type ChartSeries } from './PolarisCartesian';
import { chartTimeTicks } from './PolarisChart';

const base:ChartSeries={
  id:'sessions',name:'Sessions',unit:'sessions',axis:'left',kind:'line',color:'var(--polaris-turquoise)',points:[],
};
const plot=(points:ChartSeries['points'],kind:ChartSeries['kind']='line')=>render(
  <PolarisCartesian data={[{...base,points,kind,intervalMs:10_000}]} bounds={{from:0,to:50_000}} label="Chart test"/>,
);

afterEach(cleanup);

describe('PolarisCartesian',()=>{
  it('displays both axes and grids on bars with a measured zero baseline',()=>{
    const result=plot([{time:10_000,value:0},{time:20_000,value:97}],'bar');
    expect(screen.getByRole('img',{name:'Chart test'})).toBeInTheDocument();
    expect(result.container.querySelectorAll('.polaris-chart-axis')).toHaveLength(2);
    expect(result.container.querySelectorAll('.polaris-chart-grid').length).toBeGreaterThan(2);
    expect(result.container.querySelector('svg[overflow=hidden] path[d]')).toBeInTheDocument();
  });
  it('renders genuine zeros without joining missing observations',()=>{
    const result=plot([{time:0,value:0},{time:10_000,value:0},{time:20_000,value:null},{time:30_000,value:0}]);
    expect(result.container.querySelectorAll('polyline')).toHaveLength(1);
    expect(result.container.querySelectorAll('circle')).toHaveLength(1);
    const zeroLine=result.container.querySelector('polyline')?.getAttribute('points')?.split(' ').map(point=>point.split(',')[1]);
    expect(zeroLine?.[0]).toBe(zeroLine?.[1]);
  });
  it('displays isolated measurements across omitted buckets without interpolation',()=>{
    const result=plot([{time:0,value:0},{time:30_000,value:12}]);
    expect(result.container.querySelectorAll('polyline')).toHaveLength(0);
    expect(result.container.querySelectorAll('circle')).toHaveLength(2);
  });
  it('keeps the SVG, time scale and grid through missing, zero, partial and error states',()=>{
    const bounds={from:Date.UTC(2026,11,6,16),to:Date.UTC(2026,11,6,17)};
    const chart=(values:(number|null)[],error=false)=>{
      const data:ChartSeries[]=[{id:'s',name:'Sessions',unit:'sessions',axis:'left',kind:'line',color:'#0E7490',
        points:values.map((value,index)=>({time:bounds.from+index*600_000,value}))}];
      return <PolarisCartesian english data={data} bounds={bounds} label="Sessions"
        status={error?{text:'Calculation error',error:true}:undefined}/>;
    };
    const {rerender}=render(chart([null,null]));
    const svg=screen.getByRole('img',{name:'Sessions'});
    const [y,x]=svg.querySelectorAll('.polaris-chart-axis');
    expect(y?.querySelectorAll('text')).toHaveLength(1);
    expect(y).toHaveTextContent('sessions');
    expect(y?.querySelectorAll('.polaris-chart-grid').length).toBeGreaterThan(1);
    expect(x?.querySelectorAll('.polaris-chart-grid').length).toBeGreaterThan(1);
    expect(x).toHaveTextContent('16:00');
    expect(screen.getByRole('status')).toHaveTextContent('No measurements available for the selected period.');
    expect(svg.querySelector('polyline')).toBeNull();

    rerender(chart([0,0]));
    expect(screen.getByRole('img',{name:'Sessions'})).toBe(svg);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(svg.querySelector('polyline')).not.toBeNull();

    rerender(chart([1,2,null,3,4]));
    expect(svg.querySelectorAll('polyline')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('Partial measurements');

    rerender(chart([],true));
    expect(screen.getByRole('img',{name:'Sessions'})).toBe(svg);
    expect(screen.getByRole('alert')).toHaveTextContent('Calculation error');
    expect(svg.querySelector('polyline')).toBeNull();
  });
  it('aligns time ticks and locates hover buckets',()=>{
    expect(chartTimeTicks(1_000,61_000,5)).toEqual([15_000,30_000,45_000,60_000]);
    expect(nearestStamp([0,10,20,40],27)).toBe(20);
    expect(nearestStamp([0,10,20,40],39)).toBe(40);
  });
});
