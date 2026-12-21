// dsh-auto-tick-ui —— 宿主半体（空转）：本包的存在是为了让 `dsh.client` 那一半被加载。
//
// 2026-10-23 A266：这里曾经也注册过 `/plugin-auto-tick/{status,config}` 两条路由，
// 与内核插件 dsh-auto-tick 的同名路由冲突（谁先注册谁服务），导致界面一直读到旧形状的载荷。
// 现在路由**只由内核插件提供**，本文件退回空转。
export function apply() { /* 无宿主侧动作 */ }
