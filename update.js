// Fallback update page (also used to repair an app that won't open).
import {latestBuild,installAppUpdate} from './app-update.js';
const button=document.querySelector('#apply'),status=document.querySelector('#status');
document.querySelector('#return-app').href='./';
button.onclick=async()=>{
  button.disabled=true;status.textContent='Downloading the update…';
  try{
    await installAppUpdate(await latestBuild());
    status.textContent='App updated. Downloading your latest checklists…';
    try{const {updateChecklists}=await import('./library-update.js?t='+Date.now());await updateChecklists();}catch(e){status.textContent='App updated. Checklists: '+e.message;await new Promise(r=>setTimeout(r,2500));}
    location.replace('./');
  }catch(error){status.textContent=error.message;button.disabled=false;}
};
