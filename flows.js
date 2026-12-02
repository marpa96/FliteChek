// Briefs and flows: how one checklist points to another.
import {matchesValue} from './profile.js';

// ---------- briefs ----------
// An item like "Emergency brief: [Engine failure during takeoff roll](flitechek:brief/engine-failure-during-takeoff-roll)"
// opens that checklist in brief mode. Finishing the brief checks the item.
const BRIEF=/\[([^\]]+)\]\(flitechek:brief\/([a-z0-9][a-z0-9-]*)\)/i;
export function briefLink(text){const m=String(text).match(BRIEF);return m?{label:m[1],procedure:m[2].toLowerCase()}:null;}
export const briefText=text=>String(text).replace(BRIEF,'**$1**');

// Pick the checklist a brief or flow step means: same procedure, fits today's filters, the
// variant you last used first.
export function pickChecklist(state,procedure,applies,{emergency=null}={}){
  const candidates=state.checklists.filter(c=>!c.retired&&(c.metadata?.procedure??c.title)===procedure&&(emergency===null||c.emergency===emergency));
  const fitting=candidates.filter(c=>applies(c,state.flightProfile));
  const pool=fitting.length?fitting:[];
  return pool.find(c=>c.id===state.preferred?.[c.title])??pool[0]??null;
}

// ---------- flows ----------
const flowApplies=(flow,profile={})=>matchesValue(flow.aircraft_models,profile.aircraft_models)&&matchesValue(flow.flight_rules,profile.flight_rules);
/**
 * What comes after the active checklist in your flow.
 * Returns null when the checklist isn't in any flow (the caller falls back to library order),
 * otherwise {flow, options:[checklists...]} — options is empty at the end of the flow.
 * Steps with nothing that fits today's filters are skipped.
 */
export function flowNext(state,applies){
  const c=state.checklists.find(c=>c.id===state.active);if(!c||c.emergency)return null;
  const procedure=c.metadata?.procedure??c.title;
  const flows=(state.flows||[]).filter(f=>flowApplies(f,state.flightProfile));
  flows.sort((a,b)=>(b.id===state.activeFlow)-(a.id===state.activeFlow));
  for(const flow of flows){
    const at=flow.steps.findIndex(step=>step.includes(procedure));if(at<0)continue;
    for(const step of flow.steps.slice(at+1)){
      const options=step.map(p=>pickChecklist(state,p,applies,{emergency:false})).filter(Boolean);
      if(options.length)return {flow,options};
    }
    return {flow,options:[]};
  }
  return null;
}
export function validFlows(value){
  return value===undefined||value===null||(Array.isArray(value)&&value.every(f=>f&&typeof f.id==='string'&&typeof f.title==='string'&&Array.isArray(f.steps)&&f.steps.every(s=>Array.isArray(s)&&s.every(p=>typeof p==='string'))));
}
