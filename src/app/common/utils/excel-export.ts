import { ensureNodePolyfills } from './store-food-export';

export interface ExcelColumn<T> {
    header: string;
    width: number;
    value: (item: T) => string | number | Date | null | undefined;
    format?: 'money' | 'number' | 'datetime';
    align?: 'left' | 'center' | 'right';
}

const THIN_BORDER = (color: string) => ({
    top: { style: 'thin' as const, color: { argb: color } },
    bottom: { style: 'thin' as const, color: { argb: color } },
    left: { style: 'thin' as const, color: { argb: color } },
    right: { style: 'thin' as const, color: { argb: color } }
});

const NUM_FMT = { money: '#,##0"đ"', number: '#,##0', datetime: 'dd/mm/yyyy hh:mm' };

export function excelFileName(prefix: string, count: number): string {
    const now = new Date();
    const date = `${String(now.getDate()).padStart(2, '0')}${String(now.getMonth() + 1).padStart(2, '0')}${now.getFullYear()}`;
    return `${prefix}_${date}_${count}.xlsx`;
}

export async function exportExcel<T>(title: string, fileName: string, columns: ExcelColumn<T>[], items: T[]): Promise<void> {
    await ensureNodePolyfills();

    const excelModule = await import('exceljs');
    const ExcelJS = ((excelModule as any).default ?? excelModule) as typeof import('exceljs');

    const workbook = new ExcelJS.Workbook();
    workbook.created = new Date();
    const sheet = workbook.addWorksheet(title.slice(0, 31), { views: [{ state: 'frozen', ySplit: 2 }] });

    const allColumns: ExcelColumn<T>[] = [{ header: 'STT', width: 6, value: () => null, align: 'center' }, ...columns];
    allColumns.forEach((column, index) => {
        const col = sheet.getColumn(index + 1);
        col.width = column.width;
        if (column.format) col.numFmt = NUM_FMT[column.format];
        col.alignment = { horizontal: column.align ?? (column.format && column.format !== 'datetime' ? 'right' : 'left'), vertical: 'middle' };
    });

    const titleRow = sheet.addRow([`${title.toUpperCase()} - ${new Date().toLocaleDateString('vi-VN')}`]);
    sheet.mergeCells(1, 1, 1, allColumns.length);
    titleRow.height = 30;
    titleRow.getCell(1).font = { bold: true, size: 15, color: { argb: 'FF4C1D95' } };
    titleRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    titleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F3FF' } };

    const headerRow = sheet.addRow(allColumns.map(c => c.header));
    headerRow.height = 22;
    headerRow.eachCell(cell => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6D28D9' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = THIN_BORDER('FF4C1D95');
    });

    items.forEach((item, index) => {
        const row = sheet.addRow([index + 1, ...columns.map(c => {
            const value = c.value(item);
            return c.format === 'datetime' && typeof value === 'string' ? new Date(value) : value ?? '';
        })]);
        row.eachCell({ includeEmpty: true }, cell => {
            cell.border = THIN_BORDER('FFDDD6FE');
            if (index % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF8FF' } };
        });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
}
