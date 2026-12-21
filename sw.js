// ホーム画面に追加するための最小限の仕組み（キャッシュはしないので、更新はすぐ反映されます）
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
