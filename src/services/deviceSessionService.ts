export function getOrCreateDeviceId(): string {
  try {
    let deviceId = localStorage.getItem('vidypath_device_id');
    if (!deviceId) {
      deviceId = 'dev_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
      localStorage.setItem('vidypath_device_id', deviceId);
    }
    return deviceId;
  } catch (e) {
    return 'dev_fallback_' + Math.random().toString(36).substring(2, 8);
  }
}

export function getDeviceLabel(): string {
  try {
    const ua = navigator.userAgent;
    let browser = 'Browser';
    if (ua.includes('Firefox')) browser = 'Firefox';
    else if (ua.includes('Edg')) browser = 'Edge';
    else if (ua.includes('Chrome')) browser = 'Chrome';
    else if (ua.includes('Safari')) browser = 'Safari';

    let os = 'Device';
    if (ua.includes('Win')) os = 'Windows';
    else if (ua.includes('Mac')) os = 'macOS';
    else if (ua.includes('Linux')) os = 'Linux';
    else if (ua.includes('Android')) os = 'Android';
    else if (ua.includes('like Mac')) os = 'iOS';

    return `${browser} on ${os}`;
  } catch (e) {
    return 'Web Browser';
  }
}
