<template>
    <BaseLogin
        :title="loginTitle"
        :fields="loginFields"
        :submit-text="$t('login.submit')"
        background-key="loginBkImg"
        :is-admin="false"
        :loading="isLoading"
        @submit="handleLogin"
    />
</template>

<script>
import axios from '@/utils/axios'
import { mapGetters } from 'vuex'
import BaseLogin from '@/components/BaseLogin.vue'
import { invalidateSession } from '@/router'

export default {
    data() {
        return {
            isLoading: false,
            loginFields: []
        }
    },
    computed: {
        ...mapGetters(['userConfig']),
        customOwnerName() {
            const name = this.userConfig?.ownerName
            return typeof name === 'string' || (typeof name === 'number' && Number.isFinite(name))
                ? String(name).trim()
                : ''
        },
        loginTitle() {
            return this.$t(this.customOwnerName ? 'login.customTitle' : 'login.title', {
                owner: this.customOwnerName || 'Sanyue'
            })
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
                    key: 'password',
                    label: this.$t('login.password'),
                    placeholder: this.$t('login.passwordPlaceholder'),
                    type: 'password',
                    showPassword: true,
                    icon: 'Lock'
                }
            ];
        },
        async handleLogin(formData) {
            const { password } = formData;
            
            this.isLoading = true;
            
            const minDelayPromise = new Promise(resolve => setTimeout(resolve, 500));
            const loginPromise = axios.post('/api/auth/login', {
                authCode: password
            }, {
                withCredentials: true
            }).then(res => ({ res })).catch(err => ({ err }));

            try {
                const [result] = await Promise.all([loginPromise, minDelayPromise]);

                if (!result.res || result.res.status !== 200) {
                    const error = result.err || new Error('Unknown error');
                    this.$message.error(this.$t(error.response && error.response.status === 401 ? 'login.failed' : 'login.serverError'));
                    return;
                }

                // 会话 Token 已通过 HttpOnly Cookie 由后端设置
                this.$store.commit('setUserLoggedIn', true);
                await this.enterHome();
                this.$message.success(this.$t('login.success'))
            } catch (err) {
                this.$message.error(this.$t('login.systemError'))
            } finally {
                // 导航被守卫拒绝时组件不会卸载，必须复位，否则按钮会永久转圈且无法重试
                this.isLoading = false;
            }
        },

        // 登录成功后主动确认会话。首轮探测因网络抖动失败时重试一次，
        // 仍不成功则明确提示并把重试交给用户，而不是静默停在转圈状态。
        async enterHome() {
            for (let attempt = 0; attempt < 2; attempt += 1) {
                invalidateSession('user');
                await this.$router.push('/').catch(() => {});
                if (this.$route.name === 'home') return;
            }
            this.$message.error(this.$t('login.sessionNotReady'));
        }
    }
}
</script>

<style scoped>
</style>
