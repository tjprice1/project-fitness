const PREFIX='project-fitness:'+self.registration.scope+':';
const CACHE=PREFIX+'v5.1';
const ASSETS=['./','./index.html','./app.js?v=5.1','./scanner.js?v=5.1','./imports.js?v=5.1','./xlsx-import.js?v=5.1','./screenshot-import.js?v=5.1','./strong-import.js?v=5.1','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  const url=new URL(req.url);
  // Cache only the application shell, not unrelated pages or API responses.
  const isShell=ASSETS.some(path=>new URL(path,self.registration.scope).href===url.href);
  if(!isShell&&req.mode!=='navigate')return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(req,{cache:'no-cache'});
      if(response.ok&&isShell)await cache.put(req,response.clone());
      return response;
    }catch(error){
      const saved=await cache.match(req);
      if(saved)return saved;
      if(req.mode==='navigate'){const shell=await cache.match(new URL('./index.html',self.registration.scope));if(shell)return shell;}
      return Response.error();
    }
  })());
});
