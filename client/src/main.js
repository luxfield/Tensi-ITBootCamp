import { createApp } from "vue";
import { createPinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";

// Tiap halaman dimuat malas (lazy) dan dipindah dengan pemuatan penuh (<a href>), sehingga
// CSS global ThreatLens dan CSS workstation tidak pernah aktif bersamaan dalam satu dokumen.
//   /            halaman pembuka (logo, definisi singkat, tombol Mulai)
//   /lab         IR Lab: desktop Windows 11 tiruan untuk investigasi
//   /threatlens  ThreatLens: kumpulkan bukti, analisis Hermes, keputusan & laporan
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: () => import("./views/LandingView.vue"), meta: { title: "Adhyaksa ThreatLens" } },
    {
      path: "/threatlens", component: () => import("./views/ThreatLensView.vue"),
      children: [
        { path: "", component: () => import("./views/HomeView.vue"), meta: { title: "Kumpulkan bukti · Adhyaksa ThreatLens" } },
        { path: "analisis/:id", component: () => import("./views/ArtifactView.vue"), meta: { title: "Laporan analisis · Adhyaksa ThreatLens" } },
        { path: "kasus", component: () => import("./views/CaseView.vue"), meta: { title: "Investigasi kasus · Adhyaksa ThreatLens" } }
      ]
    },
    { path: "/lab", component: () => import("./views/LabView.vue"), meta: { title: "IR Lab · Adhyaksa ThreatLens" } },
    // alamat lama tetap berfungsi
    { path: "/kasus", redirect: "/threatlens/kasus" },
    { path: "/analisis/:id", redirect: to => `/threatlens/analisis/${to.params.id}` },
    { path: "/:pathMatch(.*)*", redirect: "/" }
  ]
});
router.afterEach(to => { document.title = to.meta.title || "Adhyaksa ThreatLens"; });

createApp(App).use(createPinia()).use(router).mount("#app");
