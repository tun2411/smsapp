// Thông tin thẻ SIM
export interface SimCard {
    slotIndex: number;       // Khe SIM: 0 hoặc 1 (unique identifier)
    carrierName: string;     // Tên nhà mạng, ví dụ: "Viettel", "Vinaphone", "Mobifone"
    phoneNumber?: string;    // Số điện thoại (tùy chọn)
}

// Request đồng bộ danh sách SIM lên server
export interface SyncSimsRequest {
    clientId: string;
    simCards: SimCard[];  // Backend expects 'simCards' not 'sims'
}

// Response từ API đồng bộ SIM
export interface SyncSimsResponse {
    success: boolean;
    message: string;
}

// Request kích hoạt gateway với SIM cụ thể
export interface ActivateRequest {
    clientId: string;
    fcmToken: string;
    slotIndex: number;  // Khe SIM được chọn (0 hoặc 1)
}

// Response từ API kích hoạt
export interface ActivateResponse {
    success: boolean;
    message: string;
}

// Request tắt gateway
export interface DeactivateRequest {
    clientId: string;
}

// Response từ API tắt gateway
export interface DeactivateResponse {
    success: boolean;
    message: string;
}
