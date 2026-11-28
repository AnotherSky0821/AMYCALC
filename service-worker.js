const CACHE_PREFIX = "amycalc:" + self.registration.scope + ":";
const CACHE_NAME = CACHE_PREFIX + "v28";
const FILES = ["./","./index.html","./style.css","./app.js","./history.js","./manifest.json","./icons/icon-192.png","./icons/icon-512.png"];
self.addEventListener("install", event => {
 event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES.map(url => new Request(url,{cache:'reload'})))));
});
self.addEventListener("activate", event => {
 event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)))));
});
self.addEventListener("fetch", event => {
 if(event.request.method !== "GET" || !event.request.url.startsWith(self.registration.scope)) return;
 event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(event.request)).then(response => response || fetch(event.request)));
});
