import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Platform } from '@ionic/angular';
import { PushNotifications, Token, PermissionStatus } from '@capacitor/push-notifications';
import { Device, DeviceInfo as CapacitorDeviceInfo } from '@capacitor/device';
import { Preferences } from '@capacitor/preferences';
import { environment } from '../../environments/environment';
import {
    DeviceRegistrationRequest,
    DeviceRegistrationResponse,
    DeviceLogoutRequest,
    DeviceLogoutResponse,
    DeviceInfo
} from '../interfaces/device.interfaces';
import {
    ActivateRequest,
    ActivateResponse,
    DeactivateRequest,
    DeactivateResponse
} from '../interfaces/sim.interfaces';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

/**
 * DeviceService - Quản lý luồng đăng ký thiết bị làm SMS Gateway
 *
 * Chức năng:
 * - Yêu cầu quyền thông báo
 * - Lấy FCM Token từ Firebase Cloud Messaging
 * - Lấy thông tin thiết bị (model, OS)
 * - Quản lý Client ID trong Preferences
 * - Gọi API đăng ký với Backend
 */
@Injectable({
    providedIn: 'root'
})
export class DeviceService {
    private readonly API_URL = `${environment.apiUrl}/api/v1/devices/register`;
    private readonly LOGOUT_API_URL = `${environment.apiUrl}/api/v1/devices/logout`;
    private readonly ACTIVATE_API_URL = `${environment.apiUrl}/api/v1/devices/activate`;
    private readonly DEACTIVATE_API_URL = `${environment.apiUrl}/api/v1/devices/deactivate`;
    private readonly CLIENT_ID_KEY = 'device_client_id';
    private readonly FCM_TOKEN_KEY = 'device_fcm_token';

    constructor(
        private http: HttpClient,
        private platform: Platform
    ) { }

    /**
     * Kiểm tra xem có đang chạy trên native platform không
     */
    isNativePlatform(): boolean {
        return this.platform.is('capacitor') && (this.platform.is('android') || this.platform.is('ios'));
    }

    /**
     * Yêu cầu quyền thông báo từ người dùng
     * @returns Promise<boolean> - true nếu được cấp quyền
     */
    async requestPermissions(): Promise<boolean> {
        try {
            const permStatus: PermissionStatus = await PushNotifications.requestPermissions();

            if (permStatus.receive === 'granted') {
                console.log('[DeviceService] Push notification permission granted');
                return true;
            } else {
                console.warn('[DeviceService] Push notification permission denied');
                return false;
            }
        } catch (error) {
            console.error('[DeviceService] Error requesting permissions:', error);
            throw new Error('Không thể yêu cầu quyền thông báo');
        }
    }

    /**
     * Lưu FCM Token vào Preferences
     * @param token - FCM Token
     */
    async saveFcmToken(token: string): Promise<void> {
        try {
            await Preferences.set({
                key: this.FCM_TOKEN_KEY,
                value: token
            });
            console.log('[DeviceService] FCM Token saved to storage');
        } catch (error) {
            console.error('[DeviceService] Error saving FCM token:', error);
        }
    }

    /**
     * Lấy FCM Token đã lưu từ Preferences
     * @returns Promise<string | null>
     */
    async getSavedFcmToken(): Promise<string | null> {
        try {
            const { value } = await Preferences.get({ key: this.FCM_TOKEN_KEY });
            if (value) {
                console.log('[DeviceService] Retrieved saved FCM token from storage');
            }
            return value;
        } catch (error) {
            console.error('[DeviceService] Error getting saved FCM token:', error);
            return null;
        }
    }

    /**
     * Đăng ký để nhận FCM Token
     * Chiến lược: Kiểm tra storage trước, nếu không có thì sử dụng token đã được lưu bởi global listener
     * @returns Promise<string> - FCM Token
     */
    async getFcmToken(): Promise<string> {
        // Kiểm tra xem đã có token lưu sẵn chưa
        const savedToken = await this.getSavedFcmToken();
        if (savedToken) {
            console.log('[DeviceService] Using saved FCM token');
            return savedToken;
        }

        // Nếu chưa có, đợi một chút rồi kiểm tra lại (có thể global listener đang xử lý)
        console.log('[DeviceService] No saved token found, waiting for global listener...');
        await new Promise(resolve => setTimeout(resolve, 2000)); // Đợi 2 giây

        const retryToken = await this.getSavedFcmToken();
        if (retryToken) {
            console.log('[DeviceService] Token received from global listener');
            return retryToken;
        }

        // Nếu vẫn không có, báo lỗi
        throw new Error('Không thể lấy FCM Token. Vui lòng kiểm tra kết nối mạng và thử lại.');
    }

    /**
     * Lấy thông tin thiết bị
     * @returns Promise<DeviceInfo>
     */
    async getDeviceInfo(): Promise<DeviceInfo> {
        try {
            const info: CapacitorDeviceInfo = await Device.getInfo();

            return {
                model: info.model,
                platform: info.platform,
                operatingSystem: info.operatingSystem,
                osVersion: info.osVersion,
                manufacturer: info.manufacturer
            };
        } catch (error) {
            console.error('[DeviceService] Error getting device info:', error);
            throw new Error('Không thể lấy thông tin thiết bị');
        }
    }

    /**
     * Lấy Client ID đã lưu từ Preferences
     * @returns Promise<string | null>
     */
    async getClientId(): Promise<string | null> {
        try {
            const { value } = await Preferences.get({ key: this.CLIENT_ID_KEY });
            console.log('[DeviceService] Retrieved clientId:', value);
            return value;
        } catch (error) {
            console.error('[DeviceService] Error getting clientId:', error);
            return null;
        }
    }

    /**
     * Lưu Client ID vào Preferences
     * @param clientId - Client ID từ Backend
     */
    async saveClientId(clientId: string): Promise<void> {
        try {
            await Preferences.set({
                key: this.CLIENT_ID_KEY,
                value: clientId
            });
            console.log('[DeviceService] ClientId saved:', clientId);
        } catch (error) {
            console.error('[DeviceService] Error saving clientId:', error);
            throw new Error('Không thể lưu Client ID');
        }
    }

    /**
     * Gọi API đăng ký thiết bị với Backend
     * @param request - DeviceRegistrationRequest
     * @returns Observable<DeviceRegistrationResponse>
     */
    private callRegisterApi(request: DeviceRegistrationRequest): Observable<DeviceRegistrationResponse> {
        console.log('[DeviceService] Calling register API:', this.API_URL);
        console.log('[DeviceService] Request body:', JSON.stringify(request, null, 2));

        return this.http.post<DeviceRegistrationResponse>(this.API_URL, request).pipe(
            map(response => {
                console.log('[DeviceService] API response:', response);
                return response;
            }),
            catchError((error: HttpErrorResponse) => {
                console.error('[DeviceService] API error:', error);

                let errorMessage = 'Lỗi kết nối với server';

                if (error.status === 0) {
                    errorMessage = 'Không thể kết nối tới server. Kiểm tra kết nối mạng.';
                } else if (error.status === 400) {
                    errorMessage = 'Dữ liệu không hợp lệ';
                } else if (error.status === 500) {
                    errorMessage = 'Lỗi server nội bộ';
                }

                return throwError(() => new Error(errorMessage));
            })
        );
    }

    /**
     * Thực hiện toàn bộ luồng đăng ký thiết bị
     * @param userId - ID của người dùng (từ auth service)
     * @returns Promise<DeviceRegistrationResponse>
     */
    async registerDevice(userId: string): Promise<DeviceRegistrationResponse> {
        // Bước 1: Kiểm tra platform
        if (!this.isNativePlatform()) {
            throw new Error('Tính năng này chỉ hoạt động trên thiết bị Android/iOS');
        }

        console.log('[DeviceService] Starting device registration for user:', userId);

        // Bước 2: Lấy FCM Token (từ storage hoặc từ global listener)
        const fcmToken = await this.getFcmToken();

        // Bước 3: Lấy thông tin thiết bị
        const deviceInfo = await this.getDeviceInfo();

        // Bước 4: Lấy Client ID (nếu có)
        const clientId = await this.getClientId();

        // Bước 5: Tạo request
        const request: DeviceRegistrationRequest = {
            clientId,
            userId,
            fcmToken,
            deviceInfo
        };

        // Bước 6: Gọi API
        return new Promise((resolve, reject) => {
            this.callRegisterApi(request).subscribe({
                next: async (response) => {
                    // Bước 7: Lưu Client ID từ response
                    if (response.clientId) {
                        await this.saveClientId(response.clientId);
                    }
                    console.log('[DeviceService] Device registration successful!');
                    resolve(response);
                },
                error: (error) => {
                    console.error('[DeviceService] Device registration failed:', error);
                    reject(error);
                }
            });
        });
    }

    /**
     * Xóa Client ID đã lưu (dùng khi logout)
     */
    async clearClientId(): Promise<void> {
        try {
            await Preferences.remove({ key: this.CLIENT_ID_KEY });
            console.log('[DeviceService] ClientId cleared');
        } catch (error) {
            console.error('[DeviceService] Error clearing clientId:', error);
        }
    }

    /**
     * Đăng xuất - GIỮ LẠI client_id để login lại dùng thiết bị cũ
     * @returns Promise<DeviceLogoutResponse>
     */
    async logout(): Promise<DeviceLogoutResponse> {
        console.log('[DeviceService] Starting logout process (keeping client_id)...');

        // Lấy Client ID
        const clientId = await this.getClientId();

        if (!clientId) {
            console.warn('[DeviceService] No clientId found');
            return {
                success: true,
                message: 'Đăng xuất thành công (không có clientId)'
            };
        }

        // Tạo request
        const request: DeviceLogoutRequest = {
            clientId
        };

        return new Promise((resolve, reject) => {
            console.log('[DeviceService] Calling logout API:', this.LOGOUT_API_URL);
            console.log('[DeviceService] Request:', JSON.stringify(request, null, 2));

            this.http.post<DeviceLogoutResponse>(this.LOGOUT_API_URL, request).pipe(
                map(response => {
                    console.log('[DeviceService] Logout API response:', response);
                    return response;
                }),
                catchError((error: HttpErrorResponse) => {
                    console.error('[DeviceService] Logout API error:', error);

                    let errorMessage = 'Lỗi khi đăng xuất';

                    if (error.status === 0) {
                        errorMessage = 'Không thể kết nối tới server';
                    } else if (error.status === 404) {
                        errorMessage = 'Client ID không tồn tại';
                    } else if (error.status === 500) {
                        errorMessage = 'Lỗi server';
                    }

                    return throwError(() => new Error(errorMessage));
                })
            ).subscribe({
                next: async (response) => {
                    // KHÔNG xóa Client ID - giữ lại để login lại dùng
                    console.log('[DeviceService] Logout successful! Client ID preserved:', clientId);
                    resolve(response);
                },
                error: async (error) => {
                    // Không xóa Client ID ngay cả khi API lỗi
                    console.warn('[DeviceService] Logout API failed but client ID preserved:', error);
                    reject(error);
                }
            });
        });
    }

    /**
     * Kích hoạt Gateway với SIM được chọn
     * @param clientId - Client ID của thiết bị
     * @param fcmToken - FCM Token hiện tại
     * @param slotIndex - Slot index của SIM được chọn (0 hoặc 1)
     * @returns Promise<ActivateResponse>
     */
    async activateGateway(clientId: string, fcmToken: string, slotIndex: number): Promise<ActivateResponse> {
        const request: ActivateRequest = {
            clientId,
            fcmToken,
            slotIndex: slotIndex
        };

        return new Promise((resolve, reject) => {
            console.log('[DeviceService] Kích hoạt gateway:', this.ACTIVATE_API_URL);
            console.log('[DeviceService] Request:', JSON.stringify(request, null, 2));

            this.http.post<ActivateResponse>(this.ACTIVATE_API_URL, request).pipe(
                map(response => {
                    console.log('[DeviceService] Kích hoạt gateway thành công:', response);
                    return response;
                }),
                catchError((error: HttpErrorResponse) => {
                    console.error('[DeviceService] Lỗi kích hoạt gateway:', error);

                    let errorMessage = 'Không thể kích hoạt gateway';

                    if (error.status === 0) {
                        errorMessage = 'Không thể kết nối tới server';
                    } else if (error.status === 400) {
                        errorMessage = 'Dữ liệu không hợp lệ';
                    } else if (error.status === 404) {
                        errorMessage = 'Client ID hoặc SIM không tồn tại';
                    } else if (error.status === 500) {
                        errorMessage = 'Lỗi server';
                    }

                    return throwError(() => new Error(errorMessage));
                })
            ).subscribe({
                next: (response) => {
                    resolve(response);
                },
                error: (error) => {
                    reject(error);
                }
            });
        });
    }

    /**
     * Tắt Gateway
     * @param clientId - Client ID của thiết bị
     * @returns Promise<DeactivateResponse>
     */
    async deactivateGateway(clientId: string): Promise<DeactivateResponse> {
        const request: DeactivateRequest = {
            clientId
        };

        return new Promise((resolve, reject) => {
            console.log('[DeviceService] Tắt gateway:', this.DEACTIVATE_API_URL);
            console.log('[DeviceService] Request:', JSON.stringify(request, null, 2));

            this.http.post<DeactivateResponse>(this.DEACTIVATE_API_URL, request).pipe(
                map(response => {
                    console.log('[DeviceService] Tắt gateway thành công:', response);
                    return response;
                }),
                catchError((error: HttpErrorResponse) => {
                    console.error('[DeviceService] Lỗi tắt gateway:', error);

                    let errorMessage = 'Không thể tắt gateway';

                    if (error.status === 0) {
                        errorMessage = 'Không thể kết nối tới server';
                    } else if (error.status === 404) {
                        errorMessage = 'Client ID không tồn tại';
                    } else if (error.status === 500) {
                        errorMessage = 'Lỗi server';
                    }

                    return throwError(() => new Error(errorMessage));
                })
            ).subscribe({
                next: (response) => {
                    resolve(response);
                },
                error: (error) => {
                    reject(error);
                }
            });
        });
    }
}
