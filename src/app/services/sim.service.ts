import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { SimCard, SyncSimsRequest, SyncSimsResponse } from '../interfaces/sim.interfaces';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Sim } from '@capgo/capacitor-sim';

/**
 * SimService - Quản lý thông tin SIM và đồng bộ với Backend
 * 
 * Chức năng:
 * - Đọc danh sách SIM từ thiết bị sử dụng @capgo/capacitor-sim
 * - Đồng bộ thông tin SIM lên server
 */
@Injectable({
    providedIn: 'root'
})
export class SimService {
    private readonly SYNC_SIMS_URL = `${environment.apiUrl}/api/v1/devices/sync-sims`;

    constructor(private http: HttpClient) { }

    /**
     * Lấy danh sách SIM vật lý từ thiết bị
     * Sử dụng @capgo/capacitor-sim plugin để đọc SIM thật
     * @returns Promise<SimCard[]>
     */
    async getPhysicalSims(): Promise<SimCard[]> {
        try {
            console.log('[SimService] Đang kiểm tra quyền đọc SIM...');

            // Bước 1: Kiểm tra permission hiện tại
            const checkStatus: any = await Sim.checkPermissions();
            console.log('[SimService] Trạng thái permission:', checkStatus.readPhoneState);

            let permissionStatus: any = checkStatus;

            // Nếu chưa được cấp quyền, yêu cầu permission
            if (checkStatus.readPhoneState !== 'granted') {
                console.log('[SimService] Đang yêu cầu quyền đọc SIM...');
                permissionStatus = await Sim.requestPermissions();
                console.log('[SimService] Kết quả yêu cầu permission:', permissionStatus.readPhoneState);
            }

            // Bước 2: Kiểm tra kết quả
            if (permissionStatus.readPhoneState !== 'granted') {
                console.error('[SimService] Quyền đọc SIM bị từ chối');

                // Throw error với hướng dẫn rõ ràng cho user
                throw new Error(
                    'Ứng dụng cần quyền đọc thông tin SIM để hoạt động.\n\n' +
                    'Vui lòng:\n' +
                    '1. Vào Settings (Cài đặt)\n' +
                    '2. Chọn Apps → SMS Gateway\n' +
                    '3. Chọn Permissions (Quyền)\n' +
                    '4. Bật quyền "Phone" (Điện thoại)'
                );
            }

            console.log('[SimService] Đã được cấp quyền, đang đọc thông tin SIM từ thiết bị...');

            // Bước 2: Lấy danh sách SIM từ thiết bị
            const { simCards } = await Sim.getSimCards();

            // Bước 3: Kiểm tra nếu không có SIM
            if (!simCards || simCards.length === 0) {
                console.warn('[SimService] Không phát hiện SIM nào trong thiết bị');
                return [];
            }

            // Bước 4: Map dữ liệu từ plugin sang interface của chúng ta
            const mappedSims: SimCard[] = simCards.map((sim, index) => ({
                // Slot index từ plugin (0, 1 cho dual-SIM)
                slotIndex: sim.simSlotIndex ?? index,

                // Tên nhà mạng (Viettel, Vinaphone, etc.)
                carrierName: sim.carrierName || 'Unknown',

                // Số điện thoại (có thể null trên một số thiết bị)
                phoneNumber: sim.number
            }));

            console.log('[SimService] Đã phát hiện SIM:', mappedSims);
            return mappedSims;

        } catch (error: any) {
            console.error('[SimService] Lỗi khi đọc SIM:', error);
            throw new Error('Không thể đọc thông tin SIM từ thiết bị');
        }
    }

    /**
     * Đồng bộ danh sách SIM lên Backend
     * @param clientId - Client ID của thiết bị
     * @param sims - Danh sách SIM cần đồng bộ
     * @returns Observable<SyncSimsResponse>
     */
    syncSimsToBackend(clientId: string, sims: SimCard[]): Observable<SyncSimsResponse> {
        const request: SyncSimsRequest = {
            clientId,
            simCards: sims  // Backend expects 'simCards' field
        };

        console.log('[SimService] Đồng bộ SIM lên server:', JSON.stringify(request, null, 2));

        return this.http.post<SyncSimsResponse>(this.SYNC_SIMS_URL, request).pipe(
            map(response => {
                console.log('[SimService] Đồng bộ SIM thành công:', response);
                return response;
            }),
            catchError((error: HttpErrorResponse) => {
                console.error('[SimService] Lỗi đồng bộ SIM:', error);

                let errorMessage = 'Không thể đồng bộ SIM với server';

                if (error.status === 0) {
                    errorMessage = 'Không thể kết nối tới server';
                } else if (error.status === 400) {
                    errorMessage = 'Dữ liệu SIM không hợp lệ';
                } else if (error.status === 404) {
                    errorMessage = 'Client ID không tồn tại';
                } else if (error.status === 500) {
                    errorMessage = 'Lỗi server';
                }

                return throwError(() => new Error(errorMessage));
            })
        );
    }
}
