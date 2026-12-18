self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil(self.registration.showNotification(data.title || "화정초 로봇 체험",{
    body:data.body || "체험 순서가 되었습니다. 안내 장소로 와 주세요.",
    tag:"booking-" + (data.ticket || Date.now())
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const scope = self.registration.scope;
    const existing = windows.find(w => w.url.startsWith(scope));
    if (existing) return existing.focus();
    return self.clients.openWindow(scope);
  })());
});
