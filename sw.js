const CACHE_NAME = "peopledesk-shell-v1";
self.addEventListener("install", (event) => { self.skipWaiting(); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });
// PeopleDesk is an online HRIS: always request live pages and API data from production.
// Do not cache authenticated pages, employee records, attendance photos, or API responses.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(fetch(request));
});
