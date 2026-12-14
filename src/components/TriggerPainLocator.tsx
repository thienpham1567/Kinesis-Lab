import {PAIN_SITE_CULPRIT_MAP, type PainSiteId} from '@/lib/clinical/trigger-point-atlas';
import {MusclePlateCredit} from './MusclePlateCredit';

type BodySide='both'|'anterior'|'posterior';
// The plate is always drawn on white, so pins keep the light palette (cobalt #716454, ink #554c41) in both themes.
const PIN='#716454', PIN_INK='#554c41';

/** Symptom-region navigation only. No trigger coordinates, referral shapes or muscle footprints. */
export function TriggerPainLocator({selectedId,side,onSide,onSelect}: {
  selectedId:PainSiteId;side:BodySide;onSide:(side:BodySide)=>void;onSelect:(id:PainSiteId)=>void;
}) {
  return (
    <section aria-label="Chọn vùng triệu chứng" className="space-y-3">
      <header>
        <h2 className="font-display text-sm font-bold text-ink">Vùng triệu chứng để tra cứu</h2>
        <p className="mt-1 text-xs leading-5 text-slate">Chọn tên vùng ở phía trên hoặc số trên hình. Màu tô là vùng tra cứu do app biên soạn.</p>
      </header>
      <div role="group" aria-label="Mặt cơ thể" className="inline-flex rounded-md border border-rule bg-canvas p-1 text-xs">
        {([{id:'both',label:'2 mặt'},{id:'anterior',label:'Trước'},{id:'posterior',label:'Sau'}] as const).map(item=>(
          <button key={item.id} type="button" aria-pressed={side===item.id} onClick={()=>onSide(item.id)}
            className={`rounded px-3 py-1.5 font-semibold pointer-coarse:min-h-11 ${side===item.id?'bg-sheet text-ink shadow-2xs':'text-slate'}`}>{item.label}</button>
        ))}
      </div>
      <div className={`grid gap-2 ${side==='both'?'grid-cols-2':'grid-cols-1'}`}>
        {(['anterior','posterior'] as const).filter(view=>side==='both'||side===view).map(view=>(
          <figure key={view} className="overflow-hidden rounded-md border border-rule bg-sheet">
            <figcaption className="p-2 text-center text-xs font-semibold text-slate">{view==='anterior'?'Mặt trước':'Mặt sau'}</figcaption>
            <svg viewBox="0 0 900 1620" className={`w-full bg-white ${side==='both'?'max-h-[340px]':'max-h-[520px]'}`} role="group" aria-label={`Vùng triệu chứng — ${view==='anterior'?'trước':'sau'}`}>
              <image href={`/anatomy/muscles-${view}.png`} x="0" y="0" width="900" height="1620"/>
              {PAIN_SITE_CULPRIT_MAP.filter(site=>site.view===view).map(site=>{
                const n=PAIN_SITE_CULPRIT_MAP.indexOf(site)+1, selected=site.id===selectedId;
                // Numbered pin with a large invisible hit circle; numbers match the region chips.
                return (
                  <g key={site.id} role="button" tabIndex={0} aria-label={`${n}. Tra cứu: ${site.shortName}`} aria-pressed={selected}
                    className="group cursor-pointer outline-none"
                    onClick={()=>onSelect(site.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect(site.id);}}}>
                    <title>{site.name}</title>
                    <path d={site.zoneD} fill={PIN} fillOpacity={selected?0.28:0.1} stroke={PIN} strokeWidth={selected?7:4}/>
                    <circle cx={site.pinX} cy={site.pinY} r={72} fill="transparent"/>
                    <circle cx={site.pinX} cy={site.pinY} r={50} fill="none" stroke={PIN_INK} strokeWidth={6} className="opacity-0 group-focus-visible:opacity-100"/>
                    <circle cx={site.pinX} cy={site.pinY} r={34} fill={selected?PIN:'#ffffff'} stroke={PIN} strokeWidth={6}/>
                    <text x={site.pinX} y={site.pinY} textAnchor="middle" dominantBaseline="central" fontSize={40} fontWeight={700}
                      fill={selected?'#ffffff':PIN} aria-hidden="true">{n}</text>
                  </g>
                );
              })}
            </svg>
          </figure>
        ))}
      </div>
      <p className="text-xs leading-5 text-slate">Vị trí triệu chứng không xác định cơ gây đau. Hình nền là bản vẽ lại lớp nông, không dùng để tìm cơ sâu hoặc vị trí ấn.</p>
      <MusclePlateCredit note="Vùng chọn do app vẽ để tra cứu triệu chứng; không mô tả vùng đau lan hoặc ranh giới cơ có nguồn."/>
    </section>
  );
}
