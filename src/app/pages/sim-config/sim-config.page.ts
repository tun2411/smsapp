import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { LoadingController, ToastController, AlertController } from '@ionic/angular';
import { SimService } from '../../services/sim.service';
import { GatewayStateService } from '../../services/gateway-state.service';
import { DeviceService } from '../../services/device.service';
import { AuthService } from '../../services/auth.service';
import { SimCard } from '../../interfaces/sim.interfaces';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-sim-config',
  templateUrl: './sim-config.page.html',
  styleUrls: ['./sim-config.page.scss'],
  standalone: false
})
export class SimConfigPage implements OnInit, OnDestroy {
  sims: SimCard[] = [];
  selectedSimSlot: number | null = null;
  gatewayRunning: boolean = false;
  activeSim: SimCard | null = null;
  isLoading: boolean = false;

  private gatewaySubscription?: Subscription;
  private activeSimSubscription?: Subscription;

  constructor(
    private simService: SimService,
    private gatewayStateService: GatewayStateService,
    private deviceService: DeviceService,
    private authService: AuthService,
    private router: Router,
    private loadingCtrl: LoadingController,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController
  ) { }

  async ngOnInit() {
    // Đăng ký theo dõi trạng thái gateway
    this.gatewaySubscription = this.gatewayStateService.isGatewayRunning$.subscribe(
      isRunning => {
        this.gatewayRunning = isRunning;
        console.log('[SimConfigPage] Trạng thái gateway:', isRunning ? 'ĐANG CHẠY' : 'ĐÃ DỪNG');
      }
    );

    // Đăng ký theo dõi SIM đang hoạt động
    this.activeSimSubscription = this.gatewayStateService.activeSim$.subscribe(
      sim => {
        this.activeSim = sim;
        if (sim) {
          this.selectedSimSlot = sim.slotIndex;
        }
      }
    );

    // Tải và đồng bộ SIM
    await this.loadAndSyncSims();
  }

  ngOnDestroy() {
    // Hủy subscription khi destroy component
    if (this.gatewaySubscription) {
      this.gatewaySubscription.unsubscribe();
    }
    if (this.activeSimSubscription) {
      this.activeSimSubscription.unsubscribe();
    }
  }

  /**
   * Tải danh sách SIM từ thiết bị và đồng bộ lên server
   */
  async loadAndSyncSims() {
    const loading = await this.loadingCtrl.create({
      message: 'Đang tải thông tin SIM...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Bước 1: Lấy SIM từ thiết bị
      this.sims = await this.simService.getPhysicalSims();
      console.log('[SimConfigPage] Đã phát hiện SIM:', this.sims);

      // Bước 2: Kiểm tra xem có SIM nào có số điện thoại không
      const hasPhoneNumber = this.sims.some(sim => sim.phoneNumber && sim.phoneNumber.trim() !== '');

      if (!hasPhoneNumber) {
        // Không có SĐT nào, không gọi API
        await loading.dismiss();
        console.warn('[SimConfigPage] Không có số điện thoại nào, bỏ qua đồng bộ');
        await this.showAlert(
          'Cảnh báo',
          'Thiết bị không hỗ trợ đọc SIM tự động. Vui lòng kiểm tra quyền hoặc thử thiết bị khác.'
        );
        return;
      }

      // Bước 3: Lấy clientId
      const clientId = await this.deviceService.getClientId();
      if (!clientId) {
        throw new Error('Không tìm thấy Client ID. Vui lòng đăng nhập lại.');
      }

      // Bước 4: Đồng bộ lên server
      loading.message = 'Đang đồng bộ SIM với server...';

      this.simService.syncSimsToBackend(clientId, this.sims).subscribe({
        next: async (response) => {
          await loading.dismiss();
          console.log('[SimConfigPage] Đồng bộ SIM thành công:', response);
          await this.showToast('Đã tải thông tin SIM thành công', 'success');
        },
        error: async (error) => {
          await loading.dismiss();
          console.error('[SimConfigPage] Lỗi đồng bộ SIM:', error);
          await this.showAlert('Cảnh báo', `Không thể đồng bộ SIM: ${error.message}`);
        }
      });

    } catch (error: any) {
      await loading.dismiss();
      console.error('[SimConfigPage] Lỗi:', error);
      await this.showAlert('Lỗi', error.message);
    }
  }

  /**
   * Xử lý khi người dùng chọn SIM
   */
  onSimRadioChange(slotIndex: number) {
    this.selectedSimSlot = slotIndex;
    console.log('[SimConfigPage] Đã chọn SIM slot:', slotIndex);
  }

  /**
   * Kiểm tra nút Start có bị disable không
   */
  get isStartDisabled(): boolean {
    return this.selectedSimSlot === null || this.gatewayRunning;
  }

  /**
   * Lấy thông tin SIM đã chọn
   */
  get selectedSim(): SimCard | undefined {
    return this.sims.find(sim => sim.slotIndex === this.selectedSimSlot);
  }

  /**
   * Xử lý khi nhấn Start Gateway
   */
  async onStartGateway() {
    if (this.selectedSimSlot === null) {
      await this.showToast('Vui lòng chọn SIM trước', 'warning');
      return;
    }

    const selectedSim = this.selectedSim;
    if (!selectedSim) {
      await this.showToast('Không tìm thấy thông tin SIM', 'danger');
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Đang khởi động Gateway...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Bước 1: Lấy clientId và FCM token
      const clientId = await this.deviceService.getClientId();
      if (!clientId) {
        throw new Error('Không tìm thấy Client ID');
      }

      const fcmToken = await this.deviceService.getSavedFcmToken();
      if (!fcmToken) {
        throw new Error('Không tìm thấy FCM Token. Vui lòng đăng nhập lại.');
      }

      // Bước 2: Gọi API activate
      const response = await this.deviceService.activateGateway(clientId, fcmToken, this.selectedSimSlot);

      // Bước 3: Cập nhật trạng thái local
      await this.gatewayStateService.startGateway(selectedSim);

      await loading.dismiss();
      await this.showToast('Gateway đã khởi động thành công!', 'success');
      console.log('[SimConfigPage] Gateway đã khởi động với SIM:', selectedSim);

    } catch (error: any) {
      await loading.dismiss();
      console.error('[SimConfigPage] Lỗi khởi động gateway:', error);
      await this.showAlert('Lỗi khởi động Gateway', error.message);
    }
  }

  /**
   * Xử lý khi nhấn Stop Gateway
   */
  async onStopGateway() {
    const loading = await this.loadingCtrl.create({
      message: 'Đang dừng Gateway...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Bước 1: Lấy clientId
      const clientId = await this.deviceService.getClientId();
      if (!clientId) {
        throw new Error('Không tìm thấy Client ID');
      }

      // Bước 2: Gọi API deactivate
      const response = await this.deviceService.deactivateGateway(clientId);

      // Bước 3: Cập nhật trạng thái local
      await this.gatewayStateService.stopGateway();

      await loading.dismiss();
      await this.showToast('Gateway đã dừng', 'success');
      console.log('[SimConfigPage] Gateway đã dừng');

    } catch (error: any) {
      await loading.dismiss();
      console.error('[SimConfigPage] Lỗi dừng gateway:', error);
      await this.showAlert('Lỗi dừng Gateway', error.message);
    }
  }

  /**
   * Hiển thị toast message
   */
  private async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2500,
      color,
      position: 'top'
    });
    await toast.present();
  }

  /**
   * Hiển thị alert dialog
   */
  private async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  /**
   * Xử lý đăng xuất
   */
  async onLogout() {
    const alert = await this.alertCtrl.create({
      header: 'Xác nhận đăng xuất',
      message: 'Bạn có chắc chắn muốn đăng xuất?',
      buttons: [
        {
          text: 'Hủy',
          role: 'cancel'
        },
        {
          text: 'Đăng xuất',
          role: 'confirm',
          handler: () => {
            this.performLogout();
          }
        }
      ]
    });

    await alert.present();
  }

  /**
   * Thực hiện logout
   */
  private async performLogout() {
    const loading = await this.loadingCtrl.create({
      message: 'Đang đăng xuất...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Gọi API logout
      await this.deviceService.logout();

      // Xóa auth token
      await this.authService.logout();

      await loading.dismiss();

      console.log('[SimConfigPage] Logout successful, navigating to login');

      // Chuyển về trang login
      this.router.navigate(['/login'], { replaceUrl: true });

    } catch (error: any) {
      await loading.dismiss();

      console.error('[SimConfigPage] Logout error:', error);

      // Hiển thị lỗi nhưng vẫn chuyển về login
      const errorAlert = await this.alertCtrl.create({
        header: 'Thông báo',
        message: `Đăng xuất với lỗi: ${error.message}. Dữ liệu local đã được xóa.`,
        buttons: ['OK']
      });
      await errorAlert.present();

      // Vẫn chuyển về login
      this.router.navigate(['/login'], { replaceUrl: true });
    }
  }
}
