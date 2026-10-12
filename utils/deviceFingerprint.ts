import * as Device from 'expo-device';
import * as Application from 'expo-application';

export async function getDeviceFingerprint() {
  const fingerprint = {
    deviceId: Application.getAndroidId() || (await Application.getIosIdForVendorAsync()) || 'unknown',
    brand: Device.brand,
    model: Device.modelName,
    osVersion: Device.osVersion,
    deviceType: Device.deviceType,
    manufacturer: Device.manufacturer,
    totalMemory: Device.totalMemory,
  };
  return JSON.stringify(fingerprint);
}
