import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

import HomeView from '../views/HomeView.vue'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import AdminRegisterView from '../views/AdminRegisterView.vue'
import ReportItemView from '../views/ReportItemView.vue'
import ItemDetailView from '../views/ItemDetailView.vue'
import MyActivityView from '../views/MyActivityView.vue'
import StaffClaimsView from '../views/StaffClaimsView.vue'
import DashboardView from '../views/DashboardView.vue'
import CategoriesView from '../views/CategoriesView.vue'
import UsersView from '../views/UsersView.vue'
import AuditLogsView from '../views/AuditLogsView.vue'
import ProfileView from '../views/ProfileView.vue'

const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/login', name: 'login', component: LoginView },
  { path: '/register', name: 'register', component: RegisterView },
  { path: '/register/admin', name: 'admin-register', component: AdminRegisterView },
  { path: '/items/:id', name: 'item-detail', component: ItemDetailView },
  { path: '/report', name: 'report', component: ReportItemView, meta: { requiresAuth: true } },
  { path: '/my-activity', name: 'my-activity', component: MyActivityView, meta: { requiresAuth: true } },
  { path: '/profile', name: 'profile', component: ProfileView, meta: { requiresAuth: true } },
  {
    path: '/staff/claims',
    name: 'staff-claims',
    component: StaffClaimsView,
    meta: { requiresAuth: true, roles: ['SuperAdmin', 'Admin', 'staff'] }
  },
  {
    path: '/admin/dashboard',
    name: 'dashboard',
    component: DashboardView,
    meta: { requiresAuth: true, roles: ['SuperAdmin', 'Admin'] }
  },
  {
    path: '/admin/categories',
    name: 'categories',
    component: CategoriesView,
    meta: { requiresAuth: true, roles: ['SuperAdmin', 'Admin'] }
  },
  {
    path: '/admin/users',
    name: 'users',
    component: UsersView,
    meta: { requiresAuth: true, roles: ['SuperAdmin', 'Admin'] }
  },
  {
    path: '/admin/audit-logs',
    name: 'audit-logs',
    component: AuditLogsView,
    meta: { requiresAuth: true, roles: ['SuperAdmin', 'Admin'] }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return next({ name: 'login', query: { redirect: to.fullPath } })
  }
  if (to.meta.roles && !to.meta.roles.includes(auth.role)) {
    return next({ name: 'home' })
  }
  next()
})

export default router
