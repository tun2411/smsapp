import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

/**
 * Interface cho SMS Data từ FCM
 */
export interface SmsData {
    task_id: string;
    phone: string;
    body: string;
    sim_slot: string;
}

declare const Android: any;

/**
 * SmsService - Xử lý việc gửi SMS qua SIM vật lý
 * Sử dụng Android Intent để gửi SMS
 */
@Injectable({
    providedIn: 'root'
})
export class SmsService {

    constructor() { }

    /**
     * Gửi SMS qua Android Intent
     * @param data - SMS data (phone, body, sim_slot)
     * @returns Promise<void>
     */
    async sendSms(data: SmsData): Promise<void> {
        console.log('[SmsService] Preparing to send SMS:', data);

        if (Capacitor.getPlatform() !== 'android') {
            throw new Error('SMS chỉ hỗ trợ trên Android');
        }

        try {
            // Gọi hàm JavaScript được inject từ Android WebView
            if (typeof (window as any).AndroidSMSBridge !== 'undefined') {
                await (window as any).AndroidSMSBridge.sendSMS(
                    data.phone,
                    data.body,
                    parseInt(data.sim_slot, 10)
                );
                console.log('[SmsService] SMS sent via AndroidSMSBridge!');
            } else {
                // Fallback: Log error
                console.error('[SmsService] AndroidSMSBridge not available');
                throw new Error('AndroidSMSBridge not found. App may not be running on physical device.');
            }
        } catch (error) {
            console.error('[SmsService] Failed to send SMS:', error);
            throw error;
        }
    }

    /**
     * Kiểm tra xem bridge có sẵn không
     */
    isAvailable(): boolean {
        return typeof (window as any).AndroidSMSBridge !== 'undefined';
    }
}

