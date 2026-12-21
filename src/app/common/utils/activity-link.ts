import { URL_ENDPOINT } from '../constants/url-endpoint';
import { ActivityLogResponse } from '../models/activity-log.model';

export interface ActivityLink {
    url: string;
    queryParams?: Record<string, string>;
}

export function getActivityCode(description: string): string | null {
    return /"([^"]+)"/.exec(description)?.[1] ?? null;
}

export function getActivityLink(log: ActivityLogResponse): ActivityLink | null {
    const agent = `/${URL_ENDPOINT.AGENT}`;
    const a = log.action;

    if (a.startsWith('DELETE_')) {
        return null;
    }

    if (log.targetId) {
        switch (log.targetType) {
            case 'ORDER':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_ORDERS}/${log.targetId}` };
            case 'INVENTORY_RECEIPT':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_INVENTORY}/receipts/${log.targetId}` };
            case 'INVENTORY_STOCKTAKE':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_INVENTORY}/stocktakes/${log.targetId}` };
            case 'SUPPLIER':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_SUPPLIERS}/${log.targetId}` };
            case 'PROMOTION':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_PROMOTIONS}/${log.targetId}/edit` };
            case 'STAFF':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_STAFFS}` };
            case 'ROLE':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_ROLES}/${log.targetId}` };
            case 'ORDER_LINK':
                return { url: `${agent}/${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_SETTINGS_ORDER_LINKS}` };
        }
    }

    const code = getActivityCode(log.description);
    const withCode = (extra: Record<string, string> = {}) => ({ ...extra, ...(code ? { keyword: code } : {}) });

    if (a === 'CANCEL_ORDER') return { url: `${agent}/${URL_ENDPOINT.AGENT_ORDERS}`, queryParams: withCode({ status: 'CANCELLED' }) };
    if (a.endsWith('_ORDER') || a === 'CONFIRM_PAYMENT' || a === 'UPDATE_PAY_LATER_PRICE') return { url: `${agent}/${URL_ENDPOINT.AGENT_ORDERS}`, queryParams: withCode() };
    if (a === 'IMPORT_STOCK') return { url: `${agent}/${URL_ENDPOINT.AGENT_INVENTORY}`, queryParams: withCode({ tab: 'receipts' }) };
    if (a === 'STOCKTAKE') return { url: `${agent}/${URL_ENDPOINT.AGENT_INVENTORY}`, queryParams: withCode({ tab: 'stocktakes' }) };
    if (a.endsWith('_FOOD')) return { url: `${agent}/${URL_ENDPOINT.AGENT_FOODS}` };
    if (a.endsWith('_CATEGORY')) return { url: `${agent}/${URL_ENDPOINT.AGENT_FOOD_CATEGORIES}` };
    if (a.endsWith('_PROMOTION')) return { url: `${agent}/${URL_ENDPOINT.AGENT_PROMOTIONS}` };
    if (a.endsWith('_SUPPLIER')) return { url: `${agent}/${URL_ENDPOINT.AGENT_SUPPLIERS}` };
    if (a.endsWith('_STORE')) return { url: `${agent}/${URL_ENDPOINT.AGENT_STORE}` };
    return null;
}
