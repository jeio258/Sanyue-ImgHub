<template>
    <BaseLogin
        :title="$t('login.adminTitle')"
        :fields="loginFields"
        :submit-text="$t('login.submit')"
        background-key="adminLoginBkImg"
        :is-admin="true"
        :loading="isLoading"
        @submit="handleLogin"
    />
</template>

<script>
import BaseLogin from '@/components/BaseLogin.vue';
import { invalidateSession } from '@/router';
import axios from '@/utils/axios'

export default {
    data() {
        return {
            isLoading: false,
            loginFields: []
        }
    },
    components: {
        BaseLogin
    },
    created() {
        this.updateLoginFields();
    },
    watch: {
        '$i18n.locale'() {
            this.updateLoginFields();
        }
    },
    methods: {
        updateLoginFields() {
            this.loginFields = [
                {
                    key: 'username',
                    label: this.$t('login.username'),
                    placeholder: this.$t('login.usernamePlaceholder'),
                    type: 'text',
                    icon: 'User'
                },
                {
                    key: 'password',
                    label: this.$t('login.password'),
                    placeholder: this.$t('login.adminPasswordPlaceholder'),
                    type: 'password',
                    showPassword: true,
                    icon: 'Lock'
                }
            ];
        },
        async handleLogin(formData) {
            const { username, password } = formData;

            this.isLoading = true;

            // Min delay promise
            const minDelayPromise = new Promise(resolve => setTimeout(resolve, 1000));
            // Request promise handling its own error to return it
            const loginPromise = axios.post('/api/auth/adminLogin', {
                username,
                password
            }, {
                withCredentials: true
            }).then(response => ({ response })).catch(error => ({ error }));

            try {
                const [result] = await Promise.all([loginPromise, minDelayPromise]);

                if (!result.response || result.response.status !== 200) {
                    const error = result.error || new Error('Unknown error');
                    const unauthorized = error.response && error.response.status === 401;
                    this.$message.error(this.$t(unauthorized ? 'login.adminFailed' : 'login.serverError'));
                    return;
                }

                // 认证成功：会话 Cookie 已由后端设置，标记登录态后主动确认会话再进入后台
                this.$store.commit('setAdminLoggedIn', true);
                await this.enterDashboard();
            } catch (error) {
                // Should not reach here due to inner catch, but just in case
                this.$message.error(this.$t('login.systemError'));
            } finally {
                // 导航被守卫拒绝时组件不会卸载，必须复位，否则按钮会永久转圈且无法重试
                this.isLoading = false;
            }
        },

        // 登录成功后主动确认会话。首轮探测因网络抖动失败时重试一次，
        // 仍不成功则明确提示并把重试交给用户，而不是静默停在转圈状态。
        async enterDashboard() {
            for (let attempt = 0; attempt < 2; attempt += 1) {
                invalidateSession('admin');
                await this.$router.push('/dashboard').catch(() => {});
                if (this.$route.name === 'dashboard') return;
            }
            this.$message.error(this.$t('login.sessionNotReady'));
        }
    }
}
</script>

<style scoped>
</style>
