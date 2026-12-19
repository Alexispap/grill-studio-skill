import {alle,entscheidungenAn} from './bausteine.js';
import {h} from './element.js';
import {fensterDerScreens} from './gestaltungswerte.js';
import {gestaltetZeichnen} from './gestaltung.js';

/** @param {string} de @param {string} en */
export const lang=(de,en)=>document.documentElement.lang==='en'?en:de;
/** @param {string} text @param {()=>void} run @param {string} [cls] */
export const action=(text,run,cls='')=>h('button',{class:cls,onclick:run},text);
/** @param {string} title */
export function sheet(title){
  const dialog=document.createElement('dialog');
  dialog.className='werkstatt';
  dialog.setAttribute('aria-label',title);
  const close=action(lang('Schließen','Close'),()=>dialog.close());
  dialog.append(h('header',{},h('h2',{},title),close));
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
  return dialog;
}
/** @typedef {import('../src/rundendaten.js').Entwurf} Plan */
/** @typedef {NonNullable<Plan['testlauf']>[number]} Step */
/** @type {NonNullable<Plan['gestaltung']>} */
const standard={
  stimmung:{wert:'Ruhig'},farbe:{wert:{name:'Tinte',wert:'#25252c'}},modus:{wert:'hell'},
  schrift:{wert:'editorial'},kanten:{wert:'sanft'},flaechen:{wert:'farbe'},dichte:{wert:'ausgewogen'}
};

/** Pick the actual window before applying the design. A design reference is not a navigation target.
 * @param {Plan} plan @param {string} [id] @param {string} [target] */
export function windowFor(plan,id,target){
  const windows=fensterDerScreens(plan.bausteine);
  const explicit=windows.find(x=>x.fenster.id===target);
  if(explicit)return explicit;
  if(id){
    const ref=plan.testlauf?.find(s=>s.entscheidung===id)?.fenster;
    if(ref)return windows.find(x=>x.fenster.id===ref);
    const related=windows.find(x=>[...alle([x.fenster])].some(({baustein})=>entscheidungenAn(baustein).includes(id)));
    if(related)return related;
    const screen=windows.find(x=>x.schritt.entscheidung===id);
    if(screen)return screen;
    if(plan.gestaltung && Object.values(plan.gestaltung).some(x=>typeof x==='object'&&x.entscheidung===id))
      return windows.find(x=>x.fenster.id===plan.gestaltung?.fenster)??windows[0];
    if(windows.length>1)return undefined;
  }
  return windows[0];
}

/** @param {Plan} plan @param {string} [id] @param {string} [target] */
export function mock(plan,id,target){
  const selected=windowFor(plan,id,target);
  const box=h('div',{class:'mini product-view'},h('div',{class:'bogen'}));
  if(!selected){
    const notes=plan.steckbrief.filter(s=>id===s.entscheidung);
    box.append(...notes.map(s=>h('p',{},s.text)));
    if(!notes.length)box.append(h('p',{},lang('Keine eigene Ansicht für diese Entscheidung','No separate screen for this decision')));
    return box;
  }
  const {fenster}=selected;
  const design={...(plan.gestaltung??standard),fenster:fenster.id};
  const view=gestaltetZeichnen({...plan,gestaltung:design},'entworfen',true);
  if(view){
    box.dataset.window=fenster.id;
    box.classList.toggle('phone',fenster.art==='handy');
    box.firstElementChild?.append(view);
    if(id)for(const part of box.querySelectorAll('[data-entscheidung]'))
      if(part.getAttribute('data-entscheidung')===id)part.setAttribute('data-diff','');
  }
  return box;
}

/** @param {Plan} plan @param {string} [id] @param {string} [saved] @param {(value:string)=>void} [remember] */
export function product(plan,id,saved,remember){
  const windows=fensterDerScreens(plan.bausteine);
  const root=h('div',{class:'product'});
  const selected=windowFor(plan,id,saved)??windows[0];
  const nav=h('nav',{class:'screen-nav','aria-label':lang('Ansichten','Screens')});
  const body=h('div',{class:'product-body'});
  const label=lang('Ansicht','Screen');
  const picker=/** @type {HTMLSelectElement} */(h('select',{'aria-label':label}));
  const indexText=h('span',{class:'screen-count'});
  const title=h('span',{class:'screen-title'});
  const prev=action('‹',()=>move(picker.selectedIndex-1),'back-screen');
  const next=action('›',()=>move(picker.selectedIndex+1),'next-screen');
  prev.setAttribute('aria-label',lang('Vorherige Ansicht','Previous screen'));
  next.setAttribute('aria-label',lang('Nächste Ansicht','Next screen'));
  const names=windows.map(({schritt,fenster})=>(schritt.kinder?.length===1?schritt.titel:fenster.titel??schritt.titel)||label);
  /** @param {number} index */
  function move(index){
    const row=windows[index];
    if(!row)return;
    remember?.(row.fenster.id);
    show(index);
  }
  /** @param {number} index */
  function show(index){
    const row=windows[index];
    if(!row)return;
    picker.selectedIndex=index;
    prev.toggleAttribute('disabled',index===0);
    next.toggleAttribute('disabled',index===windows.length-1);
    title.textContent=names[index]??label;
    indexText.textContent=(index+1)+' / '+windows.length;
    const view=mock(plan,id,row.fenster.id);
    body.replaceChildren(view);
    body.scrollTop=0;
    root.dispatchEvent(new CustomEvent('angeordnet',{bubbles:true}));

    const reveal=()=>{
      if(!body.isConnected)return;
      const diff=view.querySelector('[data-diff]');
      const bounds=body.getBoundingClientRect();
      const rect=diff?.getBoundingClientRect();
      if(rect&&(rect.bottom>bounds.bottom||rect.top<bounds.top))body.scrollTop+=rect.top-bounds.top-(bounds.height-rect.height)/2;
    };
    requestAnimationFrame(reveal);
    const observer=new ResizeObserver(reveal);
    observer.observe(body);
    observer.observe(view);
    const stop=new MutationObserver(()=>{
      if(!view.isConnected){observer.disconnect();stop.disconnect()}
    });
    stop.observe(document.body,{childList:true,subtree:true});
  }
  if(windows.length>1){
    names.forEach((name,i)=>picker.add(new Option((i+1)+' · '+name,String(i))));
    picker.onchange=()=>move(picker.selectedIndex);
    nav.addEventListener('keydown',e=>{
      if(e instanceof KeyboardEvent && e.target!==picker && ['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();
        move(picker.selectedIndex+(e.key==='ArrowRight'?1:-1));
      }
    });
    nav.append(prev,h('label',{class:'screen-choice'},indexText,title,h('span',{'aria-hidden':'true'},'⌄'),picker),next);
    root.append(nav);
  }
  root.append(body);
  show(selected?windows.findIndex(x=>x.fenster.id===selected.fenster.id):0);
  return root;
}

/** @param {Plan} plan */
export function play(plan){
  /** @type {Step[]} */
  const steps=plan.testlauf?.length?plan.testlauf:fensterDerScreens(plan.bausteine).map(({schritt,fenster})=>({
    aktion:schritt.titel||lang('Weiter','Next'),ergebnis:typeof schritt.text==='string'?schritt.text:'',fenster:fenster.id
  }));
  const d=sheet(lang('Ablauf testen','Try the flow'));
  const stage=h('section',{class:'probe'});
  d.append(stage);
  /** @param {HTMLElement} preview @param {Step} step @param {()=>void} activate */
  function bind(preview,step,activate){
    const buttons=[...preview.querySelectorAll('.k-button')];
    const trigger=buttons.find(b=>b.textContent?.trim()===step.aktion)??buttons.find(b=>b.getAttribute('data-entscheidung')===step.entscheidung);
    for(const part of buttons){
      if(part!==trigger){part.setAttribute('aria-disabled','true');continue}
      part.setAttribute('tabindex','0');part.setAttribute('role','button');
      part.addEventListener('click',()=>activate());
      part.addEventListener('keydown',ev=>{
        if(ev instanceof KeyboardEvent && ['Enter',' '].includes(ev.key)){ev.preventDefault();activate()}
      });
    }
  }
  /** @param {number} i */
  function run(i,activate=false){
    const step=steps[i];
    if(!step)return;
    const panel=h('div',{class:'probe-panel'},h('small',{},lang('Simulation','Simulation')+' · '+(i+1)+' / '+steps.length));
    const actions=h('div',{class:'play-actions'});
    const preview=mock(plan,step.entscheidung,step.fenster);
    /** @param {string} outcome @param {boolean} ok @param {string} [to] */
    function finish(outcome,ok,to){
      const next=to&&windowFor(plan,undefined,to);
      const result=next?mock(plan,undefined,to):h('div',{class:'result-screen'},
        h('small',{},ok?lang('Ergebnis','Result'):lang('Sonderfall','Exception')),h('h3',{},outcome));
      const key=ok&&i+1<steps.length?lang('Weiter','Continue'):ok?lang('Von vorn','Restart'):lang('Erneut versuchen','Retry');
      const advance=()=>run(ok?(i+1)%steps.length:i);
      const confirmation=action(key,advance,'primary');
      if(!next)result.append(confirmation);
      else {
        const index=ok?(i+1)%steps.length:i;
        const following=steps[index];
        if(following&&windowFor(plan,following.entscheidung,following.fenster)?.fenster.id===to)
          bind(result,following,()=>run(index,true));
        else for(const button of result.querySelectorAll('.k-button'))button.setAttribute('aria-disabled','true');
      }
      actions.replaceChildren(h('p',{role:'status'},next?outcome:step?.aktion??''),action(key,advance,'primary'));
      if(ok&&i+1===steps.length)actions.append(action(lang('Fertig','Done'),()=>d.close()));
      stage.replaceChildren(result,panel);
      actions.querySelector('button')?.focus();
    }
    const start=action(step.aktion,()=>finish(step.ergebnis,true,step.ziel),'primary');
    actions.append(start);
    if(step.sonderfaelle?.length)actions.append(h('small',{},lang('Sonderfall prüfen','Test another outcome')),
      ...step.sonderfaelle.map(f=>action(f.fall,()=>finish(f.ergebnis,false,f.ziel))));
    panel.append(actions);
    if(i)panel.append(action(lang('Zurück','Back'),()=>run(i-1)));
    bind(preview,step,()=>start.click());
    stage.replaceChildren(preview,panel);
    if(activate)start.click();else start.focus();
  }
  run(0);
}
