// Run before styles load to avoid a light first frame when reopening at night.
//
// Auto switches to Night at local sunset and back to Day at sunrise, calculated on the device
// from a saved approximate location (standard sunrise equation; no network needed). Without a
// saved location, Auto uses the fixed 06:00–18:00 schedule. The theme is chosen on launch and
// when returning to the app, never while you're using a checklist.
(() => {
  const key='flitechek.theme.v1', placeKey='flitechek.sunplace.v1';
  let preference='auto';
  try { preference=localStorage.getItem(key)||'auto'; } catch {}
  if(!['auto','day','night'].includes(preference))preference='auto';

  // Sunrise and sunset for the local calendar day of `date` at latitude/longitude (degrees,
  // east positive). Accurate to about a minute. Returns {sunrise, sunset} as Dates, or
  // {polar:'day'|'night'} when the sun doesn't rise or set that day.
  const rad=Math.PI/180,toJulian=ms=>ms/86400000+2440587.5,fromJulian=j=>new Date((j-2440587.5)*86400000);
  function sunTimes(date,lat,lon){
    // Anchor on the calendar date itself (UTC noon), not the phone's local noon, so a phone in a
    // different time zone from the saved location can't pick the wrong day.
    const n=Math.round(toJulian(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate(),12))-2451545.0009+lon/360);
    const meanNoon=2451545.0009-lon/360+n;
    const M=((357.5291+0.98560028*(meanNoon-2451545))%360+360)%360*rad;
    const C=1.9148*Math.sin(M)+0.02*Math.sin(2*M)+0.0003*Math.sin(3*M);
    const L=((M/rad+C+180+102.9372)%360)*rad;
    const transit=meanNoon+0.0053*Math.sin(M)-0.0069*Math.sin(2*L);
    const declination=Math.asin(Math.sin(L)*Math.sin(23.4397*rad));
    const cosHour=(Math.sin(-0.833*rad)-Math.sin(lat*rad)*Math.sin(declination))/(Math.cos(lat*rad)*Math.cos(declination));
    if(cosHour>1)return {polar:'night'};
    if(cosHour<-1)return {polar:'day'};
    const half=Math.acos(cosHour)/rad/360;
    return {sunrise:fromJulian(transit-half),sunset:fromJulian(transit+half)};
  }
  function place(){
    try{const p=JSON.parse(localStorage.getItem(placeKey));
      return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180?p:null;}catch{return null;}
  }
  function isNight(now){
    const p=place();
    if(p){
      // Day = inside yesterday's, today's or tomorrow's sunrise→sunset window. Checking all
      // three keeps the answer right around midnight and across time-zone differences.
      const days=[-1,0,1].map(o=>sunTimes(new Date(now.getFullYear(),now.getMonth(),now.getDate()+o),p.lat,p.lon));
      if(days[1].polar)return days[1].polar==='night';
      return !days.some(t=>!t.polar&&now>=t.sunrise&&now<t.sunset);
    }
    const hour=now.getHours();return hour>=18||hour<6;
  }
  function apply(){
    const night=preference==='night'||(preference==='auto'&&isNight(new Date()));
    document.documentElement.dataset.theme=night?'night':'day';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',night?'#080303':'#f6f8f7');
  }
  // Ask the device where it is. Rounded to 2 decimals (about 1 km) — plenty for sunset, and it
  // isn't stored any more precisely than that. GPS works without a signal.
  function locate({fresh=false}={}){
    return new Promise((resolve,reject)=>{
      if(typeof navigator==='undefined'||!navigator.geolocation){reject(new Error('Location is not available on this device.'));return;}
      navigator.geolocation.getCurrentPosition(pos=>{
        const p={lat:Math.round(pos.coords.latitude*100)/100,lon:Math.round(pos.coords.longitude*100)/100,at:Date.now()};
        try{localStorage.setItem(placeKey,JSON.stringify(p));}catch{}
        if(preference==='auto')apply();resolve(p);
      },error=>reject(new Error(error.code===1?'Location permission was not given.':'Location could not be found right now.')),
      {enableHighAccuracy:false,timeout:15000,maximumAge:fresh?0:3600000});
    });
  }
  // Refresh a saved location at most twice a day, and only if permission is already granted —
  // never a surprise permission prompt.
  async function refreshQuietly(){
    const p=place();if(!p||Date.now()-p.at<12*3600000)return;
    try{const status=await navigator.permissions?.query({name:'geolocation'});if(status?.state==='granted')await locate();}catch{}
  }
  window.fliteTheme={
    get preference(){return preference;},
    set(value){if(!['auto','day','night'].includes(value))return;localStorage.setItem(key,value);preference=value;apply();},
    get place(){return place();},
    today(){const p=place();return p?sunTimes(new Date(),p.lat,p.lon):null;},
    locate,
    forget(){try{localStorage.removeItem(placeKey);}catch{}apply();},
    sunTimes,
  };
  // Follow sunrise/sunset (or local time) on launch/resume, without timed changes while using a checklist.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&preference==='auto'){apply();refreshQuietly();}});
  apply();refreshQuietly();
})();
