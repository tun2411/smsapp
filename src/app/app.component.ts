import { Component, OnInit } from '@angular/core';
import { Platform } from '@ionic/angular';
import { DeviceService } from './services/device.service';
import { PushNotificationService } from './services/push-notification.service';
import { PushNotifications, Token } from '@capacitor/push-notifications';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit {

  constructor(
    private platform: Platform,
    private deviceService: DeviceService,
    private pushNotificationService: PushNotificationService
  ) { }

  async ngOnInit(): Promise<void> {
    await this.platform.ready();
    await this.initializeFcmListener();
    await this.initializePushNotificationListeners();
  }

  /**
   * Khởi tạo global listener để bắt FCM token ngay khi app khởi động
   * Giải quyết race condition: Token được lưu sẵn để dùng khi cần
   */
  private async initializeFcmListener(): Promise<void> {
    // Chỉ chạy trên native platform
    if (!this.deviceService.isNativePlatform()) {
      console.log('[AppComponent] Running on web browser - skipping FCM initialization');
      return;
    }

    try {
      console.log('[AppComponent] Initializing global FCM listener...');

      // Đăng ký global listener cho registration event
      await PushNotifications.addListener('registration', async (token: Token) => {
        console.log('[AppComponent] FCM Token received on startup:', token.value);

        // Lưu token ngay vào storage
        await this.deviceService.saveFcmToken(token.value);
      });

      // Đăng ký global listener cho registration error
      await PushNotifications.addListener('registrationError', (error: any) => {
        console.error('[AppComponent] FCM registration error on startup:', error);
      });

      // Yêu cầu quyền và đăng ký với FCM ngay khi app khởi động
      const hasPermission = await this.deviceService.requestPermissions();
      if (hasPermission) {
        await PushNotifications.register();
        console.log('[AppComponent] FCM registration initiated');
      } else {
        console.warn('[AppComponent] Push notification permission not granted');
      }

    } catch (error: any) {
      console.error('[AppComponent] FCM initialization failed:', error);
    }
  }

  /**
   * Khởi tạo push notification listeners để xử lý data messages
   */
  private async initializePushNotificationListeners(): Promise<void> {
    try {
      await this.pushNotificationService.initializePushNotificationListeners();
    } catch (error: any) {
      console.error('[AppComponent] Push notification listeners initialization failed:', error);
    }
  }
}


