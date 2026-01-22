import { Injectable } from '@angular/core';
import {
    PushNotifications,
    PushNotificationSchema,
    ActionPerformed
} from '@capacitor/push-notifications';
import { Platform } from '@ionic/angular';
import { GatewayStateService } from './gateway-state.service';
import { SmsService, SmsData } from './sms.service';

/**
 * Interface cho SMS Data từ Push Notification
 */
interface SmsDataPayload {
    task_id: string;
    phone: string;
    body: string;
    sim_slot: string;
}

/**
 * PushNotificationService - Xử lý Data Messages từ Firebase Cloud Messaging
 * 
 * Chức năng:
 * - Lắng nghe push notification khi app đang chạy (foreground)
 * - Lắng nghe push notification khi app đang ở background
 * - Trích xuất dữ liệu SMS từ notification payload
 * - Gọi SMS Service để gửi tin nhắn
 */
@Injectable({
    providedIn: 'root'
})
export class PushNotificationService {

    constructor(
        private platform: Platform,
        private gatewayStateService: GatewayStateService,
        private smsService: SmsService
    ) { }

    /**
     * Khởi tạo listeners cho push notifications
     * Gọi method này trong app.component.ts sau khi platform ready
     */
    async initializePushNotificationListeners(): Promise<void> {
        // Chỉ chạy trên native platform
        if (!this.platform.is('capacitor')) {
            console.log('[PushNotificationService] Not running on native platform, skipping initialization');
            return;
        }

        console.log('[PushNotificationService] Initializing push notification listeners...');

        // Listener cho notification nhận được khi app đang mở (foreground)
        await PushNotifications.addListener(
            'pushNotificationReceived',
            (notification: PushNotificationSchema) => {
                console.log('[PushNotificationService] Push notification received (FOREGROUND)');
                console.log('[PushNotificationService] Notification:', JSON.stringify(notification, null, 2));

                // Xử lý data message
                this.handleDataMessage(notification.data);
            }
        );

        // Listener cho notification được tap khi app ở background/killed
        await PushNotifications.addListener(
            'pushNotificationActionPerformed',
            (notification: ActionPerformed) => {
                console.log('[PushNotificationService] Push notification action performed (BACKGROUND/KILLED)');
                console.log('[PushNotificationService] Notification:', JSON.stringify(notification, null, 2));

                // Xử lý data message
                this.handleDataMessage(notification.notification.data);
            }
        );

        console.log('[PushNotificationService] Push notification listeners initialized successfully');
    }

    /**
     * Xử lý Data Message từ notification
     * @param data - Data payload từ FCM
     */
    private handleDataMessage(data: any): void {
        if (!data) {
            console.warn('[PushNotificationService] No data in notification payload');
            return;
        }

        // Kiểm tra trạng thái gateway trước khi xử lý
        const isRunning = this.gatewayStateService.isRunning();
        if (!isRunning) {
            console.log('[PushNotificationService] Gateway đang tạm dừng, không xử lý lệnh');
            console.log('[PushNotificationService] Data bị bỏ qua:', data);
            return;
        }

        console.log('[PushNotificationService] Gateway đang chạy, tiến hành xử lý lệnh...');

        try {
            // Trích xuất các trường cần thiết
            const smsData: SmsDataPayload = {
                task_id: data.task_id || data.taskId || '',
                phone: data.phone || '',
                body: data.body || data.message || '',
                sim_slot: data.sim_slot || data.simSlot || '0'
            };

            // Validate dữ liệu
            if (!smsData.phone || !smsData.body) {
                console.error('[PushNotificationService] Missing required fields:', smsData);
                return;
            }

            // In log thông tin
            console.log('========== SMS DATA MESSAGE RECEIVED ==========');
            console.log('[PushNotificationService] Task ID:', smsData.task_id);
            console.log('[PushNotificationService] Phone:', smsData.phone);
            console.log('[PushNotificationService] Body:', smsData.body);
            console.log('[PushNotificationService] SIM Slot:', smsData.sim_slot);
            console.log('===============================================');

            // Gọi SMS Service để gửi tin nhắn vật lý
            this.sendPhysicalSms(smsData);

        } catch (error) {
            console.error('[PushNotificationService] Error handling data message:', error);
        }
    }

    /**
     * Gửi tin nhắn SMS vật lý qua thiết bị
     * @param data - SMS data payload
     */
    private async sendPhysicalSms(data: SmsDataPayload): Promise<void> {
        console.log('[PushNotificationService] Attempting to send physical SMS...');

        try {
            const smsData: SmsData = {
                task_id: data.task_id,
                phone: data.phone,
                body: data.body,
                sim_slot: data.sim_slot
            };

            await this.smsService.sendSms(smsData);
            console.log('[PushNotificationService] SMS sent successfully!');

            // TODO: Báo cáo kết quả về backend
            // await this.reportSmsStatus(data.task_id, 'SUCCESS');

        } catch (error) {
            console.error('[PushNotificationService] Failed to send SMS:', error);

            // TODO: Báo cáo lỗi về backend
            // await this.reportSmsStatus(data.task_id, 'FAILED', error.message);
        }
    }

    /**
     * Xóa tất cả listeners (gọi khi destroy service hoặc logout)
     */
    async removeAllListeners(): Promise<void> {
        await PushNotifications.removeAllListeners();
        console.log('[PushNotificationService] All listeners removed');
    }
}
