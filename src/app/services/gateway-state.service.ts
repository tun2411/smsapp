import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { BehaviorSubject } from 'rxjs';
import { SimCard } from '../interfaces/sim.interfaces';

/**
 * GatewayStateService - Quản lý trạng thái Gateway
 * 
 * Chức năng:
 * - Theo dõi trạng thái gateway (đang chạy / đã dừng)
 * - Lưu trữ thông tin SIM đang hoạt động
 * - Lưu trạng thái vào Preferences để duy trì qua các lần khởi động app
 */
@Injectable({
    providedIn: 'root'
})
export class GatewayStateService {
    private readonly GATEWAY_STATE_KEY = 'gateway_running_state';
    private readonly ACTIVE_SIM_KEY = 'active_sim_slot';

    // Observable để các component theo dõi trạng thái gateway
    private isGatewayRunningSubject = new BehaviorSubject<boolean>(false);
    public isGatewayRunning$ = this.isGatewayRunningSubject.asObservable();

    // Observable để theo dõi SIM đang hoạt động
    private activeSimSubject = new BehaviorSubject<SimCard | null>(null);
    public activeSim$ = this.activeSimSubject.asObservable();

    constructor() {
        this.loadStateFromStorage();
    }

    /**
     * Tải trạng thái gateway từ Preferences khi khởi tạo service
     */
    private async loadStateFromStorage(): Promise<void> {
        try {
            // Tải trạng thái gateway
            const { value: runningState } = await Preferences.get({ key: this.GATEWAY_STATE_KEY });
            if (runningState) {
                const isRunning = runningState === 'true';
                this.isGatewayRunningSubject.next(isRunning);
                console.log('[GatewayStateService] Đã tải trạng thái gateway:', isRunning);
            }

            // Tải thông tin SIM đang hoạt động
            const { value: activeSimSlot } = await Preferences.get({ key: this.ACTIVE_SIM_KEY });
            if (activeSimSlot) {
                // Lưu tạm slot index, component sẽ tìm full SimCard object
                console.log('[GatewayStateService] Đã tải slot index của SIM đang hoạt động:', activeSimSlot);
            }
        } catch (error) {
            console.error('[GatewayStateService] Lỗi khi tải trạng thái:', error);
        }
    }

    /**
     * Khởi động gateway với SIM được chọn
     * @param sim - Thông tin SIM sẽ được sử dụng
     */
    async startGateway(sim: SimCard): Promise<void> {
        try {
            // Cập nhật trạng thái
            this.isGatewayRunningSubject.next(true);
            this.activeSimSubject.next(sim);

            // Lưu vào Preferences
            await Preferences.set({
                key: this.GATEWAY_STATE_KEY,
                value: 'true'
            });

            await Preferences.set({
                key: this.ACTIVE_SIM_KEY,
                value: sim.slotIndex.toString()
            });

            console.log('[GatewayStateService] Gateway đã khởi động với SIM:', sim);
        } catch (error) {
            console.error('[GatewayStateService] Lỗi khi lưu trạng thái gateway:', error);
            throw new Error('Không thể lưu trạng thái gateway');
        }
    }

    /**
     * Dừng gateway
     */
    async stopGateway(): Promise<void> {
        try {
            // Cập nhật trạng thái
            this.isGatewayRunningSubject.next(false);
            this.activeSimSubject.next(null);

            // Lưu vào Preferences
            await Preferences.set({
                key: this.GATEWAY_STATE_KEY,
                value: 'false'
            });

            await Preferences.remove({ key: this.ACTIVE_SIM_KEY });

            console.log('[GatewayStateService] Gateway đã dừng');
        } catch (error) {
            console.error('[GatewayStateService] Lỗi khi dừng gateway:', error);
            throw new Error('Không thể cập nhật trạng thái gateway');
        }
    }

    /**
     * Lấy slot index của SIM đang hoạt động từ storage
     * @returns Promise<number | null>
     */
    async getActiveSimSlot(): Promise<number | null> {
        try {
            const { value } = await Preferences.get({ key: this.ACTIVE_SIM_KEY });
            return value ? parseInt(value, 10) : null;
        } catch (error) {
            console.error('[GatewayStateService] Lỗi khi lấy active SIM slot:', error);
            return null;
        }
    }

    /**
     * Lấy trạng thái gateway hiện tại (sync)
     * @returns boolean
     */
    isRunning(): boolean {
        return this.isGatewayRunningSubject.value;
    }

    /**
     * Lấy SIM đang hoạt động hiện tại (sync)
     * @returns SimCard | null
     */
    getActiveSim(): SimCard | null {
        return this.activeSimSubject.value;
    }
}
