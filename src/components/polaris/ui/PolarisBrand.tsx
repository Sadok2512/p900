import { UI_VERSION } from '@/lib/polaris-api';
import { POLARIS_TEAL } from '@/lib/polaris-ui/appThemes';

export function PolarisBrand({title}:{title?:string}) {
  return <div className="flex shrink-0 items-center gap-2.5">
    <div style={{background:POLARIS_TEAL}} className="grid h-8 w-8 place-items-center rounded-[7px]">
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
        <path d="M12.00 2.00 L12.88 9.88 L16.67 7.33 L14.12 11.12 L22.00 12.00 L14.12 12.88 L16.67 16.67 L12.88 14.12 L12.00 22.00 L11.12 14.12 L7.33 16.67 L9.88 12.88 L2.00 12.00 L9.88 11.12 L7.33 7.33 L11.12 9.88Z" fill="#fff"/>
      </svg>
    </div>
    <div title={title} className="flex flex-col justify-center whitespace-nowrap leading-none">
      <span className="text-[17px] font-semibold leading-[20px] tracking-tight text-foreground">POLARIS</span>
      <span className="mt-0.5 font-mono text-[10.5px] leading-[14px] text-muted-foreground">{UI_VERSION}</span>
    </div>
  </div>;
}
