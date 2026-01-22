export interface DeviceInfo {
  model: string;
  platform: string;
  operatingSystem: string;
  osVersion: string;
  manufacturer: string;
}

export interface DeviceRegistrationRequest {
  clientId: string | null;
  userId: string;
  fcmToken: string;
  deviceInfo: DeviceInfo;
}

export interface DeviceRegistrationResponse {
  clientId: string;
  message: string;
  success: boolean;
}

export interface DeviceLogoutRequest {
  clientId: string;
}

export interface DeviceLogoutResponse {
  message: string;
  success: boolean;
}
