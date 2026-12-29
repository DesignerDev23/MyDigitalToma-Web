import { accuracyLanguages, accuracySentiments, connectorCodes, planCodes, quotaMetrics, staffRoles, subscriptionStatuses } from '@mdt/api/platform';
import { sourceInfo, type Option } from '@mdt/ui';
import { options } from './format';

export const connectorOptions: Option[] = connectorCodes.map((c) => ({ value: c, label: sourceInfo(c).label, icon: sourceInfo(c).icon }));
export const planOptions = options(planCodes);
export const metricOptions = options(quotaMetrics);
export const subscriptionOptions = options(subscriptionStatuses);
export const languageOptions = options(accuracyLanguages);
export const sentimentOptions = options(accuracySentiments);
export const staffRoleOptions = options(staffRoles);
