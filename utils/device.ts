// Readable device name sent with requests so "Login activity" shows real devices.
import * as Device from 'expo-device';

export const DEVICE_NAME =
  [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 120) || 'Mobile device';

export const deviceHeaders = { 'X-Device-Name': DEVICE_NAME };
