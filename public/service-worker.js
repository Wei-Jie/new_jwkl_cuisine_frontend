self.addEventListener('push', function(event) {
  if (event.data) {
    try {
      const payload = event.data.json();
      const title = payload.title || '小灶私廚';
      const options = {
        body: payload.body || '',
        icon: '/pic/chef_mascot_transparent.png',
        badge: '/pic/chef_mascot_transparent.png',
        data: {
          click_action: payload.click_action || '/#/admin-portal-xyz'
        }
      };
      
      event.waitUntil(
        self.registration.showNotification(title, options)
      );
    } catch (e) {
      const text = event.data.text();
      event.waitUntil(
        self.registration.showNotification('小灶私廚', {
          body: text,
          icon: '/pic/chef_mascot_transparent.png',
          badge: '/pic/chef_mascot_transparent.png'
        })
      );
    }
  }
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  
  const rawAction = event.notification.data && event.notification.data.click_action
    ? String(event.notification.data.click_action)
    : '/#/admin-portal-xyz';
  // 僅允許站內相對路徑或同源網址，防範開放重導向
  let clickAction = '/#/admin-portal-xyz';
  try {
    const resolved = new URL(rawAction, self.location.origin);
    if (resolved.origin === self.location.origin) {
      clickAction = resolved.pathname + resolved.search + resolved.hash;
    }
  } catch (e) {
    clickAction = '/#/admin-portal-xyz';
  }
    
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus().then(function(focusedClient) {
            if (focusedClient.navigate) {
              return focusedClient.navigate(clickAction);
            }
          });
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(clickAction);
      }
    })
  );
});
