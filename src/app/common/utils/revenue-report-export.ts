import { AgentRevenueResponse, TopSellingProduct } from '../models/revenue.model';
import { ensureNodePolyfills } from './store-food-export';

interface RevenueReportInput {
    storeName: string;
    fromDate: string;
    toDate: string;
    groupBy: 'day' | 'month';
    data: AgentRevenueResponse;
    topProducts: TopSellingProduct[];
}

const HEADER_FILL = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF6D28D9' } };
const BORDER = {
    top: { style: 'thin' as const, color: { argb: 'FFE4DEFA' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFE4DEFA' } },
    left: { style: 'thin' as const, color: { argb: 'FFE4DEFA' } },
    right: { style: 'thin' as const, color: { argb: 'FFE4DEFA' } }
};
const MONEY_FORMAT = '#,##0"đ"';

const formatDisplayDate = (value: string) => value ? value.split('-').reverse().join('/') : '';

export async function exportRevenueReportExcel(input: RevenueReportInput): Promise<void> {
    await ensureNodePolyfills();

    const excelModule = await import('exceljs');
    const ExcelJS = ((excelModule as any).default ?? excelModule) as typeof import('exceljs');
    const workbook = new ExcelJS.Workbook();
    workbook.created = new Date();

    const period = input.fromDate || input.toDate
        ? `Từ ${formatDisplayDate(input.fromDate) || '...'} đến ${formatDisplayDate(input.toDate) || '...'}`
        : 'Toàn bộ thời gian';

    const addTable = (
        name: string,
        columns: { header: string; key: string; width: number; money?: boolean }[],
        rows: Record<string, string | number>[]
    ) => {
        const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 3 }] });
        columns.forEach((column, index) => {
            const col = sheet.getColumn(index + 1);
            col.key = column.key;
            col.width = column.width;
            if (column.money) col.numFmt = MONEY_FORMAT;
        });

        const title = sheet.addRow([`${name.toUpperCase()} - ${input.storeName}`]);
        sheet.mergeCells(1, 1, 1, columns.length);
        title.getCell(1).font = { bold: true, size: 14, color: { argb: 'FF4C1D95' } };
        title.height = 26;

        sheet.addRow([period]).getCell(1).font = { italic: true, color: { argb: 'FF6B7280' } };
        sheet.mergeCells(2, 1, 2, columns.length);

        const header = sheet.addRow(columns.map(c => c.header));
        header.eachCell(cell => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = HEADER_FILL;
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
        });

        rows.forEach(row => sheet.addRow(row).eachCell({ includeEmpty: true }, cell => cell.border = BORDER));
        return sheet;
    };

    const data = input.data;
    addTable('Tổng quan', [
        { header: 'Chỉ số', key: 'label', width: 28 },
        { header: 'Giá trị', key: 'value', width: 22 }
    ], [
        { label: 'Tổng số đơn', value: data.totalOrders },
        { label: 'Đơn huỷ / hoàn', value: data.totalCancelledOrders },
        { label: 'Doanh thu (đơn đã thanh toán)', value: data.totalRevenue },
        { label: 'Giá vốn', value: data.totalCost },
        { label: 'Lợi nhuận', value: data.totalProfit }
    ]).getColumn('value').numFmt = MONEY_FORMAT;

    addTable(input.groupBy === 'month' ? 'Theo tháng' : 'Theo ngày', [
        { header: input.groupBy === 'month' ? 'Tháng' : 'Ngày', key: 'label', width: 16 },
        { header: 'Số đơn', key: 'orderCount', width: 10 },
        { header: 'Doanh thu', key: 'revenue', width: 18, money: true },
        { header: 'Giá vốn', key: 'cost', width: 18, money: true },
        { header: 'Lợi nhuận', key: 'profit', width: 18, money: true }
    ], data.lineChart.map(item => ({ ...item })));

    addTable('Giờ cao điểm', [
        { header: 'Khung giờ', key: 'hour', width: 16 },
        { header: 'Số đơn', key: 'orders', width: 10 },
        { header: 'Doanh thu', key: 'revenue', width: 18, money: true }
    ], (data.peakHours ?? []).filter(x => x.orders > 0).map(x => ({
        hour: `${String(x.hour).padStart(2, '0')}:00 - ${String(x.hour).padStart(2, '0')}:59`,
        orders: x.orders,
        revenue: x.revenue
    })));

    addTable('Món bán chạy', [
        { header: 'STT', key: 'stt', width: 6 },
        { header: 'Tên món', key: 'foodName', width: 30 },
        { header: 'Số lượng bán', key: 'quantitySold', width: 14 },
        { header: 'Doanh thu', key: 'revenue', width: 18, money: true },
        { header: 'Giá vốn', key: 'cost', width: 18, money: true },
        { header: 'Lợi nhuận', key: 'profit', width: 18, money: true }
    ], input.topProducts.map((item, index) => ({
        stt: index + 1,
        foodName: item.foodName,
        quantitySold: item.quantitySold,
        revenue: item.revenue,
        cost: item.cost,
        profit: item.profit
    })));

    const buffer = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }));
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10).split('-').reverse().join('');
    link.href = url;
    link.download = `BaoCaoDoanhThu_${stamp}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
}
