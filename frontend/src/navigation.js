export const adminPages = ["Admin", "Inventory", "Orders"];

export function resolvePage(route, user) {
  if (user?.admin) return adminPages.includes(route) ? route : "Admin";
  if (adminPages.includes(route)) return user ? "Cars" : "Login";
  return route;
}
