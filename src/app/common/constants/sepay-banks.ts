/** Ngân hàng SePay hỗ trợ webhook (theo developer.sepay.vn/en/sepay-webhooks/tai-khoan-ngan-hang), key là mã VietQR. */
export const SEPAY_BANKS: Record<string, { name: string; note?: string }> = {
    ACB: { name: 'ACB' },
    MB: { name: 'MBBank' },
    TPB: { name: 'TPBank' },
    STB: { name: 'Sacombank' },
    ICB: { name: 'VietinBank' },
    VPB: { name: 'VPBank' },
    SHBVN: { name: 'Shinhan Bank', note: 'SePay chỉ hỗ trợ tài khoản doanh nghiệp của Shinhan Bank.' },
    BIDV: { name: 'BIDV', note: 'Tài khoản cá nhân BIDV chỉ báo giao dịch qua tài khoản ảo (VA): hãy nhập số VA vào ô số tài khoản.' },
    KLB: { name: 'KienLongBank', note: 'KienLongBank chỉ báo giao dịch qua tài khoản ảo (VA): hãy nhập số VA vào ô số tài khoản.' },
    MSB: { name: 'MSB', note: 'MSB chỉ báo giao dịch qua tài khoản ảo (VA): hãy nhập số VA vào ô số tài khoản.' },
    OCB: { name: 'OCB', note: 'OCB chỉ báo giao dịch qua tài khoản ảo (VA): hãy nhập số VA vào ô số tài khoản.' },
    VCB: { name: 'Vietcombank', note: 'SePay không hỗ trợ Vietcombank cá nhân; tài khoản doanh nghiệp/hộ kinh doanh chỉ báo qua tài khoản ảo (VA).' }
};

export const SEPAY_BANK_NAMES = Object.values(SEPAY_BANKS).map(x => x.name).join(', ');
