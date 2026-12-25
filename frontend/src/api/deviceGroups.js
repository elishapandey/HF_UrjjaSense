// Zones that are device groups, shown by the LEDs on the ESP32. Same ids as backend/seed.py.
export const DEVICE_TYPES = { 8: 'ac', 2: 'fan', 3: 'bulb', 5: 'tv' };

export const isDeviceGroup = (zone) => zone.id in DEVICE_TYPES;
