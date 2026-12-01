// 文件管理器工具类
import fetchWithAuth from '@/utils/fetchWithAuth';
import { ElMessage } from 'element-plus';
import i18n from '@/locales';

class FileManager {
    constructor() {
        this.FILE_LIST_PATH = 'data/fileList.json';
        this.fileListCache = null;
        this.storageWarningShown = false;
        // 记录当前目录与缓存归属目录，切目录后只使用匹配的缓存
        this.currentDirKey = '';
        this.cacheDirKey = null; // null 表示目录未知（兼容旧缓存或直接更新缓存）
    }

    // 目录参数整体编码，保留后端 decodeURIComponent 后按原路径解析的约定
    encodeDirParam(dir) {
        return encodeURIComponent(dir || '');
    }

    normalizeDirKey(dir) {
        return dir || '';
    }

    // 从本地存储读取文件列表
    getLocalFileList() {
        const fileList = this.getMutableFileList();
        return {
            ...fileList,
            files: [...(fileList.files || [])],
            directories: [...(fileList.directories || [])],
        };
    }

    getMutableFileList() {
        if (this.fileListCache) {
            // 只复用当前目录的缓存，避免切换目录后返回上一个目录的数据
            if (this.cacheDirKey !== null && this.cacheDirKey !== this.currentDirKey) {
                return this.createEmptyFileList();
            }
            return this.fileListCache;
        }

        try {
            const fileList = localStorage.getItem(this.FILE_LIST_PATH);
            this.fileListCache = fileList ? JSON.parse(fileList) : this.createEmptyFileList();
            // localStorage 旧缓存没有目录标记，先按未知目录兼容读取
            this.cacheDirKey = null;
            return this.fileListCache;
        } catch (error) {
            console.error('Error reading local file list:', error);
            this.fileListCache = this.createEmptyFileList();
            this.cacheDirKey = null;
            return this.fileListCache;
        }
    }

    // 更新内存缓存，并尽量持久化到 localStorage
    updateFileListCache(fileList, dirKey = null) {
        this.fileListCache = fileList || this.createEmptyFileList();
        // 记录本次缓存所属目录，供后续请求判断缓存是否仍然有效
        this.cacheDirKey = dirKey === null ? null : this.normalizeDirKey(dirKey);
        const persisted = this.persistFileListCache();

        return {
            cacheUpdated: true,
            persisted,
        };
    }

    persistFileListCache() {
        try {
            localStorage.setItem(this.FILE_LIST_PATH, JSON.stringify(this.fileListCache));
            return true;
        } catch (error) {
            this.handleStoragePersistError(error);
            return false;
        }
    }

    createEmptyFileList() {
        return { files: [], directories: [] };
    }

    handleStoragePersistError(error) {
        console.warn('File list is kept in memory because localStorage persistence failed:', error);

        try {
            localStorage.removeItem(this.FILE_LIST_PATH);
        } catch (removeError) {
            console.warn('Failed to remove stale file list cache:', removeError);
        }

        if (!this.storageWarningShown) {
            this.storageWarningShown = true;
            ElMessage.warning(i18n.global.t('dashboard.fileListMemoryCacheWarning'));
        }
    }

    // 添加新文件到列表
    addFile(newFile) {
        try {
            const fileList = this.getMutableFileList();
            fileList.files.push(newFile);
            return this.updateFileListCache(fileList).cacheUpdated;
        } catch (error) {
            console.error('Error adding file:', error);
            return false;
        }
    }

    // 添加新文件夹
    addFolder(folderName) {
        try {
            const fileList = this.getMutableFileList();
            if (!fileList.directories.includes(folderName)) {
                fileList.directories.push(folderName);
                return this.updateFileListCache(fileList).cacheUpdated;
            }
            return false; // 文件夹已存在
        } catch (error) {
            console.error('Error adding folder:', error);
            return false;
        }
    }

    // 移动文件或文件夹
    moveFile(oldPath, newPath, isFolder = false, currentPath = '') {
        try {
            let fileList = this.getMutableFileList();
            
            if (isFolder) {
                // 更新目录列表
                const oldFolderIndex = fileList.directories.indexOf(oldPath);
                if (oldFolderIndex !== -1) {
                    fileList.directories.splice(oldFolderIndex, 1);
                }

            } else {
                // 移动单个文件
                const fileIndex = fileList.files.findIndex(file => file.name === oldPath);
                if (fileIndex !== -1) {
                    // 从旧位置移除
                    fileList.files.splice(fileIndex, 1);
                }

            }

            // 如果新路径包含当前目录的直接子目录，则添加直接子目录
            if (newPath.startsWith(currentPath)) {
                const pathArray = newPath.substring(currentPath.length).split('/');
                if (pathArray.length > 1) {
                    const newFolder = currentPath + pathArray[0];
                    if (!fileList.directories.includes(newFolder)) {
                        fileList.directories.push(newFolder);
                    }
                }
            }

            return this.updateFileListCache(fileList).cacheUpdated;
        } catch (error) {
            console.error('Error moving file:', error);
            return false;
        }
    }

    // 从列表中删除文件
    removeFile(fileName) {
        try {
            let fileList = this.getMutableFileList();
            fileList.files = fileList.files.filter(file => file.name !== fileName);
            return this.updateFileListCache(fileList).cacheUpdated;
        } catch (error) {
            console.error('Error removing file:', error);
            return false;
        }
    }

    // 从列表中删除文件夹（同时删除该文件夹下的所有文件）
    removeFolder(folderName) {
        try {
            let fileList = this.getMutableFileList();
            fileList.files = fileList.files.filter(file => !file.name.startsWith(folderName + '/'));
            fileList.directories = fileList.directories.filter(dir => dir !== folderName);
            return this.updateFileListCache(fileList).cacheUpdated;
        } catch (error) {
            console.error('Error removing folder:', error);
            return false;
        }
    }

    // 获取指定目录下的文件和子目录
    getFilesInFolder(folderName) {
        try {
            const fileList = this.getMutableFileList();
            const files = fileList.files.filter(file => file.name.startsWith(folderName + '/'));
            const subdirectories = fileList.directories.filter(dir => dir.startsWith(folderName + '/'));
            return { files, directories: subdirectories };
        } catch (error) {
            console.error('Error getting files in folder:', error);
            return { files: [], directories: [] };
        }
    }

    // 构建筛选参数URL
    buildFilterParams(filters) {
        let params = '';
        // 访问状态筛选（综合判断）
        if (filters.accessStatus && filters.accessStatus.length > 0) {
            params += `&accessStatus=${encodeURIComponent(filters.accessStatus.join(','))}`;
        }
        // 黑白名单筛选（直接使用 ListType 字段）
        if (filters.listType && filters.listType.length > 0) {
            params += `&listType=${encodeURIComponent(filters.listType.join(','))}`;
        }
        if (filters.label && filters.label.length > 0) {
            params += `&label=${encodeURIComponent(filters.label.join(','))}`;
        }
        if (filters.fileType && filters.fileType.length > 0) {
            params += `&fileType=${encodeURIComponent(filters.fileType.join(','))}`;
        }
        if (filters.channel && filters.channel.length > 0) {
            params += `&channel=${encodeURIComponent(filters.channel.join(','))}`;
        }
        if (filters.channelName && filters.channelName.length > 0) {
            params += `&channelName=${encodeURIComponent(filters.channelName.join(','))}`;
        }
        return params;
    }

    // 更新文件列表
    async refreshFileList(dir, search = '', includeTags = '', excludeTags = '', filters = {}, recursive = false) {
        const requestDirKey = this.normalizeDirKey(dir);
        // 立即记录最新目录，旧目录响应返回时据此丢弃，避免覆盖新结果
        this.currentDirKey = requestDirKey;
        search = search.trim();
        try {
            let url = `/api/manage/list?count=60&dir=${this.encodeDirParam(dir)}&search=${encodeURIComponent(search)}`;
            if (recursive) url += '&recursive=true';
            if (includeTags) {
                url += `&includeTags=${encodeURIComponent(includeTags)}`;
            }
            if (excludeTags) {
                url += `&excludeTags=${encodeURIComponent(excludeTags)}`;
            }
            // 添加筛选参数（支持多选）
            url += this.buildFilterParams(filters);
            
            const response = await fetchWithAuth(url, {
                method: 'GET',
            });
            const newFileList = await response.json();
            // 目录已经切换时直接丢弃旧响应，不写入缓存
            if (this.currentDirKey !== requestDirKey) return false;
            if (!newFileList.isIndexedResponse) {
                ElMessage.warning(i18n.global.t('dashboard.indexingWarning'));
            }
            // 保存包含新字段的完整数据，并标记缓存所属目录
            return this.updateFileListCache(newFileList, requestDirKey).cacheUpdated;
        } catch (error) {
            console.error('Error refreshing file list:', error);
            return false;
        }
    }

    // 读取更多数据
    async loadMoreFiles(dir, search = '', includeTags = '', excludeTags = '', count = 60, filters = {}, recursive = false) {
        const requestDirKey = this.normalizeDirKey(dir);
        // 缓存已标记其它目录时说明目录已切换，丢弃该次过期的追加请求
        if (this.cacheDirKey !== null && this.cacheDirKey !== requestDirKey) return false;
        // 当前目录未知时以本次请求目录为准，保持追加数据归属一致
        this.currentDirKey = requestDirKey;
        search = search.trim();
        try {
            const fileList = this.getMutableFileList();
            const start = fileList.files.length;

            let url = `/api/manage/list?dir=${this.encodeDirParam(dir)}&start=${start}&count=${count}&search=${encodeURIComponent(search)}`;
            if (recursive) url += '&recursive=true';
            if (includeTags) {
                url += `&includeTags=${encodeURIComponent(includeTags)}`;
            }
            if (excludeTags) {
                url += `&excludeTags=${encodeURIComponent(excludeTags)}`;
            }
            // 添加筛选参数（支持多选）
            url += this.buildFilterParams(filters);

            const response = await fetchWithAuth(url, {
                method: 'GET',
            });
           
            const moreFiles = await response.json();
            // 目录已经切换时不再追加，避免旧目录数据混入当前列表
            if (this.currentDirKey !== requestDirKey) return false;
            fileList.files.push(...moreFiles.files);
            return this.updateFileListCache(fileList, requestDirKey).cacheUpdated;
        } catch (error) {
            console.error('Error loading more files:', error);
            return { files: [], directories: [] };
        }
    }
}

export const fileManager = new FileManager();
