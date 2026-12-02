export function updateURL(current){
 const source=new URL(current),target=new URL('./update.html',source);
 const access=source.searchParams.get('access');
 if(access)target.searchParams.set('access',access);
 return target.href;
}
