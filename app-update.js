// One-tap app updates. The app is hosted on GitHub Pages, so this works anywhere with internet.
// Your checklists, progress and settings live on the phone and are never touched by an app update.
export async function latestBuild(){
  const response=await fetch('./release.json?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Could not check for an app update ('+response.status+').');
  const build=String((await response.json()).build);if(!/^\d+$/.test(build))throw new Error('The update information is damaged.');
  return build;
}
export const isNewer=(latest,current)=>Number(latest)>Number(current);
export async function installAppUpdate(expected){
  if(!('serviceWorker' in navigator))throw new Error('This browser can’t install app updates.');
  const registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
  await registration.update();
  const end=Date.now()+30000;
  while(registration.installing&&Date.now()<end)await new Promise(r=>setTimeout(r,200));
  if(registration.installing)throw new Error('The download is taking too long. Try again on a better connection.');
  if(registration.waiting){
    const waiting=registration.waiting;
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('The update didn’t switch on. Try again.')),15000);
      waiting.addEventListener('statechange',()=>{if(waiting.state==='activated'){clearTimeout(timer);resolve();}else if(waiting.state==='redundant'){clearTimeout(timer);reject(new Error('The update failed. Your checklists are untouched.'));}});
      waiting.postMessage({type:'APPLY_UPDATE'});
    });
  }
  const installed=await new Promise((resolve,reject)=>{
    const channel=new MessageChannel(),timer=setTimeout(()=>reject(new Error('Couldn’t confirm the new version. Try again.')),5000);
    channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(String(e.data.build));};
    (registration.active||navigator.serviceWorker.controller)?.postMessage({type:'GET_BUILD'},[channel.port2]);
  });
  // GitHub can take a few minutes to hand out a new release everywhere.
  if(isNewer(expected,installed))throw new Error(`Build ${expected} is still on its way from GitHub. Try again in a few minutes.`);
  return installed;
}
