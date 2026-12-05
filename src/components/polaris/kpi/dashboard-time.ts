import { DEFAULT_AGGREGATION, effectiveAggregation, fixedAggregationStep, storedAggregation, type GraphAggregation, type TemporalAggregation } from './temporal-aggregation';
import { DEFAULT_TIME_RANGE, effectiveRange, rangeStep, timeBounds, type GraphTimeRange, type TimeRange } from './time-range';

type TimedWidget={window_s:number;time_range?:GraphTimeRange;aggregation?:GraphAggregation;step_s?:number};
/** Existing dashboards retain their saved per-widget windows until explicitly changed. */
export function widgetTime(widget:TimedWidget):GraphTimeRange {
  return widget.time_range??{mode:'relative',minutes:widget.window_s/60,zone:'UTC'};
}
export function dashboardGraphTime(widget:TimedWidget,global:TimeRange=DEFAULT_TIME_RANGE):TimeRange {
  return effectiveRange(global,widgetTime(widget));
}
export function requiresAdvancedTime(input:{time_range?:TimeRange;widgets?:TimedWidget[]}):boolean {
  return !!input.time_range||!!input.widgets?.some(widget=>widget.time_range!=null&&(widget.time_range.mode!=='relative'||widget.time_range.zone!=='UTC'));
}
/** Custom relative UTC ranges round-trip through the existing lab window/step fields. */
export function legacyWidgetTime(widget:TimedWidget&{step_s:number}) {
  const selectedStep=widget.aggregation&&widget.aggregation!=='global'?fixedAggregationStep(widget.aggregation):undefined;
  const step_s=selectedStep??widget.step_s;
  if(widget.time_range?.mode!=='relative')return {window_s:widget.window_s,step_s};
  const window_s=widget.time_range.minutes*60;
  const compatible=Number.isFinite(step_s)&&step_s>0&&window_s/step_s<=500;
  return {window_s,step_s:selectedStep??(compatible?step_s:rangeStep(timeBounds(widget.time_range,0)))};
}
export function widgetAggregation(widget:TimedWidget):GraphAggregation {
  return widget.aggregation??(widget.step_s==null?'global':storedAggregation(widget.step_s)??'global');
}
export function dashboardGraphAggregation(widget:TimedWidget,global:TemporalAggregation=DEFAULT_AGGREGATION):TemporalAggregation {
  return effectiveAggregation(global,widgetAggregation(widget));
}
