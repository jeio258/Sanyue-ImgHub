import { axiosInstance } from './http';

/**
 * 渠道清单。
 *
 * 重构前同一接口有 4 份实现，客户端与错误处理各不相同：
 * - UploadHome：axios + withAuthCode
 * - SysCogPage：axios 无 authCode
 * - SysCogOthers：fetchWithAuth
 * - AdminDashBoard：fetchWithAuth + includeDisabled
 * 统一后按需传参即可。
 */
export async function getChannels({ includeDisabled = false, withAuthCode = false } = {}) {
    const params = includeDisabled ? { includeDisabled: 'true' } : undefined;
    const response = await axiosInstance.get('/api/channels', {
        ...(params ? { params } : {}),
        ...(withAuthCode ? { withAuthCode: true } : {}),
    });
    return response.data || {};
}

/** 目录树。前端从不传 cacheTime，这里保持默认值不传，避免与后端缓存语义产生歧义。 */
export async function getDirectoryTree({ withAuthCode = false } = {}) {
    const response = await axiosInstance.get('/api/directoryTree', {
        ...(withAuthCode ? { withAuthCode: true } : {}),
    });
    return response.data || {};
}
